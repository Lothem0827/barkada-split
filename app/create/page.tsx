import { CreateTripFlow } from "@/components/barkada/create-trip-flow"

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ trip?: string; add?: string }>
}) {
  const query = await searchParams
  return <CreateTripFlow tripId={query.trip} addMembers={query.add === "1"} />
}
