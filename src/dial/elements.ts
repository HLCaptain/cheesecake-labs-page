/** The stage's parts (src/components/Stage.tsx) that the dial moves. */
export function stageElements(stage: HTMLElement) {
  const one = <T extends HTMLElement = HTMLElement>(selector: string) => stage.querySelector<T>(selector)!
  const all = (selector: string) => Array.from(stage.querySelectorAll<HTMLElement>(selector))
  return {
    stage,
    field: one('.fld'),
    canvas: one<HTMLCanvasElement>('.fld canvas'),
    front: one('.fg'),
    hero: one('.hero'),
    dip: one('.dip'),
    stack: one('.stack'),
    names: all('.ly').map((box) => ({
      box,
      text: box.querySelector<HTMLElement>('.nm')!,
      one: box.querySelector<HTMLElement>('.one')!,
      two: box.querySelector<HTMLElement>('.two')!,
    })),
    lines: all('.ln'),
    /** One per stop of the dial: its week on the ruler, and its words in the status row. */
    weeks: all('.st'),
    statuses: all('.wd'),
    ruler: one('.dial'),
    track: one('.trk'),
    needle: one('.needle'),
    present: one('.st.now b'),
    seam: one('.seam'),
    panel: one('.ui'),
    hanger: one('.hang'),
  }
}
export type StageElements = ReturnType<typeof stageElements>

/** The statement above the stage; it is only there on the landing. */
export function statementElements() {
  const top = document.querySelector<HTMLElement>('.top')
  if (!top) return null
  return {
    top,
    field: top.querySelector<HTMLElement>('.jf')!,
    canvas: top.querySelector<HTMLCanvasElement>('.jf canvas')!,
    title: top.querySelector<HTMLElement>('h1')!,
    halves: Array.from(top.querySelectorAll<HTMLElement>('.hl')),
  }
}
export type StatementElements = NonNullable<ReturnType<typeof statementElements>>
