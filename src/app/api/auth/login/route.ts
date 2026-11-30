import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcrypt";
import pool from "@/lib/db";
import { createSession, SESSION_COOKIE_NAME } from "@/lib/session";

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();

    if (typeof email !== "string" || typeof password !== "string") {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    const result = await pool.query(
      `SELECT id, username, email, password_hash, is_verified
       FROM users WHERE email = $1`,
      [normalizedEmail]
    );

    const user = result.rows[0];
    const invalid = NextResponse.json({ error: "Invalid email or password" }, { status: 401 });

    if (!user) return invalid;

    if (!user.password_hash) {
      return NextResponse.json(
        { error: "This account uses Google sign-in. Please continue with Google." },
        { status: 400 }
      );
    }

    if (!(await bcrypt.compare(password, user.password_hash))) return invalid;

    if (!user.is_verified) {
      return NextResponse.json(
        { error: "Please verify your email first.", needsVerification: true, email: user.email },
        { status: 403 }
      );
    }

    const { token, expiresAt } = await createSession(user.id);

    const response = NextResponse.json({
      success: true,
      message: "Login successful",
      user: { id: user.id, username: user.username, email: user.email },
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
    console.error("Login error:", error);
    return NextResponse.json({ error: "Something went wrong during login" }, { status: 500 });
  }
}
