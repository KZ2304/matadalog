import { useMemo, useState } from 'react'
import { api } from '../api.js'
import { Alert, Confirm, DateBar, Modal, Pager, paginate } from '../ui.jsx'
import { ANIMAL_TYPES, RESULTS, fmtTime, isClosed, todayStr, useFetch } from '../util.js'

const EMPTY = { owner_id: '', animal_type: 'Hog', weight: '', inspection_result: 'Passed' }

// ---------- the form (used by the "Add Record" tab and by the Edit pop-up) ----------
export function RecordForm({ value, owners, onSaved, onCancel }) {
  const [f, setF] = useState(value)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isNew = !value.id
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save(e) {
    e.preventDefault()
    setBusy(true); setError('')
    const body = {
      owner_id: parseInt(f.owner_id, 10),
      animal_type: f.animal_type,
      weight: parseFloat(f.weight),
      inspection_result: f.inspection_result,
    }
    try {
      if (isNew) await api.post('slaughter_records.php', body)
      else await api.put(`slaughter_records.php?id=${f.id}`, body)
      onSaved(isNew ? 'Record added successfully!' : `Record #${f.id} updated.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="form">
      <Alert>{error}</Alert>
      {isNew && <p className="muted">The date and time are set by the server, so a new record always belongs to today.</p>}
      <div>
        <label>Owner</label>
        <select value={f.owner_id} onChange={set('owner_id')} required>
          <option value="">Select Owner...</option>
          {owners.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}
        </select>
        {owners.length === 0 && <p className="muted" style={{ marginTop: 6 }}>No owners yet. Add one in the Owners page first.</p>}
      </div>
      <div>
        <label>Animal Type</label>
        <select value={f.animal_type} onChange={set('animal_type')}>
          {ANIMAL_TYPES.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>
      <div>
        <label>Weight (kg)</label>
        <input type="number" step="0.01" min="0.01" max="2000" value={f.weight} onChange={set('weight')} required placeholder="e.g. 120.50" />
      </div>
      <div>
        <label>Inspection Result</label>
        <select value={f.inspection_result} onChange={set('inspection_result')}>
          {RESULTS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <div className="form-actions">
        {onCancel && <button type="button" className="lumina-btn ghost" onClick={onCancel} disabled={busy}>Cancel</button>}
        <button type="submit" className="lumina-btn primary" disabled={busy}>{busy ? 'Saving…' : isNew ? 'Save Record' : 'Save Changes'}</button>
      </div>
    </form>
  )
}

// ---------- "Add Record" tab ----------
export function AddRecord({ onDone }) {
  const own = useFetch('owners.php')
  const [formKey, setFormKey] = useState(0)
  const [msg, setMsg] = useState('')

  return (
    <div className="lumina-card" style={{ maxWidth: 600 }}>
      <h3>Register New Slaughter</h3>
      <Alert kind="ok" onClose={() => setMsg('')}>{msg}</Alert>
      <Alert>{own.error}</Alert>
      {own.data && (
        <RecordForm
          key={formKey}
          value={{ ...EMPTY }}
          owners={own.data}
          onSaved={(text) => { setMsg(text); setFormKey((k) => k + 1) }}
        />
      )}
      {msg && <p style={{ marginTop: 14 }}><button className="lumina-btn ghost sm" onClick={onDone}>View today's records →</button></p>}
    </div>
  )
}

// ---------- "Slaughter Records" tab ----------
export default function Records() {
  const [date, setDate] = useState(todayStr())
  const [query, setQuery] = useState('')
  const [animal, setAnimal] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ kind: '', text: '' })

  const rec = useFetch(`slaughter_records.php?date=${date}`)
  const own = useFetch('owners.php')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (rec.data || []).filter((r) =>
      (!animal || r.animal_type === animal) &&
      (!q || `${r.id} ${r.owner_name} ${r.animal_type} ${r.inspection_result}`.toLowerCase().includes(q)))
  }, [rec.data, query, animal])
  const { cur, rows } = paginate(filtered, page)
  const closed = (rec.data || []).some(isClosed)

  async function doDelete() {
    setBusy(true)
    try {
      await api.del(`slaughter_records.php?id=${deleting.id}`)
      setMsg({ kind: 'ok', text: `Record #${deleting.id} deleted.` })
      rec.reload()
    } catch (err) {
      setMsg({
        kind: 'error',
        text: err.status === 409 && !/closed/i.test(err.message)
          ? 'This record already has a fee payment, so it cannot be deleted. The cashier must remove the fee first.'
          : err.message,
      })
    } finally {
      setBusy(false); setDeleting(null)
    }
  }

  return (
    <>
      <DateBar date={date} onChange={(d) => { setDate(d); setPage(1) }} closed={closed} />
      <Alert kind={msg.kind} onClose={() => setMsg({ kind: '', text: '' })}>{msg.text}</Alert>
      <Alert>{rec.error}</Alert>

      <div className="lumina-card">
        <h3>Slaughter Records</h3>
        <div className="toolbar">
          <input className="search" type="search" placeholder="Search owner, animal, result or ID…" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} />
          <select value={animal} onChange={(e) => { setAnimal(e.target.value); setPage(1) }} aria-label="Filter by animal">
            <option value="">All animals</option>
            {ANIMAL_TYPES.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>

        {rec.loading ? <p className="muted">Loading data...</p> : filtered.length === 0 ? (
          <p className="muted">{(rec.data || []).length === 0 ? 'No records on this day.' : 'No records match your search.'}</p>
        ) : (
          <>
            <div className="table-scroll">
              <table className="lumina-table">
                <thead>
                  <tr><th>ID</th><th>Time</th><th>Owner</th><th>Animal</th><th>Weight (kg)</th><th>Result</th><th>Status</th><th /></tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>{r.id}</td>
                      <td>{fmtTime(r.recorded_at)}</td>
                      <td>{r.owner_name}</td>
                      <td>{r.animal_type}</td>
                      <td>{r.weight}</td>
                      <td>{r.inspection_result}</td>
                      <td>{isClosed(r) ? <span className="badge occupied">Closed</span> : <span className="badge available">Open</span>}</td>
                      <td className="row-actions">
                        {isClosed(r) ? <span className="muted">Locked</span> : (
                          <>
                            <button className="lumina-btn ghost sm" onClick={() => setEditing({ ...r })}>Edit</button>
                            <button className="lumina-btn danger sm" onClick={() => setDeleting(r)}>Delete</button>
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
        <Modal title={`Edit record #${editing.id}`} onClose={() => setEditing(null)}>
          <RecordForm
            value={editing}
            owners={own.data || []}
            onCancel={() => setEditing(null)}
            onSaved={(text) => { setEditing(null); setMsg({ kind: 'ok', text }); rec.reload() }}
          />
        </Modal>
      )}
      {deleting && (
        <Confirm
          title="Delete record?"
          message={`Delete record #${deleting.id} (${deleting.animal_type}, ${deleting.owner_name})? This cannot be undone.`}
          confirmLabel="Yes, delete"
          busy={busy}
          onConfirm={doDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  )
}
