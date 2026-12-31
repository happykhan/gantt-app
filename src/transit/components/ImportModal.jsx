import { useState } from 'react'
import { readProject, validateLinks } from '../utils/project'

export function Importer({ load }) {
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [file, setFile] = useState(null)
  const [order, setOrder] = useState('')
  const [busy, setBusy] = useState(false)
  async function parse(source) {
    setBusy(true)
    setError('')
    try {
      if (source?.name.match(/\.json$/i)) {
        const project = readProject(await source.text())
        validateLinks(project.tasks)
        return load(project)
      }
      const { parseExcelFile, parsePastedText } = await import('../../utils/parseInput')
      const { tasks, categoryColors, errors } =
        source && !source.name.match(/\.csv$/i)
          ? await parseExcelFile(await source.arrayBuffer(), order)
          : parsePastedText(source ? await source.text() : text, order)
      if (errors.length)
        throw new Error(
          errors
            .slice(0, 5)
            .map((e) => (e.row ? 'Row ' + e.row + ' ' : '') + e.message)
            .join(' '),
        )
      if (!tasks.length) throw new Error('No tasks found. Include an activity name and dates.')
      load(readProject(JSON.stringify({ tasks, chartTitle: '', categoryColors })))
    } catch (err) {
      setError('Could not open this project. ' + err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <label>
        Open JSON, Excel or CSV
        <input
          disabled={busy}
          type="file"
          accept=".json,.xlsx,.xls,.csv"
          onChange={(e) => {
            const f = e.target.files[0]
            if (f) {
              setFile(f)
              parse(f)
            }
            e.target.value = ''
          }}
        />
      </label>
      <label>
        Or paste spreadsheet rows
        <textarea
          rows="6"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setFile(null)
          }}
          placeholder={'Activity,Start,End,Work package\nReview,2027-01-01,2027-03-31,WP1'}
        />
      </label>
      <label>
        Date order for numeric dates
        <select value={order} onChange={(e) => setOrder(e.target.value)}>
          <option value="">Ask if ambiguous</option>
          <option value="DMY">Day / month / year</option>
          <option value="MDY">Month / day / year</option>
        </select>
      </label>
      {order && (
        <small>04/05/2027 means {order === 'DMY' ? '4 May' : '5 April'} 2027 for every row.</small>
      )}
      <p>
        Use YYYY-MM-DD dates. Optional columns include Progress and Dependencies (task numbers, starting
        at 1).
      </p>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy || (!file && !text.trim())} onClick={() => parse(file)}>
        {busy ? 'Reading…' : file ? 'Retry ' + file.name : 'Import rows'}
      </button>
    </>
  )
}
