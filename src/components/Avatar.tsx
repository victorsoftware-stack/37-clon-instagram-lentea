"use client";

import React from "react";

interface AvatarProps {
  src?: string | null;
  username: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  ring?: "none" | "unseen" | "seen";
  className?: string;
}

const SIZE_MAP = {
  xs: "w-7 h-7 text-[11px]",
  sm: "w-9 h-9 text-xs",
  md: "w-11 h-11 text-sm",
  lg: "w-16 h-16 text-lg",
  xl: "w-24 h-24 md:w-36 md:h-36 text-3xl",
};

export function Avatar({
  src,
  username,
  size = "sm",
  ring = "none",
  className = "",
}: AvatarProps) {
  const initials = username.slice(0, 2).toUpperCase();

  const inner = (
    <div
      className={`relative rounded-full overflow-hidden bg-gradient-to-br from-amber-500 via-pink-500 to-violet-600 flex items-center justify-center font-semibold text-white shrink-0 select-none ${SIZE_MAP[size]} ${
        ring !== "none" ? "ring-2 ring-white dark:ring-zinc-950" : ""
      } ${className}`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={`@${username}`}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );

  if (ring === "unseen") {
    return (
      <div className="p-[2.5px] rounded-full ig-story-ring inline-flex shrink-0">
        {inner}
      </div>
    );
  }

  if (ring === "seen") {
    return (
      <div className="p-[2px] rounded-full bg-zinc-300 dark:bg-zinc-700 inline-flex shrink-0">
        {inner}
      </div>
    );
  }

  return inner;
}
