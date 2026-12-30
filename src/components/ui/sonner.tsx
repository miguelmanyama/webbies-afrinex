"use client"

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

/**
 * Toasts du CMS — pilule « os » du wireframe (fond clair, texte nuit).
 * Thème sombre fixe : le site et le CMS n'ont pas de mode clair.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      position="bottom-center"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--bone)",
          "--normal-text": "var(--inverse-foreground)",
          "--normal-border": "var(--bone)",
          "--border-radius": "999px",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
