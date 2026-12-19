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
  "initial-necklace": {
    image: "/images/hero-necklaces.png",
    alt: "Three resin initial pendants with pressed flowers on silver chains",
    tagline: "Your letter, filled with real pressed flowers.",
    stepIntro: { 1: "Choose the pendant mold size for your initial necklace." },
  },
  "name-keychain": {
    image: "/images/name-keychain.png",
    alt: "Lavender resin keychain with an Arabic name and silver flakes",
    tagline: "Arabic or English names in gold or coloured script.",
    stepIntro: { 1: "Choose the tag shape and size for your name keychain." },
  },
  "phone-case": {
    image: "/images/ocean-phone-case.png",
    alt: "Two resin phone cases with turquoise and pink ocean art",
    tagline: "Ocean waves, sand and tiny starfish you can carry.",
    stepIntro: { 1: "Choose the frame style for your phone case." },
  },
  "resin-notebook": {
    image: "/images/ocean-notebook.png",
    alt: "Resin notebook cover with ocean art, seashells and gold calligraphy",
    tagline: "Covers with shells, sand and a verse in gold.",
    stepIntro: { 1: "Choose the cover size for your resin notebook." },
  },
  "statement-keychain": {
    image: "/images/black-gold-keychain.png",
    alt: "Black marbled resin keychain with gold Arabic lettering",
    tagline: "Bold marble tones with hand-lettered gold.",
    stepIntro: { 1: "Choose the tag shape for your statement keychain." },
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
