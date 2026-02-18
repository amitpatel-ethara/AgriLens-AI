# backend/main.py
import os
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Dict
import google.generativeai as genai
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="AgriLens-AI Backend")

# 1. Setup CORS for Vite.js
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"], 
    allow_methods=["*"],
    allow_headers=["*"],
)

# 2. Configure Gemini
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

SYSTEM_INSTRUCTION = (
    "You are AgriLens-AI, an expert agricultural consultant. "
    "Provide advice on seeds, pests, soil, and harvesting. "
    "Be concise, friendly, and prioritize safety when discussing chemicals. "
    "If the user asks non-farming questions, steer them back to agriculture."
)

model = genai.GenerativeModel(
    model_name="gemini-1.5-flash",
    system_instruction=SYSTEM_INSTRUCTION
)

class ChatMessage(BaseModel):
    role: str # 'user' or 'model'
    parts: List[str]

class ChatRequest(BaseModel):
    user_id: str
    message: str
    history: List[ChatMessage]

@app.post("/chat")
async def chat_with_agrilens(request: ChatRequest):
    try:
        # Convert Pydantic history to Gemini format
        chat_history = [
            {"role": m.role, "parts": m.parts} for m in request.history
        ]
        
        chat = model.start_chat(history=chat_history)
        response = chat.send_message(request.message)
        
        return {
            "answer": response.text,
            "updated_history": chat.history
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))