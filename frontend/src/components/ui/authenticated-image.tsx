"use client";

import { useEffect, useState } from "react";
import { tokenStorage } from "@/lib/api/token-storage";

interface AuthenticatedImageProps {
  src: string;
  alt: string;
  className?: string;
}

/**
 * Fetches private Laravel signed asset URLs with the Sanctum Bearer token so
 * AssetController's ownership/staff check passes, then renders an object URL.
 */
export function AuthenticatedImage({ src, alt, className }: AuthenticatedImageProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    const controller = new AbortController();

    const token = tokenStorage.get();
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    fetch(src, { headers, credentials: "omit", signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
        setFailed(false);
      })
      .catch(() => {
        if (!active || controller.signal.aborted) return;
        setFailed(true);
      });

    return () => {
      active = false;
      controller.abort();
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [src]);

  if (failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-muted p-2 text-center text-xs text-muted-foreground">
        Preview unavailable
      </div>
    );
  }

  if (!objectUrl) {
    return <div className="h-full w-full animate-pulse bg-muted" aria-label={`Loading ${alt}`} />;
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={objectUrl} alt={alt} className={className} />;
}
