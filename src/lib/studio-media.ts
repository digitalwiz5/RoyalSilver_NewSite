/** Studio homepage photos: WebP with a JPEG fallback and their real sizes (prevents layout jumps). */
import featureMenJpg from "@/assets/studio/feature-men.jpg";
import featureMenWebp from "@/assets/studio/feature-men.webp";
import featureNoyJpg from "@/assets/studio/feature-noy.jpg";
import featureNoyWebp from "@/assets/studio/feature-noy.webp";
import foundersChenJpg from "@/assets/studio/founders-chen.jpg";
import foundersChenWebp from "@/assets/studio/founders-chen.webp";
import heroChenJpg from "@/assets/studio/hero-chen.jpg";
import heroChenWebp from "@/assets/studio/hero-chen.webp";
import tileBraceletsJpg from "@/assets/studio/tile-bracelets.jpg";
import tileBraceletsWebp from "@/assets/studio/tile-bracelets.webp";
import tileEarringsJpg from "@/assets/studio/tile-earrings.jpg";
import tileEarringsWebp from "@/assets/studio/tile-earrings.webp";
import tileMenJpg from "@/assets/studio/tile-men.jpg";
import tileMenWebp from "@/assets/studio/tile-men.webp";
import tileNecklacesJpg from "@/assets/studio/tile-necklaces.jpg";
import tileNecklacesWebp from "@/assets/studio/tile-necklaces.webp";
import tileRingsJpg from "@/assets/studio/tile-rings.jpg";
import tileRingsWebp from "@/assets/studio/tile-rings.webp";
import tileSetsJpg from "@/assets/studio/tile-sets.jpg";
import tileSetsWebp from "@/assets/studio/tile-sets.webp";

export type StudioPhoto = { jpg: string; webp: string; width: number; height: number };

export const STUDIO_PHOTOS = {
  "feature-men": { jpg: featureMenJpg, webp: featureMenWebp, width: 1200, height: 736 },
  "feature-noy": { jpg: featureNoyJpg, webp: featureNoyWebp, width: 1086, height: 1448 },
  "founders-chen": { jpg: foundersChenJpg, webp: foundersChenWebp, width: 900, height: 1125 },
  "hero-chen": { jpg: heroChenJpg, webp: heroChenWebp, width: 1122, height: 1402 },
  "tile-bracelets": { jpg: tileBraceletsJpg, webp: tileBraceletsWebp, width: 900, height: 1080 },
  "tile-earrings": { jpg: tileEarringsJpg, webp: tileEarringsWebp, width: 900, height: 1125 },
  "tile-men": { jpg: tileMenJpg, webp: tileMenWebp, width: 900, height: 1080 },
  "tile-necklaces": { jpg: tileNecklacesJpg, webp: tileNecklacesWebp, width: 900, height: 900 },
  "tile-rings": { jpg: tileRingsJpg, webp: tileRingsWebp, width: 900, height: 1125 },
  "tile-sets": { jpg: tileSetsJpg, webp: tileSetsWebp, width: 900, height: 1200 },
} satisfies Record<string, StudioPhoto>;

export type StudioPhotoName = keyof typeof STUDIO_PHOTOS;
