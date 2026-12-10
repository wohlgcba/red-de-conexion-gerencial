/** Indica si la persona pidió reducir el movimiento en su sistema operativo. */
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

/** Lleva un elemento al inicio de la ventana, con desplazamiento suave salvo que se pida reducir el movimiento. */
export function scrollToElement(element: Element | null | undefined) {
  element?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
}
