import { useEffect, useSyncExternalStore } from 'react'
import logo from '../assets/logo.svg'
import { DEVICES, findPractice, PRACTICES } from '../practices'
import { isDue, useProgress } from '../progress/store'
import { Home } from './Home'
import { Notebook } from './Notebook'
import { Practice } from './Practice'
import { Sheet } from './Sheet'

/** Direcciones: #aparato, #practica, #hoja-practica y #cuaderno. */
const useHash = () =>
  useSyncExternalStore(
    (f) => {
      window.addEventListener('hashchange', f)
      return () => window.removeEventListener('hashchange', f)
    },
    () => window.location.hash.slice(1),
  )

function View({ hash }: { hash: string }) {
  if (hash === 'cuaderno') return <Notebook />
  const isSheet = hash.startsWith('hoja-')
  const found = findPractice(isSheet ? hash.slice(5) : hash)
  if (found) return isSheet ? <Sheet key={hash} {...found} /> : <Practice key={hash} {...found} />
  const device = DEVICES.find((d) => d.id === hash) ?? DEVICES[0]
  return <Home key={device.id} device={device} />
}

export function App() {
  const hash = useHash()
  const progress = useProgress()
  const due = PRACTICES.filter(({ practice }) => isDue(progress[practice.id])).length
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [hash])
  return (
    <>
      <header className="top">
        <a href={`#${DEVICES[0].id}`} className="brand"><img src={logo} alt="" width={36} height={36} />Destripa</a>
        <a href="#cuaderno" className="book" aria-current={hash === 'cuaderno' ? 'page' : undefined}>
          Cuaderno{due > 0 && <span>{due} {due === 1 ? 'repaso' : 'repasos'}</span>}
        </a>
      </header>
      <View hash={hash} />
    </>
  )
}
