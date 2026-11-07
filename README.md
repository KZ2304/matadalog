## My system: MatadaLog: Municipal Slaughterhouse Records

**Developer:** Mico Daroy (BSIT-3A)

### The problem in my own words
The Sta. Lumina slaughterhouse records every animal and its fee by hand in a logbook. Because of that, the monthly report for the treasurer comes late, and the fees collected sometimes don't match the animals recorded. My system will keep each animal, its inspection and its fee together in one place.

### Roles
| Role | What they can do |
| --- | --- |
| Meat inspector | Records animals and inspection results. Cannot record fee payments. Cannot delete records once the day is closed. |
| Cashier | Records fee payments. Cannot record inspections. Cannot delete records once the day is closed. |

### Resources (my database tables)
| Resource | Fields |
| --- | --- |
| Owners | id, name, contact, address |
| Slaughter records | id, owner_id, animal_type, weight, inspection_result, slaughter_date, inspector_id |
| Fees | id, record_id, amount, paid_at, cashier_id |
| Users | id, name, username, password_hash, role |

### Key feature
The system shows the daily head count and fees collected for each animal type, and flags any slaughter record that has no matching fee. This must be checked in PHP, not only in React, because anyone could bypass the page and call the API directly.

### Rules (who can do what)
- Only the meat inspector can add or edit slaughter records and inspection results.
- Only the cashier can add or edit fee payments.
- Nobody can delete a record once its day is closed.
- Every API endpoint checks the user's role on the server.
