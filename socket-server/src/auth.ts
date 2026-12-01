
import { createHmac, timingSafeEqual } from "crypto";
import { Socket } from "socket.io";

interface SocketTokenPayload {
  sub: string;
  exp: number;
}

export async function authenticateSocket(socket: Socket) {
  try {
    const secret = process.env.SOCKET_AUTH_SECRET;
    if (!secret) {
      throw new Error("SOCKET_AUTH_SECRET is missing");
    }

    const token = socket.handshake.auth?.token;

    if (typeof token !== "string") return null;

    const parts = token.split(".");
    if (parts.length !== 2) return null;

    const [payloadPart, signature] = parts;

    const expectedSignature = createHmac("sha256", secret)
      .update(payloadPart)
      .digest();

    const receivedSignature = Buffer.from(signature, "base64url");

    if (
      receivedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(receivedSignature, expectedSignature)
    ) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(payloadPart, "base64url").toString("utf8")
    ) as SocketTokenPayload;

    if (
      typeof payload.sub !== "string" ||
      !payload.sub ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return payload.sub;
  } catch (error) {
    console.error("Socket authentication error:", error);
    return null;
  }
}
