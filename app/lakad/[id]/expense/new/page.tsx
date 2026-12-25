import { ExpenseFormPage } from "@/components/barkada/expense-form-page"

export default async function NewExpensePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ExpenseFormPage tripId={id} />
}
