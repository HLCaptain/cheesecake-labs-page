import type { ReactNode } from 'react'
import type { AppId } from '../apps/apps'
import { siteOrigin } from '../site'

export interface StudioDocument {
  app: AppId
  path: string
  title: string
}

export interface Section {
  /** With its number, as the text refers to it. */
  title: string
  body: ReactNode
}

/** The apps' documents, at addresses that never change. */
export const documents: StudioDocument[] = [
  { app: 'mindshift', path: '/mindshift/privacy', title: 'Privacy Policy' },
  { app: 'mindshift', path: '/mindshift/terms', title: 'Terms & Conditions' },
]

/** A document's address as people read it. */
export const addressOf = (path: string) => new URL(siteOrigin).host + path

/** A section's part of the address. Without the number, so that a new section does not break the links after it. */
export const sectionId = (title: string) =>
  title.replace(/^[\d.\s]+/, '').replace(/['’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
