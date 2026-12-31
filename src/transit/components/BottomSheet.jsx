import { validateLinks } from '../utils/project'
import { useState } from 'react'

export function Editor({ task, tasks, colors, save, remove, creatingPackage }) {
  const [query, search] = useState('')
  const [error, warn] = useState('')
  const [draft, set] = useState(task)
  const [milestone, mark] = useState(task.start === task.end)
  const deps = draft.dependencies
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  function field(key, label, type = 'text', extra = {}) {
    return (
      <label>
        {label}
        <input
          name={key}
          type={type}
          value={draft[key]}
          onChange={(e) => set({ ...draft, [key]: e.target.value })}
          {...extra}
        />
      </label>
    )
  }
  const others = tasks.filter((t) => t.id !== task.id)
  const existing = others.length !== tasks.length
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const next = {
          ...draft,
          name: draft.name.trim(),
          category: draft.category.trim(),
          end: milestone ? draft.start : draft.end,
          progress: Number(draft.progress),
        }
        try {
          if (creatingPackage && (!next.category || Object.hasOwn(colors, next.category))) {
            warn('Enter a new work package name.')
            return
          }
          if (next.dependencies !== task.dependencies) validateLinks([...others, next])
          save(next)
        } catch (err) {
          warn(err.message)
        }
      }}
    >
      {field('name', 'Activity', 'text', { required: true, pattern: '.*\\S.*', autoFocus: true })}
      {creatingPackage && <p>Give the new package a name and add its first activity.</p>}
      {field('category', 'Work package', 'text', { required: creatingPackage, list: 'packages' })}
      <datalist id="packages">
        {!creatingPackage && Object.keys(colors).map((c) => <option key={c}>{c}</option>)}
      </datalist>
      {!creatingPackage && !!Object.keys(colors).length && (
        <div className="assign" role="group" aria-label="Assign work package">
          {Object.entries(colors).map(([key, color]) => (
            <button
              type="button"
              aria-pressed={draft.category === key}
              key={key}
              onClick={() => set({ ...draft, category: key })}
            >
              <i style={{ background: color }} />
              {key}
            </button>
          ))}
        </div>
      )}
      <label className="check">
        <input type="checkbox" checked={milestone} onChange={(e) => mark(e.target.checked)} />
        Milestone
      </label>
      <div className="pair">
        {field('start', milestone ? 'Date' : 'Start', 'date', { required: true })}
        {!milestone && field('end', 'End', 'date', { required: true, min: draft.start })}
      </div>
      {!milestone && draft.start && draft.start === draft.end && (
        <p role="status">Matching dates save as a milestone. Choose a later end date for a bar.</p>
      )}
      <div className="pair">
        {field('progress', 'Progress (%)', 'number', { min: 0, max: 100 })}
        <label>
          Task colour
          <input
            type="color"
            value={draft.color || colors[draft.category] || '#006c67'}
            onChange={(e) => set({ ...draft, color: e.target.value })}
          />
        </label>
      </div>
      {draft.color && (
        <button type="button" onClick={() => set({ ...draft, color: undefined })}>
          Use package colour
        </button>
      )}
      {!!others.length && (
        <details>
          <summary>Depends on ({deps.length})</summary>
          <label>
            Find an activity
            <input type="search" value={query} onChange={(e) => search(e.target.value)} />
          </label>
          <fieldset>
            <legend>Predecessors</legend>
            {others
              .filter((t) => t.name.toLowerCase().includes(query.trim().toLowerCase()))
              .map((t) => (
                <label className="check" key={t.id}>
                  <input
                    type="checkbox"
                    checked={deps.includes(t.id)}
                    onChange={(e) =>
                      set({
                        ...draft,
                        dependencies: (e.target.checked
                          ? [...deps, t.id]
                          : deps.filter((id) => id !== t.id)
                        ).join(', '),
                      })
                    }
                  />
                  {t.name}
                </label>
              ))}
          </fieldset>
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      <footer className="saveRow">
        {existing && (
          <button type="button" className="danger" onClick={() => remove(task)}>
            Delete task
          </button>
        )}
        <button className="primary">{existing ? 'Save changes' : 'Add task'}</button>
      </footer>
    </form>
  )
}
