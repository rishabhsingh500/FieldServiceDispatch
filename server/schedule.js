import { reject } from './store.js';

export const DAY = 86400000;
const IST = 19800000;
export const localTime = ms => new Date(ms+IST).toISOString().slice(0,16);
export const isLate = (job, now=Date.now()) =>
  !job.archived && job.status!=='Completed' && job.start+job.duration*60000<=now;

export function dayStart(date) {
  const start = Date.parse(date+'T00:00:00+05:30');
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(start) || localTime(start).slice(0,10)!==date)
    reject(400,'Choose a valid scheduled date.');
  return start;
}
