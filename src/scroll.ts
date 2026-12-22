/**
 * In-page links scroll by script: with hash routing the URL hash is the route.
 * Smoothness comes from CSS `scroll-behavior`, which is off for reduced motion.
 */
export function scrollToSection(href: string) {
  document.querySelector(href)?.scrollIntoView()
}

export function scrollToTop() {
  window.scrollTo({ top: 0 })
}
