const app=document.querySelector('#app');
const error=document.querySelector('#error');
const account=document.querySelector('#account');
let user, selected, archived=false, filters={}, page=1;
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
  return '<button class="job" data-act="open" data-id="'+j.id+'"><strong>'+e(j.customer)+'</strong> · '+e(j.status)+
    (j.archived?' · Archived':'')+(j.late?' · <strong>Late</strong>':'')+
    '<br><small>'+e(j.address)+' · '+schedule(j)+' · '+e(j.priority)+'</small></button>';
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
    '<div class="row">'+(page>1?button('page','Previous',page-1):'')+(page<pages?button('page','Next',page+1):'')+'</div></section>';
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
  if (selected) await detailView(); else await listView();
}
async function perform(action,b={}) {
  error.hidden=true;
  switch(action) {
    case 'login': await api('login',b); user=await api('me'); break;
    case 'logout': await api('logout',{}); user=null; selected=null; archived=false; filters={}; page=1; break;
    case 'open': selected=b.id; break;
    case 'back': selected=null; break;
    case 'toggle': archived=!archived; page=1; break;
    case 'filter': filters=b; page=1; break;
    case 'page': page=Number(b.id); break;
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
api('me').then(u=>{user=u;return render();}).catch(err=>{loginView();if(err.status!==401)showError(err);});
