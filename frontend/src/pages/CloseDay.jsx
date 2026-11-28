import { useState } from 'react'
import { api } from '../api.js'
import { Alert, Confirm, DateBar } from '../ui.jsx'
import { fmtDate, todayStr, useFetch } from '../util.js'

// Cashier: lock a day so its records and fees can never be changed again.
export default function CloseDay() {
  const [date, setDate] = useState(todayStr())
  const [showConfirm, setShowConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ kind: '', text: '' })

  const sum = useFetch(`reports.php?type=summary&date=${date}`)
  const s = sum.data

  const closed = !!s?.is_closed
  const empty = !!s && s.totals.head_count === 0
  const unpaid = s ? s.totals.unpaid_count : 0
  const blocked = !s || closed || empty || unpaid > 0

  async function executeCloseDay() {
    setBusy(true)
    try {
      await api.post('close_day.php', { date })     // the server checks everything again
      setMsg({ kind: 'ok', text: `${fmtDate(date)} is closed. All its records are now locked.` })
      sum.reload()
    } catch (err) {
      setMsg({ kind: 'error', text: err.message })
    } finally {
      setBusy(false); setShowConfirm(false)
    }
  }

  return (
    <>
      <DateBar date={date} onChange={(d) => { setDate(d); setMsg({ kind: '', text: '' }) }} closed={closed} />
      <Alert kind={msg.kind} onClose={() => setMsg({ kind: '', text: '' })}>{msg.text}</Alert>
      <Alert>{sum.error}</Alert>

      <div className="lumina-card" style={{ maxWidth: 640 }}>
        <h3>Close the Day</h3>
        <p className="muted" style={{ marginBottom: 20 }}>
          Closing a day locks all its slaughter records and fees so they cannot be edited or deleted.
          A day can only be closed when every record has a fee payment.
        </p>

        {sum.loading && <p className="muted">Loading data...</p>}
        {s && (
          <p style={{ marginBottom: 20 }}>
            <strong>{fmtDate(date)}</strong>: {s.totals.head_count} head(s), {s.totals.paid_count} paid,{' '}
            <span className={`badge ${unpaid > 0 ? 'occupied' : 'available'}`}>{unpaid} unpaid</span>
          </p>
        )}
        {s && closed && <p className="muted" style={{ marginBottom: 20 }}>This day is already closed.</p>}
        {s && !closed && empty && <p className="muted" style={{ marginBottom: 20 }}>There are no records on this day, so there is nothing to close.</p>}
        {s && !closed && unpaid > 0 && <p className="muted" style={{ marginBottom: 20 }}>Record the missing payments in Manage Fees first.</p>}

        <button onClick={() => setShowConfirm(true)} className="lumina-btn danger" disabled={blocked}>
          Lock {date === todayStr() ? "Today's" : 'These'} Records
        </button>
      </div>

      {showConfirm && (
        <Confirm
          title="Close the Day?"
          message={`Close ${fmtDate(date)}? This locks all its records and cannot be undone.`}
          confirmLabel="Yes, Close Day"
          busy={busy}
          onConfirm={executeCloseDay}
          onCancel={() => setShowConfirm(false)}
        />
      )}
    </>
  )
}
