/**
 * The real apps, as data. Every page and every size of an app's object reads from
 * here. An app is listed only once something real stands behind it.
 */
export type AppId = 'spliteasy'

export interface StudioApp {
  id: AppId
  name: string
  /** Completes the sentence that starts with the name. */
  job: string
  /** Where the app runs today. */
  open: string
}

export const apps: Record<AppId, StudioApp> = {
  spliteasy: { id: 'spliteasy', name: 'SplitEasy', job: 'splits the bill.', open: 'https://spliteasy.hu' },
}
