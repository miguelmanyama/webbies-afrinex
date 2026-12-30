import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/core/utils/cn"
import { Slot } from "radix-ui"

/** Boutons pilule du design system Afrinex (wireframes 01–06). */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2.5 rounded-full border border-transparent text-sm font-semibold tracking-[0.01em] whitespace-nowrap transition-[background-color,color,border-color,transform] duration-(--duration-fast) ease-cine outline-none active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover",
        bone: "bg-bone text-inverse-foreground hover:bg-foreground",
        outline: "border-border-strong bg-transparent text-foreground hover:border-muted-foreground",
        secondary: "bg-surface-2 text-foreground hover:bg-surface-3",
        ghost: "bg-transparent px-3 text-muted-foreground hover:bg-surface-2 hover:text-foreground",
        destructive: "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20",
        link: "h-auto rounded-none border-0 border-b border-border-strong px-0 pb-0.5 text-foreground hover:border-accent-text",
      },
      size: {
        default: "h-11 px-5",
        sm: "h-[34px] px-3.5 text-[13px]",
        xs: "h-7 gap-1.5 px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-12 px-6 text-[15px]",
        icon: "size-9",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-8",
        "icon-lg": "size-11",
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
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
