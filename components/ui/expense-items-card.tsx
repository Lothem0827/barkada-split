import { Children, type ComponentProps, type ReactNode } from "react"

import { cn } from "cn"

function ExpenseItemsCard({
  children,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & { children: ReactNode }) {
  const rows = Children.toArray(children)
  return (
    <div
      data-slot="expense-items-card"
      className={cn("flex w-full flex-col gap-2", className)}
      {...props}
    >
      {rows.map((row, index) => (
        <div key={index}>{row}</div>
      ))}
    </div>
  )
}

export { ExpenseItemsCard }
