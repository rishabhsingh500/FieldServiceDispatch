# Architecture

One Node.js process serves the HTML, CSS, browser JavaScript and JSON API. The browser sends a session cookie with each request. The server resolves it to a user and checks the role and job assignment before returning data or accepting changes. SQLite stores the records in a local file.

For an assignment, the dispatcher chooses a technician on the job page. The browser sends the job and technician IDs to the server. In one write transaction the server checks the scheduled window, adds the assignment, records the event and moves an unassigned job to Assigned. A conflict rolls the transaction back and the page displays the reason.

The dispatch queue queries SQLite for filtering, sorting and pagination. A bulk assignment runs each job through the same assignment rules and returns individual results. The dashboard uses completion timestamps, and late alerts compare the current schedule version to the last dismissed version. The app runs as one process with a writable database file. The live demo runs on Render’s free plan with temporary SQLite storage.
