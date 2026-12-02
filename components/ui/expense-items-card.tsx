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
      className={cn(
        "flex w-full flex-col overflow-hidden rounded-4xl bg-background",
        className
      )}
      {...props}
    >
      {rows.map((row, index) => (
        <div
          key={index}
          className={cn("p-5", index < rows.length - 1 && "border-b border-divider-light")}
        >
          {row}
        </div>
      ))}
    </div>
  )
}

export { ExpenseItemsCard }
