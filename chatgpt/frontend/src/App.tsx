import { useState } from "react";
import Chat from "./components/Chat";

declare global {
  interface Window {
    google: any;
  }
}

function App() {
  const [token, setToken] = useState<string | null>(null);

  const handleLogin = () => {
    window.google.accounts.id.initialize({
      client_id: "YOUR_GOOGLE_CLIENT_ID",
      callback: (response: any) => {
        setToken(response.credential);
      },
    });

    window.google.accounts.id.prompt();
  };

  if (!token) {
    return <button onClick={handleLogin}>Login with Google</button>;
  }

  return <Chat token={token} />;
}

export default App;
