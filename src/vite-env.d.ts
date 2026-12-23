/// <reference types="vite/client" />

declare module 'virtual:tops' {
  export const LandingTop: import('react').ComponentType<{ children: import('react').ReactNode }> | null
  export const TopSwitch: import('react').ComponentType | null
}
