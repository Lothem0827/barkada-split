import { LakadSettingsSheet } from "@/components/barkada/lakad-settings-sheet"

export default async function LakadSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <LakadSettingsSheet tripId={id} />
}
