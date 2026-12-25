import { ExpenseDetailView } from "@/components/barkada/expense-detail-view"

export default async function ExpenseDetailPage({
  params,
}: {
  params: Promise<{ id: string; expenseId: string }>
}) {
  const { id, expenseId } = await params
  return <ExpenseDetailView tripId={id} expenseId={expenseId} />
}
