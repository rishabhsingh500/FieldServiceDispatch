import { reject } from './store.js';
import { dayStart, isLate } from './schedule.js';

function required(value, label) {
  if (typeof value !== 'string' || !value.trim()) reject(400, label+' is required.');
  return value.trim();
}
function fields(body) {
  const {date,time,priority,duration} = body;
  const stamp = date+'T'+time+':00+05:30';
  const start = Date.parse(stamp);
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
      !Number.isFinite(start) || new Date(start+19800000).toISOString().slice(0,16)!==date+'T'+time)
    reject(400,'Enter a valid dispatch date and time.');
  if (!Number.isSafeInteger(duration) || duration<1 || duration>525600) reject(400,'Enter a positive duration in minutes (up to one year).');
  if (!['Low','Normal','High'].includes(priority)) reject(400,'Choose a valid priority.');
  return [required(body.customer,'Customer'),required(body.address,'Address'),required(body.description,'Description'),priority,start,duration];
}

export function jobService(db) {
  const dispatcher = u => { if (u.role!=='dispatcher') reject(403,'Dispatcher access required.'); };
  const log = (job,user,message) => db.run('INSERT INTO history(job,author,message) VALUES(?,?,?)',job,user.id,message);
  const crew = id => db.all('SELECT u.id,u.name FROM assignments a JOIN users u ON u.id=a.tech WHERE job=? ORDER BY u.name',id);
  function get(user,id) {
    const job = db.one('SELECT * FROM jobs WHERE id=?',id);
    if (!job || (user.role==='technician' && !db.one('SELECT 1 FROM assignments WHERE job=? AND tech=?',id,user.id))) reject(404,'Job unavailable.');
    return job;
  }
  function clearWindow(id,tech,start,duration) {
    const hit = db.one(`SELECT j.id FROM jobs j JOIN assignments a ON j.id=a.job
      WHERE a.tech=? AND j.id<>? AND j.archived=0 AND j.start<? AND j.start+60000*j.duration>? LIMIT 1`,
      tech,id,start+duration*60000,start);
    if (hit) reject(409,'Technician already booked on job #'+hit.id+'.');
  }
  function change(job,user,next) {
    db.run('UPDATE jobs SET status=?, completed_at=? WHERE id=?',next,next==='Completed'?Date.now():null,job.id);
    log(job.id,user,job.status+' → '+next);
  }
  const parts = id => db.all('SELECT p.name,p.quantity,u.name AS author FROM parts p JOIN users u ON u.id=p.author WHERE job=? ORDER BY p.id',id);
  function act(user,id,action,b) {
    const job = get(user,id);
    if (['edit','assign','remove','archive','restore'].includes(action)) dispatcher(user);
    if (job.archived && action!=='restore') reject(409,'Restore the job first.');
    if (action==='archive' || action==='restore') {
      const restore = action==='restore';
      if (restore && !job.archived) reject(409,'Job is already active.');
      if (restore) for (const tech of crew(id)) clearWindow(id,tech.id,job.start,job.duration);
      db.run('UPDATE jobs SET archived=? WHERE id=?',restore?0:1,id);
      log(id,user,restore?'Job restored':'Job archived');
    } else if (action==='edit') {
      const values = fields(b);
      for (const tech of crew(id)) clearWindow(id,tech.id,values[4],values[5]);
      const changed = Number(job.start!==values[4] || job.duration!==values[5]);
      db.run(`UPDATE jobs SET customer=?,address=?,description=?,priority=?,start=?,duration=?,
        schedule_version=schedule_version+? WHERE id=?`,...values,changed,id);
    } else if (action==='assign' || action==='remove') {
      const tech = db.one("SELECT id,name FROM users WHERE role='technician' AND id=?",Number(b.tech));
      if (!tech) reject(400,'Choose a technician.');
      const team = crew(id);
      const assigned = team.some(t=>t.id===tech.id);
      if (action==='assign') {
        if (assigned) reject(409,'Technician already assigned.');
        clearWindow(id,tech.id,job.start,job.duration);
        db.run('INSERT INTO assignments VALUES(?,?)',id,tech.id);
        log(id,user,'Assigned '+tech.name);
        if (job.status==='Unassigned') change(job,user,'Assigned');
      } else {
        if (!assigned) reject(409,'Technician is not assigned.');
        if (team.length===1 && ['En Route','On Site'].includes(job.status)) reject(409,'Assign a replacement before removing the last technician from an active visit.');
        db.run('DELETE FROM assignments WHERE job=? AND tech=?',id,tech.id);
        log(id,user,'Removed '+tech.name);
        if (team.length===1 && job.status==='Assigned') change(job,user,'Unassigned');
      }
    } else if (action==='part') {
      if (job.status==='Completed') reject(409,'Parts are closed after completion.');
      if (!Number.isSafeInteger(b.quantity) || b.quantity<1) reject(400,'Enter a positive whole quantity.');
      db.run('INSERT INTO parts(job,name,quantity,author) VALUES(?,?,?,?)',id,required(b.name,'Part name'),b.quantity,user.id);
    } else if (action==='note') {
      log(id,user,'Note: '+required(b.note,'Note'));
    } else if (action==='status') {
      if (user.role!=='technician') reject(403,'The assigned technician updates the visit.');
      const next = {'Assigned':'En Route','En Route':'On Site','On Site':'Completed'}[job.status];
      if (!next || next!==b.status) reject(409,'Cannot move from '+job.status+' to '+String(b.status)+'.');
      if (next==='Completed') {
        const note = required(b.note,'Completion note');
        const used = parts(id);
        if (!used.length) reject(409,'Record at least one part before completion.');
        log(id,user,'Completion: '+note+' | Parts: '+used.map(p=>p.quantity+' × '+p.name+' ('+p.author+')').join(', '));
      }
      change(job,user,next);
    } else reject(404,'Unknown action.');
  }
  return {
    bulkAssign(user, b) {
      dispatcher(user);
      const start = dayStart(b.date);
      if (!Array.isArray(b.ids) || !b.ids.length || b.ids.some(id => !Number.isSafeInteger(id) || id<1))
        reject(400,'Select one or more jobs.');
      return [...new Set(b.ids)].map(id => {
        try {
          db.write(() => {
            const job = get(user,id);
            if (job.archived || job.status!=='Unassigned' || job.start<start || job.start>=start+86400000)
              reject(409,'Select an active, unassigned job scheduled for the chosen day.');
            act(user,id,'assign',b);
          });
          return {id, ok:true};
        } catch (err) {
          if (!err.status) throw err;
          return {id, ok:false, reason:err.message};
        }
      });
    },
    create(user,b) { dispatcher(user); return db.write(()=>{
      const id = Number(db.run('INSERT INTO jobs(customer,address,description,priority,start,duration) VALUES(?,?,?,?,?,?)',...fields(b)).lastInsertRowid);
      log(id,user,'Job created'); return {id};
    }); },
    detail(user,id) { const job=get(user,id); return {...job,late:isLate(job),crew:crew(id),parts:parts(id),history:db.all('SELECT h.at,h.message,u.name FROM history h JOIN users u ON u.id=h.author WHERE job=? ORDER BY h.id',id)}; },
    act(user,id,action,b) { db.write(()=>act(user,id,action,b)); },
    technicians(user) { dispatcher(user); return db.all("SELECT id,name FROM users WHERE role='technician' ORDER BY name"); }
  };
}
