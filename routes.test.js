import test from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { Readable } from 'node:stream';

test('HTTP handler serves UI, authenticates cookies and restricts job routes',async t=>{
  process.env.DB_FILE=':memory:';
  process.env.DEMO_PASSWORD='route-test';
  let handler;
  t.mock.method(Server.prototype,'listen',function(){handler=this.listeners('request')[0];});
  await import('./server.js');
  async function request(url,data,cookie='') {
    const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[]);
    Object.assign(req,{url,method:data?'POST':'GET',headers:{cookie,'content-type':'application/json'}});
    const res={status:200,headers:{},setHeader(k,v){this.headers[k]=v;},writeHead(s){this.status=s;},
      end(value){this.value=String(value);this.writableEnded=true;}};
    await handler(req,res);
    return res;
  }
  assert.match((await request('/')).value,/Field Service Dispatch/);
  assert.equal((await request('/api/jobs')).status,401);
  const login=await request('/api/login',{email:'asha@demo.test',password:'route-test'});
  const cookie=login.headers['Set-Cookie'].split(';')[0];
  assert.equal(JSON.parse((await request('/api/me',null,cookie)).value).role,'technician');
  assert.equal((await request('/api/jobs',{},cookie)).status,403);
  assert.equal((await request('/api/dashboard',null,cookie)).status,403);
  assert.equal((await request('/api/export?date=2000-01-01',null,cookie)).status,403);
  assert.equal((await request('/api/bulk-assign',{date:'2000-01-01',tech:1,ids:[1]},cookie)).status,403);
  const dispatchLogin=await request('/api/login',{email:'dispatch@demo.test',password:'route-test'});
  const dispatchCookie=dispatchLogin.headers['Set-Cookie'].split(';')[0];
  const date='2000-01-01';
  const visit={date,time:'10:00',duration:60,priority:'High',customer:'Nair, Family',address:'Market Street',description:'Repair tap'};
  const created=await request('/api/jobs',visit,dispatchCookie);
  const {id}=JSON.parse(created.value);
  const found=JSON.parse((await request('/api/jobs?q=market&status=Unassigned&date='+date,null,dispatchCookie)).value);
  assert.equal(found.total,1);
  assert.equal(found.rows[0].late,1);
  const sheet=await request('/api/export?date='+date,null,dispatchCookie);
  assert.match(sheet.headers['Content-Disposition'],/dispatch-2000-01-01.csv/);
  assert.match(sheet.value,/"Nair, Family"/);
  const other=JSON.parse((await request('/api/jobs',{...visit,time:'10:30'},dispatchCookie)).value).id;
  const {id:tech}=JSON.parse((await request('/api/me',null,cookie)).value);
  const batch=JSON.parse((await request('/api/bulk-assign',{date,tech,ids:[id,other]},dispatchCookie)).value);
  assert.deepEqual(batch.map(row=>row.ok),[true,false]);
  assert.match(batch[1].reason,/already booked/);
  for (const status of ['En Route','On Site']) await request('/api/jobs/'+id+'/status',{status},cookie);
  await request('/api/jobs/'+id+'/part',{name:'Valve',quantity:1},cookie);
  assert.equal((await request('/api/jobs/'+id+'/status',{status:'Completed',note:'Fixed'},cookie)).status,200);
  const dashboard=JSON.parse((await request('/api/dashboard',null,dispatchCookie)).value);
  assert.equal(dashboard.counts.completed,1);
  assert.equal(dashboard.days.length,14);
  assert.equal(dashboard.days.at(-1).total,1);
  assert.equal(dashboard.counts.late,1);
  for (let i=0;i<10;i++) await request('/api/jobs',{...visit,priority:'Low'},dispatchCookie);
  const secondPage=JSON.parse((await request('/api/jobs?sort=priority&page=2',null,dispatchCookie)).value);
  assert.equal(secondPage.total,12);
  assert.equal(secondPage.rows.length,2);
  assert.equal(secondPage.rows[0].priority,'Low');
  assert.equal((await request('/api/logout',{},cookie)).status,200);
  assert.equal((await request('/api/jobs',null,cookie)).status,401);
});

