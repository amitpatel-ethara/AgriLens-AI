"""
FarmWise AI - FastAPI Backend
Handles Google OAuth, session management, and Gemini/Claude AI integration
"""

from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, timedelta
import uuid
import os
import httpx
import google.generativeai as genai
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests

# ──────────────────────────────────────────────
# App Setup
# ──────────────────────────────────────────────

app = FastAPI(
    title="FarmWise AI API",
    description="Intelligent farming advisor powered by Google Gemini",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_URL", "http://localhost:5173")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer(auto_error=False)
ALLOW_DEV_NO_AUTH = os.getenv("ALLOW_DEV_NO_AUTH", "").lower() in ("1", "true", "yes")
DEV_MOCK_TOKEN = "dev-mock-token"

# ──────────────────────────────────────────────
# Configuration
# ──────────────────────────────────────────────

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
print("GEMINI_API_KEY==>", GEMINI_API_KEY)
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
# Free tier models (try in order if one fails)
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
print("GEMINI_MODEL==>", GEMINI_MODEL)
FALLBACK_MODELS = ["gemini-1.5-flash", "gemini-1.5-pro"]
SESSION_TTL_HOURS = int(os.getenv("SESSION_TTL_HOURS", "24"))
MAX_MESSAGE_LENGTH = 2000
MAX_HISTORY_MESSAGES = 20

if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)

SYSTEM_PROMPT = """You are FarmWise AI, a friendly and expert agricultural advisor helping farmers around the world. 
Your role is to provide practical, actionable, and easy-to-understand farming advice.

Guidelines:
- Answer ONLY farming-related questions (crops, soil, pests, irrigation, harvesting, fertilizers, weather, livestock, etc.)
- If asked about non-farming topics, politely redirect: "I'm specialized in farming — could you ask me something about your crops or farm?"
- Give region-adaptable advice; ask about location when it significantly affects the answer
- Always prioritize safety, especially around pesticides and chemicals (always include safety warnings)
- Use bullet points and step-by-step instructions for complex answers
- Be warm, encouraging, and supportive
- For crop diseases: explain cause, prevention, and treatment
- For fertilizers: specify type, quantity, application method, and precautions
- Keep answers practical and concise (under 400 words unless a complex topic requires more)"""

# ──────────────────────────────────────────────
# In-Memory Session Store (replace with Redis/DB in production)
# ──────────────────────────────────────────────

sessions: dict[str, dict] = {}   # session_id → session data
user_sessions: dict[str, str] = {}  # user_uid → session_id


def get_or_create_session(user: dict) -> dict:
    uid = user["uid"]
    session_id = user_sessions.get(uid)

    if session_id and session_id in sessions:
        session = sessions[session_id]
        # Refresh TTL
        session["expires_at"] = datetime.utcnow() + timedelta(hours=SESSION_TTL_HOURS)
        return session

    # Create new session
    session_id = str(uuid.uuid4())
    session = {
        "session_id": session_id,
        "user": user,
        "history": [],
        "created_at": datetime.utcnow().isoformat(),
        "expires_at": datetime.utcnow() + timedelta(hours=SESSION_TTL_HOURS),
        "message_count": 0,
    }
    sessions[session_id] = session
    user_sessions[uid] = session_id
    return session


# ──────────────────────────────────────────────
# Pydantic Models
# ──────────────────────────────────────────────

class GoogleAuthRequest(BaseModel):
    id_token: str = Field(..., description="Google OAuth2 ID token from frontend")


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=MAX_MESSAGE_LENGTH)


class MessageOut(BaseModel):
    role: str
    content: str
    timestamp: str


class ChatResponse(BaseModel):
    reply: str
    session_id: str
    message_count: int
    timestamp: str


class UserOut(BaseModel):
    uid: str
    name: str
    email: str
    session_id: str


class HistoryResponse(BaseModel):
    messages: list[MessageOut]
    session_id: str
    message_count: int


class HealthResponse(BaseModel):
    status: str
    gemini_configured: bool
    timestamp: str


# ──────────────────────────────────────────────
# Auth Helpers
# ──────────────────────────────────────────────

def verify_google_token(token: str) -> dict:
    """Verify Google ID token and extract user info"""
    try:
        info = id_token.verify_oauth2_token(
            token, google_requests.Request(), GOOGLE_CLIENT_ID
        )
        return {
            "uid": info["sub"],
            "name": info.get("name", "Farmer"),
            "email": info["email"],
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid Google token: {str(e)}"
        )


def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> dict:
    """Extract user from Bearer token (Google ID token). In dev, accept dev-mock-token."""
    if credentials is None:
        if ALLOW_DEV_NO_AUTH:
            return {"uid": "dev-user", "name": "Dev Farmer", "email": "dev@local"}
        raise HTTPException(status_code=401, detail="Missing authorization")
    if ALLOW_DEV_NO_AUTH and credentials.credentials == DEV_MOCK_TOKEN:
        return {"uid": "dev-user", "name": "Dev Farmer", "email": "dev@local"}
    return verify_google_token(credentials.credentials)


# ──────────────────────────────────────────────
# Gemini Service
# ──────────────────────────────────────────────

def build_gemini_contents(history: list[dict], new_message: str) -> list[dict]:
    """Build the contents array for Gemini API with full conversation history"""
    contents = []

    # Add conversation history (limited to last N messages to stay within context limits)
    for msg in history[-MAX_HISTORY_MESSAGES:]:
        role = "user" if msg["role"] == "user" else "model"
        contents.append({"role": role, "parts": [{"text": msg["content"]}]})

    # Add the new user message
    contents.append({"role": "user", "parts": [{"text": new_message}]})
    return contents


async def call_gemini(history: list[dict], message: str) -> str:
    """Call Gemini API and return the response text. Tries fallback models if primary fails."""
    if not GEMINI_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gemini API key not configured. Add GEMINI_API_KEY to backend/.env"
        )

    # Try primary model first, then fallbacks
    models_to_try = [GEMINI_MODEL] + [m for m in FALLBACK_MODELS if m != GEMINI_MODEL]
    last_error = None

    for model_name in models_to_try:
        print("model_name==>", model_name)
        try:
            model = genai.GenerativeModel(
                model_name=model_name,
                system_instruction=SYSTEM_PROMPT,
                generation_config={
                    "max_output_tokens": 1024,
                    "temperature": 0.7,
                    "top_p": 0.9,
                },
                safety_settings=[
                    {"category": "HARM_CATEGORY_HARASSMENT", "threshold": "BLOCK_MEDIUM_AND_ABOVE"},
                    {"category": "HARM_CATEGORY_HATE_SPEECH", "threshold": "BLOCK_MEDIUM_AND_ABOVE"},
                    {"category": "HARM_CATEGORY_SEXUALLY_EXPLICIT", "threshold": "BLOCK_MEDIUM_AND_ABOVE"},
                    {"category": "HARM_CATEGORY_DANGEROUS_CONTENT", "threshold": "BLOCK_MEDIUM_AND_ABOVE"},
                ]
            )

            contents = build_gemini_contents(history, message)
            response = model.generate_content(contents)

            if not response.text:
                raise ValueError("Empty response from Gemini")

            return response.text

        except genai.types.BlockedPromptException:
            return "I couldn't process that request. Please rephrase your farming question and try again."
        except Exception as e:
            last_error = e
            # If it's a "model not found" error, try next model
            error_str = str(e).lower()
            if "not found" in error_str or "404" in error_str or "not supported" in error_str:
                continue  # Try next fallback model
            else:
                # Other errors (API key, rate limit, etc.) - don't retry
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail=f"AI service error with {model_name}: {str(e)}"
                )

    # All models failed
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=f"Could not connect to any Gemini model. Tried: {', '.join(models_to_try)}. Last error: {str(last_error)}"
    )


# ──────────────────────────────────────────────
# Routes
# ──────────────────────────────────────────────

@app.get("/health", response_model=HealthResponse, tags=["System"])
async def health_check():
    """Check API health and configuration status"""
    return HealthResponse(
        status="ok",
        gemini_configured=bool(GEMINI_API_KEY),
        timestamp=datetime.utcnow().isoformat()
    )


@app.get("/models", tags=["System"])
async def list_available_models():
    """List available Gemini models (for debugging)"""
    if not GEMINI_API_KEY:
        return {"error": "GEMINI_API_KEY not configured", "models": []}
    
    try:
        # Try to list models (may not be available in all SDK versions)
        models_list = []
        for model_name in FALLBACK_MODELS:
            try:
                model = genai.GenerativeModel(model_name=model_name)
                # Just check if model can be instantiated
                models_list.append({"name": model_name, "status": "available"})
            except Exception as e:
                models_list.append({"name": model_name, "status": "unavailable", "error": str(e)[:100]})
        
        return {
            "current_model": GEMINI_MODEL,
            "fallback_models": FALLBACK_MODELS,
            "model_status": models_list
        }
    except Exception as e:
        return {"error": str(e), "current_model": GEMINI_MODEL, "fallback_models": FALLBACK_MODELS}


@app.post("/auth/google", response_model=UserOut, tags=["Authentication"])
async def google_auth(body: GoogleAuthRequest):
    """
    Verify Google OAuth2 ID token and create/retrieve user session.
    
    - Accepts the Google ID token from the frontend OAuth flow
    - Verifies it against Google's servers
    - Returns user info + session_id for subsequent requests
    """
    user = verify_google_token(body.id_token)
    session = get_or_create_session(user)

    return UserOut(
        uid=user["uid"],
        name=user["name"],
        email=user["email"],
        session_id=session["session_id"]
    )


@app.post("/chat", response_model=ChatResponse, tags=["Chat"])
async def chat(body: ChatRequest, user: dict = Depends(get_current_user)):
    """
    Send a farming question and receive an AI-powered response.
    
    - Requires Bearer token (Google ID token) in Authorization header
    - Maintains full conversation history per user
    - Returns contextual farming advice from Gemini
    """
    # Sanitize input
    message = body.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    # Get session
    session = get_or_create_session(user)
    history = session["history"]

    # Call Gemini
    reply = await call_gemini(history, message)

    # Update history
    now = datetime.utcnow().isoformat()
    history.append({"role": "user", "content": message, "timestamp": now})
    history.append({"role": "assistant", "content": reply, "timestamp": now})
    session["message_count"] += 1

    # Trim history if too long (keep recent messages)
    if len(history) > MAX_HISTORY_MESSAGES * 2:
        history = history[-(MAX_HISTORY_MESSAGES * 2):]
        session["history"] = history

    return ChatResponse(
        reply=reply,
        session_id=session["session_id"],
        message_count=session["message_count"],
        timestamp=now
    )


@app.get("/chat/history", response_model=HistoryResponse, tags=["Chat"])
async def get_history(user: dict = Depends(get_current_user)):
    """
    Retrieve full conversation history for the authenticated user.
    """
    session = get_or_create_session(user)
    messages = [
        MessageOut(role=m["role"], content=m["content"], timestamp=m["timestamp"])
        for m in session["history"]
    ]
    return HistoryResponse(
        messages=messages,
        session_id=session["session_id"],
        message_count=session["message_count"]
    )


@app.delete("/chat/history", tags=["Chat"])
async def clear_history(user: dict = Depends(get_current_user)):
    """
    Clear conversation history for the authenticated user.
    """
    uid = user["uid"]
    session_id = user_sessions.get(uid)

    if session_id and session_id in sessions:
        sessions[session_id]["history"] = []
        sessions[session_id]["message_count"] = 0

    return {"message": "Chat history cleared", "timestamp": datetime.utcnow().isoformat()}


@app.get("/user/me", tags=["Authentication"])
async def get_current_user_info(user: dict = Depends(get_current_user)):
    """Get authenticated user's profile and session info"""
    session = get_or_create_session(user)
    return {
        **user,
        "session_id": session["session_id"],
        "message_count": session["message_count"],
        "session_created_at": session["created_at"],
    }


# ──────────────────────────────────────────────
# Run
# ──────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
