from pydantic import BaseSettings

class Settings(BaseSettings):
    GEMINI_API_KEY: str
    GOOGLE_CLIENT_ID: str
    REDIS_URL: str

    class Config:
        env_file = ".env"

settings = Settings()
