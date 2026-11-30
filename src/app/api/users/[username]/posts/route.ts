
import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

interface Props {
  params: Promise<{ username: string }>;
}

export async function GET(request: NextRequest, { params }: Props) {
  try {
    const { username } = await params;
    const { searchParams } = new URL(request.url);

    const limitParam = searchParams.get("limit");
    const cursorCreatedAt = searchParams.get("cursorCreatedAt");
    const cursorId = searchParams.get("cursorId");

    const limit = limitParam ? Number(limitParam) : 10;

    if (!username || username.length > 30) {
      return NextResponse.json(
        { error: "Invalid username" },
        { status: 400 }
      );
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return NextResponse.json(
        { error: "Invalid limit" },
        { status: 400 }
      );
    }

    if (
      (cursorCreatedAt && !cursorId) ||
      (!cursorCreatedAt && cursorId)
    ) {
      return NextResponse.json(
        { error: "Invalid cursor" },
        { status: 400 }
      );
    }

    if (cursorId && !/^[1-9]\d*$/.test(cursorId)) {
      return NextResponse.json(
        { error: "Invalid cursor ID" },
        { status: 400 }
      );
    }

    if (
      cursorCreatedAt &&
      !Number.isFinite(Date.parse(cursorCreatedAt))
    ) {
      return NextResponse.json(
        { error: "Invalid cursor timestamp" },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `SELECT
        posts.id,
        posts.user_id,
        posts.caption,
        posts.content_type,
        posts.image_type,
        posts.image_size,
        posts.video_url,
        posts.thumbnail_url,
        posts.video_type,
        posts.video_size,
        posts.duration_seconds,
        posts.views_count,
        posts.created_at,

        users.username,
        users.profile_picture,
        users.profile_picture_type

      FROM posts
      JOIN users ON posts.user_id = users.id

      WHERE LOWER(users.username) = LOWER($1)
      AND (
        $2::timestamptz IS NULL OR
        (posts.created_at, posts.id) < ($2::timestamptz, $3::bigint)
      )

      ORDER BY posts.created_at DESC, posts.id DESC
      LIMIT $4`,
      [username, cursorCreatedAt, cursorId, limit + 1]
    );

    const hasMore = result.rows.length > limit;

    const posts = result.rows.slice(0, limit).map((post) => ({
      ...post,
      profile_picture: post.profile_picture
        ? `data:${post.profile_picture_type};base64,${post.profile_picture.toString("base64")}`
        : null,
    }));

    const lastPost = posts[posts.length - 1];

    const nextCursor =
      hasMore && lastPost
        ? {
            createdAt: lastPost.created_at,
            id: String(lastPost.id),
          }
        : null;

    return NextResponse.json({
      success: true,
      posts,
      nextCursor,
      hasMore,
    });
  } catch (error) {
    console.error("Fetch user posts error:", error);

    return NextResponse.json(
      { error: "Failed to fetch user posts" },
      { status: 500 }
    );
  }
}
