import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { generateOTP, hashOTP } from "@/lib/otp";
import { sendVerificationEmail } from "@/lib/email";

const COOLDOWN_SECONDS = 60;

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();
    if (typeof email !== "string") {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    const normalizedEmail = email.trim().toLowerCase();

    // Same response whether or not the account exists (no user enumeration)
    const ok = NextResponse.json({ success: true, message: "If the account exists, a new code was sent." });

    const res = await pool.query(
      `SELECT u.id, u.is_verified, v.last_sent_at
       FROM users u LEFT JOIN email_verifications v ON v.user_id = u.id
       WHERE u.email = $1`,
      [normalizedEmail]
    );
    const row = res.rows[0];
    if (!row || row.is_verified) return ok;

    if (
      row.last_sent_at &&
      Date.now() - new Date(row.last_sent_at).getTime() < COOLDOWN_SECONDS * 1000
    ) {
      return NextResponse.json(
        { error: `Please wait ${COOLDOWN_SECONDS} seconds before requesting another code.` },
        { status: 429 }
      );
    }

    const otp = generateOTP();
    await pool.query(
      `INSERT INTO email_verifications (user_id, otp_hash, expires_at, attempts, last_sent_at)
       VALUES ($1, $2, NOW() + INTERVAL '10 minutes', 0, NOW())
       ON CONFLICT (user_id) DO UPDATE
       SET otp_hash = EXCLUDED.otp_hash, expires_at = EXCLUDED.expires_at,
           attempts = 0, last_sent_at = NOW()`,
      [row.id, hashOTP(otp)]
    );

    await sendVerificationEmail(normalizedEmail, otp);
    return ok;
  } catch (error) {
    console.error("Resend OTP error:", error);
    return NextResponse.json({ error: "Could not resend code" }, { status: 500 });
  }
}
