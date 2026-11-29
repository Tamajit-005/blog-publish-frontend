"use client";

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import rehypeRaw from "rehype-raw";
import { toast } from "react-hot-toast";

async function copyCode(code: string) {
  try {
    if (!code) return;
    await navigator.clipboard.writeText(code);
    toast.success("Code copied!");
  } catch {
    toast.error("Copy failed");
  }
}

export default function MarkdownContent({
  content,
  compact = false,
  inline = false,
}: {
  content: string;
  compact?: boolean;
  inline?: boolean;
}) {
  return (
    <Markdown
      remarkPlugins={[remarkGfm, remarkBreaks]}
      rehypePlugins={[rehypeRaw]}
      urlTransform={(value) => value}
      components={{
        h1: ({ children }) => <h1 className={`${compact ? "text-3xl" : "text-4xl"} sm:text-5xl font-black text-teal-400 mt-12 mb-6 border-b border-teal-500/20 pb-4 tracking-tight drop-shadow-[0_0_15px_rgba(45,212,191,0.3)]`}>{children}</h1>,
        h2: ({ children }) => <h2 className="text-3xl sm:text-4xl font-extrabold text-teal-300 mt-10 mb-5 tracking-tight">{children}</h2>,
        h3: ({ children }) => <h3 className="text-2xl sm:text-3xl font-bold text-teal-200/90 mt-8 mb-4">{children}</h3>,
        h4: ({ children }) => <h4 className="text-xl sm:text-2xl font-semibold text-teal-100/80 mt-6 mb-3">{children}</h4>,
        h5: ({ children }) => <h5 className="text-lg sm:text-xl font-semibold text-teal-200 mt-4 mb-2">{children}</h5>,
        h6: ({ children }) => <h6 className="text-base sm:text-lg font-semibold text-teal-300 mt-4 mb-2">{children}</h6>,
        p: ({ children }) => inline ? <>{children}</> : <p className="text-gray-300 leading-relaxed my-4 text-lg">{children}</p>,
        ul: ({ children }) => <ul className="list-disc list-inside my-4 pl-2 text-gray-300 space-y-1">{children}</ul>,
        ol: ({ children }) => <ol className="list-decimal list-inside my-4 pl-2 text-gray-300 space-y-1">{children}</ol>,
        li: ({ children }) => <li className="ml-2">{children}</li>,
        del: ({ children }) => <span className="line-through decoration-teal-400/60">{children}</span>,
        blockquote: ({ children }) => <blockquote className="border-l-4 border-teal-500 pl-4 ml-2 italic text-gray-400 my-4">{children}</blockquote>,
        a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer" className="text-teal-300 underline decoration-teal-600 underline-offset-4 hover:text-teal-200">{children}</a>,
        table: ({ children }) => <table className="my-6 w-full border-collapse text-left text-gray-300">{children}</table>,
        th: ({ children }) => <th className="border border-teal-500/20 bg-white/5 px-4 py-2 font-semibold text-teal-200">{children}</th>,
        td: ({ children }) => <td className="border border-white/10 px-4 py-2">{children}</td>,
        pre: ({ children }) => <pre className="bg-[#04070c] border border-white/5 p-5 sm:p-6 rounded-2xl my-8 overflow-x-auto text-[0.9rem] cursor-pointer relative group shadow-lg" onClick={(e) => copyCode(e.currentTarget.textContent ?? "")}>{children}</pre>,
        code: ({ children, className }) => {
          const isInline = !className;
          if (isInline) return <code className="text-teal-300 px-1.5 py-0.5 rounded text-sm">{children}</code>;
          return <code className="text-teal-300 text-sm block whitespace-pre">{children}</code>;
        },
        img: ({ src, alt, className }) => {
          if (!src) return null;
          return <img src={src as string} alt={alt || "Blog image"} className={className || "rounded-2xl border border-white/5 my-10 w-full shadow-2xl object-cover max-h-[600px]"} loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} />;
        },
      }}
    >
      {content}
    </Markdown>
  );
}
