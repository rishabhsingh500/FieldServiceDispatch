const app=document.querySelector('#app');
const error=document.querySelector('#error');
const account=document.querySelector('#account');
const navigation=document.querySelector('#navigation');
let user, selected, archived=false, view='jobs', filters={}, page=1;
let batchResults=[];
const selectedJobs=new Map();
const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e=escapeHTML;
const local=ms=>new Date(ms+19800000).toISOString().slice(0,16);
const dispatcher=()=>user?.role==='dispatcher';
async function api(path,data) {
  const options=data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{};
  const response=await fetch('/api/'+path,options);
  const result=await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error),{status:response.status});
  return result;
}
function field(label,name,type='text',value='') {
  return '<label>'+label+'<input required name="'+name+'" type="'+type+'" value="'+e(value)+'" '+(type==='number'?'min="1" step="1"':'')+'></label>';
}
function form(action,content,submit) {
  return '<form data-action="'+action+'">'+content+'<button>'+submit+'</button></form>';
}
function button(action,label,id='') {
  return '<button data-act="'+action+'" data-id="'+e(id)+'">'+e(label)+'</button>';
}
function jobForm(j={}) {
  const stamp=j.start!==undefined?local(j.start):'';
  return form(j.id?'edit':'create',field('Customer','customer','text',j.customer)+field('Site address','address','text',j.address)+
    '<label>Work description<textarea name="description" required>'+e(j.description)+'</textarea></label>'+
    '<label>Priority<select name="priority">'+['Low','Normal','High'].map(p=>'<option '+((j.priority||'Normal')===p?'selected':'')+'>'+p+'</option>').join('')+'</select></label>'+
    '<div class="split">'+field('Scheduled date','date','date',stamp.slice(0,10))+field('Start time (IST)','time','time',stamp.slice(11))+'</div>'+
    field('Duration (minutes)','duration','number',j.duration??60),j.id?'Save changes':'Create job');
}
function loginView() {
  account.textContent='';
  navigation.innerHTML='';
  app.innerHTML='<section class="login"><h1>Sign in</h1>'+form('login',field('Email','email','email')+field('Password','password','password'),'Sign in')+'</section>';
}
function schedule(j) { return local(j.start).replace('T',' ')+' IST · '+j.duration+' min'; }
function options(items,value) {
  return items.map(([key,label])=>'<option value="'+e(key)+'" '+(String(key)===String(value)?'selected':'')+'>'+e(label)+'</option>').join('');
}
function select(label,name,items,value) {
  return '<label>'+label+'<select name="'+name+'">'+options(items,value)+'</select></label>';
}
function jobCard(j) {
  const eligible=dispatcher() && !archived && j.status==='Unassigned';
  const date=local(j.start).slice(0,10);
  return '<div class="job-row">'+(eligible?'<label class="check"><input type="checkbox" data-job="'+j.id+'" data-date="'+date+'" aria-label="Select job '+j.id+'" '+(selectedJobs.has(j.id)?'checked':'')+'></label>':'')+
    '<button class="job" data-act="open" data-id="'+j.id+'"><strong>'+e(j.customer)+'</strong> · '+e(j.status)+(j.archived?' · Archived':'')+(j.late?' · <span class="late">Late</span>':'')+
    '<br><small>'+e(j.address)+' · '+schedule(j)+' · '+e(j.priority)+'</small></button></div>';
}
async function listView() {
  const query=new URLSearchParams({...filters,page});
  if (dispatcher()) query.set('archived',Number(archived));
  const [{rows,total,page:current,pages},techs]=await Promise.all([
    api('jobs?'+query),dispatcher()?api('technicians'):[]
  ]);
  page=current;
  const techOptions=techs.map(t=>[t.id,t.name]);
  const states=['Unassigned','Assigned','En Route','On Site','Completed'].map(status=>[status,status]);
  const today=local(Date.now()).slice(0,10);
  const date=selectedJobs.values().next().value || filters.date || today;
  const filterForm=form('filter',
    '<label>Customer or address<input name="q" type="search" value="'+e(filters.q)+'"></label>'+
    select('Status','status',[['','All statuses'],...states],filters.status||'')+
    (dispatcher()?select('Technician','tech',[['','All technicians'],...techOptions],filters.tech||''):'')+
    '<label>Scheduled date<input type="date" name="date" value="'+e(filters.date)+'"></label>'+
    select('Sort by','sort',[['date','Scheduled date'],['priority','Priority'],['status','Status']],filters.sort||'date'),'Apply filters');
  app.innerHTML='<h1>'+(archived?'Archived jobs':dispatcher()?'Dispatch queue':'My jobs')+'</h1>'+
    (dispatcher()?button('toggle',archived?'Show active jobs':'Show archived jobs'):'')+
    (dispatcher()&&!archived?'<section><details><summary>Create job</summary>'+jobForm()+'</details></section>':'')+
    '<section><h2>Find jobs</h2>'+filterForm+'</section>'+
    '<section class="list"><p>'+total+' '+(total===1?'match':'matches')+' · Page '+page+' of '+pages+'</p>'+
    (rows.map(jobCard).join('')||'<p>No jobs match.</p>')+
    '<div class="row">'+(page>1?button('page','Previous',page-1):'')+(page<pages?button('page','Next',page+1):'')+'</div></section>'+
    (dispatcher()&&!archived?'<div class="split"><section><h2>Bulk assignment</h2><p id="selection" aria-live="polite">'+selectedJobs.size+' selected</p>'+
    form('bulk',field('Scheduled day','date','date',date)+select('Technician','tech',techOptions,techOptions[0]?.[0]),'Assign selected jobs')+
    (batchResults.length?'<ul>'+batchResults.map(r=>'<li>Job #'+r.id+' · '+(r.ok?'Assigned':e(r.reason))+'</li>').join('')+'</ul>':'')+
    '</section><section><h2>Daily dispatch sheet</h2><form action="/api/export" method="get">'+field('Scheduled day','date','date',filters.date||today)+'<button>Download CSV</button></form></section></div>':'');
}
async function dashboardView() {
  const {counts,statuses,technicians,days}=await api('dashboard');
  const stats=[['Scheduled today',counts.scheduled],['Completed today',counts.completed],['Running late',counts.late],['Unassigned',counts.unassigned]];
  const breakdown=rows=>'<ul>'+rows.map(row=>'<li>'+e(row.name)+' · '+row.total+'</li>').join('')+'</ul>';
  const max=Math.max(1,...days.map(day=>day.total));
  app.innerHTML='<h1>Dashboard</h1><div class="stats">'+stats.map(([name,total])=>'<article><p>'+name+'</p><strong>'+total+'</strong></article>').join('')+'</div>'+
    '<div class="split"><section><h2>By status</h2>'+breakdown(statuses)+'</section><section><h2>By technician</h2>'+breakdown(technicians)+'</section></div>'+
    '<section><h2>Completions in the last 14 days</h2><div class="chart">'+days.map(d=>'<div><time datetime="'+e(d.date)+'">'+e(d.date.slice(5))+'</time><meter min="0" max="'+max+'" value="'+d.total+'" aria-label="'+e(d.date)+' completions"></meter><span>'+d.total+'</span></div>').join('')+'</div></section>';
}
async function alertsView() {
  const rows=await api('alerts');
  app.innerHTML='<h1>Late alerts</h1><section>'+ (rows.map(j=>
    '<article><h2>'+e(j.customer)+'</h2><p>Scheduled end '+e(local(j.start+j.duration*60000).replace('T',' '))+' IST</p><div class="row">'+
      button('open','Open job',j.id)+button('dismiss','Dismiss',j.id+':'+j.schedule_version)+'</div></article>'
    ).join('')||'<p>No active late alerts.</p>')+'</section>';
}
async function refreshAlertCount() {
  if (!dispatcher()) return;
  const badge=document.querySelector('#late-count');
  if (badge) badge.textContent=(await api('alerts/count')).total;
}
async function detailView() {
  const j=await api('jobs/'+selected);
  const active=!j.archived, open=active && j.status!=='Completed';
  const techs=dispatcher() && active?await api('technicians'):[];
  const free=techs.filter(t=>!j.crew.some(c=>c.id===t.id));
  const assign=free.length?form('assign','<label>Technician<select name="tech">'+free.map(t=>'<option value="'+t.id+'">'+e(t.name)+'</option>').join('')+'</select></label>','Assign technician'):'';
  const next={'Assigned':'En Route','En Route':'On Site','On Site':'Completed'}[j.status];
  app.innerHTML=button('back','Back to jobs')+'<section><h1>'+e(j.customer)+'</h1><p>'+e(j.address)+'</p><p>'+e(j.description)+'</p><p class="meta">'+schedule(j)+' · '+e(j.priority)+' priority · '+e(j.status)+(j.archived?' · Archived':'')+(j.late?' · <span class="late">Late</span>':'')+'</p>'+
    (dispatcher()?button(active?'archive':'restore',active?'Archive job':'Restore job'):'')+
    (dispatcher()&&active?'<details><summary>Edit job</summary>'+jobForm(j)+'</details>':'')+'</section>'+
    '<div class="split"><section><h2>Technicians</h2>'+j.crew.map(t=>'<p>'+e(t.name)+' '+(dispatcher()&&active?button('remove','Remove',t.id):'')+'</p>').join('')+(!j.crew.length?'Unassigned':'')+assign+'</section>'+
    '<section><h2>Parts used</h2>'+ (j.parts.map(p=>'<p>'+e(p.quantity)+' × '+e(p.name)+' · '+e(p.author)+'</p>').join('')||'<p>No parts recorded.</p>')+
    (open?form('part',field('Part name','name')+field('Quantity','quantity','number',1),'Record part'):'')+'</section></div>'+
    (!dispatcher()&&active&&next?'<section><h2>Visit status</h2>'+form('status','<input type="hidden" name="status" value="'+next+'">'+(next==='Completed'?field('Completion note','note'):''),'Mark '+next)+'</section>':'')+
    '<section><h2>Job history</h2><ol>'+j.history.map(h=>'<li>'+e(h.message)+'<br><small>'+e(h.name)+' · '+e(h.at)+' UTC</small></li>').join('')+'</ol>'+
    (active?form('note',field('Job note','note'),'Add note'):'')+'</section>';
}
async function render() {
  if (!user) return loginView();
  account.innerHTML=e(user.name)+' '+button('logout','Sign out');
  navigation.innerHTML=dispatcher()?button('view','Dashboard','dashboard')+button('view','Dispatch queue','jobs')+
    '<button data-act="view" data-id="alerts">Late alerts <span id="late-count" class="badge"></span></button>':'';
  await refreshAlertCount();
  if (selected) return detailView();
  if (view==='dashboard') return dashboardView();
  if (view==='alerts') return alertsView();
  return listView();
}
async function perform(action,b={}) {
  error.hidden=true;
  switch(action) {
    case 'login':
      await api('login',b);
      user=await api('me');
      view=dispatcher()?'dashboard':'jobs';
      break;
    case 'logout':
      await api('logout',{});
      user=null; selected=null; archived=false; filters={}; page=1; batchResults=[];
      selectedJobs.clear();
      break;
    case 'view': view=b.id; selected=null; break;
    case 'open': selected=b.id; break;
    case 'back': selected=null; break;
    case 'toggle': archived=!archived; page=1; selectedJobs.clear(); batchResults=[]; break;
    case 'filter': filters=b; page=1; selectedJobs.clear(); batchResults=[]; break;
    case 'page': page=Number(b.id); break;
    case 'bulk':
      batchResults=await api('bulk-assign',{date:b.date,tech:b.tech,ids:[...selectedJobs.keys()]});
      selectedJobs.clear();
      break;
    case 'dismiss': {
      const [id,version]=b.id.split(':').map(Number);
      await api('alerts/'+id,{version});
      break;
    }
    case 'create': selected=(await api('jobs',b)).id; break;
    default:
      await api('jobs/'+selected+'/'+action,b);
      if (action==='archive'||action==='restore') selected=null;
  }
  await render();
}
function showError(err) {
  error.textContent=err.message; error.hidden=false; error.scrollIntoView({block:'nearest'});
}
document.addEventListener('submit',ev=>{
  if (!ev.target.dataset.action) return;
  ev.preventDefault();
  const b=Object.fromEntries(new FormData(ev.target));
  for (const key of ['duration','quantity','tech']) if (key in b) b[key]=Number(b[key]);
  const submit=ev.submitter;
  if (submit) submit.disabled=true;
  perform(ev.target.dataset.action,b).catch(showError).finally(()=>{if(submit) submit.disabled=false;});
});
document.addEventListener('click',ev=>{
  const btn=ev.target.closest('[data-act]');
  if (!btn) return;
  btn.disabled=true;
  perform(btn.dataset.act,{id:btn.dataset.id,tech:Number(btn.dataset.id)}).catch(showError).finally(()=>btn.disabled=false);
});
document.addEventListener('change',ev=>{
  const input=ev.target;
  if (!input.matches('input[data-job]')) return;
  const date=input.dataset.date;
  const selectedDate=selectedJobs.values().next().value;
  const id=Number(input.dataset.job);
  if (input.checked && selectedDate && selectedDate!==date) {
    input.checked=false;
    return showError(new Error('Select jobs scheduled on the same day.'));
  }
  error.hidden=true;
  if (input.checked) selectedJobs.set(id,date);
  else selectedJobs.delete(id);
  document.querySelector('#selection').textContent=selectedJobs.size+' selected';
  if (selectedJobs.size) document.querySelector('form[data-action="bulk"] input[name="date"]').value=date;
});
setInterval(()=>refreshAlertCount().catch(()=>{}),30000);
api('me').then(u=>{user=u;view=dispatcher()?'dashboard':'jobs';return render();}).catch(err=>{loginView();if(err.status!==401)showError(err);});
