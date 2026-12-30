import * as React from "react"
import { cn } from "@/core/utils/cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-[110px] w-full resize-y rounded-md border border-border bg-surface-2 px-3.5 py-3 text-[15px] leading-normal text-foreground transition-[border-color,background-color] duration-(--duration-fast) outline-none placeholder:text-subtle-foreground hover:border-border-strong focus-visible:border-focus focus-visible:bg-surface-3 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:bg-destructive/10",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
