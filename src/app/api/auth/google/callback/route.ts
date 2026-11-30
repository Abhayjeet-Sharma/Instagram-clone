import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { createSession, SESSION_COOKIE_NAME } from "@/lib/session";

const base = () => process.env.APP_URL!;

function fail(code: string) {
  const res = NextResponse.redirect(`${base()}/login?error=${code}`);
  res.cookies.delete({ name: "g_state", path: "/api/auth/google" });
  res.cookies.delete({ name: "g_verifier", path: "/api/auth/google" });
  return res;
}

function makeUsername(email: string) {
  const local = email.split("@")[0].replace(/[^A-Za-z0-9._]/g, "").slice(0, 20) || "user";
  const padded = local.length < 3 ? local + "user" : local;
  return `${padded}${crypto.randomInt(1000, 9999)}`;
}

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const code = sp.get("code");
    const state = sp.get("state");
    const savedState = request.cookies.get("g_state")?.value;
    const verifier = request.cookies.get("g_verifier")?.value;

    if (sp.get("error")) return fail("google_cancelled");
    if (!code || !state || !savedState || !verifier || state !== savedState) {
      return fail("google_failed");
    }

    // 1) code -> tokens
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${base()}/api/auth/google/callback`,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
    });
    if (!tokenRes.ok) return fail("google_failed");
    const { access_token } = await tokenRes.json();

    // 2) tokens -> profile (straight from Google over TLS)
    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!infoRes.ok) return fail("google_failed");
    const profile = await infoRes.json();

    if (!profile.sub || !profile.email || profile.email_verified !== true) {
      return fail("google_unverified");
    }
    const googleId: string = profile.sub;
    const email: string = String(profile.email).toLowerCase();

    // 3) find / link / create
    const client = await pool.connect();
    let userId: number | string;
    try {
      await client.query("BEGIN");

      let found = await client.query(`SELECT id FROM users WHERE google_id = $1`, [googleId]);

      if (found.rows.length === 0) {
        found = await client.query(`SELECT id FROM users WHERE email = $1`, [email]);

        if (found.rows.length > 0) {
          // Link Google to the existing account. If it was never verified, drop
          // its password so someone who pre-registered this email can't keep access.
          await client.query(
            `UPDATE users
             SET google_id = $1,
                 password_hash = CASE WHEN is_verified THEN password_hash ELSE NULL END,
                 is_verified = TRUE
             WHERE id = $2`,
            [googleId, found.rows[0].id]
          );
          await client.query(`DELETE FROM email_verifications WHERE user_id = $1`, [found.rows[0].id]);
        } else {
          for (let i = 0; i < 5; i++) {
            try {
              await client.query("SAVEPOINT ins");
              found = await client.query(
                `INSERT INTO users (username, email, password_hash, is_verified, google_id)
                 VALUES ($1, $2, NULL, TRUE, $3) RETURNING id`,
                [makeUsername(email), email, googleId]
              );
              break;
            } catch (e: any) {
              await client.query("ROLLBACK TO SAVEPOINT ins");
              if (e.code !== "23505" || i === 4) throw e; // retry on username clash
            }
          }
        }
      }
      userId = found.rows[0].id;
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }

    // 4) session
    const { token, expiresAt } = await createSession(userId as any);
    const res = NextResponse.redirect(`${base()}/`);
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: expiresAt,
      path: "/",
    });
    res.cookies.delete({ name: "g_state", path: "/api/auth/google" });
    res.cookies.delete({ name: "g_verifier", path: "/api/auth/google" });
    return res;
  } catch (error) {
    console.error("Google callback error:", error);
    return fail("google_failed");
  }
}
