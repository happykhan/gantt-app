import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import App from './App'

const key = 'gantt-app-v1'
const task = {
  name: 'Public consultation',
  id: 'a',
  category: 'Engagement',
  start: '2027-01-01',
  end: '2029-12-31',
  progress: 30,
  dependencies: '',
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    measureText: (text) => ({ width: text.length * 8 }),
  })
  // This jsdom version does not implement the native modal methods.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  const store = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
  })
  vi.stubGlobal('requestAnimationFrame', (fn) => fn())
  localStorage.setItem(key, JSON.stringify({ tasks: [task] }))
})

afterEach(() => {
  cleanup()
  delete HTMLDialogElement.prototype.showModal
  delete HTMLDialogElement.prototype.close
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function click(name) {
  fireEvent.click(screen.getByRole('button', { name }))
}

it('keeps invalid table drafts out of the proof and returns focus for correction', () => {
  render(<App />)
  click('Task table')
  const cell = screen.getByLabelText('Activity 1')
  cell.scrollIntoView = vi.fn()
  fireEvent.change(cell, { target: { value: '' } })
  fireEvent.blur(cell)
  click('Export figure')
  expect(cell).toHaveFocus()
  expect(cell).toHaveValue('')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('alert')).toHaveTextContent('Not saved')
  fireEvent.keyDown(cell, { key: 'Escape' })
  expect(cell).toHaveValue(task.name)
})

it('warns about weekly A4 output and changes the proof independently', () => {
  localStorage.setItem('gantt-viewMode', 'Week')
  render(<App />)
  click('Export figure')
  expect(screen.getByRole('alert')).toHaveTextContent('Small print')
  click('Use quarters')
  expect(screen.getByLabelText('Export timeline')).toHaveValue('Quarter')
  expect(screen.getByLabelText('Time scale')).toHaveValue('Week')
  expect(screen.getByRole('dialog')).toHaveTextContent('P1 · Engagement')
  expect(screen.getByRole('dialog')).toHaveTextContent('Progress')
})

it('restores a shifted task through undo and redo without overwriting a competing tab', () => {
  const { container } = render(<App />)
  expect(container.querySelector('.activity')).toHaveAccessibleDescription(/Left and right shift dates/)
  const shift = () => fireEvent.keyDown(container.querySelector('.activity'), { key: 'ArrowRight' })
  const start = () => JSON.parse(localStorage.getItem(key)).tasks[0].start
  shift()
  expect(start()).toBe('2027-01-02')
  click('Undo')
  expect(start()).toBe(task.start)
  click('Redo')
  expect(start()).toBe('2027-01-02')
  localStorage.setItem(key, '{"tasks":[]}')
  shift()
  expect(screen.getByRole('alert')).toHaveTextContent('Another tab')
  expect(localStorage.getItem(key)).toBe('{"tasks":[]}')
})

it('filters the editor, keeps the complete export and supports quick reassignment and undo', () => {
  const second = { ...task, id: 'b', name: 'Public report', category: 'Reporting', dependencies: 'a' }
  localStorage.setItem(key, JSON.stringify({ tasks: [task, second] }))
  render(<App />)
  click('Filter Reporting')
  expect(document.querySelectorAll('.activity')).toHaveLength(1)
  click('Export figure')
  expect(screen.getByRole('dialog')).toHaveTextContent('Public consultation')
  click('Close')
  click(/Public report,/)
  click('Engagement')
  click('Save changes')
  expect(JSON.parse(localStorage.getItem(key)).tasks[1].category).toBe('Engagement')
  click('Undo')
  expect(JSON.parse(localStorage.getItem(key)).tasks[1].category).toBe('Reporting')
})

it('creates a new work package with its first activity as a single undo step', () => {
  render(<App />)
  click('Package')
  fireEvent.change(screen.getByLabelText('Activity'), { target: { value: 'Publish findings' } })
  fireEvent.change(screen.getByLabelText('Work package'), { target: { value: 'Reporting' } })
  fireEvent.submit(document.querySelector('dialog form'))
  expect(screen.getByRole('button', { name: 'Filter Reporting' })).toBeInTheDocument()
  click('Undo')
  expect(document.querySelectorAll('.activity')).toHaveLength(1)
})
