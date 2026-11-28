import { useMemo, useState } from 'react'
import { api } from '../api.js'
import { Alert, Confirm, DateBar, Modal, Pager, paginate } from '../ui.jsx'
import { fmtTime, isClosed, peso, todayStr, useFetch } from '../util.js'

function FeeForm({ value, onSaved, onCancel }) {
  const [f, setF] = useState(value)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isNew = !value.id
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save(e) {
    e.preventDefault()
    setBusy(true); setError('')
    const body = { amount_paid: parseFloat(f.amount_paid), receipt_number: f.receipt_number.trim() }
    try {
      if (isNew) await api.post('fees.php', { ...body, slaughter_record_id: f.slaughter_record_id })
      else await api.put(`fees.php?id=${f.id}`, body)
      onSaved(isNew ? 'Payment recorded successfully!' : 'Payment updated.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="form">
      <Alert>{error}</Alert>
      <div>
        <label>Amount Paid (₱)</label>
        <input type="number" step="0.01" min="0.01" value={f.amount_paid} onChange={set('amount_paid')} placeholder="e.g. 150.00" required autoFocus />
      </div>
      <div>
        <label>Receipt Number</label>
        <input type="text" value={f.receipt_number} onChange={set('receipt_number')} placeholder="e.g. REC-1001" maxLength={50} required />
      </div>
      <div className="form-actions">
        <button type="button" className="lumina-btn ghost" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="lumina-btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  )
}

// Cashier fee queue: animals waiting for payment, and the payments already recorded.
export default function Fees() {
  const [date, setDate] = useState(todayStr())
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ kind: '', text: '' })

  const flag = useFetch(`reports.php?type=flagged&date=${date}`)
  const fees = useFetch(`fees.php?date=${date}`)
  const waiting = flag.data?.flagged || []

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (fees.data || []).filter((f) =>
      !q || `${f.receipt_number} ${f.owner_name} ${f.animal_type} ${f.slaughter_record_id}`.toLowerCase().includes(q))
  }, [fees.data, query])
  const { cur, rows } = paginate(filtered, page)
  const closed = (fees.data || []).some(isClosed) || waiting.some(isClosed)

  const reloadAll = () => { flag.reload(); fees.reload() }

  async function doDelete() {
    setBusy(true)
    try {
      await api.del(`fees.php?id=${deleting.id}`)
      setMsg({ kind: 'ok', text: `Payment ${deleting.receipt_number} deleted. The record is flagged again.` })
      reloadAll()
    } catch (err) {
      setMsg({ kind: 'error', text: err.message })
    } finally {
      setBusy(false); setDeleting(null)
    }
  }

  return (
    <>
      <DateBar date={date} onChange={(d) => { setDate(d); setPage(1) }} closed={closed} />
      <Alert kind={msg.kind} onClose={() => setMsg({ kind: '', text: '' })}>{msg.text}</Alert>
      <Alert>{flag.error || fees.error}</Alert>

      <div className="lumina-card">
        <h3>Waiting for payment {waiting.length > 0 && <span className="badge occupied">{waiting.length}</span>}</h3>
        {flag.loading ? <p className="muted">Loading data...</p> : waiting.length === 0 ? (
          <p className="muted">Nothing waiting. Every record on this day has a fee.</p>
        ) : (
          <div className="table-scroll">
            <table className="lumina-table">
              <thead><tr><th>ID</th><th>Time</th><th>Owner</th><th>Animal</th><th>Weight (kg)</th><th /></tr></thead>
              <tbody>
                {waiting.map((r) => (
                  <tr key={r.slaughter_record_id}>
                    <td>{r.slaughter_record_id}</td>
                    <td>{fmtTime(r.recorded_at)}</td>
                    <td>{r.owner_name}</td>
                    <td>{r.animal_type}</td>
                    <td>{r.weight}</td>
                    <td className="row-actions">
                      {isClosed(r) ? <span className="muted">Locked</span> : (
                        <button className="lumina-btn primary sm" onClick={() => setEditing({ slaughter_record_id: r.slaughter_record_id, title: `Payment for record #${r.slaughter_record_id} (${r.animal_type}, ${r.owner_name})`, amount_paid: '', receipt_number: '' })}>Record payment</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="lumina-card">
        <h3>Payments recorded</h3>
        <div className="toolbar">
          <input className="search" type="search" placeholder="Search receipt, owner or animal…" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} />
        </div>
        {fees.loading ? <p className="muted">Loading data...</p> : filtered.length === 0 ? (
          <p className="muted">{(fees.data || []).length === 0 ? 'No payments yet on this day.' : 'No payments match your search.'}</p>
        ) : (
          <>
            <div className="table-scroll">
              <table className="lumina-table">
                <thead><tr><th>Receipt</th><th>Record</th><th>Owner</th><th>Amount</th><th>Time</th><th /></tr></thead>
                <tbody>
                  {rows.map((f) => (
                    <tr key={f.id}>
                      <td>{f.receipt_number}</td>
                      <td>#{f.slaughter_record_id} · {f.animal_type}</td>
                      <td>{f.owner_name}</td>
                      <td>{peso(f.amount_paid)}</td>
                      <td>{fmtTime(f.paid_at)}</td>
                      <td className="row-actions">
                        {isClosed(f) ? <span className="muted">Locked</span> : (
                          <>
                            <button className="lumina-btn ghost sm" onClick={() => setEditing({ ...f, title: `Edit payment ${f.receipt_number}`, amount_paid: String(f.amount_paid) })}>Edit</button>
                            <button className="lumina-btn danger sm" onClick={() => setDeleting(f)}>Delete</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={cur} total={filtered.length} onChange={setPage} />
          </>
        )}
      </div>

      {editing && (
        <Modal title={editing.title} onClose={() => setEditing(null)}>
          <FeeForm
            value={editing}
            onCancel={() => setEditing(null)}
            onSaved={(text) => { setEditing(null); setMsg({ kind: 'ok', text }); reloadAll() }}
          />
        </Modal>
      )}
      {deleting && (
        <Confirm
          title="Delete payment?"
          message={`Delete payment ${deleting.receipt_number}? The record will be flagged as unpaid again.`}
          confirmLabel="Yes, delete"
          busy={busy}
          onConfirm={doDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  )
}
