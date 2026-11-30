
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import {
  TbArrowLeft,
  TbPhoto,
  TbVideo,
  TbCloudUpload,
  TbX,
  TbSparkles,
  TbLoader2,
  TbCheck,
  TbAlertCircle,
  TbPlus,
} from "react-icons/tb";

type MediaType = "image" | "video";

export default function UploadPage() {
  const [mediaType, setMediaType] = useState<MediaType>("image");
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // --------------------------------------------------
  // PREVIEW CLEANUP
  // --------------------------------------------------

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  // --------------------------------------------------
  // FILE SELECTION
  // --------------------------------------------------

  function handleFileChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const selectedFile = e.target.files?.[0];

    if (!selectedFile) return;

    const allowedTypes =
      mediaType === "image"
        ? ["image/jpeg", "image/png", "image/webp", "image/gif"]
        : ["video/mp4", "video/webm"];

    if (!allowedTypes.includes(selectedFile.type)) {
      setMessage(
        mediaType === "image"
          ? "Only JPEG, PNG, WebP and GIF images are allowed."
          : "Only MP4 and WebM videos are allowed."
      );

      e.target.value = "";
      return;
    }

    const maxSize =
      mediaType === "image"
        ? 5 * 1024 * 1024
        : 50 * 1024 * 1024;

    if (
      selectedFile.size === 0 ||
      selectedFile.size > maxSize
    ) {
      setMessage(
        mediaType === "image"
          ? "Image size must not exceed 5 MB."
          : "Video size must not exceed 50 MB."
      );

      e.target.value = "";
      return;
    }

    setMessage("");
    setSuccess(false);
    setFile(selectedFile);
    setPreview(URL.createObjectURL(selectedFile));
  }

  // --------------------------------------------------
  // MEDIA TYPE SWITCH
  // --------------------------------------------------

  function handleMediaTypeChange(type: MediaType) {
    if (loading) return;

    setMediaType(type);
    setFile(null);
    setPreview(null);
    setMessage("");
    setSuccess(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  // --------------------------------------------------
  // REMOVE SELECTED FILE
  // --------------------------------------------------

  function removeFile() {
    if (loading) return;

    setFile(null);
    setPreview(null);
    setMessage("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  // --------------------------------------------------
  // IMAGE UPLOAD
  // --------------------------------------------------

  async function handleImageUpload() {
    if (!file) {
      throw new Error("Please select an image.");
    }

    const formData = new FormData();

    formData.append("caption", caption);
    formData.append("image", file);

    const response = await fetch("/api/posts", {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Image upload failed.");
    }

    return data;
  }

  // --------------------------------------------------
  // VIDEO UPLOAD
  // --------------------------------------------------

  async function handleVideoUpload() {
    if (!file) {
      throw new Error("Please select a video.");
    }

    // 1. Get signed upload details
    const signatureResponse = await fetch(
      "/api/posts/signature",
      {
        method: "POST",
      }
    );

    const signatureData = await signatureResponse.json();

    if (!signatureResponse.ok) {
      throw new Error(
        signatureData.error || "Could not generate signature."
      );
    }

    // 2. Prepare Cloudinary upload
    const formData = new FormData();

    formData.append("file", file);
    formData.append("api_key", signatureData.apiKey);
    formData.append(
      "timestamp",
      String(signatureData.timestamp)
    );
    formData.append("signature", signatureData.signature);
    formData.append("folder", signatureData.folder);

    // 3. Upload directly to Cloudinary
    const uploadResponse = await fetch(
      `https://api.cloudinary.com/v1_1/${signatureData.cloudName}/video/upload`,
      {
        method: "POST",
        body: formData,
      }
    );

    const uploadedVideo = await uploadResponse.json();

    if (!uploadResponse.ok) {
      throw new Error(
        uploadedVideo.error?.message ||
          "Cloudinary upload failed."
      );
    }

    // 4. Save metadata in PostgreSQL
    const saveResponse = await fetch("/api/posts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        public_id: uploadedVideo.public_id,
        caption,
      }),
    });

    const saveData = await saveResponse.json();

    if (!saveResponse.ok) {
      throw new Error(
        saveData.error || "Failed to save video post."
      );
    }

    return saveData;
  }

  // --------------------------------------------------
  // UPLOAD
  // --------------------------------------------------

  async function handleUpload() {
    if (!file) {
      setMessage(
        mediaType === "image"
          ? "Please select an image."
          : "Please select a video."
      );

      return;
    }

    setLoading(true);
    setMessage("");
    setSuccess(false);

    try {
      if (mediaType === "image") {
        await handleImageUpload();
      } else {
        await handleVideoUpload();
      }

      setSuccess(true);

      setMessage(
        mediaType === "image"
          ? "Your post has been shared successfully!"
          : "Your reel has been uploaded successfully!"
      );

      setCaption("");
      setFile(null);
      setPreview(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Upload error:", error);

      setSuccess(false);

      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <main className="min-h-screen px-4 pb-20 pt-8 text-white sm:px-6">
      <div className="mx-auto max-w-5xl">

        {/* BACK NAVIGATION */}

        <Link
          href="/"
          className="mb-8 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-white/60 backdrop-blur-xl transition hover:border-fuchsia-500/30 hover:bg-white/[0.08] hover:text-white"
        >
          <TbArrowLeft size={17} />
          Back to Explore
        </Link>

        {/* HEADER */}

        <div className="mb-8">
          <div className="mb-3 flex items-center gap-2">
            <div className="rounded-xl border border-fuchsia-400/20 bg-fuchsia-500/10 p-2.5">
              <TbSparkles
                size={21}
                className="text-fuchsia-400"
              />
            </div>

            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-fuchsia-300">
              Create something
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Create a post
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-white/45">
            Share a moment, a memory, or something worth
            experiencing with the Luma community.
          </p>
        </div>

        {/* MAIN PANEL */}

        <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#160d20]/70 shadow-2xl shadow-black/30 backdrop-blur-2xl">

          {/* MEDIA TYPE SELECTOR */}

          <div className="border-b border-white/[0.07] p-5 sm:p-7">
            <p className="mb-4 text-sm font-medium text-white/70">
              What are you sharing?
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleMediaTypeChange("image")}
                disabled={loading}
                className={`group flex items-center gap-3 rounded-2xl border p-4 text-left transition duration-200 ${
                  mediaType === "image"
                    ? "border-fuchsia-400/40 bg-gradient-to-br from-fuchsia-500/15 to-violet-500/10 shadow-lg shadow-fuchsia-950/20"
                    : "border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]"
                }`}
              >
                <div
                  className={`rounded-xl p-3 transition ${
                    mediaType === "image"
                      ? "bg-fuchsia-500/20 text-fuchsia-300"
                      : "bg-white/[0.06] text-white/50"
                  }`}
                >
                  <TbPhoto size={22} />
                </div>

                <div>
                  <p className="text-sm font-semibold">
                    Photo
                  </p>

                  <p className="mt-1 text-xs text-white/40">
                    Share an image
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleMediaTypeChange("video")}
                disabled={loading}
                className={`group flex items-center gap-3 rounded-2xl border p-4 text-left transition duration-200 ${
                  mediaType === "video"
                    ? "border-violet-400/40 bg-gradient-to-br from-violet-500/15 to-fuchsia-500/10 shadow-lg shadow-violet-950/20"
                    : "border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]"
                }`}
              >
                <div
                  className={`rounded-xl p-3 transition ${
                    mediaType === "video"
                      ? "bg-violet-500/20 text-violet-300"
                      : "bg-white/[0.06] text-white/50"
                  }`}
                >
                  <TbVideo size={22} />
                </div>

                <div>
                  <p className="text-sm font-semibold">
                    Reel
                  </p>

                  <p className="mt-1 text-xs text-white/40">
                    Share a video
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* UPLOAD & CAPTION LAYOUT */}

          <div className="grid grid-cols-1 lg:grid-cols-2">

            {/* LEFT: MEDIA */}

            <div className="border-b border-white/[0.07] p-5 sm:p-7 lg:border-b-0 lg:border-r">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-sm font-medium text-white/70">
                  Media
                </p>

                <span className="text-xs text-white/35">
                  {mediaType === "image"
                    ? "Max 5 MB"
                    : "Max 50 MB"}
                </span>
              </div>

              {/* FILE PREVIEW */}

              {preview && file ? (
                <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/30">
                  <div className="relative flex min-h-[300px] max-h-[480px] items-center justify-center bg-black/20">
                    {mediaType === "image" ? (
                      <img
                        src={preview}
                        alt="Selected image preview"
                        className="max-h-[480px] w-full object-contain"
                      />
                    ) : (
                      <video
                        src={preview}
                        controls
                        playsInline
                        className="max-h-[480px] w-full object-contain"
                      />
                    )}
                  </div>

                  {/* REMOVE FILE */}

                  {!loading && (
                    <button
                      type="button"
                      onClick={removeFile}
                      aria-label="Remove selected file"
                      className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur-xl transition hover:bg-red-500/80"
                    >
                      <TbX size={18} />
                    </button>
                  )}

                  {/* FILE INFO */}

                  <div className="border-t border-white/10 bg-white/[0.04] p-3">
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-fuchsia-500/10 p-2">
                        {mediaType === "image" ? (
                          <TbPhoto
                            size={17}
                            className="text-fuchsia-300"
                          />
                        ) : (
                          <TbVideo
                            size={17}
                            className="text-violet-300"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white/80">
                          {file.name}
                        </p>

                        <p className="mt-0.5 text-xs text-white/40">
                          {(file.size / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>

                      <TbCheck
                        size={19}
                        className="text-emerald-400"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* UPLOAD DROP AREA */

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading}
                  className="group flex min-h-[350px] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-gradient-to-b from-white/[0.025] to-fuchsia-500/[0.025] px-6 text-center transition duration-300 hover:border-fuchsia-400/40 hover:bg-fuchsia-500/[0.04]"
                >
                  <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-fuchsia-400/20 bg-gradient-to-br from-fuchsia-500/15 to-violet-500/15 shadow-lg shadow-fuchsia-950/20 transition duration-300 group-hover:scale-105 group-hover:shadow-fuchsia-900/30">
                    <TbCloudUpload
                      size={34}
                      className="text-fuchsia-300"
                    />
                  </div>

                  <h3 className="text-base font-semibold text-white/85">
                    Select your {mediaType}
                  </h3>

                  <p className="mt-2 max-w-xs text-sm leading-6 text-white/40">
                    Click here to browse your device and
                    select the media you want to share.
                  </p>

                  <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2 text-sm font-medium text-white/70 transition group-hover:border-fuchsia-400/20 group-hover:bg-fuchsia-500/10 group-hover:text-fuchsia-200">
                    <TbPlus size={17} />
                    Browse files
                  </div>

                  <p className="mt-5 text-xs text-white/30">
                    {mediaType === "image"
                      ? "JPEG · PNG · WEBP · GIF"
                      : "MP4 · WEBM"}
                  </p>
                </button>
              )}

              {/* HIDDEN INPUT */}

              <input
                ref={fileInputRef}
                type="file"
                accept={
                  mediaType === "image"
                    ? "image/jpeg,image/png,image/webp,image/gif"
                    : "video/mp4,video/webm"
                }
                onChange={handleFileChange}
                disabled={loading}
                className="hidden"
              />

              {/* MEDIA GUIDANCE */}

              <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5">
                <p className="text-xs leading-5 text-white/40">
                  {mediaType === "image"
                    ? "Images must be JPEG, PNG, WebP or GIF. Maximum file size is 5 MB."
                    : "Videos must be MP4 or WebM. Maximum file size is 50 MB."}
                </p>
              </div>
            </div>

            {/* RIGHT: CAPTION */}

            <div className="flex flex-col p-5 sm:p-7">
              <div className="mb-4">
                <p className="text-sm font-medium text-white/70">
                  Caption
                </p>

                <p className="mt-1 text-xs text-white/35">
                  Add some context to your post.
                </p>
              </div>

              {/* CAPTION EDITOR */}

              <div className="flex flex-1 flex-col rounded-2xl border border-white/10 bg-white/[0.025] transition focus-within:border-fuchsia-400/30 focus-within:bg-white/[0.04]">
                <textarea
                  placeholder="What's on your mind? Share your story..."
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  disabled={loading}
                  maxLength={2200}
                  className="min-h-[250px] flex-1 resize-none bg-transparent p-5 text-sm leading-7 text-white/80 outline-none placeholder:text-white/25 sm:min-h-[350px]"
                />

                <div className="flex items-center justify-between border-t border-white/[0.07] px-4 py-3">
                  <span className="text-xs text-white/35">
                    Write a caption
                  </span>

                  <span
                    className={`text-xs ${
                      caption.length > 2100
                        ? "text-fuchsia-300"
                        : "text-white/30"
                    }`}
                  >
                    {caption.length}/2200
                  </span>
                </div>
              </div>

              {/* PREVIEW SUMMARY */}

              <div className="mt-5 rounded-2xl border border-white/[0.07] bg-gradient-to-r from-fuchsia-500/[0.04] to-violet-500/[0.04] p-4">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-violet-500/10 p-2.5">
                    <TbSparkles
                      size={18}
                      className="text-violet-300"
                    />
                  </div>

                  <div>
                    <p className="text-sm font-medium text-white/70">
                      Ready to share?
                    </p>

                    <p className="mt-1 text-xs leading-5 text-white/40">
                      {mediaType === "image"
                        ? "Your photo will be shared with the Luma community."
                        : "Your video will be uploaded as a Reel and shared with the community."}
                    </p>
                  </div>
                </div>
              </div>

              {/* STATUS */}

              {message && (
                <div
                  className={`mt-4 flex items-start gap-3 rounded-xl border p-3.5 ${
                    success
                      ? "border-emerald-400/20 bg-emerald-500/[0.07]"
                      : "border-red-400/20 bg-red-500/[0.07]"
                  }`}
                >
                  {success ? (
                    <TbCheck
                      size={18}
                      className="mt-0.5 shrink-0 text-emerald-400"
                    />
                  ) : (
                    <TbAlertCircle
                      size={18}
                      className="mt-0.5 shrink-0 text-red-400"
                    />
                  )}

                  <p
                    className={`text-sm leading-5 ${
                      success
                        ? "text-emerald-300"
                        : "text-red-300"
                    }`}
                  >
                    {message}
                  </p>
                </div>
              )}

              {/* SHARE BUTTON */}

              <button
                type="button"
                onClick={handleUpload}
                disabled={loading || !file}
                className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-fuchsia-600 via-purple-600 to-violet-600 px-6 py-4 text-sm font-semibold text-white shadow-lg shadow-fuchsia-950/30 transition duration-200 hover:brightness-110 hover:shadow-fuchsia-900/30 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
              >
                {loading ? (
                  <>
                    <TbLoader2
                      size={19}
                      className="animate-spin"
                    />

                    {mediaType === "image"
                      ? "Sharing your post..."
                      : "Uploading your reel..."}
                  </>
                ) : (
                  <>
                    <TbSparkles size={19} />

                    {mediaType === "image"
                      ? "Share Post"
                      : "Share Reel"}
                  </>
                )}
              </button>

              <p className="mt-3 text-center text-xs text-white/25">
                Your content will be shared on Luma.
              </p>
            </div>
          </div>
        </div>

        {/* FOOTER */}

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-white/25">
          <TbSparkles size={14} />
          <span>Made for moments worth sharing.</span>
        </div>
      </div>
    </main>
  );
}
