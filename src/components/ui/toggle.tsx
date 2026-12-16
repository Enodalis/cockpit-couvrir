"use client"

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// Habillé par le design system (le sélecteur de période, docs/design-system.md) : libellé Inter 500 14 `brume`, sans
// fond ni contour ; pressé, `foin` sur `nuit-haute`, contour 1 `nuit-trait`, arrondi 8. Cible de 44 de haut au moins.
// Survolé (segment inactif) : texte `foin`, sans fond, fondu de 120 ms (lot 11). Appuyé 0,7 ; focus contour 3 `brume`
// décalé de 2. Aucune couleur de l'échelle.
const toggleVariants = cva(
  "group/toggle inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-transparent px-3 text-sm font-medium whitespace-nowrap text-brume tabular-nums outline-none active:opacity-70 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brume disabled:pointer-events-none disabled:opacity-40 transition-colors duration-120 hover:text-foin motion-reduce:transition-none aria-pressed:border-nuit-trait aria-pressed:bg-nuit-haute aria-pressed:text-foin [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-transparent",
      },
      size: {
        default: "",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Toggle, toggleVariants }
