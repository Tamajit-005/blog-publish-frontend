"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";

type Field = "title" | "description" | "body";

const LABELS: Record<Field, string> = {
  title: "Title",
  description: "Description",
  body: "Content",
};

const PLACEHOLDERS: Record<Field, string> = {
  title: "e.g. a beginner's guide to home gardening",
  description: "e.g. what this post covers and who it is for",
  body: "e.g. an intro to gardening, tools, and getting started",
};

export default function AiAssistButton({
  field,
  onGenerate,
}: {
  field: Field;
  onGenerate: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function generate() {
    if (!topic.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ field, topic }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "AI request failed.");
      onGenerate(data.text);
      setTopic("");
      setOpen(false);
    } catch (err: any) {
      setError(err?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Generate ${LABELS[field]} with AI`}
        aria-expanded={open}
        title={`Generate ${LABELS[field]} with AI`}
        className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
          open
            ? "border-teal-400/50 bg-teal-500/20 text-teal-300"
            : "border-teal-500/20 bg-teal-500/10 text-teal-400 hover:border-teal-400/50 hover:bg-teal-500/20"
        }`}
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Sparkles className="h-3.5 w-3.5" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-72 rounded-xl border border-teal-500/20 bg-[#0b1019] p-3 shadow-2xl">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
              AI · {LABELS[field]}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close AI box"
              className="rounded p-0.5 text-gray-500 transition hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <label
            htmlFor={`ai-topic-${field}`}
            className="mb-1 block text-[11px] text-gray-400"
          >
            What is it about?
          </label>
          <textarea
            id={`ai-topic-${field}`}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={PLACEHOLDERS[field]}
            rows={3}
            autoFocus
            className="w-full resize-none rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none transition placeholder:text-gray-600 focus:border-teal-500/60"
          />

          {error && <p className="mt-2 text-[11px] text-red-400">{error}</p>}

          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={generate}
              disabled={!topic.trim() || busy}
              className="rounded-lg bg-teal-500 px-4 py-1.5 text-xs font-semibold text-[#04070c] transition hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? "Generating…" : "Generate"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
