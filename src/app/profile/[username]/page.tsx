
import Link from "next/link";
import { notFound } from "next/navigation";
import Image from "next/image";
import { headers } from "next/headers";

export const instant = false;

interface Props {
  params: Promise<{ username: string }>;
}

interface UserProfile {
  id: string;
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

  // Get the deployed application URL from the incoming request
  const headersList = await headers();
  const host =
    headersList.get("x-forwarded-host") ??
    headersList.get("host");

  const protocol =
    headersList.get("x-forwarded-proto") ?? "https";

  if (!host) {
    throw new Error("Unable to determine application URL");
  }

  const baseUrl = `${protocol}://${host}`;

  // Fetch user profile
  const profileResponse = await fetch(
    `${baseUrl}/api/users/${encodeURIComponent(username)}`,
    { cache: "no-store" }
  );

  if (profileResponse.status === 404) {
    notFound();
  }

  if (!profileResponse.ok) {
    throw new Error("Failed to fetch profile");
  }

  const profileText = await profileResponse.text();

console.log("PROFILE API RESPONSE:", profileResponse.status, profileText);

const profileData = JSON.parse(profileText);
  const profile: UserProfile = profileData.user;

  // Fetch user posts
  const postsResponse = await fetch(
    `${baseUrl}/api/users/${encodeURIComponent(username)}/posts?limit=50`,
    { cache: "no-store" }
  );

  if (!postsResponse.ok) {
    throw new Error("Failed to fetch profile posts");
  }

  const postsText = await postsResponse.text();

console.log("POSTS API RESPONSE:", postsResponse.status, postsText);

const postsData = JSON.parse(postsText);
  const posts: ProfilePost[] = postsData.posts;

  return (
    <main className="min-h-screen text-white">
      <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">

        {/* Profile Header */}
        <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6 shadow-[0_0_60px_rgba(139,92,246,0.05)] sm:p-10">

          {/* Ambient glow */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-purple-600/10 blur-[100px]" />
          <div className="pointer-events-none absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-pink-600/10 blur-[100px]" />

          <div className="relative flex flex-col items-center gap-8 sm:flex-row sm:items-start sm:gap-12">

            {/* Profile Picture */}
            <div className="relative flex shrink-0 justify-center">
              <div className="relative h-32 w-32 overflow-hidden rounded-full bg-gradient-to-br from-purple-500 via-fuchsia-500 to-pink-500 p-[3px] shadow-[0_0_35px_rgba(168,85,247,0.20)] sm:h-36 sm:w-36">
                <div className="relative h-full w-full overflow-hidden rounded-full bg-[#100c1a]">
                  {profile.profile_picture ? (
                    <Image
                      src={profile.profile_picture}
                      alt={`${profile.username}'s profile picture`}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-5xl font-semibold">
                      {profile.username[0].toUpperCase()}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* User Info */}
            <div className="min-w-0 flex-1 text-center sm:text-left">

              <div className="flex flex-col items-center gap-4 sm:flex-row sm:flex-wrap sm:items-center">

                <h1 className="break-all text-2xl font-light tracking-wide sm:text-3xl">
                  {profile.username}
                </h1>

                <Link
                  href="/edit-profile"
                  className="rounded-xl border border-white/10 bg-white/[0.06] px-5 py-2 text-sm font-medium text-white/80 transition hover:border-purple-400/30 hover:bg-purple-500/10 hover:text-white"
                >
                  Edit profile
                </Link>
              </div>

              {/* Post Count */}
              <div className="mt-7 flex justify-center sm:justify-start">
                <div className="rounded-xl border border-purple-400/10 bg-purple-500/[0.06] px-6 py-3">
                  <p className="text-2xl font-semibold text-white">
                    {posts.length}
                  </p>
                  <p className="mt-1 text-xs uppercase tracking-widest text-white/40">
                    Posts
                  </p>
                </div>
              </div>

              {/* Bio */}
              <div className="mt-6">
                <h2 className="font-semibold text-white/90">
                  {profile.display_name || profile.username}
                </h2>

                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-white/60">
                  {profile.bio || "No bio yet."}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Posts Section */}
        <section className="mt-12">

          <div className="mb-7 flex items-center gap-4">
            <div className="h-px flex-1 bg-white/[0.08]" />

            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.25em] text-white/50">
              <span className="h-1.5 w-1.5 rounded-full bg-fuchsia-400" />
              Posts
            </div>

            <div className="h-px flex-1 bg-white/[0.08]" />
          </div>

          {/* Post Grid */}
          {posts.length > 0 ? (
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              {posts.map((post) => (
                <Link
                  href={`/post/${post.id}`}
                  key={post.id}
                  className="group relative aspect-square overflow-hidden rounded-lg border border-white/[0.05] bg-white/[0.03] sm:rounded-xl"
                >
                  {post.content_type === "video" ? (
                    <>
                      <video
                        src={post.video_url ?? undefined}
                        poster={post.thumbnail_url ?? undefined}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        muted
                        playsInline
                        preload="metadata"
                      />

                      <div className="absolute right-3 top-3 rounded-lg border border-white/10 bg-black/40 p-2 backdrop-blur-md">
                        <svg
                          viewBox="0 0 24 24"
                          className="h-4 w-4 fill-white"
                        >
                          <path d="M8 5.14v13.72a.75.75 0 0 0 1.13.65l11-6.86a.75.75 0 0 0 0-1.28l-11-6.86A.75.75 0 0 0 8 5.14Z" />
                        </svg>
                      </div>
                    </>
                  ) : (
                    <img
                      src={`/api/posts/${post.id}/image`}
                      alt={post.caption || "Post"}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  )}

                  {/* Hover Overlay */}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/40">
                    <div className="max-w-[90%] translate-y-2 text-center text-sm font-medium text-white opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">
                      {post.caption && (
                        <p className="line-clamp-3">{post.caption}</p>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-20 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-purple-400/20 bg-purple-500/10">
                <svg
                  viewBox="0 0 24 24"
                  className="h-8 w-8 fill-none stroke-purple-300"
                  strokeWidth="1.5"
                >
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <path d="m21 15-5-5L5 21" />
                </svg>
              </div>

              <h3 className="mt-5 text-lg font-medium">
                No posts yet
              </h3>

              <p className="mt-2 max-w-sm text-sm text-white/40">
                Uploaded photos and videos will appear here.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
