import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { hashOTP } from "@/lib/otp";
import { createSession, SESSION_COOKIE_NAME } from "@/lib/session";

const MAX_ATTEMPTS = 5;

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export async function POST(request: NextRequest) {
  try {
    const { email, otp } = await request.json();

    if (typeof email !== "string" || typeof otp !== "string" || !/^\d{6}$/.test(otp)) {
      return NextResponse.json({ error: "Enter the 6-digit code" }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const bad = (msg: string, status = 400) =>
      NextResponse.json({ error: msg }, { status });

    const found = await pool.query(
      `SELECT u.id, u.username, u.email, u.is_verified,
              v.otp_hash, v.attempts, (v.expires_at < NOW()) AS expired
       FROM users u
       LEFT JOIN email_verifications v ON v.user_id = u.id
       WHERE u.email = $1`,
      [normalizedEmail]
    );
    const row = found.rows[0];

    if (!row) return bad("Invalid or expired code");
    if (row.is_verified) return bad("Email already verified. Please log in.");
    if (!row.otp_hash || row.expired) return bad("Code expired. Request a new one.");
    if (row.attempts >= MAX_ATTEMPTS) return bad("Too many attempts. Request a new code.", 429);

    if (!safeEqual(hashOTP(otp), row.otp_hash)) {
      await pool.query(
        `UPDATE email_verifications SET attempts = attempts + 1 WHERE user_id = $1`,
        [row.id]
      );
      return bad("Invalid or expired code");
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(`UPDATE users SET is_verified = TRUE WHERE id = $1`, [row.id]);
      await client.query(`DELETE FROM email_verifications WHERE user_id = $1`, [row.id]);
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }

    // Log them in right after verifying
    const { token, expiresAt } = await createSession(row.id);
    const response = NextResponse.json({
      success: true,
      user: { id: row.id, username: row.username, email: row.email },
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: expiresAt,
      path: "/",
    });
    return response;
  } catch (error) {
    console.error("Verify email error:", error);
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
