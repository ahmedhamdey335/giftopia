export interface PieceContent {
  image: string | null;
  alt: string;
  tagline: string;
  stepIntro?: Partial<Record<1 | 2 | 3 | 4 | 5 | 6, string>>;
}

export const pieces: Record<string, PieceContent> = {
  "round-coaster-set": {
    image: null,
    alt: "Illustrated placeholder for a round coaster set",
    tagline: "A set of four little surfaces for everyday moments.",
    stepIntro: { 1: "Choose the shape and size for your coaster set." },
  },
  "resin-bookmark-pair": {
    image: null,
    alt: "Illustrated placeholder for a resin bookmark pair",
    tagline: "Two slim keepsakes for the pages you return to.",
    stepIntro: { 1: "Choose a bookmark shape and size." },
  },
  "serving-tray": {
    image: "/images/pearl-tray.png",
    alt: "Peach marbled resin serving tray with a pearl border and gold handles",
    tagline: "A handmade tray for serving, styling, or gifting.",
    stepIntro: { 1: "Choose the tray shape and size." },
  },
  "letter-keychain": {
    image: null,
    alt: "Illustrated placeholder for a single-letter resin keychain",
    tagline: "A small resin charm personalized with one letter.",
    stepIntro: { 1: "Choose the mold for your letter charm." },
  },
};

export function humanizePieceName(slug: string): string {
  return slug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

export function pieceContent(slug: string): PieceContent {
  return pieces[slug] ?? {
    image: null,
    alt: `Illustrated placeholder for ${humanizePieceName(slug)}`,
    tagline: `Make ${humanizePieceName(slug)} your own.`,
  };
}
