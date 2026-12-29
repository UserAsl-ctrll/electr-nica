/** Copiar, guardar e imprimir, tanto en el navegador como dentro de la app Android (MainActivity.java). */
interface Native {
  copy(text: string): void
  print(name: string): void
  save(name: string, text: string): void
}
const app = (window as { Android?: Native }).Android

/** Dentro de un visor incrustado, el navegador bloquea imprimir y descargar. */
export const canExport = !!app || window.self === window.top

export const copyText = async (text: string) => (app ? app.copy(text) : navigator.clipboard.writeText(text))
export const printPage = (name: string) => (app ? app.print(name) : window.print())

export function saveText(name: string, text: string) {
  if (app) return app.save(name, text)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}
