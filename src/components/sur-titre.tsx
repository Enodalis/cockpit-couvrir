import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** SurTitre du design system : 12 px, capitales, espacement 0,16em, brume. */
export function SurTitre({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-xs font-medium uppercase tracking-capitales text-brume", className)}>{children}</p>;
}
