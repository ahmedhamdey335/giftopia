import type { Metadata } from "next";
import { Suspense } from "react";
import { pieceContent, humanizePieceName } from "@/content/pieces";
import { StudioWorkbench } from "@/features/studio/components/studio-workbench";

type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const name = humanizePieceName(category);
  const content = pieceContent(category);
  return {
    title: `Design your ${name}`,
    description: content.tagline,
    ...(content.image
      ? { openGraph: { images: [{ url: content.image, alt: content.alt }] } }
      : {}),
  };
}

async function StudioCategoryContent({ params }: Pick<Props, "params">) {
  const { category } = await params;
  return <StudioWorkbench categorySlug={category} />;
}

export default function StudioCategoryPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-10" aria-live="polite">Loading the Studio…</div>}>
      <StudioCategoryContent params={params} />
    </Suspense>
  );
}
