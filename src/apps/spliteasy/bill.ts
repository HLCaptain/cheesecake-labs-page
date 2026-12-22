/**
 * The arithmetic of the receipt act, free of any drawing. The tear crosses each
 * dish at some point of the paper's width; that point decides who pays for it.
 */
export interface Dish {
  name: string
  cents: number
}

export type Share = 'you' | 'ben' | 'half'

/** The bill on the landing. Dishes and prices are those of SplitEasy's own demo receipt. */
export const bill: { place: string; dishes: Dish[] } = {
  place: 'Danube Bistro',
  dishes: [
    { name: 'Truffle risotto', cents: 1800 },
    { name: 'Margherita', cents: 1250 },
    { name: 'Caprese salad', cents: 1000 },
    { name: 'Negroni', cents: 900 },
    { name: 'Tiramisu', cents: 750 },
  ],
}

/** Everything between these two points of the width halves the dish, so a straight pull is a fair split. */
const halfFrom = 0.34
const halfTo = 0.66

/** `x` is where the tear crosses the dish: 0 is the left edge of the paper, 1 the right. Your strip is the left one. */
export function shareAt(x: number): Share {
  if (x < halfFrom) return 'ben'
  if (x > halfTo) return 'you'
  return 'half'
}

export interface Totals {
  you: number
  ben: number
}

/** What each person owes for the dishes split so far, in cents. Always adds up to those dishes exactly. */
export function totals(dishes: Dish[], shares: (Share | null)[]): Totals {
  const sum = { you: 0, ben: 0 }
  let oddHalves = 0
  dishes.forEach((dish, i) => {
    const share = shares[i]
    if (!share) return
    if (share !== 'half') {
      sum[share] += dish.cents
      return
    }
    const small = Math.floor(dish.cents / 2)
    // The cent that cannot be halved goes to each person in turn.
    const yours = dish.cents % 2 && oddHalves++ % 2 === 0 ? small + 1 : small
    sum.you += yours
    sum.ben += dish.cents - yours
  })
  return sum
}

export const money = (cents: number) => `€${(cents / 100).toFixed(2)}`
