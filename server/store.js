import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

export function reject(status, message) {
  throw Object.assign(new Error(message), { status });
}
const tokenHash = token => createHash('sha256').update(token).digest('hex');

export function openStore(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('dispatcher','technician')), salt TEXT NOT NULL, hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user INTEGER REFERENCES users, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY, customer TEXT NOT NULL, address TEXT NOT NULL,
      description TEXT NOT NULL, priority TEXT NOT NULL, start INTEGER NOT NULL, duration INTEGER NOT NULL CHECK(duration>0),
      status TEXT NOT NULL DEFAULT 'Unassigned', archived INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS assignments(job INTEGER REFERENCES jobs, tech INTEGER REFERENCES users, PRIMARY KEY(job, tech));
    CREATE INDEX IF NOT EXISTS technician_jobs ON assignments(tech, job);
    CREATE TABLE IF NOT EXISTS parts(id INTEGER PRIMARY KEY, job INTEGER REFERENCES jobs,
      name TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0), author INTEGER REFERENCES users);
    CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY, job INTEGER REFERENCES jobs, author INTEGER REFERENCES users,
      at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, message TEXT NOT NULL);
    CREATE TRIGGER IF NOT EXISTS history_update BEFORE UPDATE ON history BEGIN SELECT RAISE(ABORT,'History is permanent'); END;
    CREATE TRIGGER IF NOT EXISTS history_delete BEFORE DELETE ON history BEGIN SELECT RAISE(ABORT,'History is permanent'); END;
  `);
  const one = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  function write(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (err) { db.exec('ROLLBACK'); throw err; }
  }
  write(() => {
    const columns = all('PRAGMA table_info(jobs)').map(column => column.name);
    if (!columns.includes('schedule_version')) db.exec('ALTER TABLE jobs ADD COLUMN schedule_version INTEGER NOT NULL DEFAULT 0');
    if (!columns.includes('completed_at')) db.exec(`
      ALTER TABLE jobs ADD COLUMN completed_at INTEGER;
      UPDATE jobs SET completed_at = (
        SELECT unixepoch(at) * 1000 FROM history
        WHERE history.job=jobs.id AND message='On Site → Completed' ORDER BY id DESC LIMIT 1
      ) WHERE status='Completed';
    `);
    db.exec(`
      CREATE TABLE IF NOT EXISTS alert_dismissals (
        job INTEGER PRIMARY KEY REFERENCES jobs, schedule_version INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS jobs_start ON jobs(start);
      CREATE INDEX IF NOT EXISTS jobs_completed ON jobs(completed_at);
    `);
  });
  function seed(password) {
    if (!password) reject(400, 'Set DEMO_PASSWORD to create demo accounts.');
    write(() => {
      for (const [name, role] of [['Dispatch','dispatcher'],['Asha','technician'],['Ravi','technician']]) {
        const salt = randomBytes(16).toString('hex');
        run('INSERT OR IGNORE INTO users(name,email,role,salt,hash) VALUES(?,?,?,?,?)',
          name, name.toLowerCase()+'@demo.test',role,salt,scryptSync(password,salt,64).toString('hex'));
      }
    });
  }
  function login(email,password) {
    const user = one('SELECT * FROM users WHERE email=?', String(email).trim().toLowerCase());
    if (!user || typeof password !== 'string' || !timingSafeEqual(Buffer.from(user.hash,'hex'),scryptSync(password,user.salt,64)))
      reject(401,'Incorrect email or password.');
    const token = randomBytes(32).toString('hex');
    run('INSERT INTO sessions VALUES(?,?,?)',tokenHash(token),user.id,Date.now()+8*3600000);
    return token;
  }
  const session = token => one('SELECT u.id,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user WHERE token=? AND expires>?',tokenHash(token),Date.now());
  return {one, all, run, write, seed, login, session, logout: token => run('DELETE FROM sessions WHERE token=?',tokenHash(token)), close: () => db.close()};
}
