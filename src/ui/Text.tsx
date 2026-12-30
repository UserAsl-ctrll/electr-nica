import type { ReactNode } from 'react'

/** Un número no se separa de su unidad al cambiar de línea. */
const glue = (t: string) => t.replace(/(\d) (?=[GMkmµnp]?(?:V|A|Ω|F|H|W|Hz|s|l|%|°C)(?![\p{L}\d]))/gu, '$1\u00a0')

/** Pinta los subíndices escritos como V_pin o h_FE(mín). */
export function Sub({ children: raw }: { children: string }) {
  const children = glue(raw)
  const out: ReactNode[] = []
  let last = 0
  for (const m of children.matchAll(/_([\p{L}\d]+(?:\(mín\))?)/gu)) {
    out.push(children.slice(last, m.index), <sub key={m.index}>{m[1]}</sub>)
    last = m.index + m[0].length
  }
  out.push(children.slice(last))
  return <>{out}</>
}
