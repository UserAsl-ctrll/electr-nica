/** Editor de programas: números de línea, la línea que se está ejecutando y el error donde toca. Sin librerías. */
import { useRef } from 'react'
import type { ProgramError } from '../arduino/compile'

export function Editor({ code, onChange, error, line }: { code: string; onChange: (s: string) => void; error?: ProgramError | null; line: number }) {
  const gutter = useRef<HTMLOListElement>(null)
  const lines = code.split('\n').length
  return (
    <>
      <div className="editor">
        <ol ref={gutter} aria-hidden="true">{Array.from({ length: lines }, (_, i) => <li key={i} className={error?.line === i + 1 ? 'bad' : line === i + 1 ? 'now' : ''}>{i + 1}</li>)}</ol>
        <textarea
          aria-label="Programa" value={code} rows={Math.min(30, Math.max(12, lines + 1))} wrap="off" spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off"
          onChange={(e) => onChange(e.target.value)}
          onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop }}
          onKeyDown={(e) => {
            if (e.key !== 'Tab' || e.shiftKey) return
            e.preventDefault()
            const el = e.currentTarget
            const at = el.selectionStart
            onChange(code.slice(0, at) + '  ' + code.slice(el.selectionEnd))
            requestAnimationFrame(() => el.setSelectionRange(at + 2, at + 2))
          }}
        />
      </div>
      {error && <p role="alert" className="error">Línea {error.line}: {error.message}</p>}
    </>
  )
}
