import { useMemo, useState } from 'react'
import { api } from '../api.js'
import { Alert, Confirm, Modal, Pager, paginate } from '../ui.jsx'
import { useFetch } from '../util.js'

const EMPTY = { full_name: '', contact_number: '', address: '' }

function OwnerForm({ value, onSaved, onCancel }) {
  const [f, setF] = useState(value)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isNew = !value.id
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save(e) {
    e.preventDefault()
    setBusy(true); setError('')
    const body = { full_name: f.full_name, contact_number: f.contact_number, address: f.address }
    try {
      if (isNew) await api.post('owners.php', body)
      else await api.put(`owners.php?id=${f.id}`, body)
      onSaved(`${f.full_name.trim()} saved.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="form">
      <Alert>{error}</Alert>
      <div><label>Full name</label><input value={f.full_name} onChange={set('full_name')} required maxLength={150} autoFocus /></div>
      <div><label>Contact number</label><input value={f.contact_number} onChange={set('contact_number')} maxLength={20} placeholder="e.g. 09171234567" /></div>
      <div><label>Address</label><input value={f.address} onChange={set('address')} maxLength={255} /></div>
      <div className="form-actions">
        <button type="button" className="lumina-btn ghost" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="lumina-btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  )
}

export default function Owners() {
  const own = useFetch('owners.php')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ kind: '', text: '' })

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (own.data || []).filter((o) =>
      !q || `${o.full_name} ${o.contact_number || ''} ${o.address || ''}`.toLowerCase().includes(q))
  }, [own.data, query])
  const { cur, rows } = paginate(filtered, page)

  async function doDelete() {
    setBusy(true)
    try {
      await api.del(`owners.php?id=${deleting.id}`)
      setMsg({ kind: 'ok', text: `${deleting.full_name} deleted.` })
      own.reload()
    } catch (err) {
      setMsg({
        kind: 'error',
        text: err.status === 409 ? 'This owner has slaughter records, so they cannot be deleted.' : err.message,
      })
    } finally {
      setBusy(false); setDeleting(null)
    }
  }

  return (
    <>
      <Alert kind={msg.kind} onClose={() => setMsg({ kind: '', text: '' })}>{msg.text}</Alert>
      <Alert>{own.error}</Alert>
      <div className="lumina-card">
        <div className="card-head">
          <h3>Owners</h3>
          <button className="lumina-btn primary" onClick={() => setEditing({ ...EMPTY })}>+ Add owner</button>
        </div>
        <div className="toolbar">
          <input className="search" type="search" placeholder="Search name, contact or address…" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} />
        </div>

        {own.loading ? <p className="muted">Loading data...</p> : filtered.length === 0 ? (
          <p className="muted">{(own.data || []).length === 0 ? 'No owners yet. Add the first one.' : 'No owners match your search.'}</p>
        ) : (
          <>
            <div className="table-scroll">
              <table className="lumina-table">
                <thead><tr><th>Name</th><th>Contact</th><th>Address</th><th /></tr></thead>
                <tbody>
                  {rows.map((o) => (
                    <tr key={o.id}>
                      <td>{o.full_name}</td>
                      <td>{o.contact_number || '—'}</td>
                      <td>{o.address || '—'}</td>
                      <td className="row-actions">
                        <button className="lumina-btn ghost sm" onClick={() => setEditing({ ...o, contact_number: o.contact_number || '', address: o.address || '' })}>Edit</button>
                        <button className="lumina-btn danger sm" onClick={() => setDeleting(o)}>Delete</button>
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
        <Modal title={editing.id ? `Edit ${editing.full_name}` : 'Add owner'} onClose={() => setEditing(null)}>
          <OwnerForm
            value={editing}
            onCancel={() => setEditing(null)}
            onSaved={(text) => { setEditing(null); setMsg({ kind: 'ok', text }); own.reload() }}
          />
        </Modal>
      )}
      {deleting && (
        <Confirm
          title="Delete owner?"
          message={`Delete ${deleting.full_name}? This cannot be undone.`}
          confirmLabel="Yes, delete"
          busy={busy}
          onConfirm={doDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  )
}
