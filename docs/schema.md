# Schema

| Table | Columns |
|---|---|
| users | id INTEGER, name TEXT, email TEXT UNIQUE, role TEXT, salt TEXT, hash TEXT |
| sessions | token TEXT (hashed), user INTEGER, expires INTEGER (epoch milliseconds) |
| jobs | id INTEGER, customer TEXT, address TEXT, description TEXT, priority TEXT, start INTEGER (epoch milliseconds), duration INTEGER (minutes), status TEXT, archived INTEGER, schedule_version INTEGER, completed_at INTEGER (epoch milliseconds) |
| assignments | job INTEGER, tech INTEGER, composite primary key |
| parts | id INTEGER, job INTEGER, name TEXT, quantity INTEGER, author INTEGER |
| alert_dismissals | job INTEGER (primary key), schedule_version INTEGER |
| history | id INTEGER, job INTEGER, author INTEGER, at TEXT (UTC), message TEXT |

Jobs and technicians have a many-to-many relationship through assignments. Each job has many parts and timeline entries. Foreign keys protect the references. SQLite enforces unique assignments, positive durations and quantities, and blocks timeline updates and deletions. The server checks roles, valid status changes and booking conflicts while holding the database write lock. The completion event copies part details so the timeline contains the full completion record.

Each job has at most one dismissal record. A schedule edit increments the job version when its start or duration changes. The completion timestamp supports daily reporting and is backfilled from historical completion events. At higher volume the SQLite single writer and substring search are likely bottlenecks.
