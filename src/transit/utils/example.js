import { addDays, localDate } from './project'
export function generateSampleData() {
  // 3-year grant starting from current month
  const base = new Date()
  base.setDate(1)
  const fmt = (d) => localDate(d)
  const addM = (d, months) => {
    const r = new Date(d)
    r.setMonth(r.getMonth() + months)
    return r
  }

  return [
    // WP1: Establishing methods & resources
    {
      id: 'task-1',
      name: 'Systematic literature review',
      start: fmt(base),
      end: addDays(fmt(addM(base, 3)), -1),
      progress: 0,
      category: 'WP1',
      dependencies: '',
    },
    {
      id: 'task-2',
      name: 'Establish experimental protocols',
      start: fmt(addM(base, 1)),
      end: addDays(fmt(addM(base, 6)), -1),
      progress: 0,
      category: 'WP1',
      dependencies: '',
    },
    {
      id: 'task-3',
      name: 'Recruit study cohort',
      start: fmt(addM(base, 6)),
      end: addDays(fmt(addM(base, 12)), -1),
      progress: 0,
      category: 'WP1',
      dependencies: 'task-2',
    },
    // WP2: Data collection & generation  (activities begin after their predecessors)
    {
      id: 'task-4',
      name: 'Sample collection & processing',
      start: fmt(addM(base, 12)),
      end: addDays(fmt(addM(base, 18)), -1),
      progress: 0,
      category: 'WP2',
      dependencies: 'task-3',
    },
    {
      id: 'task-5',
      name: 'Genomic sequencing',
      start: fmt(addM(base, 18)),
      end: addDays(fmt(addM(base, 21)), -1),
      progress: 0,
      category: 'WP2',
      dependencies: 'task-4',
    },
    {
      id: 'task-6',
      name: 'Phenotypic characterisation',
      start: fmt(addM(base, 18)),
      end: addDays(fmt(addM(base, 24)), -1),
      progress: 0,
      category: 'WP2',
      dependencies: 'task-4',
    },
    // WP3: Analysis
    {
      id: 'task-7',
      name: 'Develop analysis pipeline',
      start: fmt(addM(base, 6)),
      end: addDays(fmt(addM(base, 15)), -1),
      progress: 0,
      category: 'WP3',
      dependencies: '',
    },
    {
      id: 'task-8',
      name: 'Genome-wide association study',
      start: fmt(addM(base, 21)),
      end: addDays(fmt(addM(base, 27)), -1),
      progress: 0,
      category: 'WP3',
      dependencies: 'task-5,task-7',
    },
    {
      id: 'task-9',
      name: 'Functional validation experiments',
      start: fmt(addM(base, 27)),
      end: addDays(fmt(addM(base, 33)), -1),
      progress: 0,
      category: 'WP3',
      dependencies: 'task-8',
    },
    // WP4: Dissemination
    {
      id: 'task-10',
      name: 'Conference presentations',
      start: fmt(addM(base, 12)),
      end: addDays(fmt(addM(base, 36)), -1),
      progress: 0,
      category: 'WP4',
      dependencies: '',
    },
    {
      id: 'task-11',
      name: 'Manuscript preparation',
      start: fmt(addM(base, 27)),
      end: addDays(fmt(addM(base, 34)), -1),
      progress: 0,
      category: 'WP4',
      dependencies: 'task-8',
    },
    {
      id: 'task-12',
      name: 'Submit papers & final report',
      start: fmt(addM(base, 34)),
      end: addDays(fmt(addM(base, 36)), -1),
      progress: 0,
      category: 'WP4',
      dependencies: 'task-11',
    },
  ]
}
