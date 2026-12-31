import { calendar, shift, dependencyPath } from './calendar'
import { describe, it, expect } from 'vitest'
import { addDays, readProject } from './project'
import { parsePastedText } from '../../utils/parseInput'

describe('grant schedules', () => {
  const task = { id: 'a', name: 'Review', start: '2028-02-29', end: '2028-05-01' }
  it('shifts calendar dates across leap days and summer time', () => {
    expect(addDays(task.start, 1)).toBe('2028-03-01')
    expect(addDays(task.end, 7)).toBe('2028-05-08')
  })
  it('preserves project metadata and supplies legacy defaults', () => {
    const project = { tasks: [task], categoryColors: { WP1: '#123456' }, chartTitle: 'Review' }
    expect(readProject(JSON.stringify(project))).toMatchObject(project)
    expect(readProject('{"tasks":[]}')).toEqual({ tasks: [], chartTitle: '', categoryColors: {} })
  })
  it('rejects inconsistent projects as a whole', () => {
    for (const tasks of [
      [task, task],
      [{ ...task, start: '2028-02-31' }],
      [{ ...task, end: '2027-02-01' }],
    ]) {
      expect(() => readProject(JSON.stringify({ tasks }))).toThrow()
    }
  })
  it('retains quoted CSV names, dates and work packages', () => {
    expect(
      parsePastedText('Work Package,Task,Start,End\nWP1,"Review, revise",July 2028,2028-07-31', '')
        .tasks[0],
    ).toMatchObject({ name: 'Review, revise', category: 'WP1', start: '2028-07-01' })
  })
  it('reports impossible dates', () => {
    expect(parsePastedText('Name,Start\nReview,2028-02-31', '').errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'start' })]),
    )
  })
})

it('uses exactly four quarter columns aligned to leap year dates', () => {
  const scale = calendar([{ start: '2028-01-01', end: '2028-12-31' }], 'Quarter', 732)
  expect(scale.columns).toHaveLength(4)
  expect(scale.x(scale.columns[3].date)).toBe(548)
  expect(scale.x('2029-01-01')).toBe(732)
})
it('preserves a milestone on drag and prevents reversed periods', () => {
  const task = { start: '2028-06-01', end: '2028-06-01' }
  expect(shift(task, 7)).toEqual({ start: '2028-06-08', end: '2028-06-08' })
  expect(shift(task, 1, 'start')).toEqual(task)
})

it('does not add a trailing week or drift across the daylight saving change', () => {
  const scale = calendar([{ start: '2027-03-22', end: '2027-04-04' }], 'Week', 420)
  expect(scale.columns.map((c) => c.date)).toEqual(['2027-03-22', '2027-03-29'])
  expect(scale.x('2027-03-29')).toBe(210)
})

it('routes dependencies around unrelated intervening tasks in both directions', () => {
  const rows = [0, 1, 2].map((i) => ({ i, y: 20 + i * 40, height: 40, left: 60, right: 110, bar: 50 }))
  expect(dependencyPath(rows, rows[0], rows[2], 0, 200).path).toMatch(/V40H(53|117)V80/)
  expect(dependencyPath(rows, rows[2], rows[0], 0, 200).path).toMatch(/V80H(53|117)V40/)
})

it('keeps milestone arrows centred even at the plot edge', () => {
  const rows = [
    { i: 0, y: 20, height: 40, left: 12, right: 12, bar: 2, milestone: true },
    { i: 1, y: 60, height: 40, left: 370, right: 370, bar: 2, milestone: true },
  ]
  const link = dependencyPath(rows, rows[0], rows[1], 12, 382)
  expect(link.path.startsWith('M12 ')).toBe(true)
  expect(link.arrow.startsWith('M370 ')).toBe(true)
})

it('reads the versioned project format and rejects future versions', () => {
  const file = {
    schemaVersion: 1,
    title: 'Research programme',
    categoryColors: { WP1: '#abc' },
    tasks: [],
  }
  expect(readProject(JSON.stringify(file))).toMatchObject({
    chartTitle: file.title,
    categoryColors: { WP1: '#aabbcc' },
  })
  expect(() => readProject(JSON.stringify({ ...file, schemaVersion: 2 }))).toThrow(/not supported/)
})

it('resolves package columns, IDs, colours and ambiguous spreadsheet dates together', () => {
  const csv =
    'Work Package,ID,Activity,Start,End,Colour,Dependencies\nA,t1,Design,04/05/2027,06/05/2027,#112233,\nB,t2,Delivery,2027-06-01,,#224466,t1'
  expect(parsePastedText(csv, '').errors[0].message).toContain('ambiguous')
  const result = parsePastedText(csv, 'DMY')
  expect(result.errors).toEqual([])
  expect(result.categoryColors.A).toBe('#112233')
  expect(result.tasks[0]).toMatchObject({ name: 'Design', category: 'A', start: '2027-05-04' })
  expect(result.tasks[1]).toMatchObject({ end: '2027-06-01', dependencies: 't1' })
})
