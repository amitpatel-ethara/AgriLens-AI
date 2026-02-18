from fastapi import APIRouter, Depends, Header, HTTPException
from app.models.schemas import ChatRequest, ChatResponse
from app.chat.session_manager import get_session, save_session, reset_session
from app.services.gemini_service import generate_response
from app.core.security import verify_google_token

router = APIRouter()

def get_current_user(authorization: str = Header(...)):
    token = authorization.split(" ")[1]
    return verify_google_token(token)

@router.post("/message", response_model=ChatResponse)
async def send_message(
    data: ChatRequest,
    user=Depends(get_current_user)
):
    user_id = user["user_id"]
    session = get_session(user_id)

    session.append({"role": "user", "content": data.message})

    ai_response = await generate_response(session)

    session.append({"role": "assistant", "content": ai_response})
    save_session(user_id, session)

    return ChatResponse(response=ai_response)


@router.delete("/reset")
def clear_chat(user=Depends(get_current_user)):
    reset_session(user["user_id"])
    return {"message": "Session cleared"}
