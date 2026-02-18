# 🌾 FarmWise AI — Setup Guide

A full-stack AI farming chatbot built with **Vite + TypeScript** (frontend) and **FastAPI + Python** (backend), powered by **Google Gemini** AI.

---

## Project Structure

```
farmwise/
├── frontend/          # Vite + TypeScript React app
│   ├── src/
│   │   ├── App.tsx              # Main app component
│   │   ├── components/
│   │   │   ├── ChatWindow.tsx
│   │   │   ├── Message.tsx
│   │   │   └── LoginPage.tsx
│   │   ├── hooks/
│   │   │   └── useAuth.ts
│   │   ├── api/
│   │   │   └── farmwise.ts      # API client
│   │   └── main.tsx
│   ├── .env.local               # Frontend env vars
│   └── package.json
│
├── backend/           # FastAPI Python app
│   ├── main.py                  # ← The farmwise-backend.py file
│   ├── requirements.txt
│   └── .env                     # Backend env vars
│
└── README.md
```

---

## Prerequisites

- Node.js 18+
- Python 3.10+
- Google Cloud project with OAuth 2.0 configured
- Google Gemini API key

---

## 1. Google Cloud Setup

### Create OAuth 2.0 Credentials
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (or select existing)
3. Enable **Google+ API** or **People API**
4. Go to **APIs & Services → Credentials**
5. Click **Create Credentials → OAuth 2.0 Client ID**
6. Application type: **Web application**
7. Add authorized JavaScript origins:
   - `http://localhost:5173` (development)
   - `https://your-domain.com` (production)
8. Copy your **Client ID**

### Get Gemini API Key
1. Go to [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Click **Create API Key**
3. Copy the key

---

## 2. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### requirements.txt
```
fastapi==0.111.0
uvicorn[standard]==0.30.1
python-dotenv==1.0.1
google-generativeai==0.7.2
google-auth==2.30.0
pydantic==2.7.4
httpx==0.27.0
```

### Backend .env file
```env
# Required
GEMINI_API_KEY=AIzaSy...your_gemini_api_key...
GOOGLE_CLIENT_ID=123456789-abc.apps.googleusercontent.com

# Optional
FRONTEND_URL=http://localhost:5173
SESSION_TTL_HOURS=24
```

### Run Backend
```bash
uvicorn main:app --reload --port 8000
```

API docs available at: `http://localhost:8000/docs`

---

## 3. Frontend Setup

```bash
cd frontend

# Create Vite project (if starting fresh)
npm create vite@latest . -- --template react-ts
npm install

# Install additional dependencies
npm install @google/oauth2   # or use the Google Identity Services CDN
```

### Frontend .env.local file
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_GOOGLE_CLIENT_ID=123456789-abc.apps.googleusercontent.com
```

### Key Frontend Files

**src/api/farmwise.ts**
```typescript
const API_BASE = import.meta.env.VITE_API_BASE_URL;

export async function authenticateWithGoogle(idToken: string) {
  const res = await fetch(`${API_BASE}/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id_token: idToken }),
  });
  if (!res.ok) throw new Error('Authentication failed');
  return res.json();
}

export async function sendMessage(message: string, idToken: string) {
  const res = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${idToken}`,
    },
    body: JSON.stringify({ message }),
  });
  if (!res.ok) throw new Error('Chat request failed');
  return res.json(); // { reply, session_id, message_count, timestamp }
}

export async function getChatHistory(idToken: string) {
  const res = await fetch(`${API_BASE}/chat/history`, {
    headers: { 'Authorization': `Bearer ${idToken}` },
  });
  return res.json();
}

export async function clearChatHistory(idToken: string) {
  await fetch(`${API_BASE}/chat/history`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${idToken}` },
  });
}
```

**Google Sign-In (index.html)**
```html
<script src="https://accounts.google.com/gsi/client" async></script>
```

**Google Sign-In Button (React)**
```tsx
import { useEffect } from 'react';

declare global {
  interface Window { google: any; }
}

export function GoogleSignInButton({ onSuccess }) {
  useEffect(() => {
    window.google?.accounts.id.initialize({
      client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
      callback: (response) => onSuccess(response.credential),
    });
    window.google?.accounts.id.renderButton(
      document.getElementById('google-signin-btn'),
      { theme: 'outline', size: 'large', width: 300 }
    );
  }, []);

  return <div id="google-signin-btn" />;
}
```

### Run Frontend
```bash
npm run dev
# Opens at http://localhost:5173
```

---

## 4. API Endpoints Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/health` | None | System health check |
| POST | `/auth/google` | None | Verify Google token, get session |
| POST | `/chat` | Bearer | Send message, get AI reply |
| GET | `/chat/history` | Bearer | Get full conversation history |
| DELETE | `/chat/history` | Bearer | Clear conversation history |
| GET | `/user/me` | Bearer | Get current user info |

### Example Request / Response

**POST /chat**
```json
// Request
{
  "message": "How do I treat yellowing leaves on my tomato plants?"
}

// Response
{
  "reply": "Yellowing leaves on tomatoes can have several causes:\n\n**Common Causes:**\n• Nitrogen deficiency — lower leaves yellow first\n• Overwatering — check drainage\n• Early blight — yellow spots with dark rings\n\n**Treatment Steps:**\n1. Check soil moisture before watering\n2. Apply balanced NPK fertilizer if pale/yellow overall\n3. Remove infected leaves and apply copper fungicide for blight\n\n⚠️ **Safety:** Always wear gloves when applying fungicides.",
  "session_id": "550e8400-e29b-41d4-a716-446655440000",
  "message_count": 3,
  "timestamp": "2025-02-17T10:30:00"
}
```

---

## 5. Production Deployment

### Backend (Railway / Render / GCP Cloud Run)
```bash
# Dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]
```

Set environment variables in your hosting platform's dashboard.

### Frontend (Vercel / Netlify)
```bash
npm run build  # Generates dist/
# Deploy dist/ folder
```

Update `FRONTEND_URL` in backend env to your production domain.

### Upgrading to Redis Sessions (Production)
Replace the in-memory `sessions` dict with Redis:
```bash
pip install redis
```
```python
import redis
r = redis.Redis(host=os.getenv("REDIS_URL"), decode_responses=True)
# Use r.setex(session_id, SESSION_TTL_HOURS * 3600, json.dumps(session))
```

---

## 6. Environment Variables Summary

| Variable | Where | Required | Description |
|----------|-------|----------|-------------|
| `GEMINI_API_KEY` | Backend | Yes | Google Gemini API key |
| `GOOGLE_CLIENT_ID` | Both | Yes | OAuth2 Client ID |
| `FRONTEND_URL` | Backend | Yes (prod) | CORS allowed origin |
| `SESSION_TTL_HOURS` | Backend | No | Session lifetime (default: 24) |
| `VITE_API_BASE_URL` | Frontend | Yes | Backend API URL |
| `VITE_GOOGLE_CLIENT_ID` | Frontend | Yes | OAuth2 Client ID |

---

## Security Checklist

- [ ] Store all API keys as environment variables (never in code)
- [ ] Use HTTPS in production
- [ ] Set `FRONTEND_URL` correctly in CORS config
- [ ] Enable rate limiting (e.g., `slowapi` for FastAPI)
- [ ] Add input sanitization for user messages
- [ ] Rotate Gemini API key periodically
- [ ] Switch from in-memory to persistent session storage before scaling

---

*FarmWise AI — Built with ❤️ for farmers everywhere*
