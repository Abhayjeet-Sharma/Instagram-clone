"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function VerifyForm() {
  const router = useRouter();
  const email = useSearchParams().get("email") ?? "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function handleVerify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError("");
    setInfo("");
    const res = await fetch("/api/auth/resend-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error || "Could not resend code");
    else setInfo("A new code has been sent.");
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md border rounded-xl p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-center mb-2">Verify your email</h1>
        <p className="text-gray-500 text-center mb-8 text-sm">
          We sent a 6-digit code to <b>{email}</b>. It expires in 10 minutes.
        </p>

        <form onSubmit={handleVerify} className="space-y-4">
          <input
            inputMode="numeric" autoComplete="one-time-code"
            maxLength={6} placeholder="123456" value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            required
            className="w-full border rounded-lg p-3 text-center tracking-[0.5em] text-xl"
          />

          {error && <p className="text-red-500 text-sm">{error}</p>}
          {info && <p className="text-green-600 text-sm">{info}</p>}

          <button type="submit" disabled={loading || otp.length !== 6}
            className="w-full bg-blue-600 text-white rounded-lg p-3 disabled:opacity-50">
            {loading ? "Verifying..." : "Verify"}
          </button>
        </form>

        <button onClick={handleResend}
          className="block mx-auto mt-6 text-sm text-blue-600 hover:underline">
          Resend code
        </button>
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyForm />
    </Suspense>
  );
}
