
import { createHmac } from "crypto";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const secret = process.env.SOCKET_AUTH_SECRET;

  if (!secret) {
    return Response.json(
      { error: "Socket authentication is not configured" },
      { status: 500 }
    );
  }

  const payload = {
    sub: user.id,
    exp: Math.floor(Date.now() / 1000) + 300,
  };

  const encodedPayload = Buffer
    .from(JSON.stringify(payload))
    .toString("base64url");

  const signature = createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");

  return Response.json({
    token: `${encodedPayload}.${signature}`,
  });
}
