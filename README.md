## My system: MatadaLog: Municipal Slaughterhouse Records

**Developer:** Mico Daroy (BSIT-3A)

### The problem in my own words
The Sta. Lumina municipal slaughterhouse tracks intake details and collection values using manual paper logbooks, leading to late monthly reports to the treasurer and financial discrepancies where collected fees do not match the number of animals processed. **MatadaLog will fix this by creating a unified records system that digitally links each animal to its inspection data and corresponding fee payment, ensuring audit accuracy and timely reporting.**

### Roles

| Role | What they can do |
| --- | --- |
| Meat inspector | Manage owner profiles, log slaughter records including animal type, weight, and inspection results, and view daily tallies. |
| Cashier | Access all transaction queues, perform full CRUD operations on fee payments, and view flagged discrepancy lists. |

### Resources (my database tables)

| Resource | Fields |
| --- | --- |
| users | id, email, password_hash, role ('Meat inspector', 'Cashier'), created_at |
| owners | id, full_name, contact_number, address, created_at |
| slaughter_records | id, owner_id, animal_type, weight, inspection_result, recorded_at, is_closed |
| fees | id, slaughter_record_id, amount_paid, receipt_number, paid_at |

### Key feature
**The system calculates real-time daily head counts and total fees collected per animal type, explicitly flagging any slaughter record that lacks a matching fee payment.** This logic must be enforced in PHP using server-side relational database validation (`LEFT JOIN` operations and aggregate queries) to prevent data tampering, catch uncollected fees instantly, and guarantee financial consistency regardless of any user-side modifications in React.

### Rules (who can do what)
- Only the Meat inspector can create, read, update, or delete entries in the owners and slaughter_records tables.
- Only the Cashier can create, read, update, or delete entries in the fees table to record payment collection.
- Neither role can update or delete any slaughter record or fee entry once the day has been marked as closed by the system, ensuring permanent audit trails.
