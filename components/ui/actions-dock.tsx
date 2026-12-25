import {
  Children,
  Fragment,
  isValidElement,
  type ComponentProps,
  type ReactNode,
} from "react"

import { cn } from "cn"

function dockItems(children: ReactNode): ReactNode[] {
  const items: ReactNode[] = []
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return
    if (child.type === Fragment) {
      items.push(
        ...dockItems((child.props as { children?: ReactNode }).children)
      )
      return
    }
    items.push(child)
  })
  return items
}

function ActionsDock({
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "children"> & { children?: ReactNode }) {
  const items = dockItems(children)
  const fill = items.length > 1

  return (
    <div
      data-slot="actions-dock"
      className={cn(
        "flex w-full flex-col items-center bg-linear-to-b from-transparent to-background p-4",
        className
      )}
      {...props}
    >
      <div
        data-slot="actions-dock-bar"
        className={cn("flex items-center gap-2", fill && "w-full")}
      >
        {fill
          ? items.map((item, index) => (
              <div key={index} className="min-w-0 flex-1 [&>*]:w-full">
                {item}
              </div>
            ))
          : items}
      </div>
    </div>
  )
}

export { ActionsDock }
