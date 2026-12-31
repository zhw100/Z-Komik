"use client";

import { useState } from "react";
import { Icon } from "./Icons";

export function Cover({ src, proxy, alt, className = "" }: { src?: string | null; proxy?: string | null; alt: string; className?: string }) {
  const [stage, setStage] = useState(0);
  const url = [src, proxy].filter(Boolean)[stage];
  return (
    <div className={`relative overflow-hidden bg-deep ${className}`}>
      <div className="absolute inset-0 flex items-center justify-center text-sky-800">
        <Icon name="book" className="size-8" />
      </div>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={(img) => {
            if (img?.complete && !img.naturalWidth) setStage((s) => s + 1);
          }}
          key={url}
          src={url}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setStage((s) => s + 1)}
          className="relative h-full w-full object-cover"
        />
      )}
    </div>
  );
}
