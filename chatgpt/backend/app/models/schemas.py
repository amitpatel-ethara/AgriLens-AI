from pydantic import BaseModel
from typing import List

class GoogleAuthRequest(BaseModel):
    token: str

class ChatRequest(BaseModel):
    message: str

class Message(BaseModel):
    role: str
    content: str

class ChatResponse(BaseModel):
    response: str
