import google.generativeai as genai
from app.core.config import settings

genai.configure(api_key=settings.GEMINI_API_KEY)

model = genai.GenerativeModel("gemini-1.5-flash")

async def generate_response(messages):
    try:
        response = model.generate_content(messages)
        return response.text
    except Exception as e:
        return "⚠️ The assistant is temporarily unavailable. Please try again."
