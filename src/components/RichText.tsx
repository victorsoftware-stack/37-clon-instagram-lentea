"use client";

import React from "react";
import Link from "next/link";

const TOKEN_REGEX = /(#[a-zA-Z0-9_áéíóúñÁÉÍÓÚÑ]{1,50}|@[a-zA-Z0-9._]{3,30})/g;

export function RichText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const parts = text.split(TOKEN_REGEX);

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (part.startsWith("#") && part.length > 1) {
          const tag = part
            .slice(1)
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase();
          return (
            <Link
              key={idx}
              href={`/tags/${encodeURIComponent(tag)}`}
              className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
            >
              {part}
            </Link>
          );
        }
        if (part.startsWith("@") && part.length > 3) {
          const username = part.slice(1).toLowerCase();
          return (
            <Link
              key={idx}
              href={`/${encodeURIComponent(username)}`}
              className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
            >
              {part}
            </Link>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
}
