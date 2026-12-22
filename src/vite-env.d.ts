/// <reference types="vite/client" />

declare module 'virtual:sketches' {
  const sketches: { name: string; note: string; load: () => Promise<{ default: import('react').ComponentType }> }[]
  export default sketches
}
