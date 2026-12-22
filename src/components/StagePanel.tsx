import { useLayoutEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { theDial } from '../dial/Dial'

/**
 * What an app shows on its field: beside its line on a wide screen, under it on a phone. A page
 * under the stage renders it, and it travels as a part of its own.
 */
export default function StagePanel({ label, children }: { label: string; children: ReactNode }) {
  const [slot, setSlot] = useState(() => theDial()?.el.panel ?? null)
  useLayoutEffect(() => {
    setSlot(theDial()!.el.panel)
    return () => theDial()?.settlePanel()
  }, [])
  useLayoutEffect(() => theDial()?.settlePanel(), [slot])
  return slot && createPortal(<div role="group" aria-label={label}>{children}</div>, slot)
}
