import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const tallyButtonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-full font-sans font-semibold whitespace-nowrap transition-[color,background-color,opacity] duration-75 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([fill=none])]:fill-current [&_svg:not([fill=none])_path:not([fill=none])]:fill-current [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary: "bg-button-primary text-icon-light-fill hover:bg-button-primary/90",
        secondary: "bg-icon-dark-fill text-icon-light-fill hover:bg-icon-dark-fill/90",
        neutral: "bg-surface-neutral text-text-heading hover:bg-surface-neutral/80",
        ghost: "text-icon-sub hover:text-icon-sub/80",
        link: "text-brand-strong hover:text-brand-strong/80",
        error: "text-alert-error-foreground hover:text-alert-error-foreground/80",
      },
      size: {
        lg: "h-14 gap-2 px-6 text-base",
        md: "h-11 gap-1.5 px-4 text-base",
        sm: "h-8 gap-1.5 px-4 text-sm [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
    compoundVariants: [
      { variant: "link", class: "h-auto px-0" },
      { variant: "error", class: "h-auto px-0" },
    ],
  }
)

function TallyButton({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof tallyButtonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="tally-button"
      className={cn(tallyButtonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { TallyButton, tallyButtonVariants }
