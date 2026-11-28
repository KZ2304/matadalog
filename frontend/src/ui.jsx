import { useEffect } from 'react'
import { PAGE_SIZE, fmtDate, todayStr } from './util.js'

// Pop-up window (uses your modal-overlay / modal-content styles).
export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content" role="dialog" aria-modal="true" aria-label={title}>
        <h3 className="modal-title">{title}</h3>
        {children}
      </div>
    </div>
  )
}

// "Are you sure?" pop-up.
export function Confirm({ title, message, confirmLabel = 'Yes', busy, onConfirm, onCancel }) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="muted" style={{ margin: '12px 0 20px' }}>{message}</p>
      <div className="form-actions">
        <button className="lumina-btn ghost" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className="lumina-btn danger" onClick={onConfirm} disabled={busy}>{busy ? 'Please wait…' : confirmLabel}</button>
      </div>
    </Modal>
  )
}

// Coloured message: kind = "error" | "ok"
export function Alert({ kind = 'error', children, onClose }) {
  if (!children) return null
  return (
    <div className={`lumina-alert ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <span>{kind === 'error' ? '⚠ ' : '✓ '}{children}</span>
      {onClose && <button className="alert-x" aria-label="Dismiss" onClick={onClose}>×</button>}
    </div>
  )
}

// Date picker used by the daily pages. Future dates are blocked.
export function DateBar({ date, onChange, closed }) {
  const today = todayStr()
  return (
    <div className="datebar">
      <div className="datebar-field">
        <label htmlFor="day">Date</label>
        <input id="day" type="date" value={date} max={today} onChange={(e) => e.target.value && onChange(e.target.value)} />
      </div>
      {date !== today && <button className="lumina-btn ghost sm" onClick={() => onChange(today)}>Today</button>}
      <span className="muted datebar-text">{fmtDate(date)}</span>
      {closed && <span className="badge occupied">Day closed</span>}
    </div>
  )
}

// Previous / Next buttons. Only shows once the list is longer than one page.
export function Pager({ page, total, size = PAGE_SIZE, onChange }) {
  if (total <= size) return null
  const pages = Math.ceil(total / size)
  const from = (page - 1) * size + 1
  const to = Math.min(page * size, total)
  return (
    <div className="pager">
      <span className="muted">Showing {from}–{to} of {total}</span>
      <div className="pager-btns">
        <button className="lumina-btn ghost sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>← Prev</button>
        <span className="muted">Page {page} of {pages}</span>
        <button className="lumina-btn ghost sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next →</button>
      </div>
    </div>
  )
}

// Cut a list down to the rows of the current page (and keep the page number valid).
export function paginate(rows, page, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const cur = Math.min(page, pages)
  return { cur, rows: rows.slice((cur - 1) * size, cur * size) }
}
