import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { openStore, reject } from './store.js';
import { jobService } from './jobs.js';
import { dispatchService } from './dispatch.js';
import { seedDemo } from './demo.js';

const path = process.env.DB_FILE || resolve('data/dispatch.sqlite');
mkdirSync(dirname(path), {recursive:true});
const db = openStore(path);
if (!db.one('SELECT id FROM users LIMIT 1')) db.seed(process.env.DEMO_PASSWORD);
const jobs = jobService(db);
if (process.env.SEED_DEMO==='1' && !db.one('SELECT id FROM jobs LIMIT 1')) seedDemo(db,jobs);
const dispatch = dispatchService(db);
const assets = new Map([['/',['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/style.css',['style.css','text/css']]]);
async function body(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) reject(415,'Send JSON.');
  let size=0;
  const chunks=[];
  for await (const chunk of req) {
    size+=chunk.length;
    if (size>65536) reject(413,'Request too large.');
    chunks.push(chunk);
  }
  try {
    const data=JSON.parse(Buffer.concat(chunks));
    if (data && typeof data==='object' && !Array.isArray(data)) return data;
  } catch {}
  reject(400,'Invalid JSON object.');
}
async function handle(req,res) {
  const url=new URL(req.url,'http://localhost');
  const route=url.pathname;
  if (req.method==='GET' && assets.has(route)) {
    const [file,type]=assets.get(route);
    res.setHeader('Content-Type',type+'; charset=utf-8');
    return res.end(readFileSync(new URL('../public/'+file,import.meta.url)));
  }
  const token=req.headers.cookie?.match(/(?:^|;\s*)session=([a-f0-9]{64})(?:;|$)/)?.[1] || '';
  const post=req.method==='POST';
  const b=post ? await body(req) : {};
  const cookie='; Path=/; HttpOnly; SameSite=Strict'+(process.env.NODE_ENV==='production'?'; Secure':'');
  if (post && route==='/api/login') {
    res.setHeader('Set-Cookie','session='+db.login(b.email,b.password)+cookie);
    return {};
  }
  const user=db.session(token);
  if (!user) reject(401,'Sign in to continue.');
  if (post && route==='/api/logout') {
    db.logout(token); res.setHeader('Set-Cookie','session=; Max-Age=0'+cookie); return {};
  }
  const dispatchRoute = ['/api/bulk-assign','/api/dashboard','/api/export','/api/alerts','/api/alerts/count'].includes(route) ||
    /^\/api\/alerts\/\d+$/.test(route);
  if (dispatchRoute && user.role!=='dispatcher') reject(403,'Dispatcher access required.');
  if (req.method==='GET' && route==='/api/dashboard') return dispatch.dashboard();
  if (req.method==='GET' && route==='/api/alerts') return dispatch.alerts(false);
  if (req.method==='GET' && route==='/api/alerts/count') return dispatch.alerts(true);
  if (post && /^\/api\/alerts\/\d+$/.test(route)) {
    dispatch.dismiss(Number(route.split('/').at(-1)),b.version);
    return {};
  }
  if (post && route==='/api/bulk-assign') return jobs.bulkAssign(user,b);
  if (req.method==='GET' && route==='/api/export') {
    const date=url.searchParams.get('date');
    const csv=dispatch.sheet(date);
    res.setHeader('Content-Type','text/csv; charset=utf-8');
    res.setHeader('Content-Disposition','attachment; filename="dispatch-'+date+'.csv"');
    return res.end(csv);
  }
  if (route==='/api/jobs' && post) return jobs.create(user,b);
  const match=route.match(/^\/api\/jobs\/(\d+)(?:\/([a-z]+))?$/);
  if (post && match?.[2]) { jobs.act(user,Number(match[1]),match[2],b); return {}; }
  if (req.method==='GET') {
    if (route==='/api/me') return user;
    if (route==='/api/jobs') return dispatch.queue(user,url.searchParams);
    if (route==='/api/technicians') return jobs.technicians(user);
    if (match && !match[2]) return jobs.detail(user,Number(match[1]));
  }
  reject(404,'Page unavailable.');
}
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  try {
    const data=await handle(req,res);
    if (!res.writableEnded) res.end(JSON.stringify(data));
  } catch(err) {
    if (!err.status) console.error(err);
    res.writeHead(err.status || 500);
    res.end(JSON.stringify({error:err.status?err.message:'Server error.'}));
  }
});
server.listen(Number(process.env.PORT || 3000),process.env.HOST || '127.0.0.1',()=>console.log('Field Service Dispatch listening on port '+server.address().port));
