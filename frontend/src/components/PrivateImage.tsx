import { ImageOff } from "lucide-react";
import { usePrivateImage } from "../hooks/usePrivateImage";
import { cx } from "./ui";

export function PrivateImage({ path, alt, className = "" }: { path: string; alt: string; className?: string }) {
  const image = usePrivateImage(path);
  if (image?.error)
    return (
      <div className={cx("flex items-center justify-center bg-subtle text-faint", className)} role="img" aria-label="Image unavailable">
        <ImageOff className="size-5" strokeWidth={1.75} />
      </div>
    );
  return image?.url ? (
    <img className={className} src={image.url} alt={alt} draggable={false} />
  ) : (
    <div className={cx("shimmer", className)} aria-label="Loading image" />
  );
}
