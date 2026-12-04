"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { Search } from "lucide-react";

export default function SearchBar({ placeholder = "Cari..." }: { placeholder?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  
  const initialQ = searchParams.get("q") || "";
  const [text, setText] = useState(initialQ);
  const isFirstMount = useRef(true);

  // Sync state if URL changes externally
  useEffect(() => {
    const urlQ = searchParams.get("q") || "";
    if (urlQ !== text) {
      setText(urlQ);
    }
  }, [searchParams]);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }

    const timer = setTimeout(() => {
      const urlQ = searchParams.get("q") || "";
      const trimmed = text.trim();
      if (trimmed !== urlQ) {
        const params = new URLSearchParams(searchParams.toString());
        if (trimmed) {
          params.set("q", trimmed);
        } else {
          params.delete("q");
        }
        const queryString = params.toString();
        router.replace(`${pathname}${queryString ? `?${queryString}` : ""}`);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [text, pathname, router, searchParams]);

  return (
    <div className="relative w-full max-w-sm">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        <Search className="h-4 w-4 text-[var(--text-muted)]" />
      </div>
      <input
        type="text"
        className="block w-full pl-10 pr-3 py-2 border border-[var(--border)] rounded-lg leading-5 bg-[var(--bg-card)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500 sm:text-sm transition-colors"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </div>
  );
}
