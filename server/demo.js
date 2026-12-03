import { DAY, dayStart, localTime } from './schedule.js';

export function seedDemo(db, jobs, now=Date.now()) {
  const dispatcher=db.one("SELECT id,role FROM users WHERE email='dispatch@demo.test'");
  const asha=db.one("SELECT id,role FROM users WHERE email='asha@demo.test'");
  const ravi=db.one("SELECT id,role FROM users WHERE email='ravi@demo.test'");
  const today=dayStart(localTime(now).slice(0,10));
  function create(customer,address,description,priority,start) {
    const [date,time]=localTime(start).split('T');
    return jobs.create(dispatcher,{customer,address,description,priority,date,time,duration:60}).id;
  }
  function assign(job,tech) { jobs.act(dispatcher,job,'assign',{tech:tech.id}); }

  const complete=create('Neha Sharma','Vasundhara, Ghaziabad','Replace a leaking valve','Normal',today-DAY+10*3600000);
  assign(complete,asha);
  jobs.act(asha,complete,'status',{status:'En Route'});
  jobs.act(asha,complete,'status',{status:'On Site'});
  jobs.act(asha,complete,'part',{name:'Shut-off valve',quantity:1});
  jobs.act(asha,complete,'status',{status:'Completed',note:'Replaced the valve and checked for leaks.'});
  const late=create('Kabir Mehta','Indirapuram, Ghaziabad','Inspect a water heater','High',today-DAY+13*3600000);
  assign(late,ravi);
  const upcoming=create('Meera Rao','Sector 62, Noida','Service the AC unit','Normal',today+DAY+10*3600000);
  assign(upcoming,asha);
  create('Arjun Verma','Sector 63, Noida','Check a kitchen drain','Low',today+DAY+10.5*3600000);
  create('Isha Kapoor','Sector 61, Noida','Inspect a low-pressure tap','Normal',today+DAY+12*3600000);
}
