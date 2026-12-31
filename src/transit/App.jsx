import { useState, useEffect, useRef } from 'react'
import { serialiseProject } from '../utils/projectSchema'
import { AUTOSAVE_BACKUP_KEY } from '../utils/storage'
import { moveTaskAfterPredecessors, validateDependencyGraph } from '../utils/dependencyGraph'
import ScheduleWarnings from '../components/ScheduleWarnings'
import CustomGantt from './components/CustomGantt'
import TaskTable from './components/TaskTable'
import { Modal } from './components/Modal'
import { Editor } from './components/BottomSheet'
import { Importer } from './components/ImportModal'
import { addDays, localDate, readProject } from './utils/project'
import { generateSampleData } from './utils/example'
import { PALETTES, download, exportFigure } from './utils/figure'

const key = 'gantt-app-v1'
const blank = { tasks: [], categoryColors: {}, chartTitle: '' }
const defaults = {
  density: 'normal',
  zoom: 1,
  viewMode: 'Quarter',
  labelMode: 'classic',
  labelWidth: 296,
  tableHeight: 360,
  font: 'inherit',
  fontsize: 16,
  exportScale: 2,
  arrows: true,
}
function preferences() {
  const values = { ...defaults, viewMode: window.innerWidth < 760 ? 'Year' : 'Quarter' }
  try {
    for (const [name, initial] of Object.entries(defaults)) {
      const raw = localStorage.getItem('gantt-' + name)
      if (raw)
        values[name] =
          typeof initial === 'number'
            ? Number(raw) || initial
            : typeof initial === 'boolean'
              ? raw === 'true'
              : raw
    }
    values.theme = localStorage.getItem('gx-theme') || 'system'
  } catch {
    values.theme = 'system'
  }
  return values
}
function initial() {
  try {
    const raw = localStorage.getItem(key)
    const saved = raw ?? localStorage.getItem(AUTOSAVE_BACKUP_KEY)
    return { project: saved === null ? blank : readProject(saved), raw }
  } catch {
    try {
      const backup = localStorage.getItem(AUTOSAVE_BACKUP_KEY)
      if (backup) return { project: readProject(backup), blocked: true }
    } catch {
      /* Both copies are unavailable. */
    }
    return { project: blank, blocked: true }
  }
}
function example() {
  return { tasks: generateSampleData(), chartTitle: 'Community health study', categoryColors: {} }
}
function range(tasks) {
  const fmt = (value) =>
    new Date(value).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })
  return (
    fmt(tasks.map((t) => t.start).sort()[0]) +
    ' – ' +
    fmt(
      tasks
        .map((t) => t.end)
        .sort()
        .at(-1),
    )
  )
}
function App() {
  const [loaded] = useState(initial)
  const [project, setProject] = useState(loaded.project)
  const [prefs, setPrefs] = useState(preferences)
  const [future, setFuture] = useState([])
  const main = useRef()
  function tableReady() {
    const invalid = main.current?.querySelector(
      '.table input:invalid, .table input[aria-invalid="true"]',
    )
    if (!invalid) return true
    if (modal) close()
    requestAnimationFrame(() => {
      invalid.focus()
      invalid.scrollIntoView({ block: 'center', inline: 'center' })
      invalid.reportValidity()
    })
    return false
  }
  const [history, setHistory] = useState([])
  const [modal, open] = useState('')
  const [edit, setEdit] = useState(null)
  const [filter, setFilter] = useState('')
  const [pkg, setPkg] = useState('')
  const [pending, setPending] = useState(null)
  const [table, toggle] = useState(false)
  const [error, setError] = useState('')
  const [exportUnit, setExportUnit] = useState('')
  const [zoomProof, setZoomProof] = useState(false)
  const [points, setPoints] = useState(0)
  const [message, announce] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(
    loaded.blocked
      ? 'Autosave unavailable. Existing data protected. Save a copy.'
      : loaded.raw
        ? 'Saved in this browser'
        : 'Local only',
  )
  const last = useRef(loaded.raw)
  const figure = useRef()
  const { tasks, categoryColors, chartTitle } = project
  const empty = !tasks.length
  const sample = empty ? example() : project
  const categories = [...new Set(sample.tasks.map((t) => t.category).filter(Boolean))]
  const route = categories.includes(filter) && !empty ? filter : ''
  const visible = route ? tasks.filter((t) => t.category === route) : tasks
  const editing = ['Edit task', 'New task', 'New package'].includes(modal)
  const colors = Object.fromEntries(
    categories.map((c, i) => [
      c,
      Object.hasOwn(sample.categoryColors, c) ? sample.categoryColors[c] : PALETTES.default[i % 10],
    ]),
  )
  function pref(name, value) {
    setPrefs((p) => ({ ...p, [name]: value }))
    try {
      localStorage.setItem(name === 'theme' ? 'gx-theme' : 'gantt-' + name, value)
    } catch {
      /* preferences stay in memory */
    }
  }
  useEffect(() => {
    const mq = window.matchMedia('(max-width:759px)')
    function resized() {
      try {
        if (localStorage.getItem('gantt-viewMode')) return
      } catch {
        /* use viewport */
      }
      setPrefs((p) => ({ ...p, viewMode: mq.matches ? 'Year' : 'Quarter' }))
    }
    mq.addEventListener('change', resized)
    return () => mq.removeEventListener('change', resized)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme
  }, [prefs.theme])
  const warning =
    loaded.blocked || status.startsWith('Another tab') || status.startsWith('Autosave failed')
  function close() {
    setExportUnit('')
    setZoomProof(false)
    open('')
    setError('')
  }
  function save(next) {
    setProject(next)
    if (loaded.blocked) return
    try {
      if (last.current !== localStorage.getItem(key)) {
        setStatus('Another tab changed this plan. Save a copy before reloading.')
        return
      }
      const value = JSON.stringify(serialiseProject(next))
      if (last.current) localStorage.setItem(AUTOSAVE_BACKUP_KEY, last.current)
      localStorage.setItem(key, value)
      last.current = value
      setStatus('Saved in this browser')
    } catch {
      setStatus('Autosave failed. Save a copy.')
    }
  }
  function commit(next) {
    if (JSON.stringify(next) === JSON.stringify(project)) return
    setFuture([])
    setHistory((h) => [...h.slice(-29), project])
    save(next)
  }
  function undo() {
    if (!history.length) return
    setFuture((f) => [...f, project])
    announce('Last change undone.')
    save(history.at(-1))
    setHistory(history.slice(0, -1))
  }
  function redo() {
    if (!future.length) return
    setHistory((h) => [...h, project])
    save(future.at(-1))
    setFuture(future.slice(0, -1))
    announce('Change restored.')
  }
  useEffect(() => {
    function handle(e) {
      if (modal || e.target.matches('input,textarea,select')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  })
  function change(t) {
    if (route && route !== t.category) setFilter('')
    announce(t.name + ' updated, ' + t.start + ' to ' + t.end + '.')
    const exists = tasks.some((row) => row.id === t.id)
    commit({
      ...project,
      tasks: exists ? tasks.map((row) => (row.id === t.id ? t : row)) : [...tasks, t],
    })
  }
  function remove(t) {
    const index = tasks.findIndex((v) => v.id === t.id)
    announce(t.name + ' removed with its links. Undo to restore.')
    requestAnimationFrame(() => {
      const rows = document.querySelectorAll('.activity')
      ;(rows[Math.min(index, rows.length - 1)] || document.querySelector('main header button'))?.focus()
    })
    commit({
      ...project,
      tasks: tasks
        .filter((row) => row.id !== t.id)
        .map((row) => ({
          ...row,
          dependencies: row.dependencies
            .split(',')
            .map((s) => s.trim())
            .filter((id) => id !== t.id)
            .join(', '),
        })),
    })
  }
  function move(t, delta) {
    const rows = [...tasks],
      i = rows.findIndex((row) => row.id === t.id)
    if (route) {
      const adjacent = visible[visible.findIndex((row) => row.id === t.id) + delta]
      if (!adjacent) return
      const j = rows.indexOf(adjacent)
      rows[i] = adjacent
      rows[j] = t
      commit({ ...project, tasks: rows })
      return
    }
    if (!rows[i + delta]) return
    rows.splice(i, 1)
    rows.splice(i + delta, 0, t)
    commit({ ...project, tasks: rows })
  }
  function editor(task, newPackage = false) {
    if (!tableReady()) return
    setEdit(task)
    open(tasks.some((t) => t.id === task.id) ? 'Edit task' : newPackage ? 'New package' : 'New task')
  }
  function add(newPackage = false) {
    const start = visible.at(-1)?.end || localDate(new Date())
    editor(
      {
        id: 'task-' + (crypto.randomUUID?.() || Date.now()),
        name: '',
        start,
        end: addDays(start, 30),
        category: newPackage === true ? '' : route || tasks.at(-1)?.category || '',
        dependencies: '',
        progress: 0,
      },
      newPackage,
    )
  }
  function replace(next) {
    if (!tableReady()) return
    if (!empty || chartTitle) {
      setPending(next)
      open('Replace current project?')
    } else {
      commit(next)
      close()
    }
  }
  function backup() {
    if (!tableReady()) return
    download(
      new Blob([JSON.stringify(serialiseProject(project), null, 2)], { type: 'application/json' }),
      'gantt-project.json',
    )
  }
  function pack(c) {
    setPkg(c)
    open('Work package')
  }
  function select(name, label, choices) {
    return (
      <label>
        {label}
        <select
          value={prefs[name]}
          onChange={(e) =>
            pref(name, typeof defaults[name] === 'number' ? Number(e.target.value) : e.target.value)
          }
        >
          {choices.map((c) => (
            <option key={c} value={c}>
              {name === 'font' ? (c === 'inherit' ? 'Default' : c.split(',')[0].replaceAll("'", '')) : c}
            </option>
          ))}
        </select>
      </label>
    )
  }
  const previewUnit = exportUnit || prefs.viewMode
  const proof = (
    <div className={zoomProof ? 'proof magnified' : 'proof'}>
      <CustomGantt
        print
        figureRef={figure}
        project={sample}
        prefs={{ ...prefs, viewMode: previewUnit }}
        colors={colors}
        onMeasure={setPoints}
      />
    </div>
  )
  const actions = { onEdit: editor, onChange: change, onRemove: remove, onMove: move, colors, prefs }
  const milestone = sample.tasks.some((t) => t.start === t.end)
  const settings = <button onClick={() => open('Figure settings')}>Figure settings</button>
  const importer = <button onClick={() => open('Import')}>Import</button>
  const copy = (
    <button disabled={empty && !chartTitle} onClick={backup}>
      Save a copy
    </button>
  )
  const taskButton = (
    <button className="primary add" onClick={() => add()}>
      <svg width="14" height="14" aria-hidden="true">
        <path d="M0 7h14M7 0v14" stroke="currentColor" strokeWidth="2" />
      </svg>
      Add task
    </button>
  )
  return (
    <>
      <nav aria-label="Project workflow">
        <strong>
          <svg width="37" height="34" viewBox="0 0 37 34" fill="none" aria-hidden="true">
            <path d="M2 26H12L28 8H36" stroke="#ffc745" strokeWidth="6" />
            <path d="M2 8H11L27 26H36" stroke="#47c6b5" strokeWidth="6" />
            <circle cx="20" cy="17" r="4" fill="white" />
          </svg>
          Gantt Builder
        </strong>
        <button onClick={() => open('Project')}>Project</button>
        <div className="desktop">
          {importer}
          {copy}
        </div>
        <span role="status" className="status">
          {warning ? 'Unsaved changes' : status}
        </span>
        <div className="desktop">{settings}</div>
        {!empty && (
          <button className="primary" onClick={() => tableReady() && open('Export figure')}>
            Export figure{' '}
            <svg
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M8 1v10M4 7l4 4 4-4M1 10v5h14v-5" />
            </svg>
          </button>
        )}
      </nav>
      {warning && (
        <div className="warning" role="alert">
          <span>{status}</span>
          {copy}
        </div>
      )}
      <div className="sr" role="status">
        {message}
      </div>
      <main ref={main} className={empty ? 'empty' : 'plan'}>
        {empty ? (
          <>
            <header>
              <h1>{chartTitle || 'Start a grant timeline'}</h1>
              <button className="primary" onClick={() => add()}>
                Add first task
              </button>
              <button className="outline" onClick={() => open('Import')}>
                Open or import
              </button>
            </header>
            <div className="example">
              <span>Example grant · {sample.chartTitle}</span>
              <button onClick={() => replace(sample)}>Use example</button>
            </div>
          </>
        ) : (
          <header>
            <div className="study">
              <h1>
                <button
                  onClick={() => open('Project title')}
                  aria-label={'Edit project title, ' + (chartTitle || 'Untitled project')}
                >
                  {chartTitle || 'Untitled project'}
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 20 20"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <path d="M3 13 14 2l4 4L7 17l-5 1zM11 5l4 4" />
                  </svg>
                </button>
              </h1>
              <span className="range">
                {range(tasks)} · {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'} ·{' '}
                {categories.length} work {categories.length === 1 ? 'package' : 'packages'}
                {!warning && (
                  <small className="mobile" role="status">
                    {status}
                  </small>
                )}
              </span>
            </div>{' '}
            <button disabled={!history.length} onClick={undo}>
              <svg width="18" height="18" aria-hidden="true">
                <path
                  d="M7 3 2 8l5 5M2 8h8q6 0 6 7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
              </svg>
              Undo
            </button>
            {future.length > 0 && <button onClick={redo}>Redo</button>}
            {taskButton}
          </header>
        )}
        <div className="workspace">
          {!empty && (
            <aside className="routes" aria-label="Work packages">
              <h3>Work packages</h3>
              <button aria-pressed={!route} onClick={() => tableReady() && setFilter('')}>
                All tasks <small>{tasks.length}</small>
              </button>
              {categories.map((c) => (
                <div className="route" key={c}>
                  <button
                    aria-label={'Filter ' + c}
                    aria-pressed={route === c}
                    onClick={() => tableReady() && setFilter(route === c ? '' : c)}
                  >
                    <i style={{ background: colors[c] }} />
                    <span>{c}</span>
                    <small>{tasks.filter((t) => t.category === c).length}</small>
                  </button>
                  <button
                    aria-label={'Edit package ' + c}
                    title={'Edit package ' + c}
                    onClick={() => tableReady() && pack(c)}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 20 20"
                      aria-hidden="true"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    >
                      <path d="M3 13 14 2l4 4L7 17l-5 1zM11 5l4 4" />
                    </svg>
                  </button>
                </div>
              ))}
              <button onClick={() => add(true)} title="Create a package with its first task">
                <svg width="14" height="14" aria-hidden="true">
                  <path d="M0 7h14M7 0v14" stroke="currentColor" strokeWidth="2" />
                </svg>
                Package
              </button>
            </aside>
          )}
          <div className="canvas">
            {!empty && (
              <>
                <section className="tools">
                  <button aria-pressed={!table} onClick={() => tableReady() && toggle(false)}>
                    Timeline
                  </button>
                  <button aria-expanded={table} onClick={() => tableReady() && toggle(!table)}>
                    {table ? 'Hide task table' : 'Task table'}
                  </button>
                  <select
                    aria-label="Time scale"
                    value={prefs.viewMode}
                    onChange={(e) => pref('viewMode', e.target.value)}
                  >
                    {['Week', 'Month', 'Quarter', 'Year'].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>

                  <div className="flex">
                    <button
                      aria-label="Zoom out"
                      disabled={prefs.zoom <= 0.5}
                      onClick={() => pref('zoom', Math.max(0.5, Math.round(prefs.zoom * 10 - 1) / 10))}
                    >
                      −
                    </button>
                    <button onClick={() => pref('zoom', 1)}>{Math.round(prefs.zoom * 100)}%</button>
                    <button
                      aria-label="Zoom in"
                      disabled={prefs.zoom >= 2}
                      onClick={() => pref('zoom', Math.min(2, Math.round(prefs.zoom * 10 + 1) / 10))}
                    >
                      +
                    </button>
                  </div>
                </section>
                <ScheduleWarnings
                  warnings={validateDependencyGraph(tasks).scheduleWarnings}
                  isMobile={window.innerWidth < 760}
                  onMove={(id) =>
                    tableReady() && commit({ ...project, tasks: moveTaskAfterPredecessors(tasks, id) })
                  }
                />
                {route && (
                  <div className="filterNote">
                    Showing {route} · Exports include all tasks{' '}
                    <button onClick={() => tableReady() && setFilter('')}>Show all</button>
                  </div>
                )}
                {table && (
                  <>
                    <TaskTable tasks={visible} allTasks={tasks} {...actions} setPref={pref} />
                    {taskButton}
                  </>
                )}
              </>
            )}
            {empty ? (
              <div inert>
                <CustomGantt
                  project={sample}
                  prefs={{ ...defaults, viewMode: prefs.viewMode, arrows: false }}
                  colors={colors}
                />
              </div>
            ) : (
              <CustomGantt
                project={{ ...project, tasks: visible }}
                calendarTasks={tasks}
                selected={editing ? edit?.id : null}
                {...actions}
                onWidth={(v) => pref('labelWidth', v)}
              />
            )}
            <section className="legend">
              {!empty && (
                <>
                  <span>Drag a bar to move it or either end to resize.</span>
                  <button onClick={() => open('Help')}>Help</button>
                </>
              )}
              {tasks.some((t) => t.progress > 0 && t.start !== t.end) && (
                <span>
                  <i className="progressKey" />
                  Progress
                </span>
              )}
              {milestone && (
                <span>
                  <i className="diamond" />
                  Milestone
                </span>
              )}
              {!empty && (
                <button className="mobile" onClick={() => open('Figure settings')}>
                  Figure settings
                </button>
              )}
            </section>
          </div>
        </div>
      </main>
      {modal && (
        <Modal
          side={editing}
          title={modal}
          close={close}
          wide={modal === 'Export figure' || modal === 'Figure settings'}
        >
          {modal === 'Project' && (
            <div className="menu">
              {select('theme', 'Appearance', ['system', 'light', 'dark'])}
              {importer}
              {copy}
              <button onClick={() => replace(example())}>Use example</button>
              <button onClick={() => replace(blank)}>Clear project</button>
              {settings}
              <select
                aria-label="Time scale"
                value={prefs.viewMode}
                onChange={(e) => pref('viewMode', e.target.value)}
              >
                {['Week', 'Month', 'Quarter', 'Year'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>

              <a href="/about">About Gantt Builder</a>
              <a href="/classic">Classic editor</a>
              <p>{status}</p>
              <a href="https://github.com/happykhan/gantt-app" target="_blank" rel="noreferrer">
                Gantt Builder v{__APP_VERSION__} on GitHub
              </a>
            </div>
          )}
          {modal === 'Import' && <Importer load={replace} />}
          {modal === 'Replace current project?' && (
            <>
              <p>
                {pending === blank
                  ? 'Clear this timeline?'
                  : 'Open ' +
                    (pending.chartTitle || 'a project') +
                    ' with ' +
                    pending.tasks.length +
                    ' tasks?'}{' '}
                This replaces the current plan in this browser. You can undo until you reload.
              </p>
              <footer>
                {copy}
                <button
                  className="primary"
                  onClick={() => {
                    setFilter('')
                    commit(pending)
                    close()
                  }}
                >
                  {pending === blank ? 'Clear' : 'Replace'}
                </button>
              </footer>
            </>
          )}
          {modal === 'Project title' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                commit({ ...project, chartTitle: e.target.elements.title.value.trim() })
                close()
              }}
            >
              <label>
                Title
                <input name="title" defaultValue={chartTitle} autoFocus />
              </label>
              <button className="primary">Save title</button>
            </form>
          )}
          {editing && (
            <Editor
              creatingPackage={modal === 'New package'}
              tasks={tasks}
              task={edit}
              colors={empty ? {} : colors}
              save={(t) => {
                change(t)
                close()
              }}
              remove={(t) => {
                remove(t)
                close()
              }}
            />
          )}
          {modal === 'Work package' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const { name, color } = e.target.elements
                const next = name.value.trim()
                if (!next || (next !== pkg && categories.includes(next))) {
                  setError('Choose a unique work package name.')
                  return
                }
                const updated = { ...categoryColors }
                if (route === pkg) setFilter(next)
                delete updated[pkg]
                commit({
                  ...project,
                  categoryColors: { ...updated, [next]: color.value },
                  tasks: tasks.map((t) => (t.category === pkg ? { ...t, category: next } : t)),
                })
                close()
              }}
            >
              <label>
                Name
                <input name="name" defaultValue={pkg} required />
              </label>
              <label>
                Colour
                <input type="color" name="color" defaultValue={colors[pkg]} />
              </label>
              <button className="primary">Save package</button>
            </form>
          )}
          {modal === 'Figure settings' && (
            <div className="settingsSplit">
              <div>
                <div className="pair">
                  {select('density', 'Row spacing', ['compact', 'normal', 'spacious'])}
                  {select('labelMode', 'Labels', ['classic', 'inline'])}
                </div>
                {select('font', 'Chart font', [
                  'inherit',
                  'Inter, system-ui, sans-serif',
                  'Arial, sans-serif',
                  'Georgia, serif',
                  "'Times New Roman', serif",
                  "'Courier New', monospace",
                ])}
                <div className="pair">
                  {select(
                    'fontsize',
                    'Text size (px)',
                    Array.from({ length: 27 }, (_, i) => 6 + i),
                  )}
                  {select('exportScale', 'Image scale', [1, 2, 3, 4])}
                </div>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={prefs.arrows}
                    onChange={(e) => pref('arrows', e.target.checked)}
                  />
                  Show dependency arrows
                </label>
                {!empty && categories.length > 0 && (
                  <fieldset>
                    <legend>Replace work package colours</legend>
                    {Object.entries(PALETTES).map(([name, palette]) => (
                      <button
                        key={name}
                        className="palette"
                        onClick={() => {
                          commit({
                            ...project,
                            categoryColors: Object.fromEntries(
                              categories.map((c, i) => [c, palette[i % palette.length]]),
                            ),
                          })
                        }}
                      >
                        {name}
                        <span>
                          {palette.map((color, i) => (
                            <i key={i} style={{ background: color }} />
                          ))}
                        </span>
                      </button>
                    ))}
                  </fieldset>
                )}
              </div>
              <div className="liveProof">
                {proof}
                <p>Figure preview · {empty ? 'Example grant' : previewUnit}</p>
              </div>
            </div>
          )}
          {modal === 'Export figure' && (
            <>
              <div className="proofControls">
                <label>
                  Export timeline
                  <select value={previewUnit} onChange={(e) => setExportUnit(e.target.value)}>
                    {['Week', 'Month', 'Quarter', 'Year'].map((unit) => (
                      <option key={unit}>{unit}</option>
                    ))}
                  </select>
                </label>
                <strong aria-live="polite">A4 activity text ≈ {points.toFixed(1)} pt</strong>
                <button className="outline" onClick={() => setZoomProof(!zoomProof)}>
                  {zoomProof ? 'Fit figure' : 'Zoom in'}
                </button>
              </div>
              {points > 0 && points < 8 && (
                <p role="alert">
                  Small print.{' '}
                  {['Week', 'Month'].includes(previewUnit) ? (
                    <button className="outline" onClick={() => setExportUnit('Quarter')}>
                      Use quarters
                    </button>
                  ) : (
                    'Increase text size in Figure settings or reduce the number of rows.'
                  )}
                </p>
              )}
              {proof}
              <p>
                Export timeline changes only this figure.{' '}
                {zoomProof ? 'Scroll the preview to inspect details. ' : ''}SVG keeps text editable.
                Image scale ({prefs.exportScale}×) sharpens PNG and PDF without enlarging printed text.
                Large images may use a lower scale.
              </p>
              <footer>
                {['SVG', 'PNG', 'PDF'].map((type) => (
                  <button
                    className="outline"
                    disabled={busy}
                    key={type}
                    onClick={async () => {
                      setBusy(true)
                      try {
                        await exportFigure(figure.current, type, prefs.exportScale)
                      } catch {
                        setError('Could not export the figure. Try SVG or a smaller scale.')
                      } finally {
                        setBusy(false)
                      }
                    }}
                  >
                    {type}
                  </button>
                ))}
              </footer>
            </>
          )}
          {modal === 'Help' && (
            <>
              <p>
                Select the title to rename the project. Select a row to edit dates, progress, colours or
                dependencies. Drag a bar to move it or either end to resize. For short bars use the
                editor.
              </p>
              <p>
                Tab to an activity and press Enter to edit. Left and right shift by one day, or a week
                with Shift. Up and down reorder. Delete removes a task. Use Ctrl or Command + Z to undo.
                Add Shift to redo.
              </p>
              <p>
                Select a package to filter tasks. Use its pencil to rename or recolour it. Exports always
                include all tasks. Drag the activity column boundary to resize it. Days includes both
                dates. Matching dates mark a milestone.
              </p>
              <p>
                Save a copy downloads an editable JSON file. Open it through Import. The browser holds
                one local project.
              </p>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </>
  )
}
export default App
