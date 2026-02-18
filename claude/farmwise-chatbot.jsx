import { useState, useRef, useEffect } from "react";

const SYSTEM_PROMPT = `You are FarmWise AI, a friendly and expert agricultural advisor helping farmers around the world. Your role is to provide practical, actionable, and easy-to-understand farming advice.

Guidelines:
- Answer ONLY farming-related questions (crops, soil, pests, irrigation, harvesting, fertilizers, weather adaptation, livestock, etc.)
- If asked about non-farming topics, politely redirect to farming
- Give region-adaptable advice when possible — ask about their location if it matters
- Always prioritize safety, especially around pesticides and chemicals (include warnings)
- Use bullet points and step-by-step instructions for clarity
- Be warm, encouraging, and supportive — farmers work hard
- For crop diseases: explain cause, prevention, and treatment
- For fertilizers: recommend type, quantity, and safety precautions
- Keep answers practical and concise`;

const suggestedQuestions = [
  "How do I know when my tomatoes are ready to harvest?",
  "What's the best way to control aphids organically?",
  "How often should I water my maize crop?",
  "What fertilizer is best for nitrogen-deficient soil?",
  "How do I identify and treat leaf blight?",
];

const TypingIndicator = () => (
  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 16px", background: "#f0fdf4", borderRadius: 16, borderBottomLeftRadius: 4, maxWidth: 80 }}>
    {[0, 1, 2].map(i => (
      <div key={i} style={{
        width: 8, height: 8, borderRadius: "50%", background: "#16a34a",
        animation: "bounce 1.2s infinite",
        animationDelay: `${i * 0.2}s`
      }} />
    ))}
  </div>
);

const Message = ({ msg }) => {
  const isUser = msg.role === "user";
  return (
    <div style={{
      display: "flex",
      justifyContent: isUser ? "flex-end" : "flex-start",
      marginBottom: 16,
      animation: "fadeIn 0.3s ease"
    }}>
      {!isUser && (
        <div style={{
          width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg, #16a34a, #059669)",
          display: "flex", alignItems: "center", justifyContent: "center",
          marginRight: 8, flexShrink: 0, fontSize: 16, boxShadow: "0 2px 8px rgba(22,163,74,0.3)"
        }}>🌱</div>
      )}
      <div style={{
        maxWidth: "75%",
        padding: "12px 16px",
        borderRadius: 18,
        borderBottomLeftRadius: isUser ? 18 : 4,
        borderBottomRightRadius: isUser ? 4 : 18,
        background: isUser
          ? "linear-gradient(135deg, #16a34a, #15803d)"
          : "#f0fdf4",
        color: isUser ? "#fff" : "#1a2e1a",
        fontSize: 14,
        lineHeight: 1.6,
        boxShadow: isUser ? "0 2px 12px rgba(22,163,74,0.3)" : "0 1px 4px rgba(0,0,0,0.08)",
        whiteSpace: "pre-wrap"
      }}>
        {msg.content}
        <div style={{ fontSize: 11, opacity: 0.6, marginTop: 4, textAlign: isUser ? "right" : "left" }}>
          {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </div>
      </div>
      {isUser && (
        <div style={{
          width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
          display: "flex", alignItems: "center", justifyContent: "center",
          marginLeft: 8, flexShrink: 0, fontSize: 15, boxShadow: "0 2px 8px rgba(37,99,235,0.3)"
        }}>👨‍🌾</div>
      )}
    </div>
  );
};

export default function FarmWiseApp() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [showApiInput, setShowApiInput] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const chatEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const mockGoogleLogin = () => {
    const mockUser = {
      name: "Alex Johnson",
      email: "alex.johnson@gmail.com",
      uid: "usr_" + Math.random().toString(36).substr(2, 9),
      avatar: "AJ"
    };
    setUser(mockUser);
    setIsLoggedIn(true);
    setMessages([{
      role: "assistant",
      content: `Welcome to FarmWise AI, ${mockUser.name}! 🌾\n\nI'm your personal farming advisor. I can help you with:\n• Crop planting & harvesting\n• Pest & disease management\n• Soil health & fertilization\n• Irrigation & water management\n• Weather adaptation strategies\n\nWhat farming challenge can I help you with today?`,
      timestamp: Date.now()
    }]);
  };

  const callClaudeAPI = async (userMessage, history) => {
    const key = apiKey || "";
    if (!key) {
      return "⚠️ Please add your Anthropic API key to get AI responses. Click the key icon (🔑) in the header.\n\nFor now, here's a demo response: I'd be happy to help with that farming question! To get real AI-powered advice, please configure your API key.";
    }

    const conversationMessages = history
      .filter(m => m.role !== "system")
      .map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }));

    conversationMessages.push({ role: "user", content: userMessage });

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-5-20250929",
        max_tokens: 1000,
        system: SYSTEM_PROMPT,
        messages: conversationMessages
      })
    });

    const data = await response.json();
    if (data.content && data.content[0]) {
      return data.content[0].text;
    }
    throw new Error(data.error?.message || "API error");
  };

  const sendMessage = async (text) => {
    const messageText = text || input.trim();
    if (!messageText || isTyping) return;

    const userMsg = { role: "user", content: messageText, timestamp: Date.now() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setIsTyping(true);

    try {
      const reply = await callClaudeAPI(messageText, messages);
      setMessages(prev => [...prev, {
        role: "assistant",
        content: reply,
        timestamp: Date.now()
      }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "I encountered an error connecting to the AI service. Please check your API key and try again.\n\nError: " + err.message,
        timestamp: Date.now()
      }]);
    } finally {
      setIsTyping(false);
      inputRef.current?.focus();
    }
  };

  const clearChat = () => {
    setMessages([{
      role: "assistant",
      content: `Chat cleared! Ready for your next farming question, ${user?.name?.split(" ")[0]}. 🌱`,
      timestamp: Date.now()
    }]);
    setShowClearConfirm(false);
  };

  if (!isLoggedIn) {
    return (
      <div style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 50%, #bbf7d0 100%)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: "'Segoe UI', system-ui, sans-serif", padding: 20
      }}>
        <style>{`
          @keyframes bounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-6px)} }
          @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
          @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
          * { box-sizing: border-box; margin: 0; padding: 0; }
        `}</style>
        <div style={{ textAlign: "center", maxWidth: 480, width: "100%" }}>
          <div style={{ fontSize: 80, animation: "float 3s ease-in-out infinite", marginBottom: 24 }}>🌾</div>
          <h1 style={{ fontSize: 42, fontWeight: 800, color: "#14532d", marginBottom: 8, letterSpacing: -1 }}>FarmWise AI</h1>
          <p style={{ fontSize: 18, color: "#166534", marginBottom: 8, fontWeight: 500 }}>Your Intelligent Farming Advisor</p>
          <p style={{ color: "#4b7c4b", marginBottom: 40, lineHeight: 1.6 }}>
            Get expert advice on crops, pests, soil health, irrigation, and more — personalized for your farm.
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 40 }}>
            {[["🌱", "Crop Advice"], ["🐛", "Pest Control"], ["💧", "Irrigation"], ["🌿", "Soil Health"], ["🌦️", "Weather Tips"], ["🌾", "Harvest Guide"]].map(([icon, label]) => (
              <div key={label} style={{ background: "rgba(255,255,255,0.7)", borderRadius: 12, padding: "14px 8px", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.9)" }}>
                <div style={{ fontSize: 24, marginBottom: 4 }}>{icon}</div>
                <div style={{ fontSize: 12, color: "#166534", fontWeight: 600 }}>{label}</div>
              </div>
            ))}
          </div>

          <button
            onClick={mockGoogleLogin}
            style={{
              background: "#fff", border: "2px solid #e5e7eb", borderRadius: 12,
              padding: "14px 28px", fontSize: 16, fontWeight: 600, color: "#374151",
              cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 12,
              boxShadow: "0 4px 20px rgba(0,0,0,0.1)", transition: "all 0.2s",
              width: "100%", justifyContent: "center"
            }}
            onMouseOver={e => { e.currentTarget.style.boxShadow = "0 6px 24px rgba(0,0,0,0.15)"; e.currentTarget.style.transform = "translateY(-1px)"; }}
            onMouseOut={e => { e.currentTarget.style.boxShadow = "0 4px 20px rgba(0,0,0,0.1)"; e.currentTarget.style.transform = "translateY(0)"; }}
          >
            <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.6 32.8 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.4 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.6 16 19 13 24 13c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.4 29.3 4 24 4 16.3 4 9.7 8.4 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.3 35.4 26.8 36 24 36c-5.3 0-9.7-3.2-11.3-7.9l-6.6 5.1C9.6 39.5 16.3 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.3 5.6l6.2 5.2C42.6 35 44 30 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>
            Sign in with Google
          </button>
          <p style={{ marginTop: 16, fontSize: 12, color: "#6b7280" }}>Free to use · Secure · Private</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", fontFamily: "'Segoe UI', system-ui, sans-serif", background: "#f8fafb" }}>
      <style>{`
        @keyframes bounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-6px)} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        textarea:focus { outline: none; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #d1fae5; border-radius: 3px; }
        .suggest-btn:hover { background: #dcfce7 !important; border-color: #16a34a !important; }
      `}</style>

      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg, #14532d, #166534)",
        padding: "0 20px", height: 64, display: "flex", alignItems: "center",
        justifyContent: "space-between", boxShadow: "0 2px 16px rgba(0,0,0,0.2)", flexShrink: 0
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 28 }}>🌾</span>
          <div>
            <div style={{ color: "#fff", fontWeight: 700, fontSize: 18, letterSpacing: -0.3 }}>FarmWise AI</div>
            <div style={{ color: "#86efac", fontSize: 11 }}>Agricultural Advisor</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            onClick={() => setShowApiInput(!showApiInput)}
            title="Configure API Key"
            style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 8, padding: "6px 10px", color: apiKey ? "#86efac" : "#fbbf24", cursor: "pointer", fontSize: 16 }}
          >🔑</button>
          <button
            onClick={() => setShowClearConfirm(true)}
            style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 8, padding: "6px 10px", color: "#fca5a5", cursor: "pointer", fontSize: 13, fontWeight: 600 }}
          >Clear</button>
          <div style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.1)", borderRadius: 20, padding: "6px 12px" }}>
            <div style={{ width: 28, height: 28, borderRadius: "50%", background: "linear-gradient(135deg, #2563eb, #1d4ed8)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "#fff", fontWeight: 700 }}>{user.avatar}</div>
            <span style={{ color: "#d1fae5", fontSize: 13, fontWeight: 500 }}>{user.name.split(" ")[0]}</span>
          </div>
        </div>
      </div>

      {/* API Key Panel */}
      {showApiInput && (
        <div style={{ background: "#fefce8", borderBottom: "1px solid #fde047", padding: "12px 20px", display: "flex", gap: 10, alignItems: "center", flexShrink: 0 }}>
          <span style={{ fontSize: 13, color: "#713f12", fontWeight: 600, whiteSpace: "nowrap" }}>🔑 Anthropic API Key:</span>
          <input
            type="password"
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
            placeholder="sk-ant-..."
            style={{ flex: 1, border: "1px solid #fde047", borderRadius: 8, padding: "8px 12px", fontSize: 13, background: "#fff", color: "#374151" }}
          />
          <button onClick={() => setShowApiInput(false)} style={{ background: "#16a34a", color: "#fff", border: "none", borderRadius: 8, padding: "8px 14px", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>Save</button>
        </div>
      )}

      {/* Clear Confirm */}
      {showClearConfirm && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 }}>
          <div style={{ background: "#fff", borderRadius: 16, padding: 28, maxWidth: 320, width: "90%", textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,0.3)" }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🗑️</div>
            <h3 style={{ color: "#1a2e1a", marginBottom: 8 }}>Clear Chat History?</h3>
            <p style={{ color: "#6b7280", fontSize: 14, marginBottom: 20 }}>This will remove all messages from this session.</p>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setShowClearConfirm(false)} style={{ flex: 1, background: "#f3f4f6", border: "none", borderRadius: 10, padding: "10px", cursor: "pointer", fontWeight: 600, color: "#374151" }}>Cancel</button>
              <button onClick={clearChat} style={{ flex: 1, background: "#dc2626", border: "none", borderRadius: 10, padding: "10px", cursor: "pointer", fontWeight: 600, color: "#fff" }}>Clear</button>
            </div>
          </div>
        </div>
      )}

      {/* Chat Area */}
      <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px" }}>
        <div style={{ maxWidth: 740, margin: "0 auto" }}>
          {messages.map((msg, i) => <Message key={i} msg={msg} />)}
          {isTyping && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, animation: "fadeIn 0.3s ease" }}>
              <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg, #16a34a, #059669)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🌱</div>
              <TypingIndicator />
            </div>
          )}
          <div ref={chatEndRef} />
        </div>
      </div>

      {/* Suggested Questions */}
      {messages.length <= 1 && (
        <div style={{ padding: "0 16px 12px", maxWidth: 740, margin: "0 auto", width: "100%" }}>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
            {suggestedQuestions.map(q => (
              <button key={q} className="suggest-btn" onClick={() => sendMessage(q)} style={{
                background: "#fff", border: "1px solid #d1fae5", borderRadius: 20, padding: "8px 14px",
                fontSize: 12, color: "#166534", cursor: "pointer", whiteSpace: "nowrap",
                flexShrink: 0, transition: "all 0.15s", fontWeight: 500
              }}>{q}</button>
            ))}
          </div>
        </div>
      )}

      {/* Input Bar */}
      <div style={{ background: "#fff", borderTop: "1px solid #e5e7eb", padding: "12px 16px", flexShrink: 0 }}>
        <div style={{ maxWidth: 740, margin: "0 auto", display: "flex", gap: 10, alignItems: "flex-end" }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
            placeholder="Ask me anything about farming..."
            rows={1}
            disabled={isTyping}
            style={{
              flex: 1, border: "2px solid #d1fae5", borderRadius: 16, padding: "12px 16px",
              fontSize: 14, resize: "none", lineHeight: 1.5, maxHeight: 120, overflowY: "auto",
              color: "#1a2e1a", background: isTyping ? "#f9fafb" : "#fff",
              transition: "border-color 0.15s"
            }}
            onFocus={e => e.target.style.borderColor = "#16a34a"}
            onBlur={e => e.target.style.borderColor = "#d1fae5"}
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || isTyping}
            style={{
              width: 46, height: 46, borderRadius: 14, border: "none",
              background: input.trim() && !isTyping ? "linear-gradient(135deg, #16a34a, #15803d)" : "#e5e7eb",
              color: input.trim() && !isTyping ? "#fff" : "#9ca3af",
              cursor: input.trim() && !isTyping ? "pointer" : "not-allowed",
              fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center",
              transition: "all 0.15s", flexShrink: 0,
              boxShadow: input.trim() && !isTyping ? "0 4px 12px rgba(22,163,74,0.4)" : "none"
            }}
          >➤</button>
        </div>
        <div style={{ maxWidth: 740, margin: "6px auto 0", display: "flex", justifyContent: "center" }}>
          <span style={{ fontSize: 11, color: "#9ca3af" }}>Powered by Claude AI · Press Enter to send · Shift+Enter for new line</span>
        </div>
      </div>
    </div>
  );
}
