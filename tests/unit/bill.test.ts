import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bill, money, shareAt, totals, type Share } from '../../src/apps/spliteasy/bill.ts'

test('a straight pull up halves every dish', () => {
  for (const x of [0.36, 0.45, 0.5, 0.55, 0.64]) assert.equal(shareAt(x), 'half')
  assert.equal(shareAt(0.1), 'ben')
  assert.equal(shareAt(0.9), 'you')
})

test('shares add up to the split dishes to the cent, for every combination', () => {
  const dishes = [...bill.dishes.slice(0, 3), { name: 'odd', cents: 333 }, { name: 'odd too', cents: 1 }]
  const options: (Share | null)[] = ['you', 'ben', 'half', null]
  for (let n = 0; n < options.length ** dishes.length; n++) {
    const shares = dishes.map((_, i) => options[Math.floor(n / options.length ** i) % options.length])
    const { you, ben } = totals(dishes, shares)
    const split = dishes.reduce((sum, dish, i) => sum + (shares[i] ? dish.cents : 0), 0)
    assert.equal(you + ben, split)
    assert.ok(Number.isInteger(you) && Number.isInteger(ben))
  }
})

test('two odd halves do not both favour the same person', () => {
  const dishes = [{ name: 'a', cents: 333 }, { name: 'b', cents: 333 }]
  assert.deepEqual(totals(dishes, ['half', 'half']), { you: 333, ben: 333 })
})

test('money keeps two decimals', () => {
  assert.equal(money(1250), '€12.50')
  assert.equal(money(5), '€0.05')
})
