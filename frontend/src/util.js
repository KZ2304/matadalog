import { useEffect, useState } from 'react'
import { api } from './api.js'

// Keep these two lists the same as ANIMAL_TYPES / INSPECTION_RESULT in api/_rules.php.
export const ANIMAL_TYPES = ['Hog', 'Cattle', 'Carabao', 'Goat', 'Sheep']
export const RESULTS = ['Passed', 'Condemned']

// Lists show 20 rows per page. The pager only appears once a list passes 20 rows.
export const PAGE_SIZE = 20

// Today as YYYY-MM-DD in the user's OWN time zone.
// (new Date().toISOString() gives the UTC date, which is "yesterday" before 8 AM in the Philippines.)
export function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function fmtDate(d) {
  if (!d) return ''
  const [y, m, day] = String(d).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, day).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

// "2026-11-28 14:05:00" -> "14:05"
export const fmtTime = (dt) => (dt ? String(dt).slice(11, 16) : '')

export const peso = (n) =>
  '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const isClosed = (row) => Number(row?.is_closed) === 1

// GET a path whenever it changes. Pass null to skip. reload() fetches again.
export function useFetch(path) {
  const [state, setState] = useState({ data: null, error: '' })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!path) return
    let stale = false
    setState({ data: null, error: '' })
    api.get(path)
      .then((data) => { if (!stale) setState({ data, error: '' }) })
      .catch((e) => { if (!stale) setState({ data: null, error: e.message }) })
    return () => { stale = true }
  }, [path, tick])

  return { ...state, loading: !!path && !state.data && !state.error, reload: () => setTick((t) => t + 1) }
}
