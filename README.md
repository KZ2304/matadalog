## My system: MatadaLog: Municipal Slaughterhouse Records

**Developer:** Mico Daroy (BSIT-3A)

### The problem in my own words
Right now at the slaughterhouse, records are kept manually. Because of this, reports for the treasurer are delayed, and the fees collected don't always match the recorded animals. My system will centralize the records in one place to fix these mismatches and delays.

### Roles
| Role | What they can do |
| --- | --- |
| Meat inspector | Inspects the animals and records the results. Cannot record fees. Cannot delete after closure. |
| Cashier | Collects and records the fees. Cannot record inspections. Cannot delete after closure. |

### Resources (my database tables)
| Resource | Fields |
| --- | --- |
| Owners | id, name, contact, address |
| Slaughter records | id, owner_id, animal_type, weight, inspection_result, slaughter_date, inspector_id |
| Fees | id, record_id, amount, paid_at, cashier_id |
| Users | id, name, username, password_hash, role |

### Key feature
Every day, the system tallies the head count and the fees per animal type. If an animal has no payment, the system flags it. This must be checked in PHP because someone could bypass the page and call the API directly.

### Rules (who can do what)
- Only the inspector can record animals and inspection results.
- Only the cashier can charge and record fees.
- Nobody can delete a record after the day is closed.
