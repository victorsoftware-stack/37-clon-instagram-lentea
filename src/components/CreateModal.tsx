"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Sparkles, Trash2, Upload, X } from "lucide-react";
import { useApp } from "./AppProviders";

type AspectRatio = "1:1" | "4:5" | "1.91:1";

const FILTERS = [
  { id: "normal", label: "Normal", css: "none" },
  {
    id: "clarendon",
    label: "Clarendon",
    css: "contrast(1.18) saturate(1.25)",
  },
  {
    id: "juno",
    label: "Juno",
    css: "sepia(0.12) contrast(1.12) saturate(1.3)",
  },
  {
    id: "lark",
    label: "Lark",
    css: "brightness(1.08) contrast(0.95) saturate(1.15)",
  },
  { id: "moon", label: "Moon", css: "grayscale(1) contrast(1.15)" },
  {
    id: "warmth",
    label: "Warmth",
    css: "sepia(0.28) saturate(1.2) brightness(1.03)",
  },
  {
    id: "vintage",
    label: "Vintage",
    css: "sepia(0.38) contrast(0.92) brightness(0.96)",
  },
] as const;

interface DraftImage {
  id: string;
  file: File;
  previewUrl: string;
  altText: string;
  filterCss: string;
  filterId: string;
  aspectRatio: AspectRatio;
}

async function renderProcessedBlob(draft: DraftImage): Promise<Blob> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = draft.previewUrl;
  });

  const targetRatio =
    draft.aspectRatio === "4:5"
      ? 4 / 5
      : draft.aspectRatio === "1.91:1"
        ? 1.91
        : 1;

  const srcRatio = img.naturalWidth / img.naturalHeight;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (srcRatio > targetRatio) {
    sw = Math.round(img.naturalHeight * targetRatio);
    sx = Math.round((img.naturalWidth - sw) / 2);
  } else {
    sh = Math.round(img.naturalWidth / targetRatio);
    sy = Math.round((img.naturalHeight - sh) / 2);
  }

  const outW = Math.min(1080, sw);
  const outH = Math.round(outW / targetRatio);

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return draft.file;

  ctx.filter = draft.filterCss;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  return new Promise<Blob>((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob || draft.file),
      "image/webp",
      0.88
    );
  });
}

export function CreateModal() {
  const {
    createModalOpen,
    createModalTab,
    closeCreateModal,
    dict,
    showToast,
    bumpFeedVersion,
  } = useApp();

  const [mode, setMode] = useState<"post" | "story">(createModalTab);
  const [drafts, setDrafts] = useState<DraftImage[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (createModalOpen) {
      setMode(createModalTab);
      setError(null);
    }
  }, [createModalOpen, createModalTab]);

  if (!createModalOpen) return null;

  function resetAndClose() {
    for (const d of drafts) URL.revokeObjectURL(d.previewUrl);
    setDrafts([]);
    setActiveIdx(0);
    setCaption("");
    setLocation("");
    setError(null);
    closeCreateModal();
  }

  function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    const maxAllowed = mode === "story" ? 1 : 5;
    const incoming = Array.from(files).slice(0, maxAllowed - drafts.length);
    if (incoming.length === 0) {
      setError(dict.create.maxFilesError);
      return;
    }

    const next: DraftImage[] = incoming.map((file) => ({
      id: `${Date.now()}-${Math.random()}`,
      file,
      previewUrl: URL.createObjectURL(file),
      altText: "",
      filterCss: "none",
      filterId: "normal",
      aspectRatio: mode === "story" ? "4:5" : "1:1",
    }));

    setDrafts((prev) => [...prev, ...next]);
  }

  function removeDraft(idx: number) {
    const target = drafts[idx];
    if (target) URL.revokeObjectURL(target.previewUrl);
    const updated = drafts.filter((_, i) => i !== idx);
    setDrafts(updated);
    setActiveIdx(Math.max(0, Math.min(activeIdx, updated.length - 1)));
  }

  const activeDraft = drafts[activeIdx] ?? null;

  function updateActiveDraft(patch: Partial<DraftImage>) {
    setDrafts((prev) =>
      prev.map((d, idx) => (idx === activeIdx ? { ...d, ...patch } : d))
    );
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (drafts.length === 0) return;
    setSubmitting(true);
    setError(null);

    try {
      const uploadedMedia: Array<{
        url: string;
        storageKey: string;
        altText: string;
        aspectRatio: AspectRatio;
        width: number;
        height: number;
      }> = [];

      for (const draft of drafts) {
        const processedBlob = await renderProcessedBlob(draft);
        const fd = new FormData();
        fd.append(
          "file",
          new File([processedBlob], "photo.webp", { type: "image/webp" })
        );
        fd.append("folder", mode === "story" ? "stories" : "posts");

        const upRes = await fetch("/api/upload", { method: "POST", body: fd });
        if (!upRes.ok) {
          const errData = (await upRes.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(errData.error || "Upload failed");
        }
        const upData = (await upRes.json()) as {
          url: string;
          storageKey: string;
          width: number;
          height: number;
        };
        uploadedMedia.push({
          url: upData.url,
          storageKey: upData.storageKey,
          altText: draft.altText,
          aspectRatio: draft.aspectRatio,
          width: upData.width,
          height: upData.height,
        });
      }

      if (mode === "story") {
        const res = await fetch("/api/stories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mediaUrl: uploadedMedia[0].url,
            storageKey: uploadedMedia[0].storageKey,
            caption: caption.trim(),
          }),
        });
        if (!res.ok) throw new Error("Failed to publish story");
        showToast(dict.create.storyCreated);
      } else {
        const res = await fetch("/api/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            caption: caption.trim(),
            location: location.trim() || null,
            media: uploadedMedia,
          }),
        });
        if (!res.ok) throw new Error("Failed to publish post");
        showToast(dict.create.postCreated);
      }

      bumpFeedVersion();
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMode("post");
                setError(null);
              }}
              className={`px-3 py-1 rounded-full text-sm font-semibold transition-colors ${
                mode === "post"
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                  : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              {dict.create.tabPost}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("story");
                if (drafts.length > 1) setDrafts((d) => d.slice(0, 1));
                setActiveIdx(0);
                setError(null);
              }}
              className={`px-3 py-1 rounded-full text-sm font-semibold transition-colors ${
                mode === "story"
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                  : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              {dict.create.tabStory}
            </button>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label={dict.post.cancel}
            className="p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handlePublish} className="p-5 space-y-5">
          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 px-4 py-2.5 text-sm">
              {error}
            </div>
          )}

          {drafts.length === 0 ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                addFiles(e.dataTransfer.files);
              }}
              className="border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl py-16 px-6 text-center space-y-4 hover:border-pink-500/60 transition-colors"
            >
              <div className="w-16 h-16 mx-auto rounded-2xl ig-story-ring p-[2px]">
                <div className="w-full h-full rounded-[14px] bg-white dark:bg-zinc-900 flex items-center justify-center">
                  <ImagePlus className="w-8 h-8 text-pink-500" />
                </div>
              </div>
              <div>
                <p className="font-semibold text-base">{dict.create.dropHint}</p>
                <p className="text-xs text-zinc-500 mt-1">
                  {dict.create.fileSpec}
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
              >
                <Upload className="w-4 h-4" />
                {dict.create.selectPhotos}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Preview + Editor */}
              <div className="space-y-3">
                {activeDraft && (
                  <div className="relative rounded-2xl overflow-hidden bg-zinc-950 aspect-square flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeDraft.previewUrl}
                      alt="Preview"
                      style={{ filter: activeDraft.filterCss }}
                      className={`object-cover transition-all ${
                        activeDraft.aspectRatio === "4:5"
                          ? "w-[80%] h-full"
                          : activeDraft.aspectRatio === "1.91:1"
                            ? "w-full h-[55%]"
                            : "w-full h-full"
                      }`}
                    />
                  </div>
                )}

                {/* Multi-image thumbnails */}
                {mode === "post" && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {drafts.map((d, idx) => (
                      <div key={d.id} className="relative shrink-0">
                        <button
                          type="button"
                          onClick={() => setActiveIdx(idx)}
                          className={`w-14 h-14 rounded-lg overflow-hidden border-2 ${
                            idx === activeIdx
                              ? "border-pink-500"
                              : "border-transparent opacity-70"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={d.previewUrl}
                            alt=""
                            style={{ filter: d.filterCss }}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeDraft(idx)}
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-zinc-900 text-white flex items-center justify-center"
                          aria-label="Remove image"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    {drafts.length < 5 && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-14 h-14 rounded-lg border-2 border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-center text-zinc-500 hover:border-pink-500"
                        aria-label={dict.create.selectPhotos}
                      >
                        <ImagePlus className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                )}

                {/* Aspect ratio & filters */}
                {activeDraft && (
                  <div className="space-y-2.5">
                    {mode === "post" && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-zinc-500">
                          {dict.create.aspectRatio}:
                        </span>
                        {(["1:1", "4:5", "1.91:1"] as AspectRatio[]).map(
                          (ratio) => (
                            <button
                              key={ratio}
                              type="button"
                              onClick={() =>
                                updateActiveDraft({ aspectRatio: ratio })
                              }
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                                activeDraft.aspectRatio === ratio
                                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 border-transparent"
                                  : "border-zinc-200 dark:border-zinc-700"
                              }`}
                            >
                              {ratio}
                            </button>
                          )
                        )}
                      </div>
                    )}

                    <div>
                      <p className="text-xs font-medium text-zinc-500 mb-1.5 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-pink-500" />
                        {dict.create.filter}
                      </p>
                      <div className="flex gap-1.5 flex-wrap">
                        {FILTERS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() =>
                              updateActiveDraft({
                                filterId: f.id,
                                filterCss: f.css,
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                              activeDraft.filterId === f.id
                                ? "bg-pink-600 text-white border-transparent"
                                : "border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Metadata form */}
              <div className="space-y-4 flex flex-col justify-between">
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                      {dict.create.captionLabel}
                    </label>
                    <textarea
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      rows={4}
                      maxLength={mode === "story" ? 240 : 2200}
                      placeholder={
                        mode === "story"
                          ? dict.create.storyCaptionPlaceholder
                          : dict.create.captionPlaceholder
                      }
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/40"
                    />
                  </div>

                  {mode === "post" && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                          {dict.create.locationLabel}
                        </label>
                        <input
                          type="text"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          maxLength={100}
                          placeholder={dict.create.locationPlaceholder}
                          className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/40"
                        />
                      </div>

                      {activeDraft && (
                        <div>
                          <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                            {dict.create.altLabel}
                          </label>
                          <input
                            type="text"
                            value={activeDraft.altText}
                            onChange={(e) =>
                              updateActiveDraft({ altText: e.target.value })
                            }
                            maxLength={300}
                            placeholder={dict.create.altPlaceholder}
                            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/40"
                          />
                        </div>
                      )}
                    </>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || drafts.length === 0}
                  data-testid="publish-post-button"
                  className="w-full py-2.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-amber-500 via-pink-600 to-violet-600 hover:opacity-95 disabled:opacity-50 shadow-md"
                >
                  {submitting
                    ? dict.create.uploading
                    : mode === "story"
                      ? dict.create.publishStory
                      : dict.create.publishPost}
                </button>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple={mode === "post"}
            onChange={(e) => addFiles(e.target.files)}
            className="hidden"
            data-testid="create-file-input"
          />
        </form>
      </div>
    </div>
  );
}
