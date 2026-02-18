import { useState, useRef, useEffect } from "react";
import {
  sendMessage as sendMessageApi,
  clearChatHistory as clearHistoryApi,
  authenticateWithGoogle,
} from "./api/farmwise";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            opts: { type?: string; theme?: string; size?: string; width?: number }
          ) => void;
          disableAutoSelect?: () => void;
        };
      };
    };
  }
}

const suggestedQuestions = [
  "How do I know when my tomatoes are ready to harvest?",
  "What's the best way to control aphids organically?",
  "How often should I water my maize crop?",
  "What fertilizer is best for nitrogen-deficient soil?",
  "How do I identify and treat leaf blight?",
];

function TypingIndicator() {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "12px 16px",
        background: "#f0fdf4",
        borderRadius: 16,
        borderBottomLeftRadius: 4,
        maxWidth: 80,
      }}
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: "#16a34a",
            animation: "bounce 1.2s infinite",
            animationDelay: `${i * 0.2}s`,
          }}
        />
      ))}
    </div>
  );
}

function Message({ msg }: { msg: { role: string; content: string; timestamp: number | string } }) {
  const isUser = msg.role === "user";
  const ts = typeof msg.timestamp === "number" ? msg.timestamp : new Date(msg.timestamp).getTime();
  return (
    <div
      style={{
        display: "flex",
        justifyContent: isUser ? "flex-end" : "flex-start",
        marginBottom: 16,
        animation: "fadeIn 0.3s ease",
      }}
    >
      {!isUser && (
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            background: "linear-gradient(135deg, #16a34a, #059669)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginRight: 8,
            flexShrink: 0,
            fontSize: 16,
            boxShadow: "0 2px 8px rgba(22,163,74,0.3)",
          }}
        >
          🌱
        </div>
      )}
      <div
        style={{
          maxWidth: "75%",
          padding: "12px 16px",
          borderRadius: 18,
          borderBottomLeftRadius: isUser ? 18 : 4,
          borderBottomRightRadius: isUser ? 4 : 18,
          background: isUser ? "linear-gradient(135deg, #16a34a, #15803d)" : "#f0fdf4",
          color: isUser ? "#fff" : "#1a2e1a",
          fontSize: 14,
          lineHeight: 1.6,
          boxShadow: isUser ? "0 2px 12px rgba(22,163,74,0.3)" : "0 1px 4px rgba(0,0,0,0.08)",
          whiteSpace: "pre-wrap",
        }}
      >
        {msg.content}
        <div
          style={{
            fontSize: 11,
            opacity: 0.6,
            marginTop: 4,
            textAlign: isUser ? "right" : "left",
          }}
        >
          {new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </div>
      </div>
      {isUser && (
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginLeft: 8,
            flexShrink: 0,
            fontSize: 15,
            boxShadow: "0 2px 8px rgba(37,99,235,0.3)",
          }}
        >
          👨‍🌾
        </div>
      )}
    </div>
  );
}

const DEV_MOCK_TOKEN = "dev-mock-token";

type UserState = { name: string; email: string; uid: string; avatar: string; isGuest: boolean };

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState<UserState | null>(null);
  const [idToken, setIdToken] = useState("");
  const [messages, setMessages] = useState<{ role: string; content: string; timestamp: number }[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [googleSignInError, setGoogleSignInError] = useState("");
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const googleButtonRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    if (!showProfileMenu) return;
    const onMouseDown = (e: MouseEvent) => {
      const el = profileMenuRef.current;
      if (!el) return;
      if (e.target instanceof Node && !el.contains(e.target)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [showProfileMenu]);

  useEffect(() => {
    if (!clientId || !googleButtonRef.current || !window.google?.accounts?.id) return;
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async (response) => {
        setGoogleSignInError("");
        try {
          const authUser = await authenticateWithGoogle(response.credential);
          const name = authUser.name || "User";
          const initials = name
            .split(" ")
            .map((s) => s[0])
            .join("")
            .toUpperCase()
            .slice(0, 2);
          setUser({
            name: authUser.name,
            email: authUser.email,
            uid: authUser.uid,
            avatar: initials || "?",
            isGuest: false,
          });
          setIdToken(response.credential);
          setIsLoggedIn(true);
          setMessages([
            {
              role: "assistant",
              content: `Welcome to FarmWise AI, ${name}! 🌾\n\nI'm your personal farming advisor. I can help you with:\n• Crop planting & harvesting\n• Pest & disease management\n• Soil health & fertilization\n• Irrigation & water management\n• Weather adaptation strategies\n\nWhat farming challenge can I help you with today?`,
              timestamp: Date.now(),
            },
          ]);
        } catch (e) {
          setGoogleSignInError(e instanceof Error ? e.message : "Sign-in failed");
        }
      },
    });
    window.google.accounts.id.renderButton(googleButtonRef.current, {
      type: "standard",
      theme: "outline",
      size: "large",
      width: 280,
    });
  }, [clientId]);

  const continueAsGuest = () => {
    setUser({
      name: "Guest",
      email: "",
      uid: "guest_" + Math.random().toString(36).slice(2, 10),
      avatar: "G",
      isGuest: true,
    });
    setIdToken(DEV_MOCK_TOKEN);
    setIsLoggedIn(true);
    setMessages([
      {
        role: "assistant",
        content: `Welcome to FarmWise AI! 🌾\n\nYou're browsing as a guest. I can help you with:\n• Crop planting & harvesting\n• Pest & disease management\n• Soil health & fertilization\n• Irrigation & water management\n• Weather adaptation strategies\n\nWhat farming challenge can I help you with today?`,
        timestamp: Date.now(),
      },
    ]);
  };

  const sendMessage = async (text?: string) => {
    const messageText = (text || input).trim();
    if (!messageText || isTyping) return;

    const userMsg = { role: "user", content: messageText, timestamp: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);

    const token = idToken || DEV_MOCK_TOKEN;
    try {
      const data = await sendMessageApi(messageText, token);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply, timestamp: Date.now() },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Could not reach the AI. Is the backend running at " +
            (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000") +
            "? Add GEMINI_API_KEY to backend .env for real responses.\n\nError: " +
            (err instanceof Error ? err.message : String(err)),
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsTyping(false);
      inputRef.current?.focus();
    }
  };

  const clearChat = async () => {
    const token = idToken || DEV_MOCK_TOKEN;
    try {
      await clearHistoryApi(token);
    } catch {
      /* ignore */
    }
    setMessages([
      {
        role: "assistant",
        content: user?.isGuest
          ? "Chat cleared! Ready for your next farming question. 🌱"
          : `Chat cleared! Ready for your next farming question, ${user?.name?.split(" ")[0] ?? ""}. 🌱`,
        timestamp: Date.now(),
      },
    ]);
    setShowClearConfirm(false);
  };

  const logout = () => {
    try {
      window.google?.accounts?.id?.disableAutoSelect?.();
    } catch {
      /* ignore */
    }
    setShowProfileMenu(false);
    setShowClearConfirm(false);
    setGoogleSignInError("");
    setIsTyping(false);
    setInput("");
    setMessages([]);
    setIdToken("");
    setUser(null);
    setIsLoggedIn(false);
  };

  if (!isLoggedIn) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 50%, #bbf7d0 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "'Segoe UI', system-ui, sans-serif",
          padding: 20,
        }}
      >
        <style>{`
          @keyframes bounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-6px)} }
          @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
          @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
        `}</style>
        <div style={{ textAlign: "center", maxWidth: 420, width: "100%" }}>
          <div style={{ fontSize: 80, animation: "float 3s ease-in-out infinite", marginBottom: 24 }}>🌾</div>
          <h1 style={{ fontSize: 42, fontWeight: 800, color: "#14532d", marginBottom: 8, letterSpacing: -1 }}>
            FarmWise AI
          </h1>
          <p style={{ fontSize: 18, color: "#166534", marginBottom: 8, fontWeight: 500 }}>
            Your Intelligent Farming Advisor
          </p>
          <p style={{ color: "#4b7c4b", marginBottom: 32, lineHeight: 1.6 }}>
            Get expert advice on crops, pests, soil health, irrigation, and more.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 24 }}>
            <button
              onClick={continueAsGuest}
              style={{
                background: "#fff",
                border: "2px solid #e5e7eb",
                borderRadius: 12,
                padding: "14px 28px",
                fontSize: 16,
                fontWeight: 600,
                color: "#374151",
                cursor: "pointer",
                boxShadow: "0 4px 20px rgba(0,0,0,0.1)",
                transition: "all 0.2s",
                width: "100%",
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.boxShadow = "0 6px 24px rgba(0,0,0,0.15)";
                e.currentTarget.style.transform = "translateY(-1px)";
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.boxShadow = "0 4px 20px rgba(0,0,0,0.1)";
                e.currentTarget.style.transform = "translateY(0)";
              }}
            >
              Continue as Guest
            </button>

            <div style={{ display: "flex", justifyContent: "center" }}>
              {clientId ? (
                <div ref={googleButtonRef} />
              ) : (
                <div
                  style={{
                    padding: "14px 28px",
                    fontSize: 14,
                    color: "#6b7280",
                    background: "#f3f4f6",
                    borderRadius: 12,
                    border: "1px solid #e5e7eb",
                  }}
                >
                  Add VITE_GOOGLE_CLIENT_ID in .env for Google sign-in
                </div>
              )}
            </div>
          </div>

          {googleSignInError && (
            <p style={{ marginBottom: 12, fontSize: 13, color: "#dc2626" }}>{googleSignInError}</p>
          )}

          <p style={{ fontSize: 12, color: "#6b7280" }}>Free to use · Secure · Private</p>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        fontFamily: "'Segoe UI', system-ui, sans-serif",
        background: "#f8fafb",
      }}
    >
      <style>{`
        @keyframes bounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-6px)} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        textarea:focus { outline: none; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #d1fae5; border-radius: 3px; }
        .suggest-btn:hover { background: #dcfce7 !important; border-color: #16a34a !important; }
      `}</style>

      <div
        style={{
          background: "linear-gradient(135deg, #14532d, #166534)",
          padding: "0 20px",
          height: 64,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          boxShadow: "0 2px 16px rgba(0,0,0,0.2)",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 28 }}>🌾</span>
          <div>
            <div style={{ color: "#fff", fontWeight: 700, fontSize: 18, letterSpacing: -0.3 }}>FarmWise AI</div>
            <div style={{ color: "#86efac", fontSize: 11 }}>Agricultural Advisor</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            onClick={() => setShowClearConfirm(true)}
            style={{
              background: "rgba(255,255,255,0.1)",
              border: "1px solid rgba(255,255,255,0.2)",
              borderRadius: 8,
              padding: "6px 10px",
              color: "#fca5a5",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            Clear
          </button>
          <div ref={profileMenuRef} style={{ position: "relative" }}>
            <button
              type="button"
              onClick={() => setShowProfileMenu((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={showProfileMenu}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: "rgba(255,255,255,0.1)",
                borderRadius: 20,
                padding: "6px 12px",
                border: "1px solid rgba(255,255,255,0.15)",
                cursor: "pointer",
                color: "#d1fae5",
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 11,
                  color: "#fff",
                  fontWeight: 700,
                }}
              >
                {user?.avatar ?? "?"}
              </div>
              <span style={{ fontSize: 13, fontWeight: 500 }}>{user?.name?.split(" ")[0]}</span>
              <span style={{ fontSize: 11, opacity: 0.9 }}>▾</span>
            </button>

            {showProfileMenu && (
              <div
                role="menu"
                style={{
                  position: "absolute",
                  right: 0,
                  top: 44,
                  minWidth: 220,
                  background: "#fff",
                  borderRadius: 12,
                  border: "1px solid rgba(0,0,0,0.08)",
                  boxShadow: "0 16px 40px rgba(0,0,0,0.25)",
                  overflow: "hidden",
                  zIndex: 50,
                }}
              >
                <div style={{ padding: "12px 12px 10px" }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#14532d" }}>{user?.name ?? "User"}</div>
                  <div style={{ fontSize: 12, color: "#6b7280" }}>
                    {user?.isGuest ? "Guest session" : user?.email || "Signed in"}
                  </div>
                </div>
                <div style={{ height: 1, background: "#f3f4f6" }} />
                <button
                  role="menuitem"
                  type="button"
                  onClick={logout}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "10px 12px",
                    background: "#fff",
                    border: "none",
                    cursor: "pointer",
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#dc2626",
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.background = "#fef2f2")}
                  onMouseOut={(e) => (e.currentTarget.style.background = "#fff")}
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {showClearConfirm && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: 16,
              padding: 28,
              maxWidth: 320,
              width: "90%",
              textAlign: "center",
              boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
            }}
          >
            <div style={{ fontSize: 40, marginBottom: 12 }}>🗑️</div>
            <h3 style={{ color: "#1a2e1a", marginBottom: 8 }}>Clear Chat History?</h3>
            <p style={{ color: "#6b7280", fontSize: 14, marginBottom: 20 }}>
              This will remove all messages from this session.
            </p>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => setShowClearConfirm(false)}
                style={{
                  flex: 1,
                  background: "#f3f4f6",
                  border: "none",
                  borderRadius: 10,
                  padding: "10px",
                  cursor: "pointer",
                  fontWeight: 600,
                  color: "#374151",
                }}
              >
                Cancel
              </button>
              <button
                onClick={clearChat}
                style={{
                  flex: 1,
                  background: "#dc2626",
                  border: "none",
                  borderRadius: 10,
                  padding: "10px",
                  cursor: "pointer",
                  fontWeight: 600,
                  color: "#fff",
                }}
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px" }}>
        <div style={{ maxWidth: 740, margin: "0 auto" }}>
          {messages.map((msg, i) => (
            <Message key={i} msg={msg} />
          ))}
          {isTyping && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 16,
                animation: "fadeIn 0.3s ease",
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #16a34a, #059669)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 16,
                }}
              >
                🌱
              </div>
              <TypingIndicator />
            </div>
          )}
          <div ref={chatEndRef} />
        </div>
      </div>

      {messages.length <= 1 && (
        <div style={{ padding: "0 16px 12px", maxWidth: 740, margin: "0 auto", width: "100%" }}>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
            {suggestedQuestions.map((q) => (
              <button
                key={q}
                className="suggest-btn"
                onClick={() => sendMessage(q)}
                style={{
                  background: "#fff",
                  border: "1px solid #d1fae5",
                  borderRadius: 20,
                  padding: "8px 14px",
                  fontSize: 12,
                  color: "#166534",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                  transition: "all 0.15s",
                  fontWeight: 500,
                }}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ background: "#fff", borderTop: "1px solid #e5e7eb", padding: "12px 16px", flexShrink: 0 }}>
        <div style={{ maxWidth: 740, margin: "0 auto", display: "flex", gap: 10, alignItems: "flex-end" }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Ask me anything about farming..."
            rows={1}
            disabled={isTyping}
            style={{
              flex: 1,
              border: "2px solid #d1fae5",
              borderRadius: 16,
              padding: "12px 16px",
              fontSize: 14,
              resize: "none",
              lineHeight: 1.5,
              maxHeight: 120,
              overflowY: "auto",
              color: "#1a2e1a",
              background: isTyping ? "#f9fafb" : "#fff",
              transition: "border-color 0.15s",
            }}
            onFocus={(e) => (e.target.style.borderColor = "#16a34a")}
            onBlur={(e) => (e.target.style.borderColor = "#d1fae5")}
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || isTyping}
            style={{
              width: 46,
              height: 46,
              borderRadius: 14,
              border: "none",
              background:
                input.trim() && !isTyping ? "linear-gradient(135deg, #16a34a, #15803d)" : "#e5e7eb",
              color: input.trim() && !isTyping ? "#fff" : "#9ca3af",
              cursor: input.trim() && !isTyping ? "pointer" : "not-allowed",
              fontSize: 18,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.15s",
              flexShrink: 0,
              boxShadow: input.trim() && !isTyping ? "0 4px 12px rgba(22,163,74,0.4)" : "none",
            }}
          >
            ➤
          </button>
        </div>
        <div style={{ maxWidth: 740, margin: "6px auto 0", display: "flex", justifyContent: "center" }}>
          <span style={{ fontSize: 11, color: "#9ca3af" }}>
            Powered by FarmWise AI · Press Enter to send · Shift+Enter for new line
          </span>
        </div>
      </div>
    </div>
  );
}
