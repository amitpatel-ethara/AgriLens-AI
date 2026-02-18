import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:8000",
});

export const sendMessage = async (message: string, token: string) => {
  const res = await API.post(
    "/chat/message",
    { message },
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return res.data as { response: string };
};

export const resetChat = async (token: string) => {
  await API.delete("/chat/reset", {
    headers: { Authorization: `Bearer ${token}` },
  });
};
