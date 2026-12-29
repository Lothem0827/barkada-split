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
        primary:
          "bg-button-primary text-icon-light-fill hover:bg-button-primary/90",
        outline:
          "bg-surface-neutral text-text-heading hover:bg-surface-neutral/80",
        secondary:
          "bg-icon-dark-fill text-icon-light-fill hover:bg-icon-dark-fill/90",
        ghost: "text-icon-sub hover:text-icon-sub/80",
        destructive:
          "text-alert-error-foreground hover:text-alert-error-foreground/80",
        link: "text-brand-strong hover:text-brand-strong/80",
      },
      size: {
        sm: "h-8 gap-1.5 px-4 text-sm [&_svg:not([class*='size-'])]:size-3.5",
        md: "h-11 gap-1.5 px-4 text-base has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        lg: "h-14 gap-2 px-6 text-base",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "md",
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
