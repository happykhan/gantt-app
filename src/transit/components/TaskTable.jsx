import { useState } from 'react'
import { daysBetween } from '../utils/calendar'

const titles = {
  name: 'Activity',
  start: 'Start',
  end: 'End',
  dur: 'Days',
  category: 'Work package',
  progress: 'Done %',
  deps: 'Depends on',
}
function loadWidths() {
  try {
    return JSON.parse(localStorage.getItem('gantt-colWidths'))
  } catch {
    return null
  }
}
export default function TaskTable({
  tasks,
  allTasks = tasks,
  colors,
  onEdit,
  onChange,
  onMove,
  onRemove,
  prefs,
  setPref,
}) {
  const [errors, updateErrors] = useState({})
  const [widths, set] = useState(() => ({
    name: 280,
    start: 148,
    end: 148,
    dur: 65,
    category: 145,
    progress: 83,
    deps: 126,
    ...loadWidths(),
  }))
  function resize(e, key) {
    const x = e.clientX
    const move = (event) => {
      const next = { ...widths, [key]: Math.max(60, widths[key] + event.clientX - x) }
      set(next)
      try {
        localStorage.setItem('gantt-colWidths', JSON.stringify(next))
      } catch {
        /* session only */
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', move), {
      once: true,
    })
  }
  return (
    <>
      <div
        className="tableResize"
        onPointerDown={(e) => {
          const y = e.clientY
          const move = (event) =>
            setPref('tableHeight', Math.max(140, prefs.tableHeight + event.clientY - y))
          window.addEventListener('pointermove', move)
          window.addEventListener('pointerup', () => window.removeEventListener('pointermove', move), {
            once: true,
          })
        }}
      />
      <div className="table" style={{ maxHeight: prefs.tableHeight }}>
        <table>
          <thead>
            <tr>
              {Object.entries(titles).map(([key, label]) => (
                <th key={key} style={{ minWidth: widths[key] }}>
                  {label}
                  <span onPointerDown={(e) => resize(e, key)} />
                </th>
              ))}
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((t, i) => {
              function cell(key, type = 'text') {
                const id = t.id + '-' + key
                function report(message) {
                  updateErrors((prev) => ({ ...prev, [id]: message }))
                }
                return (
                  <>
                    <input
                      title={key === 'name' ? t.name : undefined}
                      required={key !== 'category'}
                      pattern={key === 'name' ? '.*\\S.*' : undefined}
                      aria-invalid={!!errors[id]}
                      aria-describedby={errors[id] ? id : undefined}
                      aria-label={titles[key] + ' ' + (i + 1)}
                      key={t[key]}
                      defaultValue={t[key]}
                      type={type}
                      max={type === 'number' ? 100 : key === 'start' ? t.end : undefined}
                      min={type === 'number' ? 0 : key === 'end' ? t.start : undefined}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.target.value = t[key]
                          report('')
                        }
                        if (['Enter', 'Escape'].includes(e.key)) e.target.blur()
                      }}
                      onBlur={(e) => {
                        const val = e.target.value.trim()
                        if ((!val && key !== 'category') || !e.target.validity.valid) {
                          report(
                            key === 'name'
                              ? 'Enter an activity name.'
                              : type === 'date'
                                ? 'Enter a valid ' +
                                  key +
                                  ' date ' +
                                  (key === 'start'
                                    ? 'on or before ' + t.end
                                    : 'on or after ' + t.start) +
                                  '.'
                                : 'Enter a percentage from 0 to 100.',
                          )
                          return
                        }
                        report('')
                        if (val !== String(t[key]))
                          onChange({
                            ...t,
                            [key]: type === 'number' ? Number(val) : val,
                          })
                      }}
                    />
                    {errors[id] && (
                      <small id={id} role="alert">
                        {errors[id]} Not saved. Press Escape here to restore.
                      </small>
                    )}
                  </>
                )
              }
              return (
                <tr key={t.id}>
                  <td data-label="Activity">
                    <div className="flex">
                      <input
                        type="color"
                        aria-label={'Colour ' + (i + 1)}
                        value={t.color || colors[t.category] || '#006c67'}
                        onChange={(e) => onChange({ ...t, color: e.target.value })}
                      />
                      <div className="activityInput">
                        {cell('name')}
                        <span aria-hidden="true">{t.name}</span>
                      </div>
                    </div>
                  </td>
                  <td data-label="Start">{cell('start', 'date')}</td>
                  <td data-label="End">{cell('end', 'date')}</td>
                  <td data-label="Days">
                    {t.start === t.end ? 'Milestone' : daysBetween(t.start, t.end) + 1}
                  </td>
                  <td data-label="Work package">{cell('category')}</td>
                  <td data-label="Done %">{cell('progress', 'number')}</td>
                  <td data-label="Depends on">
                    <button onClick={() => onEdit(t)}>
                      {t.dependencies
                        .split(',')
                        .map((id) => allTasks.find((v) => v.id === id.trim())?.name || id.trim())
                        .filter(Boolean)
                        .join(', ') || 'Choose'}
                    </button>
                  </td>
                  <td data-label="Actions">
                    <div className="flex">
                      <button disabled={!i} onClick={() => onMove(t, -1)}>
                        Up
                      </button>
                      <button disabled={i === tasks.length - 1} onClick={() => onMove(t, 1)}>
                        Down
                      </button>
                      <button onClick={() => onRemove(t)}>Delete</button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
