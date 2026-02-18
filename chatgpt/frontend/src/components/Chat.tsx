import { useState } from "react";
import { sendMessage } from "../api";

interface Props {
  token: string;
}

export default function Chat({ token }: Props) {
  const [messages, setMessages] = useState<string[]>([]);
  const [input, setInput] = useState("");

  const handleSend = async () => {
    const reply = await sendMessage(input, token);
    setMessages([...messages, `You: ${input}`, `AI: ${reply}`]);
    setInput("");
  };

  return (
    <div>
      <div>
        {messages.map((msg, i) => (
          <p key={i}>{msg}</p>
        ))}
      </div>
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
      />
      <button onClick={handleSend}>Send</button>
    </div>
  );
}
