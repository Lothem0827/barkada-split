import { notFound } from "next/navigation"

import { TripPage } from "@/components/barkada/shell"
import { expenseIdFromSlug } from "@/lib/expense-route"

export default async function LakadPage({
  params,
}: {
  params: Promise<{ id: string; slug?: string[] }>
}) {
  const { id, slug } = await params
  if (!slug?.length) return <TripPage tripId={id} />
  const expenseId = expenseIdFromSlug(slug)
  if (!expenseId) notFound()
  return <TripPage tripId={id} expenseId={expenseId} />
}
