import { useEffect, useMemo, useSyncExternalStore } from 'react'
import logo from '../assets/logo.svg'
import { findLesson, LESSONS, lessonKey } from '../lessons'
import { findModel } from '../models'
import { DEVICES, findPractice, PRACTICES } from '../practices'
import { isDue, useProgress, type Entry } from '../progress/store'
import { briefOf, taskOf } from '../projects'
import { findMission } from '../arduino/missions'
import { Arduino } from './Arduino'
import { Desk, FREE } from './Desk'
import { Home } from './Home'
import { Learn } from './Learn'
import { Lesson } from './Lesson'
import { Model } from './Model'
import { Notebook } from './Notebook'
import { macroPhoto } from './photos'
import { Practice } from './Practice'
import { Project, Projects } from './Projects'
import { Sheet } from './Sheet'

/** Direcciones: #aprende, #tema-x, #aparato, #desmonta-(aparato), #practica, #proyectos, #proyecto-x, #hoja-(practica o proyecto), #arduino, #mesa-x, #mesa-libre y #cuaderno. */
const useHash = () =>
  useSyncExternalStore(
    (f) => {
      window.addEventListener('hashchange', f)
      return () => window.removeEventListener('hashchange', f)
    },
    () => window.location.hash.slice(1),
  )

type Tab = 'aprende' | 'repara' | 'arduino' | 'proyectos' | 'cuaderno'
const tabOf = (hash: string): Tab => {
  const id = hash.replace(/^hoja-/, '')
  if (id === 'cuaderno') return 'cuaderno'
  if (id.startsWith('proyecto')) return 'proyectos'
  if (id === 'arduino' || id === FREE || id === 'desmonta-uno' || findMission(id)) return 'arduino'
  return findModel(id) || findPractice(id) || DEVICES.some((d) => d.id === id) ? 'repara' : 'aprende'
}

function ProjectSheet({ id, entry }: { id: string; entry: Entry }) {
  const project = entry.project!
  const brief = briefOf(project)
  const task = useMemo(() => taskOf(id, project), [id, project])
  return <Sheet task={task} title={project.name} lead={brief.about} real={brief.real} tone={{ 'data-stage': 'proyectos' }} />
}

function View({ hash }: { hash: string }) {
  const progress = useProgress()
  if (hash === 'cuaderno') return <Notebook />
  if (hash === 'proyectos') return <Projects />
  if (hash === 'arduino') return <Arduino />
  const mission = findMission(hash)
  if (mission || hash === FREE) return <Desk key={hash} mission={mission} />
  const model = findModel(hash)
  if (model) return <Model key={hash} model={model} />
  const isSheet = hash.startsWith('hoja-')
  const id = isSheet ? hash.slice(5) : hash
  const entry = progress[id]
  if (entry?.project) return isSheet ? <ProjectSheet key={hash} id={id} entry={entry} /> : <Project key={hash} id={id} entry={entry} />
  if (id.startsWith('proyecto-')) return <Projects />
  const theme = findLesson(hash)
  if (theme) return <Lesson key={hash} {...theme} />
  const found = findPractice(id)
  if (found) {
    const { practice: p, device } = found
    return isSheet ? <Sheet key={hash} task={p} title={p.piece} lead={`${p.skill}. ${device.name}.`} photo={macroPhoto(p.id)} real={p.real} tone={{ 'data-device': device.id }} /> : <Practice key={hash} {...found} />
  }
  const device = DEVICES.find((d) => d.id === hash)
  return device ? <Home key={device.id} device={device} /> : <Learn />
}

export function App() {
  const hash = useHash()
  const progress = useProgress()
  const due = [...PRACTICES.map((p) => p.practice.id), ...LESSONS.map((l) => lessonKey(l.id))].filter((id) => isDue(progress[id])).length
  const tab = tabOf(hash)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [hash])
  const link = (id: Tab, to: string, name: string) => <a href={`#${to}`} aria-current={tab === id ? 'page' : undefined}>{name}{id === 'cuaderno' && due > 0 && <span aria-label={`${due} repasos`}>{due}</span>}</a>
  return (
    <>
      <header className="top">
        <a href="#aprende" className="brand" aria-label="Destripa"><img src={logo} alt="" width={36} height={36} /><b>Destripa</b></a>
        <nav aria-label="Secciones">
          {link('aprende', 'aprende', 'Aprende')}
          {link('repara', DEVICES[0].id, 'Repara')}
          {link('arduino', 'arduino', 'Arduino')}
          {link('proyectos', 'proyectos', 'Proyectos')}
          {link('cuaderno', 'cuaderno', 'Cuaderno')}
        </nav>
      </header>
      <View hash={hash} />
    </>
  )
}
