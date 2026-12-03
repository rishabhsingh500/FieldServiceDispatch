import { reject } from './store.js';
import { DAY, dayStart, localTime } from './schedule.js';

const statuses = ['Unassigned','Assigned','En Route','On Site','Completed'];
const jobLate = "j.archived=0 AND j.status<>'Completed' AND j.start+60000*j.duration<=?";
const matchingAlert = "NOT EXISTS (SELECT 1 FROM alert_dismissals d WHERE d.job=j.id AND d.schedule_version=j.schedule_version)";
const order = new Map([
  ['date','j.start'],
  ['priority',"CASE j.priority WHEN 'High' THEN 1 WHEN 'Normal' THEN 2 ELSE 3 END"],
  ['status',"CASE j.status WHEN 'Unassigned' THEN 1 WHEN 'Assigned' THEN 2 WHEN 'En Route' THEN 3 WHEN 'On Site' THEN 4 ELSE 5 END"]
]);

function csvCell(value) {
  let text=String(value??'');
  if (/^[\t\r\n]|^\s*[=+@-]/.test(text)) text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}

export function dispatchService(db) {
  function queue(user, query) {
    const conditions=[];
    const args=[];
    if (user.role==='dispatcher' || query.has('archived')) {
      conditions.push('j.archived=?');
      args.push(Number(query.get('archived')==='1'));
    }
    const search=query.get('q')?.trim().toLowerCase();
    const status=query.get('status');
    const tech=query.get('tech');
    const date=query.get('date');
    if (user.role==='technician') {
      conditions.push('EXISTS (SELECT 1 FROM assignments a WHERE a.job=j.id AND a.tech=?)');
      args.push(user.id);
    }
    if (search) {
      conditions.push('(instr(lower(j.customer),?)>0 OR instr(lower(j.address),?)>0)');
      args.push(search,search);
    }
    if (status) {
      if (!statuses.includes(status)) reject(400,'Choose a valid job status.');
      conditions.push('j.status=?');
      args.push(status);
    }
    if (tech) {
      const id=Number(tech);
      if (!Number.isSafeInteger(id) || id<1) reject(400,'Choose a valid technician.');
      conditions.push('EXISTS (SELECT 1 FROM assignments a WHERE a.job=j.id AND a.tech=?)');
      args.push(id);
    }
    if (date) {
      const start=dayStart(date);
      conditions.push('j.start>=? AND j.start<?');
      args.push(start,start+DAY);
    }
    const where=conditions.join(' AND ');
    const total=db.one('SELECT count(*) AS total FROM jobs j WHERE '+where,...args).total;
    const size=10;
    const requested=Number(query.get('page'));
    const pages=Math.max(1,Math.ceil(total/size));
    const page=Number.isSafeInteger(requested)?Math.min(pages,Math.max(1,requested)):1;
    const sort=order.get(query.get('sort')) || order.get('date');
    const rows=db.all(`SELECT j.*, (${jobLate}) AS late FROM jobs j WHERE ${where}
      ORDER BY ${sort},j.start,j.id LIMIT ? OFFSET ?`,Date.now(),...args,size,(page-1)*size);
    return {rows,total,page,pages};
  }

  function sheet(date) {
    const start=dayStart(date);
    const rows=db.all(`
      SELECT j.*, (SELECT group_concat(name, ', ') FROM
        (SELECT u.name FROM assignments a JOIN users u ON u.id=a.tech WHERE a.job=j.id ORDER BY u.name)) AS team
      FROM jobs j WHERE j.start>=? AND j.start<? ORDER BY j.start,j.id
    `,start,start+DAY);
    return [
      ['Customer','Technicians','Start (IST)','End (IST)','Status','Archived'],
      ...rows.map(j=>[j.customer,j.team,localTime(j.start),localTime(j.start+j.duration*60000),j.status,j.archived?'Yes':'No'])
    ].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
  }

  function dashboard(now=Date.now()) {
    const today=dayStart(localTime(now).slice(0,10));
    const counts=db.one(`
      SELECT
        count(*) FILTER (WHERE j.archived=0 AND j.start>=? AND j.start<?) AS scheduled,
        count(*) FILTER (WHERE j.completed_at>=? AND j.completed_at<?) AS completed,
        count(*) FILTER (WHERE ${jobLate}) AS late,
        count(*) FILTER (WHERE j.archived=0 AND j.status='Unassigned') AS unassigned
      FROM jobs j
    `,today,today+DAY,today,today+DAY,now);
    const statusCounts=new Map(db.all('SELECT status,count(*) AS total FROM jobs WHERE archived=0 GROUP BY status').map(r=>[r.status,r.total]));
    const technicians=db.all(`SELECT u.id,u.name,count(j.id) AS total FROM users u
      LEFT JOIN assignments a ON a.tech=u.id LEFT JOIN jobs j ON j.id=a.job AND j.archived=0
      WHERE u.role='technician' GROUP BY u.id ORDER BY u.name`);
    const first=today-13*DAY;
    const daily=new Map(db.all(`SELECT CAST((completed_at-?)/? AS INTEGER) AS day,count(*) AS total
      FROM jobs WHERE completed_at>=? AND completed_at<? GROUP BY day`,first,DAY,first,today+DAY).map(r=>[r.day,r.total]));
    return {counts,technicians,statuses:statuses.map(name=>({name,total:statusCounts.get(name)||0})),
      days:Array.from({length:14},(_,i)=>({date:localTime(first+i*DAY).slice(0,10),total:daily.get(i)||0}))};
  }

  function alerts(countOnly, now=Date.now()) {
    const filter=`FROM jobs j WHERE ${jobLate} AND ${matchingAlert}`;
    if (countOnly) return db.one('SELECT count(*) AS total '+filter,now);
    return db.all('SELECT j.id,j.customer,j.start,j.duration,j.schedule_version '+filter+' ORDER BY j.start,j.id',now);
  }

  function dismiss(id, version) {
    if (!Number.isSafeInteger(version) || version<0) reject(400,'Invalid schedule version.');
    db.write(()=>{
      const job=db.one(`SELECT schedule_version FROM jobs j WHERE id=? AND ${jobLate}`,id,Date.now());
      if (!job || job.schedule_version!==version) reject(409,'This alert changed. Refresh the alerts list.');
      db.run(`INSERT INTO alert_dismissals VALUES(?,?) ON CONFLICT(job)
        DO UPDATE SET schedule_version=excluded.schedule_version`,id,version);
    });
  }

  return {queue,sheet,dashboard,alerts,dismiss};
}
