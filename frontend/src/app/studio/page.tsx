import type { Metadata } from "next";
import { StudioHub } from "@/features/studio/components/studio-hub";

export const metadata: Metadata = { title: "Design Studio" };

export default function StudioPage() {
  return <StudioHub />;
}
