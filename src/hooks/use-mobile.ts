import * as React from "react"

// La limite téléphone / PC du design system (« Grille ») : 640 px.
const MOBILE_BREAKPOINT = 640
const REQUETE = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

function abonner(rappel: () => void) {
  if (typeof window.matchMedia !== "function") return () => {}
  const mql = window.matchMedia(REQUETE)
  mql.addEventListener("change", rappel)
  return () => mql.removeEventListener("change", rappel)
}

export function useIsMobile() {
  return React.useSyncExternalStore(
    abonner,
    () => typeof window.matchMedia === "function" && window.matchMedia(REQUETE).matches,
    () => false
  )
}
