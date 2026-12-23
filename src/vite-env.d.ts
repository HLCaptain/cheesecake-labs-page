/// <reference types="vite/client" />

declare module 'virtual:sketches' {
  const sketches: { name: string; note: string; load: () => Promise<{ default: import('react').ComponentType }> }[]
  export default sketches
}

declare module 'virtual:tops' {
  export const LandingTop: import('react').ComponentType<{ children: import('react').ReactNode }> | null
  export const TopSwitch: import('react').ComponentType | null
}
