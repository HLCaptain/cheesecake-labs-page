import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apps } from '../../src/apps/apps.ts'
import { fullDate, monthOf, weekDays, weekNumber, weekOf, weeksIn } from '../../src/apps/weeks.ts'

const last = apps.length - 1
const lastWeek = weekOf(apps[last].date)

test('weeks count from the first app, in UTC', () => {
  assert.equal(weekOf(apps[0].date), 0)
  assert.equal(weekOf('2026-11-22T23:59:59Z'), 0)
  assert.equal(weekOf('2026-11-23T00:00:00Z'), 1)
  assert.equal(weekNumber(0), '01')
  assert.equal(weekDays(5), '21 to 27 Dec')
  assert.equal(weekDays(2), '30 Nov to 6 Dec')
  assert.equal(fullDate('2026-11-23'), '23 Nov 2026')
})

test('the week in development is the current one', () => {
  const { stops, quiet, current } = weeksIn(lastWeek + 2)
  assert.deepEqual(stops, [...apps.map((app) => weekOf(app.date)), lastWeek + 2])
  assert.deepEqual(quiet, [lastWeek + 1])
  assert.equal(current, true)
})

test('it is the next one while the current week already has its app, and on a clock that runs behind', () => {
  for (const now of [lastWeek, -1]) {
    const { stops, quiet, current } = weeksIn(now)
    assert.equal(stops.at(-1), lastWeek + 1)
    assert.deepEqual(quiet, [])
    assert.equal(current, false)
  }
})

test('a month has its whole name', () => {
  assert.equal(monthOf('2026-12-07'), 'December 2026')
})
