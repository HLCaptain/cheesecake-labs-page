const query = typeof window === 'undefined' ? null : window.matchMedia('(prefers-reduced-motion: reduce)')

export const reducedMotion = () => query?.matches ?? false

export function onReducedMotion(listener: () => void) {
  query?.addEventListener('change', listener)
  return () => query?.removeEventListener('change', listener)
}
