import { useEffect, useRef, useState } from "react";
import { STUDIO_PHOTOS, type StudioPhotoName } from "@/lib/studio-media";

type Props = {
  name: StudioPhotoName;
  alt: string;
  className?: string;
  /** Above the first screen: load at once with high priority. */
  priority?: boolean;
};

/**
 * Homepage photo that never leaves a dark empty block: WebP with JPEG fallback,
 * one retry on a failed load, then a light placeholder instead of the image.
 */
export function StudioImage({ name, alt, className = "", priority = false }: Props) {
  const photo = STUDIO_PHOTOS[name];
  const ref = useRef<HTMLImageElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  const onError = () => {
    if (attempt === 0) setAttempt(1);
    else setFailed(true);
  };

  // A load that failed before hydration never reaches React's onError.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) onError();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (failed) return <span role="img" aria-label={alt} className={`block bg-[#ece9e6] ${className}`} />;

  const retry = attempt ? `?r=${attempt}` : "";
  return (
    <picture key={attempt} className="contents">
      {attempt === 0 && <source srcSet={photo.webp} type="image/webp" />}
      <img
        ref={ref}
        src={photo.jpg + retry}
        alt={alt}
        width={photo.width}
        height={photo.height}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        fetchPriority={priority ? "high" : "auto"}
        onError={onError}
        className={className}
      />
    </picture>
  );
}
