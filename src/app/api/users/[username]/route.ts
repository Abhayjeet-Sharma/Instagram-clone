
import { NextResponse } from "next/server";
import pool from "@/lib/db";

interface Props {
  params: Promise<{ username: string }>;
}

export async function GET(
  request: Request,
  { params }: Props
) {
  try {
    const { username } = await params;

    if (!username || username.length > 30) {
      return NextResponse.json(
        { error: "Invalid username" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `SELECT
        id,
        username,
        display_name,
        bio,
        created_at,
        profile_picture,
        profile_picture_type
       FROM users
       WHERE LOWER(username) = LOWER($1)`,
      [username]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    const user = result.rows[0];

    const profilePicture = user.profile_picture
      ? `data:${user.profile_picture_type};base64,${user.profile_picture.toString("base64")}`
      : null;

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        display_name: user.display_name,
        bio: user.bio,
        created_at: user.created_at,
        profile_picture: profilePicture,
      },
    });

  } catch (error) {
    console.error("Fetch profile error:", error);

    return NextResponse.json(
      { error: "Failed to fetch profile" },
      { status: 500 }
    );
  }
}
