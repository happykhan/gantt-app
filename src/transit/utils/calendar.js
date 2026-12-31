import { addDays } from './project'

export function daysBetween(start, end) {
  return (Date.parse(end) - Date.parse(start)) / 86400000
}

export function dateToX(date, origin, pixelsPerDay) {
  return daysBetween(origin, date) * pixelsPerDay
}

export function calendar(tasks, unit, available, zoom = 1) {
  const first = tasks.reduce((a, t) => (t.start < a ? t.start : a), tasks[0].start)
  const last = tasks.reduce((a, t) => (t.end > a ? t.end : a), tasks[0].end)
  const step = { Month: 1, Quarter: 3, Year: 12 }[unit]
  const cursor = new Date(first)
  if (step) cursor.setUTCMonth(Math.floor(cursor.getUTCMonth() / step) * step, 1)
  else cursor.setUTCDate(cursor.getUTCDate() - ((cursor.getUTCDay() + 6) % 7))
  const iso = () => cursor.toISOString().slice(0, 10)
  const start = iso()
  const columns = []
  while (iso() <= last) {
    const date = iso()
    const year = cursor.getUTCFullYear()
    const month = cursor.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })
    const label =
      unit === 'Quarter'
        ? 'Q' + (1 + cursor.getUTCMonth() / 3)
        : unit === 'Year'
          ? year
          : step
            ? month
            : cursor.getUTCDate() + ' ' + month
    if (step) cursor.setUTCMonth(cursor.getUTCMonth() + step)
    else cursor.setUTCDate(cursor.getUTCDate() + 7)
    columns.push({ date, year, label, end: iso() })
  }
  const minWidth = unit === 'Year' ? 40 : step ? 34 : 46
  const width = Math.max(
    columns.length * minWidth,
    Math.max(
      available,
      columns.length * (unit === 'Year' ? 40 : unit === 'Quarter' ? 44 : step ? 58 : 76),
    ) * zoom,
  )
  const pixels = width / daysBetween(start, iso())
  const x = (date) => dateToX(date, start, pixels)
  return { columns, width, pixels, x }
}

export function shift(task, delta, part = 'move') {
  const start = part === 'end' ? task.start : addDays(task.start, delta)
  const end = part === 'start' ? task.end : addDays(task.end, delta)
  return end < start ? task : { ...task, start, end }
}

// Travel between rows horizontally. Cross each intervening row in free space.
export function dependencyPath(rows, source, target, leftEdge, rightEdge) {
  const direction = source.i < target.i ? 1 : -1
  const anchor = (row, start) =>
    row.milestone
      ? row.left
      : start
        ? row.left + Math.min(6, row.bar / 2)
        : row.right - Math.min(6, row.bar / 2)
  let lane = anchor(source, false)
  const tip = anchor(target, true)
  let path = `M${lane} ${source.y}`
  for (let i = source.i + direction; i !== target.i; i += direction) {
    const row = rows[i]
    const gap = row.milestone ? 20 : 7
    const before = anchor(row, true) - gap - (row.milestone ? 0 : Math.min(6, row.bar / 2))
    const after = anchor(row, false) + gap + (row.milestone ? 0 : Math.min(6, row.bar / 2))
    if (lane <= before || lane >= after) continue
    const choices = [before, after].filter((x) => x > leftEdge && x < rightEdge)
    if (!choices.length) choices.push(leftEdge - 4, rightEdge - 1)
    const cost = (x) => Math.abs(x - lane) + Math.abs(x - tip)
    lane = choices.sort((a, b) => cost(a) - cost(b))[0]
    path += `V${row.y - (direction * row.height) / 2}H${lane}`
  }
  const end = target.y - direction * 11
  path += `V${target.y - (direction * target.height) / 2}H${tip}V${end}`
  return { path, arrow: `M${tip} ${end}l-4 ${-direction * 5}h8Z` }
}
