import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding font-sans text-base font-semibold whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-75 outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([fill=none])]:fill-current [&_svg:not([fill=none])_path:not([fill=none])]:fill-current [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-button-primary text-icon-light-fill hover:bg-button-primary/90",
        outline:
          "bg-surface-neutral text-text-heading hover:bg-surface-neutral/80",
        secondary:
          "bg-icon-dark-fill text-icon-light-fill hover:bg-icon-dark-fill/90",
        ghost: "text-icon-sub hover:text-icon-sub/80",
        destructive:
          "text-alert-error-foreground hover:text-alert-error-foreground/80",
        link: "text-brand-strong hover:text-brand-strong/80",
        brand:
          "bg-button-primary text-icon-light-fill hover:bg-button-primary/90",
        inverse:
          "bg-icon-dark-fill text-icon-light-fill hover:bg-icon-dark-fill/90",
        brandLink: "text-brand-strong hover:text-brand-strong/80",
      },
      size: {
        default:
          "h-11 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-6 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-4 text-sm [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-14 gap-2 px-6",
        touch: "min-h-11 min-w-11 gap-1.5 px-3.5",
        cta: "min-h-[50px] w-full gap-2 px-4 text-base font-bold",
        dock: "min-h-14 flex-1 gap-2 px-6 py-4 text-base font-semibold",
        icon: "size-8",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
