from fastapi import APIRouter
from app.models.schemas import GoogleAuthRequest
from app.core.security import verify_google_token

router = APIRouter()

@router.post("/google")
def google_auth(data: GoogleAuthRequest):
    user = verify_google_token(data.token)
    return user
