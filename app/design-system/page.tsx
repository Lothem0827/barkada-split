import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DesignSystemGallery } from "@/components/design-system/gallery"

export const metadata: Metadata = {
  title: "Design System",
  robots: { index: false, follow: false },
}

export default function DesignSystemPage() {
  if (process.env.NODE_ENV === "production") notFound()
  return <DesignSystemGallery />
}
