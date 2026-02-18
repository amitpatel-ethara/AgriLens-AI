import json
from app.database.redis_client import redis_client

SYSTEM_PROMPT = """
You are AgriLens-AI, an intelligent agricultural expert.

Provide:
- Clear explanations
- Step-by-step instructions
- Safety precautions
- Preventive measures
- Bullet points when helpful
Stay strictly within farming topics.
"""

def get_session(user_id: str):
    data = redis_client.get(user_id)
    if data:
        return json.loads(data)
    else:
        session = [{"role": "system", "content": SYSTEM_PROMPT}]
        redis_client.set(user_id, json.dumps(session))
        return session

def save_session(user_id: str, session):
    redis_client.set(user_id, json.dumps(session))

def reset_session(user_id: str):
    redis_client.delete(user_id)
