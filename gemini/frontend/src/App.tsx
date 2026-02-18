// frontend/src/App.tsx
import React, { useState } from 'react';
import axios from 'axios';

interface Message {
  role: 'user' | 'model';
  parts: string[];
}

const App: React.FC = () => {
  const [input, setInput] = useState('');
  const [chatHistory, setChatHistory] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMsg: Message = { role: 'user', parts: [input] };
    setChatHistory(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      const response = await axios.post('http://localhost:8000/chat', {
        user_id: "demo-farmer-123",
        message: input,
        history: chatHistory
      });

      const aiMsg: Message = { role: 'model', parts: [response.data.answer] };
      setChatHistory(prev => [...prev, aiMsg]);
      setInput('');
    } catch (error) {
        console.error("Error fetching advice:", error);
    } finally {
        setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '600px', margin: 'auto', padding: '20px' }}>
      <h1>🚜 AgriLens-AI</h1>
      <div className="chat-window" style={{ height: '400px', overflowY: 'auto', border: '1px solid #ccc', padding: '10px' }}>
        {chatHistory.map((msg, i) => (
          <div key={i} style={{ textAlign: msg.role === 'user' ? 'right' : 'left' }}>
            <p><strong>{msg.role === 'user' ? 'You' : 'Expert'}:</strong> {msg.parts[0]}</p>
          </div>
        ))}
        {loading && <p>Thinking...</p>}
      </div>
      <input 
        value={input} 
        onChange={(e) => setInput(e.target.value)} 
        placeholder="Ask about your crops..." 
        style={{ width: '80%', padding: '10px' }}
      />
      <button onClick={sendMessage} style={{ padding: '10px' }}>Send</button>
    </div>
  );
};

export default App;