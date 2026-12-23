import { useLayoutEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { theDial } from '../dial/Dial'

/**
 * What an app shows on its field: beside its line on a wide screen, under it on a phone; or, when it
 * `hangs`, from the app's name. A page under the stage renders it, and it travels as a part of its own.
 */
export default function StagePanel({ label, hangs = false, children }: { label: string; hangs?: boolean; children: ReactNode }) {
  const place = hangs ? 'hanger' : 'panel'
  const [slot, setSlot] = useState(() => theDial()?.el[place] ?? null)
  useLayoutEffect(() => {
    setSlot(theDial()!.el[place])
    return () => theDial()?.settlePanel()
  }, [place])
  useLayoutEffect(() => theDial()?.settlePanel(), [slot])
  return slot && createPortal(<div role="group" aria-label={label}>{children}</div>, slot)
}
