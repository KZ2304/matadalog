import { useState } from 'react'
import { Alert, DateBar } from '../ui.jsx'
import { fmtTime, peso, todayStr, useFetch } from '../util.js'

// Daily head count and fees per animal type (computed by MySQL in api/reports.php).
// The cashier also sees the flagged list: records with no matching fee payment.
export default function Summary({ user }) {
  const [date, setDate] = useState(todayStr())
  const isCashier = user.role === 'Cashier'
  const sum = useFetch(`reports.php?type=summary&date=${date}`)
  const flag = useFetch(isCashier ? `reports.php?type=flagged&date=${date}` : null)
  const s = sum.data
  const flagged = flag.data

  return (
    <>
      <DateBar date={date} onChange={setDate} closed={s?.is_closed} />
      <Alert>{sum.error || flag.error}</Alert>
      {sum.loading && <p className="muted">Loading data...</p>}

      {s && (
        <>
          <div className="tiles">
            <div className="tile"><span>Heads processed</span><strong>{s.totals.head_count}</strong></div>
            <div className="tile"><span>Fee paid</span><strong>{s.totals.paid_count}</strong></div>
            <div className={`tile ${s.totals.unpaid_count > 0 ? 'tile-warn' : ''}`}><span>No fee yet</span><strong>{s.totals.unpaid_count}</strong></div>
            <div className="tile"><span>Fees collected</span><strong>{peso(s.totals.total_fees_collected)}</strong></div>
          </div>

          <div className="lumina-card">
            <h3>Summary for {s.date}</h3>
            {s.by_animal_type.length === 0 ? <p className="muted">No slaughter records on this day.</p> : (
              <div className="table-scroll">
                <table className="lumina-table">
                  <thead>
                    <tr><th>Animal Type</th><th>Head Count</th><th>Paid</th><th>Unpaid</th><th>Total Fees</th></tr>
                  </thead>
                  <tbody>
                    {s.by_animal_type.map((r) => (
                      <tr key={r.animal_type}>
                        <td>{r.animal_type}</td>
                        <td>{r.head_count}</td>
                        <td>{r.paid_count}</td>
                        <td><span className={`badge ${r.unpaid_count > 0 ? 'occupied' : 'available'}`}>{r.unpaid_count} Unpaid</span></td>
                        <td>{peso(r.total_fees_collected)}</td>
                      </tr>
                    ))}
                    <tr className="total-row">
                      <td>TOTALS</td>
                      <td>{s.totals.head_count}</td>
                      <td>{s.totals.paid_count}</td>
                      <td>{s.totals.unpaid_count}</td>
                      <td>{peso(s.totals.total_fees_collected)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {isCashier && flagged && (
        <div className="lumina-card">
          <h3>Flagged: no matching fee payment {flagged.flagged_count > 0 && <span className="badge occupied">{flagged.flagged_count}</span>}</h3>
          {flagged.flagged_count === 0 ? (
            <p className="muted">{s && s.totals.head_count === 0 ? 'No records on this day.' : 'Every record has a matching fee payment.'}</p>
          ) : (
            <div className="table-scroll">
              <table className="lumina-table">
                <thead><tr><th>ID</th><th>Time</th><th>Owner</th><th>Animal</th><th>Weight (kg)</th></tr></thead>
                <tbody>
                  {flagged.flagged.map((r) => (
                    <tr key={r.slaughter_record_id}>
                      <td>{r.slaughter_record_id}</td>
                      <td>{fmtTime(r.recorded_at)}</td>
                      <td>{r.owner_name}</td>
                      <td>{r.animal_type}</td>
                      <td>{r.weight}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  )
}
