const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export type AuthUser = { uid: string; name: string; email: string; session_id: string };

export async function authenticateWithGoogle(idToken: string): Promise<AuthUser> {
  const res = await fetch(`${API_BASE}/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id_token: idToken }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || "Google sign-in failed");
  }
  return res.json() as Promise<AuthUser>;
}

export async function sendMessage(message: string, idToken: string) {
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ message }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<{ reply: string; session_id: string; message_count: number; timestamp: string }>;
}

export async function getChatHistory(idToken: string) {
  const res = await fetch(`${API_BASE}/chat/history`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) throw new Error("Failed to load history");
  return res.json();
}

export async function clearChatHistory(idToken: string) {
  const res = await fetch(`${API_BASE}/chat/history`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) throw new Error("Failed to clear history");
}
