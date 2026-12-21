import { useState } from "react";

import { cn } from "@/lib/utils";

type Props = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  loading?: "eager" | "lazy";
  className?: string;
  /** Shown when the source is missing or fails to load. */
  fallbackClassName?: string;
};

/**
 * Fail-closed product/collection imagery: no broken-icon chrome, no fabricated URLs.
 */
export function CatalogImage({
  src,
  alt,
  width,
  height,
  loading = "lazy",
  className,
  fallbackClassName,
}: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc !== null && failedSrc === src;

  if (!src || failed) {
    return (
      <span
        className={cn(
          "grid size-full place-items-center bg-premium text-center font-display text-lg text-driftwood",
          fallbackClassName,
        )}
        role="img"
        aria-label={alt || "Oasis Baklawa"}
      >
        Oasis Baklawa
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      decoding="async"
      className={className}
      onError={() => {
        setFailedSrc(src);
      }}
    />
  );
}
