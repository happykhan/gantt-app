import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { NavBar } from '@genomicx/ui'
import AboutPage from './components/AboutPage'
import ConfirmClearDialog from './components/ConfirmClearDialog'
import GanttWorkspace from './components/GanttWorkspace'
import HelpDialog from './components/HelpDialog'
import ImportModal from './components/ImportModal'
import ProjectToolbar from './components/ProjectToolbar'
import SettingsDialog from './components/SettingsDialog'
import TaskEditorDialog from './components/TaskEditorDialog'
import { coloursForCategories } from './config/palettes'
import { useChartExport } from './hooks/useChartExport'
import { useFeedback } from './hooks/useFeedback'
import { useProjectState } from './hooks/useProjectState'
import { useViewport } from './hooks/useViewport'
import {
  EMPTY_PROJECT,
  addDays,
  createTask,
  deleteTask,
  getCategories,
  moveTask,
  renameCategory,
  renameCategoryColour,
  updateTask,
  withTaskIds,
} from './model/project'
import { downloadProject, readProjectFile } from './services/projectPersistence'
import { generateSampleData } from './utils/parseInput'
import { loadDisplaySettings, saveDisplaySettings } from './utils/storage'
import { chooseResponsiveViewMode, clampZoom } from './utils/viewDefaults'
import { moveTaskAfterPredecessors, validateDependencyGraph } from './utils/dependencyGraph'

const ROW_HEIGHTS = { compact: 34, normal: 52, spacious: 68 }

function AppIcon() {
  return (
    <svg viewBox="0 0 64 64" className="app-icon" aria-hidden="true">
      <rect width="64" height="64" rx="12" fill="#0f172a" />
      {[20, 36, 52].map(x => <line key={x} x1={x} y1="10" x2={x} y2="54" stroke="#fff" strokeOpacity="0.08" strokeWidth="1" />)}
      <rect x="12" y="13" width="26" height="7" rx="2" fill="#0d9488" />
      <rect x="20" y="24" width="32" height="7" rx="2" fill="#0d9488" opacity="0.7" />
      <rect x="30" y="35" width="22" height="7" rx="2" fill="#6366f1" />
      <rect x="38" y="46" width="14" height="7" rx="2" fill="#f59e0b" />
      <line x1="36" y1="10" x2="36" y2="54" stroke="#2dd4bf" strokeWidth="1.5" strokeOpacity="0.6" strokeDasharray="3 2" />
    </svg>
  )
}

function GanttPage({ project, setProject, setTasks, setChartTitle, setCategoryColors, undo, canUndo, autosaveStatus }) {
  const { tasks, chartTitle, categoryColors } = project
  const { width: viewportWidth, isMobile } = useViewport()
  const [displaySettings, setDisplaySettings] = useState(() => loadDisplaySettings(localStorage, window.innerWidth))
  const {
    viewMode,
    labelMode,
    displayDensity,
    zoom,
    chartFont,
    chartFontSize,
    exportScale,
    showTable,
    tableHeight,
    labelWidth,
    columnWidths,
  } = displaySettings
  const updateDisplaySetting = useCallback((key, update) => {
    setDisplaySettings(current => ({
      ...current,
      [key]: typeof update === 'function' ? update(current[key]) : update,
    }))
  }, [])
  const setViewMode = useCallback(update => updateDisplaySetting('viewMode', update), [updateDisplaySetting])
  const setLabelMode = useCallback(update => updateDisplaySetting('labelMode', update), [updateDisplaySetting])
  const setDisplayDensity = useCallback(update => updateDisplaySetting('displayDensity', update), [updateDisplaySetting])
  const setZoom = useCallback(update => updateDisplaySetting('zoom', update), [updateDisplaySetting])
  const setChartFont = useCallback(update => updateDisplaySetting('chartFont', update), [updateDisplaySetting])
  const setChartFontSize = useCallback(update => updateDisplaySetting('chartFontSize', update), [updateDisplaySetting])
  const setExportScale = useCallback(update => updateDisplaySetting('exportScale', update), [updateDisplaySetting])
  const setShowTable = useCallback(update => updateDisplaySetting('showTable', update), [updateDisplaySetting])
  const [selectedId, setSelectedId] = useState(null)
  const [editingTaskId, setEditingTaskId] = useState(null)
  const [activeDialog, setActiveDialog] = useState(null)
  const exportRef = useRef(null)
  const scrollRef = useRef(null)
  const rowHeight = ROW_HEIGHTS[displayDensity] || ROW_HEIGHTS.normal
  const categories = useMemo(() => getCategories(tasks), [tasks])
  const dependencyGraph = useMemo(() => validateDependencyGraph(tasks), [tasks])
  const selectedTask = tasks.find(task => task.id === selectedId)
  const editingTask = tasks.find(task => task.id === editingTaskId)
  const { feedback, notify } = useFeedback()
  const { exportPng, exportSvg, exportPdf } = useChartExport({
    tasks,
    chartTitle,
    viewMode,
    rowHeight,
    chartFont,
    chartFontSize,
    categoryColors,
    exportScale,
    notify,
  })

  useEffect(() => {
    saveDisplaySettings(localStorage, displaySettings)
  }, [displaySettings])

  const handleTaskChange = useCallback((taskId, changes, categoryColour) => {
    const nextTasks = updateTask(tasks, taskId, changes)
    const validation = validateDependencyGraph(nextTasks)
    if (validation.errors.length) {
      notify(`Change rejected. ${validation.errors[0].message}`, 'error')
      return false
    }
    setProject(current => ({
      ...current,
      tasks: updateTask(current.tasks, taskId, changes),
      categoryColors: categoryColour?.category
        ? { ...current.categoryColors, [categoryColour.category]: categoryColour.colour }
        : current.categoryColors,
    }))
    return true
  }, [notify, setProject, tasks])

  const handleDelete = useCallback(taskId => {
    setTasks(current => deleteTask(current, taskId))
    setSelectedId(current => current === taskId ? null : current)
    setEditingTaskId(current => current === taskId ? null : current)
  }, [setTasks])

  const handleMove = useCallback((taskId, direction) => {
    setTasks(current => moveTask(current, taskId, direction))
  }, [setTasks])

  useEffect(() => {
    function onKeyDown(event) {
      if (event.target instanceof Element && event.target.closest('input, textarea, select, button, [role="menu"], [role="dialog"]')) return
      if ((event.ctrlKey || event.metaKey) && event.key === 'z' && !event.shiftKey) {
        undo()
        event.preventDefault()
        return
      }
      if (!selectedId) return
      if (event.key === 'Delete' || event.key === 'Backspace') {
        handleDelete(selectedId)
        event.preventDefault()
      }
      else if (event.key === 'Escape') setSelectedId(null)
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const direction = event.key === 'ArrowLeft' ? -1 : 1
        const days = direction * (event.shiftKey ? 7 : 1)
        setTasks(current => current.map(task => task.id === selectedId ? { ...task, start: addDays(task.start, days), end: addDays(task.end, days) } : task))
        event.preventDefault()
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        setTasks(current => moveTask(current, selectedId, event.key === 'ArrowUp' ? -1 : 1))
        event.preventDefault()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleDelete, selectedId, setTasks, undo])

  function handleAdd() {
    const task = createTask(tasks)
    setTasks(current => [...current, task])
    setSelectedId(task.id)
    setEditingTaskId(task.id)
  }

  function handleImport({ kind, project: importedProject }) {
    const nextTasks = withTaskIds(importedProject.tasks)
    setProject(current => ({
      tasks: nextTasks,
      chartTitle: kind === 'project' ? importedProject.title : current.chartTitle,
      categoryColors: importedProject.categoryColors,
    }))
    setViewMode(chooseResponsiveViewMode(nextTasks, viewportWidth))
    setShowTable(viewportWidth >= 600)
    notify(`Imported ${nextTasks.length} ${nextTasks.length === 1 ? 'task' : 'tasks'}`)
  }

  function handleExample() {
    const sample = withTaskIds(generateSampleData())
    setTasks(sample)
    setViewMode(chooseResponsiveViewMode(sample, viewportWidth))
  }

  function handleClear() {
    setProject({ ...EMPTY_PROJECT, tasks: [], categoryColors: {} })
    setSelectedId(null)
    setEditingTaskId(null)
    setActiveDialog(null)
  }

  async function handleOpenProject(file) {
    if (!file) return
    try {
      const loaded = await readProjectFile(file)
      setProject(loaded)
      setViewMode(chooseResponsiveViewMode(loaded.tasks, viewportWidth))
      notify(`Project loaded with ${loaded.tasks.length} tasks`)
    } catch {
      notify('That project file could not be loaded', 'error')
    }
  }

  function handleRenameCategory(oldCategory, newCategory) {
    setProject(current => ({
      ...current,
      tasks: renameCategory(current.tasks, oldCategory, newCategory),
      categoryColors: renameCategoryColour(current.categoryColors, oldCategory, newCategory),
    }))
  }

  function handleMoveAfterPredecessors(taskId) {
    setTasks(current => moveTaskAfterPredecessors(current, taskId))
    notify('Task moved after its predecessors')
  }

  function fitProject() {
    const scroller = scrollRef.current
    if (!scroller?.scrollWidth || !scroller.clientWidth) return
    setZoom(clampZoom((scroller.clientWidth - 8) / scroller.scrollWidth, 0.4, 2))
    scroller.scrollTo?.({ left: 0, top: 0, behavior: 'smooth' })
    notify('Project fitted to the available width')
  }

  function resetZoom() {
    setZoom(1)
    scrollRef.current?.scrollTo?.({ left: 0, top: 0, behavior: 'smooth' })
    notify('Zoom reset to 100%')
  }

  function editTask(taskId) {
    setSelectedId(taskId)
    setEditingTaskId(taskId)
  }

  return (
    <div className="gantt-page">
      <ProjectToolbar
        hasTasks={tasks.length > 0}
        hasSelection={Boolean(selectedTask)}
        selectedTaskName={selectedTask?.name}
        showTable={showTable}
        canUndo={canUndo}
        viewMode={viewMode}
        labelMode={labelMode}
        zoom={zoom}
        onAdd={handleAdd}
        onImport={() => setActiveDialog('import')}
        onToggleTable={() => setShowTable(value => !value)}
        onEditDependencies={() => selectedId ? setEditingTaskId(selectedId) : notify('Select a task to add dependencies', 'progress')}
        onUndo={undo}
        onViewMode={setViewMode}
        onFit={fitProject}
        onResetZoom={resetZoom}
        onZoom={change => setZoom(value => clampZoom(value + change, 0.4, 2))}
        onToggleLabels={() => setLabelMode(mode => mode === 'inline' ? 'classic' : 'inline')}
        onSettings={() => setActiveDialog('settings')}
        onSaveProject={() => { downloadProject(project); notify('Project file saved') }}
        onOpenProject={handleOpenProject}
        onHelp={() => setActiveDialog('help')}
        onClear={() => setActiveDialog('clear')}
        onExportPng={exportPng}
        onExportSvg={exportSvg}
        onExportPdf={exportPdf}
      />

      <GanttWorkspace
        tasks={tasks}
        categories={categories}
        chartTitle={chartTitle}
        onChartTitle={setChartTitle}
        selectedTask={selectedTask}
        selectedId={selectedId}
        isMobile={isMobile}
        viewportWidth={viewportWidth}
        showTable={showTable}
        zoom={zoom}
        viewMode={viewMode}
        labelMode={labelMode}
        rowHeight={rowHeight}
        barFontSize={chartFontSize}
        chartFont={chartFont}
        categoryColors={categoryColors}
        tableHeight={tableHeight}
        onTableHeight={value => updateDisplaySetting('tableHeight', value)}
        labelWidth={labelWidth}
        onLabelWidth={value => updateDisplaySetting('labelWidth', value)}
        columnWidths={columnWidths}
        onColumnWidths={value => updateDisplaySetting('columnWidths', value)}
        exportRef={exportRef}
        scrollRef={scrollRef}
        onCreate={handleAdd}
        onExample={handleExample}
        onImport={() => setActiveDialog('import')}
        onColour={(category, colour) => setCategoryColors(current => ({ ...current, [category]: colour }))}
        onTaskChange={handleTaskChange}
        onTaskClick={editTask}
        onTaskSelect={setSelectedId}
        scheduleWarnings={dependencyGraph.scheduleWarnings}
        onMoveAfterPredecessors={handleMoveAfterPredecessors}
        onRenameCategory={handleRenameCategory}
        onDelete={handleDelete}
        onMove={handleMove}
        onEdit={editTask}
      />

      {(feedback || autosaveStatus === 'saving') && (
        <div className={`workflow-feedback ${feedback?.tone || 'progress'}`} role={feedback?.tone === 'error' ? 'alert' : 'status'} aria-live={feedback?.tone === 'error' ? 'assertive' : 'polite'}>
          <span className="feedback-dot" />{feedback?.message || 'Saving changes…'}
        </div>
      )}
      {activeDialog === 'import' && <ImportModal onLoad={handleImport} onClose={() => setActiveDialog(null)} />}
      {activeDialog === 'clear' && <ConfirmClearDialog onConfirm={handleClear} onClose={() => setActiveDialog(null)} />}
      {activeDialog === 'settings' && (
        <SettingsDialog
          density={displayDensity} onDensity={setDisplayDensity}
          chartFont={chartFont} onChartFont={setChartFont}
          fontSize={chartFontSize} onFontSize={setChartFontSize}
          exportScale={exportScale} onExportScale={setExportScale}
          onPalette={name => {
            const colours = coloursForCategories(categories, name)
            if (colours) setCategoryColors(colours)
          }}
          onClose={() => setActiveDialog(null)}
        />
      )}
      {activeDialog === 'help' && <HelpDialog onClose={() => setActiveDialog(null)} />}
      {editingTask && (
        <TaskEditorDialog
          key={editingTask.id}
          task={editingTask}
          tasks={tasks}
          categories={categories}
          categoryColors={categoryColors}
          onUpdate={handleTaskChange}
          onDelete={handleDelete}
          onClose={() => setEditingTaskId(null)}
          onMoveUp={tasks.indexOf(editingTask) > 0 ? () => handleMove(editingTaskId, -1) : null}
          onMoveDown={tasks.indexOf(editingTask) < tasks.length - 1 ? () => handleMove(editingTaskId, 1) : null}
        />
      )}
    </div>
  )
}

function AppFooter({ autosaveStatus }) {
  return (
    <footer className={`app-footer${autosaveStatus ? '' : ' about-footer'}`}>
      {autosaveStatus && (
        <span className={`autosave-indicator is-${autosaveStatus}`}>
          <span className="feedback-dot" />
          {autosaveStatus === 'saving' ? 'Saving…' : autosaveStatus === 'unavailable' ? 'Browser save unavailable' : 'All changes saved in this browser'}
        </span>
      )}
      <span className="app-version">Gantt Builder v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '?'}</span>
      <a href="https://github.com/happykhan/gantt-app" target="_blank" rel="noopener noreferrer">GitHub</a>
    </footer>
  )
}

function BuilderRoute() {
  const projectState = useProjectState()
  const { autosaveStatus } = projectState
  useEffect(() => {
    document.title = 'Gantt Chart Builder'
  }, [])
  return (
    <>
      <GanttPage {...projectState} />
      <a className="gx-btn gx-btn-secondary" href="/">Open Transit editor</a><AppFooter autosaveStatus={autosaveStatus} />
    </>
  )
}

function AboutRoute() {
  return (
    <>
      <AboutPage />
      <AppFooter />
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <div className="app-root">
        <NavBar appName="Gantt Builder" appSubtitle="Grant timeline maker" githubUrl="https://github.com/happykhan/gantt-app" icon={<AppIcon />} />
        <Routes>
          <Route path="/classic" element={<BuilderRoute />} />
          <Route path="/" element={<BuilderRoute />} />
          <Route path="/about" element={<AboutRoute />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}

export default App
