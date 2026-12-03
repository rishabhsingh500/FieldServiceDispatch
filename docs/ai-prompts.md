# AI prompts

- Planning — “this is the cloned repo now create a proper plan for it”. The assistant drafted a six-session plan. The follow-up asked for basic-level work limited to the ZIP requirements, and the frontend plan was simplified to plain HTML, CSS and JavaScript.
- Implementation — “now do the work till 50 of this project is completed give  or 3 session”. The assistant implemented sessions 1–3, including a workflow test. During a startup check, the first version resolved SQLite’s special in-memory name as a filesystem path and created a file called `:memory:`. The path handling was corrected and the temporary test file was removed.
- Assignment review — “fix anything that is not correct and all that is stated in all this”. The assistant compared the app with the ten requirements, implemented queue and reporting features, and verified the workflows through automated HTTP handler and database tests. Starting the server for browser verification was blocked by the workspace.
