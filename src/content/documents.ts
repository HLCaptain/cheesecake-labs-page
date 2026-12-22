import type { AppId } from '../apps/apps'

export interface StudioDocument {
  app: AppId
  path: string
  title: string
}

/** The apps' documents, at addresses that never change. */
export const documents: StudioDocument[] = [
  { app: 'mindshift', path: '/mindshift/privacy', title: 'Privacy Policy' },
  { app: 'mindshift', path: '/mindshift/terms', title: 'Terms & Conditions' },
]
