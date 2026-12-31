import { useState, useRef, useLayoutEffect } from 'react'
import { calendar, shift, dependencyPath } from '../utils/calendar'
import { addDays, localDate, predecessors } from '../utils/project'

const wrapped = new Map()
let context
function wrap(value, width, size, font) {
  const key = JSON.stringify([value, width, size, font])
  if (wrapped.has(key)) return wrapped.get(key)
  context ??= document.createElement('canvas').getContext('2d')
  const ctx = context
  ctx.font = size + 'px ' + font
  const lines = ['']
  for (const word of value.split(/\s+/)) {
    const line = lines.at(-1)
    if (line && ctx.measureText(line + ' ' + word).width > width) lines.push('')
    else if (line) lines[lines.length - 1] += ' '
    for (const c of word) {
      if (ctx.measureText(lines.at(-1) + c).width > width) lines.push('')
      lines[lines.length - 1] += c
    }
  }
  if (wrapped.size >= 2000) wrapped.clear()
  wrapped.set(key, lines)
  return lines
}
function linesAt(lines, x, y, size) {
  return lines.map((line, i) => (
    <tspan key={i} x={x} y={y + (i - (lines.length - 1) / 2) * size * 1.22 + size * 0.34}>
      {line}
    </tspan>
  ))
}
export default function CustomGantt({
  project,
  selected,
  calendarTasks,
  prefs,
  colors,
  onChange,
  onEdit,
  onRemove,
  onMove,
  onWidth,
  print = false,
  figureRef,
  onMeasure,
}) {
  const { tasks, chartTitle } = project
  const [width, setWidth] = useState(1100)
  const host = useRef(null)
  const [focused, setFocused] = useState(null)
  const active = tasks.find((t) => t.id === focused)
  const [preview, setPreview] = useState(null)
  const drag = useRef(null)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(host.current)
    return () => observer.disconnect()
  }, [])
  const mobile = !print && width < 620
  const size = mobile ? Math.min(prefs.fontsize, 14) : prefs.fontsize
  const font = prefs.font === 'inherit' ? 'Arial, sans-serif' : prefs.font
  const inline = prefs.labelMode === 'inline' && !mobile
  const labelWidth = inline
    ? 0
    : mobile
      ? Math.min(146, Math.floor(width * 0.43))
      : Math.min(print ? 480 : Math.max(width * 0.5, 180), prefs.labelWidth)
  const edge = tasks.some((t) => t.start === t.end) ? 12 : 0
  const labels = labelWidth + edge
  const pad = print ? 30 : 0
  const scale = calendar(
    calendarTasks || tasks,
    prefs.viewMode,
    (print ? 1200 : width) - labels - edge - 2,
    print ? 1 : prefs.zoom,
  )
  const { x, columns } = scale
  const total = labels + scale.width + edge
  const title = print && chartTitle ? wrap(chartTitle, total - 30, 31, 'Georgia') : []
  const top = title.length * 39 + (title.length ? 16 : 0)
  const head = 60
  let bottom = head
  const codes = new Map(
    Object.keys(colors).map((c, i) => [c, /^WP\d{1,3}$/i.test(c) ? c : 'P' + (i + 1)]),
  )
  const names = new Map((calendarTasks || tasks).map((t) => [t.id, t.name]))
  const rows = []
  for (const [i, original] of tasks.entries()) {
    const t = preview?.id === original.id ? preview : original
    const milestone = t.start === t.end
    const left = labels + x(t.start)
    const right = milestone ? left : labels + x(addDays(t.end, 1))
    const bar = Math.max(2, right - left)
    const code = codes.get(t.category) || ''
    const label = inline && code ? code + ' · ' + t.name : t.name
    const alignLeft = left - labels > total - right
    const space = Math.max(left - labels, total - right)
    const inside = inline && !milestone && bar > space
    const lines = wrap(
      label,
      inline ? Math.max(30, (inside ? bar : space) - 26) : labelWidth - (mobile ? 12 : print ? 64 : 52),
      size,
      font,
    )
    const height = Math.max(
      { compact: 32, normal: 42, spacious: 62 }[prefs.density],
      lines.length * size * 1.22 + 12 + (mobile && code ? 15 : 0),
    )
    const y = bottom + height / 2
    bottom += height
    const color = t.color || (Object.hasOwn(colors, t.category) ? colors[t.category] : '#006c67')
    rows.push({ t, code, i, y, height, left, right, bar, color, lines, milestone, inside, alignLeft })
  }
  const progressKey = Symbol('progress')
  const key = Object.keys(colors)
  if (tasks.some((t) => t.progress > 0 && t.start !== t.end)) key.push(progressKey)
  if (tasks.some((t) => t.start === t.end)) key.push(null)
  const legend = key.map((cat) =>
    wrap(
      cat === progressKey
        ? 'Progress'
        : cat === null
          ? 'Milestone'
          : codes.get(cat) === cat
            ? cat
            : codes.get(cat) + ' · ' + cat,
      total / 4 - 40,
      15,
      font,
    ),
  )
  const keyHeight = legend.reduce(
    (h, lines, i) =>
      i % 4 === 0 ? h + Math.max(...legend.slice(i, i + 4).map((l) => l.length)) * 19 + 12 : h,
    0,
  )
  const height = bottom + top + pad * 2 + (print ? keyHeight + 12 : 0)
  useLayoutEffect(() => {
    if (!onMeasure) return
    const w = Math.ceil(total + pad * 2),
      h = Math.ceil(height)
    const fit = w >= h ? Math.min(277 / w, 190 / h) : Math.min(190 / w, 277 / h)
    onMeasure((size * fit * 72) / 25.4)
  }, [total, pad, height, size, onMeasure])
  const today = x(localDate(new Date()))
  function start(e) {
    const row = rows[Number(e.currentTarget.dataset.row)]
    if (e.button !== 0 || !e.isPrimary || drag.current) return
    const offset = e.clientX - e.currentTarget.getBoundingClientRect().left
    const part =
      row.milestone || row.bar < 24
        ? 'move'
        : offset < 8
          ? 'start'
          : offset > row.bar - 8
            ? 'end'
            : 'move'
    drag.current = { task: row.t, part, pointer: e.pointerId, origin: e.clientX }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function slide(e, commit = false) {
    if (drag.current?.pointer !== e.pointerId) return
    const { task, part, origin } = drag.current
    const distance = e.clientX - origin
    const delta = Math.round(distance / scale.pixels)
    const next = shift(task, delta, part)
    if (commit) {
      drag.current = null
      setPreview(null)
      if (Math.abs(distance) < 4) onEdit(task)
      else if (delta && next !== task) onChange(next)
    } else if (Math.abs(distance) >= 4) setPreview(next)
  }
  function keyboard(e, t) {
    const k = e.key
    if (
      ![
        'Enter',
        ' ',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Delete',
        'Backspace',
        'Escape',
      ].includes(k)
    )
      return
    e.preventDefault()
    if (k === 'Escape') e.currentTarget.blur()
    else if (k === 'Enter' || k === ' ') onEdit(t)
    else if (k === 'Delete' || k === 'Backspace') onRemove(t)
    else if (k === 'ArrowUp' || k === 'ArrowDown') onMove(t, k === 'ArrowUp' ? -1 : 1)
    else onChange(shift(t, (e.shiftKey ? 7 : 1) * (k === 'ArrowLeft' ? -1 : 1)))
  }
  const years = columns.filter((c, i) => i === 0 || c.year !== columns[i - 1].year)
  const ink = print ? '#182626' : 'var(--ink)'
  const faint = print ? '#dce4e3' : 'var(--line)'
  const rule = print ? '#a6b8b5' : 'var(--rule)'
  return (
    <div className="plot" ref={host}>
      <div className="schedule" style={print ? undefined : { width: Math.ceil(total) }}>
        {!print && !inline && (
          <div
            className="frozen"
            style={{ width: labelWidth, fontFamily: font, fontSize: size }}
            aria-hidden="true"
          >
            <div className="labelHead" style={{ height: head }}>
              Activity
            </div>
            {rows.map(({ t, code, height, i }) => (
              <div
                className="labelRow"
                data-selected={selected === t.id}
                key={t.id}
                style={{ height, '--route': colors[t.category] || 'var(--muted)' }}
                onClick={() => onEdit(t)}
              >
                {mobile ? (
                  code && <b>{code}</b>
                ) : (
                  <i
                    title={t.category}
                    className="station"
                    data-before={!!t.category && t.category === tasks[i - 1]?.category}
                    data-after={!!t.category && t.category === tasks[i + 1]?.category}
                  />
                )}
                <span>{t.name}</span>
              </div>
            ))}
          </div>
        )}
        <svg
          viewBox={`0 0 ${Math.ceil(total + pad * 2)} ${Math.ceil(height)}`}
          ref={figureRef}
          width={Math.ceil(total + pad * 2)}
          height={Math.ceil(height)}
          xmlns="http://www.w3.org/2000/svg"
          fontFamily={font}
          fill={ink}
          fontSize={size}
          aria-label={chartTitle || 'Timeline'}
        >
          {print && <rect width="100%" height="100%" fill="white" />}
          <g transform={`translate(${pad} ${pad + top})`}>
            {title.length > 0 && (
              <text fontFamily="Georgia, serif" fontSize="31">
                {linesAt(title, 0, -top / 2 - 4, 31)}
              </text>
            )}
            {columns.map((c) => (
              <g key={c.date}>
                <path stroke={faint} d={`M${labels + x(c.date)} 30V${bottom}`} />
                {prefs.viewMode !== 'Year' && (
                  <text
                    fontSize={scale.width / columns.length < 44 ? 10 : 13}
                    textAnchor="middle"
                    x={labels + (x(c.date) + x(c.end)) / 2}
                    y="49"
                  >
                    {c.label}
                  </text>
                )}
              </g>
            ))}
            {years.map((c, i) => (
              <g key={c.date}>
                <path stroke={rule} d={`M${labels + x(c.date)} 0V${bottom}`} />
                <text
                  fontWeight="bold"
                  fontSize="14"
                  textAnchor="middle"
                  x={labels + (x(c.date) + (years[i + 1] ? x(years[i + 1].date) : scale.width)) / 2}
                  y={prefs.viewMode === 'Year' ? 35 : 21}
                >
                  {c.year}
                </text>
              </g>
            ))}
            {!print && today > 0 && today < scale.width && (
              <path
                stroke={ink}
                strokeDasharray="4 4"
                opacity=".6"
                d={`M${labels + today} 60V${bottom}`}
              >
                <title>Today</title>
              </path>
            )}
            {print && !inline && (
              <text fontWeight="bold" fontSize="15" x="5" y="36">
                Activity
              </text>
            )}
            {prefs.viewMode !== 'Year' && <path stroke={faint} d={`M${labels} 30H${total}`} />}
            <path
              stroke={print ? ink : faint}
              d={`M0 1H${total}M0 60H${total}M0 ${bottom - 1}H${total}`}
              strokeWidth={print ? 1.5 : 1}
            />
            {rows.map(({ y, height, t, i }) => (
              <g key={t.id}>{i > 0 && <path stroke={faint} d={`M0 ${y - height / 2}H${total}`} />}</g>
            ))}
            {prefs.arrows &&
              rows.map((row) =>
                row.t.dependencies.split(',').map((id) => {
                  const source = rows.find((r) => r.t.id === id.trim())
                  if (!source || source === row) return null
                  const { path, arrow } = dependencyPath(rows, source, row, labels, total)
                  return (
                    <g key={id} fill={ink} opacity=".72">
                      <path stroke={ink} fill="none" d={path} />
                      <path d={arrow} />
                    </g>
                  )
                }),
              )}
            {rows.map(
              ({ t, y, height, left, bar, color, lines, milestone, inside, alignLeft, right }) => {
                const h = inside ? Math.max(20, height - 8) : print ? 20 : 16
                const pos = left
                const tx = inline
                  ? inside
                    ? left + bar / 2
                    : alignLeft
                      ? left - 13
                      : right + 13
                  : mobile
                    ? 4
                    : 57
                return (
                  <g
                    key={t.id}
                    {...(print
                      ? {}
                      : {
                          role: 'button',
                          tabIndex: 0,
                          className: 'activity',
                          'data-selected': selected === t.id,
                          'data-task': t.id,
                          'aria-keyshortcuts':
                            'Enter ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight ArrowUp ArrowDown Delete',
                          'aria-description': [
                            t.category || 'No work package',
                            milestone ? 'Milestone' : '',
                            t.progress + '% complete',
                            t.dependencies
                              ? 'Depends on ' +
                                predecessors(t)
                                  .map((id) => names.get(id))
                                  .join(', ')
                              : '',
                            'Enter edits. Left and right shift dates by a day, or a week with Shift. Up and down reorder. Delete removes.',
                          ]
                            .filter(Boolean)
                            .join('. '),
                          'aria-label': t.name + ', ' + t.start + ' to ' + t.end,
                          onFocus: () => setFocused(t.id),
                          onBlur: () => setFocused(null),
                          onKeyDown: (e) => keyboard(e, t),
                          onClick: (e) => {
                            if (e.detail === 0) onEdit(t)
                          },
                        })}
                  >
                    <title>
                      {t.name} · {t.category} · {t.start} – {t.end} · {t.progress}%
                    </title>
                    <rect
                      className="row-bg"
                      x="1"
                      width={total - 2}
                      height={height - 2}
                      y={y - height / 2 + 1}
                      fill="transparent"
                      onClick={() => onEdit(t)}
                    />
                    {print && !inline && (
                      <text x="5" y={y + 5} fontSize="13" fontWeight="bold" fill={ink}>
                        {codes.get(t.category)}
                      </text>
                    )}
                    {milestone ? (
                      <path className="mark" fill={color} d={`M${pos} ${y - 10}l10 10-10 10-10-10Z`} />
                    ) : (
                      <>
                        <rect
                          className="mark"
                          rx={print || inside ? 0 : 8}
                          x={left}
                          y={y - h / 2}
                          width={bar}
                          height={h}
                          fill={color}
                        />
                        {t.progress > 0 && (
                          <rect
                            x={left}
                            y={y + h / 2 - 5}
                            width={(bar * t.progress) / 100}
                            height="5"
                            fill="black"
                            opacity=".4"
                          />
                        )}
                      </>
                    )}
                    {(inline || print) && (
                      <text
                        fontSize={size}
                        fill={
                          inside &&
                          parseInt(color.slice(1, 3), 16) * 0.299 +
                            parseInt(color.slice(3, 5), 16) * 0.587 +
                            parseInt(color.slice(5, 7), 16) * 0.114 <
                            145
                            ? 'white'
                            : inside
                              ? '#101010'
                              : ink
                        }
                        stroke={inside ? color : 'none'}
                        strokeWidth="3"
                        paintOrder="stroke"
                        textAnchor={!inline ? 'start' : inside ? 'middle' : alignLeft ? 'end' : 'start'}
                        onClick={() => onEdit(t)}
                      >
                        {linesAt(lines, tx, y, size)}
                      </text>
                    )}
                  </g>
                )
              },
            )}
            {!print && !mobile && labels > 0 && (
              <rect
                width="10"
                x={labelWidth}
                height={bottom}
                fill="transparent"
                style={{ cursor: 'col-resize', touchAction: 'none' }}
                onPointerDown={(e) => e.target.setPointerCapture(e.pointerId)}
                onPointerMove={(e) => {
                  if (e.target.hasPointerCapture(e.pointerId))
                    onWidth(
                      Math.max(
                        150,
                        Math.min(
                          width / 2,
                          e.clientX - e.target.ownerSVGElement.getBoundingClientRect().left,
                        ),
                      ),
                    )
                }}
              />
            )}
            {print &&
              legend.map((ls, i) => {
                const left = ((i % 4) * total) / 4
                const y =
                  bottom +
                  28 +
                  legend.reduce(
                    (sum, l, j) =>
                      j % 4 === 0 && j < i - (i % 4)
                        ? sum + Math.max(...legend.slice(j, j + 4).map((v) => v.length)) * 19 + 12
                        : sum,
                    0,
                  )
                return (
                  <g key={i}>
                    {key[i] === progressKey ? (
                      <g>
                        <rect x={left} y={y - 7} width="22" height="14" fill="#9fb5b2" />
                        <rect x={left} y={y + 3} width="14" height="4" fill={ink} />
                      </g>
                    ) : key[i] === null ? (
                      <path fill={ink} d={`M${left + 10} ${y - 8}l8 8-8 8-8-8Z`} />
                    ) : (
                      <rect x={left} y={y - 7} width="22" height="14" fill={colors[key[i]]} />
                    )}
                    <text fontSize="15">{linesAt(ls, left + 30, y + (ls.length - 1) * 9, 15)}</text>
                  </g>
                )
              })}
          </g>
        </svg>
        {!print &&
          rows.map(({ t, i, y, left, bar, milestone, height, inside }) => {
            const w = milestone ? 24 : Math.max(bar, 24)
            const h = inside ? Math.max(28, height) : Math.min(height, 32)
            return (
              <div
                key={t.id}
                aria-hidden="true"
                className="bar"
                style={{
                  left: milestone ? left - 12 : left - (w - bar) / 2,
                  top: y - h / 2,
                  width: w,
                  height: h,
                }}
                data-row={i}
                onPointerDown={start}
                onPointerMove={(e) => slide(e)}
                onPointerUp={(e) => slide(e, true)}
                onLostPointerCapture={(e) => {
                  if (drag.current?.pointer === e.pointerId) {
                    drag.current = null
                    setPreview(null)
                  }
                }}
                onPointerCancel={(e) => {
                  if (drag.current?.pointer === e.pointerId) {
                    drag.current = null
                    setPreview(null)
                  }
                }}
              />
            )
          })}
      </div>
      {active && !preview && (
        <div className="keyHint" aria-hidden="true">
          {active.start} – {active.end} · Enter edits · Left/right shift dates · Up/down reorder
        </div>
      )}
      {preview && (
        <output>
          {preview.start} – {preview.end}
        </output>
      )}
    </div>
  )
}
