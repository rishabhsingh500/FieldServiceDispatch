import { reject } from './store.js';
import { DAY, dayStart } from './schedule.js';

const statuses = ['Unassigned','Assigned','En Route','On Site','Completed'];
const jobLate = "j.archived=0 AND j.status<>'Completed' AND j.start+60000*j.duration<=?";
const order = new Map([
  ['date','j.start'],
  ['priority',"CASE j.priority WHEN 'High' THEN 1 WHEN 'Normal' THEN 2 ELSE 3 END"],
  ['status',"CASE j.status WHEN 'Unassigned' THEN 1 WHEN 'Assigned' THEN 2 WHEN 'En Route' THEN 3 WHEN 'On Site' THEN 4 ELSE 5 END"]
]);

export function queueJobs(db, user, query) {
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
