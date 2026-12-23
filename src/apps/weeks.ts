import { apps } from './apps.ts'

/**
 * The weeks behind the ruler. Week 01 starts on the day the first app came out, and a week is
 * seven days, counted in UTC so that no time zone moves one. The challenge is open-ended:
 * nothing here knows how many weeks there will be.
 */
const day = 864e5
const start = Date.parse(apps[0].date)
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** 0 for week 01. */
export const weekOf = (time: string | number) => Math.floor((new Date(time).getTime() - start) / (7 * day))
export const weekNumber = (week: number) => String(week + 1).padStart(2, '0')

export function shortDate(time: string | number) {
  const date = new Date(time)
  return `${date.getUTCDate()} ${months[date.getUTCMonth()].slice(0, 3)}`
}
export const fullDate = (time: string) => `${shortDate(time)} ${new Date(time).getUTCFullYear()}`

/** "November 2026" */
export const monthOf = (time: string) => `${months[new Date(time).getUTCMonth()]} ${new Date(time).getUTCFullYear()}`

/** "21 to 27 Dec" */
export function weekDays(week: number) {
  const [first, last] = [0, 6].map((n) => shortDate(start + (week * 7 + n) * day))
  const sameMonth = first.split(' ')[1] === last.split(' ')[1]
  return `${sameMonth ? first.split(' ')[0] : first} to ${last}`
}

export interface Weeks {
  /** The week of each stop on the dial: one per app, then the one in development. */
  stops: number[]
  /** Weeks before the present one that have no app. */
  quiet: number[]
  /** Whether the week in development is the one the visitor is in; otherwise it is the next. */
  current: boolean
}

/** The week in development is the current one, or the next while the current week already has its app. */
export function weeksIn(current: number): Weeks {
  const taken = apps.map((app) => weekOf(app.date))
  const present = Math.max(current, Math.max(...taken) + 1)
  const quiet = Array.from({ length: present }, (_, week) => week).filter((week) => !taken.includes(week))
  return { stops: [...taken, present], quiet, current: present === current }
}
