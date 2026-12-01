import { io } from "socket.io-client";

export const socket = io("https://lumadms.onrender.com/", {
  autoConnect: false,
  withCredentials: true,
  transports: ["websocket"],
});