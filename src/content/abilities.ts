import type { AppId } from '../apps/apps'

/** What each app does, in three steps: a few words, then one or two sentences. Only what the app does today. */
export const abilities: Record<AppId, [title: string, text: string][]> = {
  mindshift: [
    ['Choose the apps', 'Pick the apps that pull you away. Only those are blocked.'],
    ['Set the hours', 'A start, an end and the days you want, or the whole day.'],
    ['Do something else instead', 'Open a blocked app and MindShift shows your habits for today. Mark one as done and the app closes.'],
  ],
  spliteasy: [
    ['Add the receipt', 'Add a photo or a PDF, and its items and prices are read for you.'],
    ['Choose who pays for what', 'Give each item to one person, or share it between several.'],
    ['Share the totals', 'Each person sees what they owe, worked out to the cent.'],
  ],
  lexidash: [
    ['Start a race', 'Practise against three bots: Nova, Zephyr and Kite.'],
    ['Solve the grids', 'Guess the hidden word in six tries, then the next grid comes.'],
    ['Watch the race', 'Every letter you find moves your bar forward, beside the bots’.'],
  ],
  buszozas: [
    ['Pass the phone', 'Two to eight players share one phone. The game is in Hungarian.'],
    ['Guess the cards', 'Higher or lower, red or black: each player guesses as the cards are dealt.'],
    ['Board the bus', 'Whoever keeps the most cards boards the bus and must guess five cards in a row.'],
  ],
}
