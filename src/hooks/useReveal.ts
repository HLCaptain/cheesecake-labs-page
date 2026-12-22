import { useEffect, useRef } from 'react'

/** Adds `.visible` to the `.animate-on-scroll` children once the element scrolls into view. */
export function useReveal<T extends HTMLElement>(threshold = 0.1) {
  const ref = useRef<T>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        entry.target.querySelectorAll('.animate-on-scroll').forEach((el) => el.classList.add('visible'))
        observer.disconnect()
      },
      { threshold },
    )
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [threshold])

  return ref
}
