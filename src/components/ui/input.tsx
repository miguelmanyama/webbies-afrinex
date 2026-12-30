import * as React from "react"
import { cn } from "@/core/utils/cn"

/** Champ CMS (wireframe `.form-input`) : 46 px, fond surélevé, focus ambre, erreur rouge. */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-[46px] w-full min-w-0 rounded-md border border-border bg-surface-2 px-3.5 text-[15px] text-foreground transition-[border-color,background-color] duration-(--duration-fast) outline-none placeholder:text-subtle-foreground hover:border-border-strong file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-focus focus-visible:bg-surface-3 focus-visible:outline-none",
        "aria-invalid:border-destructive aria-invalid:bg-destructive/10",
        className
      )}
      {...props}
    />
  )
}

export { Input }
