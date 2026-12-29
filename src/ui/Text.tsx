import type { ReactNode } from 'react'

/** Pinta los subíndices escritos como V_pin o h_FE(mín). */
export function Sub({ children }: { children: string }) {
  const out: ReactNode[] = []
  let last = 0
  for (const m of children.matchAll(/_([\p{L}\d]+(?:\(mín\))?)/gu)) {
    out.push(children.slice(last, m.index), <sub key={m.index}>{m[1]}</sub>)
    last = m.index + m[0].length
  }
  out.push(children.slice(last))
  return <>{out}</>
}
