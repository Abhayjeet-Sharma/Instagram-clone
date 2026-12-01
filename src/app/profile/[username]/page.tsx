import Link from "next/link";
import { notFound } from "next/navigation";
import Image from "next/image";
import pool from "@/lib/db";


interface Props {
  params: Promise<{ username: string }>;
}

interface UserProfile {
  id: number;
  username: string;
  display_name: string | null;
  bio: string | null;
  created_at: string;
  profile_picture: string | null;
}

interface ProfilePost {
  id: number;
  content_type: "image" | "video";
  video_url: string | null;
  thumbnail_url: string | null;
  caption: string | null;
  created_at: string;
}

export default async function ProfilePage({ params }: Props) {
  const { username } = await params;

  // Fetch user directly from PostgreSQL
  const userResult = await pool.query(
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

  if (userResult.rows.length === 0) {
    notFound();
  }

  const user = userResult.rows[0];

  const profile: UserProfile = {
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    bio: user.bio,
    created_at: user.created_at,
    profile_picture: user.profile_picture
      ? `data:${user.profile_picture_type};base64,${user.profile_picture.toString("base64")}`
      : null,
  };

  // Fetch profile posts directly from PostgreSQL
  const postsResult = await pool.query(
    `SELECT
      id,
      content_type,
      video_url,
      thumbnail_url,
      caption,
      created_at
    FROM posts
    WHERE user_id = $1
    ORDER BY created_at DESC, id DESC
    LIMIT 50`,
    [profile.id]
  );

  const posts: ProfilePost[] = postsResult.rows;

  return (
    <div className="min-h-screen px-4 py-10">
      <div className="mx-auto max-w-4xl">

        {/* Profile Header */}
        <div className="flex flex-col sm:flex-row items-center gap-8 border-b border-white/10 pb-10">

          {/* Profile Picture */}
          <div className="relative h-32 w-32 shrink-0 overflow-hidden rounded-full bg-white/10">
            {profile.profile_picture ? (
              <img
                src={profile.profile_picture}
                alt={`${profile.username}'s profile`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-4xl text-white/50">
                {profile.username[0]?.toUpperCase()}
              </div>
            )}
          </div>

          {/* Profile Information */}
          <div className="flex-1 text-center sm:text-left">

            <div className="flex flex-col sm:flex-row items-center gap-4 mb-4">
              <h1 className="text-2xl font-semibold">
                {profile.username}
              </h1>

              <Link
                href="/edit-profile"
                className="rounded-lg border border-white/20 px-4 py-2 text-sm hover:bg-white/10 transition"
              >
                Edit profile
              </Link>
            </div>

            <div className="flex justify-center sm:justify-start gap-8 mb-4">
              <p>
                <span className="font-semibold">{posts.length}</span>{" "}
                posts
              </p>
            </div>

            {profile.display_name && (
              <p className="font-semibold mb-1">
                {profile.display_name}
              </p>
            )}

            {profile.bio && (
              <p className="whitespace-pre-wrap text-white/80">
                {profile.bio}
              </p>
            )}
          </div>
        </div>

        {/* Posts */}
        <div className="mt-8">
          {posts.length === 0 ? (
            <div className="py-20 text-center text-white/50">
              No posts yet.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              {posts.map((post) => (
                <Link
                  key={post.id}
                  href={`/post/${post.id}`}
                  className="group relative aspect-square overflow-hidden rounded-lg bg-white/5"
                >
                  {post.content_type === "video" ? (
                    post.thumbnail_url ? (
                      <Image
                        src={post.thumbnail_url}
                        alt={post.caption || "Reel"}
                        fill
                        unoptimized
                        className="object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <video
                        src={post.video_url ?? undefined}
                        className="h-full w-full object-cover"
                        muted
                        playsInline
                      />
                    )
                  ) : (
                    <Image
                      src={`/api/posts/${post.id}/image`}
                      alt={post.caption || "Post"}
                      fill
                      unoptimized
                      className="object-cover transition duration-300 group-hover:scale-105"
                    />
                  )}

                  {/* Video indicator */}
                  {post.content_type === "video" && (
                    <div className="absolute top-2 right-2 text-white drop-shadow-lg">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        className="h-5 w-5"
                      >
                        <path d="M4.5 4.5A2.25 2.25 0 0 1 6.75 2.25h10.5A2.25 2.25 0 0 1 19.5 4.5v15a2.25 2.25 0 0 1-2.25 2.25H6.75A2.25 2.25 0 0 1 4.5 19.5v-15ZM9 8.25v7.5L15 12l-6-3.75Z" />
                      </svg>
                    </div>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}