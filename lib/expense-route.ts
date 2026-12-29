const EXPENSE_PATH = /^\/lakad\/([^/]+)\/expense\/([^/]+)\/?$/

export function expenseSummaryPath(tripId: string, expenseId: string) {
  return "/lakad/" + tripId + "/expense/" + expenseId
}

export function tripPath(tripId: string) {
  return "/lakad/" + tripId
}

export function parseExpenseSummaryPath(pathname: string) {
  const match = EXPENSE_PATH.exec(pathname)
  if (!match?.[1] || !match[2]) return null
  return { tripId: match[1], expenseId: match[2] }
}

export function expenseIdFromSlug(slug: string[] | undefined) {
  if (!slug || slug.length !== 2 || slug[0] !== "expense" || !slug[1]) return null
  return slug[1]
}
