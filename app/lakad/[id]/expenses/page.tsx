import { ExpensesListPage } from "@/components/barkada/expenses-list-view"

export default async function LakadExpensesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const { id } = await params
  const { tab } = await searchParams
  return <ExpensesListPage tripId={id} initialTab={tab === "pending" ? "pending" : "approved"} />
}
