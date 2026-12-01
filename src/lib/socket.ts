

import { io } from "socket.io-client";

export const socket = io("https://lumadms.onrender.com", {
  autoConnect: false,
  transports: ["websocket"],

  auth: (callback) => {
    fetch("/api/socket-token", {
      credentials: "include",
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Could not authenticate socket");
        }

        return response.json();
      })
      .then(({ token }) => callback({ token }))
      .catch((error) => {
        console.error("Socket token error:", error);
        callback({});
      });
  },
});
