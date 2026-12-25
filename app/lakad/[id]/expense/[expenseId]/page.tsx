import { ExpenseFormPage } from "@/components/barkada/expense-form-page"

export default async function EditExpensePage({
  params,
}: {
  params: Promise<{ id: string; expenseId: string }>
}) {
  const { id, expenseId } = await params
  return <ExpenseFormPage tripId={id} expenseId={expenseId} />
}
