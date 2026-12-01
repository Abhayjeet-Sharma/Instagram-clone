"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import GoogleButton from "../components/GoogleButton";
import Image from "next/image";

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Registration failed");

      router.push(`/verify-email?email=${encodeURIComponent(data.email)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md border border-pink-600 rounded-xl p-8 shadow-sm bg-gradient-to-br from-pink-600 via-purple-600 to-purple-400">
              <div className="flex justify-center"><Image
                      src="/lumaNeon2.png"
                      alt="Luma"
                      width={140}
                      height={50}
                      priority
                      className="animate-pulse object-contain"
                    /></div>
        <p className="text-white text-center mb-8">Create your account</p>

        <GoogleButton label="Sign up with Google" />

        <div className="flex items-center gap-3 my-6 text-gray-400 text-sm">
          <div className="flex-1 border-t" /> or <div className="flex-1 border-t" />
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <input type="text" placeholder="Username" value={username}
            onChange={(e) => setUsername(e.target.value)}
            minLength={3} maxLength={30} pattern="[A-Za-z0-9._]+" required
            className="w-full border rounded-lg p-3" />
          <input type="email" placeholder="Email" value={email}
            onChange={(e) => setEmail(e.target.value)} required
            className="w-full border rounded-lg p-3" />
          <input type="password" placeholder="Password (8+ characters)" value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8} maxLength={72} required
            className="w-full border rounded-lg p-3" />

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button type="submit" disabled={loading}
            className="w-full bg-blue-600 text-white rounded-lg p-3 disabled:opacity-50">
            {loading ? "Creating account..." : "Register"}
          </button>
        </form>

        <p className="text-center text-sm mt-6">
          Already have an account?{" "}
          <Link href="/login" className="text-blue-600 hover:underline">Log in</Link>
        </p>
      </div>
    </main>
  );
}
