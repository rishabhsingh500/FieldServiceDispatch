# Decisions

1. **Database.** The plan initially used PostgreSQL. This was reversed during setup because PostgreSQL was unavailable locally and Node included SQLite. SQLite provides durable storage and transactions with a single writer. Deployment will need persistent storage or a database change.
2. **Server.** Use Node’s HTTP server. Express was planned, but its dependencies could not be installed from the local cache. The current routes can run without installing packages.
3. **Job windows.** Store a start instant and a duration. Adjacent visits can meet at the same minute. Assignment and schedule edits run inside a write transaction so two updates cannot both claim a slot.
4. **Archiving.** Keep assignments and history when archiving. Archiving releases the scheduled slot. Restoring checks availability again.
5. **Removing a technician.** Removing the last technician before travel returns the job to Unassigned. Once travel starts, a dispatcher must add a replacement before removing the last technician, keeping the visit accessible.
6. **Alert dismissal.** Store the last dismissed schedule version. A customer name edit has no effect on dismissal, and moving the schedule back to a previously used time still produces a new version.
7. **Bulk assignment.** Commit each job separately so a booking conflict produces a refusal for that job and the remaining jobs can succeed.
