import { parseProjectFile } from '../../services/projectPersistence'

export function localDate(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

export function addDays(value, days) {
  const date = new Date(value + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function readProject(text) {
  const project = parseProjectFile(text)
  const expand = (value) =>
    value?.length === 4 ? '#' + [...value.slice(1)].map((c) => c + c).join('') : value
  for (const task of project.tasks) if (task.color) task.color = expand(task.color)
  for (const [key, value] of Object.entries(project.categoryColors))
    project.categoryColors[key] = expand(value)
  return project
}

export function predecessors(task) {
  return task.dependencies
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
}

// Only validate incoming or changed links. Existing local plans remain recoverable.
export function validateLinks(tasks) {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const done = new Set(),
    path = new Set()
  function visit(t, index) {
    if (done.has(t.id)) return
    if (path.has(t.id)) {
      const cycle = [...path].slice([...path].indexOf(t.id)).concat(t.id)
      throw new Error(
        'Circular dependency in task ' +
          index +
          ' — ' +
          cycle.map((id) => byId.get(id).name).join(' → ') +
          '. Remove one link.',
      )
    }
    path.add(t.id)
    for (const id of predecessors(t)) {
      const parent = byId.get(id)
      if (!parent) throw new Error('Missing predecessor “' + id + '” for “' + t.name + '”.')
      visit(parent, index)
    }
    path.delete(t.id)
    done.add(t.id)
  }
  tasks.forEach((task, i) => visit(task, i + 1))
}
