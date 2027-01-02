const groupForRole = { infant:"inf", preschool:"tam", preparatory:"tah" };
const localDate = () => { const d=new Date(); return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10); };
function nurseryEnd(row){
  if(typeof row.end==="string"&&row.end.length===10)return row.end;
  const start=row.start||localDate();
  const [y,m,d]=start.split("-").map(Number);
  const end=new Date(Date.UTC(y,m-1,d+30));
  return [end.getUTCFullYear(),String(end.getUTCMonth()+1).padStart(2,"0"),String(end.getUTCDate()).padStart(2,"0")].join("-");
}
export async function loadDashboard(db, session) {
  const today=localDate();
  const result={children:null,tutoring:null,present:null,absent:null,expired:null,expiringChildren:[],staffPresent:null,staffAbsent:null,revenue:null,expenses:null,payroll:null,net:null,debt:null,date:today};
  const tasks=[];
  // Read-only monthly aggregates: no writes and no new Firestore collections.
  const flow={};
  const addFlow=(date,key,amount)=>{const month=String(date||"").slice(0,7);if(!/^\d{4}-\d{2}$/.test(month))return;const row=flow[month]||(flow[month]={in:0,out:0});row[key]+=Number(amount)||0;};
  if (session.role==="admin" || session.role==="secretary") {
    tasks.push(db.collection("children").get().then(s=>{
      const active=s.docs.filter(d=>d.data().archived!==true);
      result.children=active.length;
      result.expired=active.filter(d=>nurseryEnd(d.data())<today).length;
      const todayMs=Date.parse(today+"T00:00:00Z");
      result.expiringChildren=active.map(d=>{
        const row=d.data(),end=nurseryEnd(row);
        const daysRemaining=Math.round((Date.parse(end+"T00:00:00Z")-todayMs)/86400000);
        return {id:d.id,name:row.name||"طفل دون اسم",end,daysRemaining};
      }).filter(row=>row.daysRemaining<=7)
        .sort((a,b)=>a.daysRemaining-b.daysRemaining)
        .slice(0,20);
    }));
    tasks.push(db.collection("tutoring").get().then(s=>{result.tutoring=s.docs.filter(d=>d.data().archived!==true).length;}));
    tasks.push(db.collection("attendance").where("date","==",today).get().then(s=>{
      result.present=s.docs.filter(d=>d.data().status==="p").length;
      result.absent=s.docs.filter(d=>d.data().status==="a").length;
    }));
    tasks.push(db.collection("staffAttendance").where("date","==",today).get().then(s=>{
      result.staffPresent=s.docs.filter(d=>d.data().status==="p").length;
      result.staffAbsent=s.docs.filter(d=>d.data().status==="a").length;
    }));
    tasks.push(db.collection("payments").get().then(s=>{
      const month=today.slice(0,7);
      s.docs.forEach(d=>addFlow(d.data().at,"in",d.data().amount));
      result.revenue=s.docs.filter(d=>(d.data().at||"").slice(0,7)===month).reduce((n,d)=>n+(Number(d.data().amount)||0),0);
    }));
    tasks.push(db.collection("periodHistory").get().then(s=>{
      result.debt=s.docs.filter(d=>d.data().paid!==true).reduce((n,d)=>n+(Number(d.data().amount)||0),0);
    }));
    if(session.role==="admin"){
      tasks.push(db.collection("meta").where("type","==","expense").get().then(s=>{
        const month=today.slice(0,7);
        s.docs.forEach(d=>addFlow(d.data().date,"out",d.data().amount));
        result.expenses=s.docs.filter(d=>(d.data().date||"").slice(0,7)===month).reduce((n,d)=>n+(Number(d.data().amount)||0),0);
      }));
      tasks.push(db.collection("staffSalaryPayments").get().then(s=>{
        const month=today.slice(0,7);
        s.docs.forEach(d=>addFlow(d.data().paidAt,"out",d.data().net));
        result.payroll=s.docs.filter(d=>(d.data().paidAt||"").slice(0,7)===month).reduce((n,d)=>n+(Number(d.data().net)||0),0);
      }));
    }
  } else if (groupForRole[session.role]) {
    const group=groupForRole[session.role];
    tasks.push(db.collection("children").where("g","==",group).get().then(s=>{result.children=s.docs.filter(d=>d.data().archived!==true).length;}));
    tasks.push(db.collection("attendance").where("mode","==","k").where("group","==",group).get().then(s=>{
      const rows=s.docs.filter(d=>d.data().date===today);
      result.present=rows.filter(d=>d.data().status==="p").length;
      result.absent=rows.filter(d=>d.data().status==="a").length;
    }));
  } else if (session.role==="tutoring") {
    tasks.push(db.collection("tutoring").get().then(s=>{result.tutoring=s.docs.filter(d=>d.data().archived!==true).length;}));
    tasks.push(db.collection("attendance").where("mode","==","s").get().then(s=>{
      const rows=s.docs.filter(d=>d.data().date===today);
      result.present=rows.filter(d=>d.data().status==="p").length;
      result.absent=rows.filter(d=>d.data().status==="a").length;
    }));
  }
  await Promise.all(tasks);
  if(session.role==="admin"){
    const [year,month]=today.split("-").map(Number);
    result.months=Array.from({length:12},(_,i)=>{
      const key=new Date(Date.UTC(year,month-12+i,1)).toISOString().slice(0,7);
      return {key,...(flow[key]||{in:0,out:0})};
    });
  }
  if(result.expenses!==null&&result.payroll!==null&&result.revenue!==null)result.net=result.revenue-result.expenses-result.payroll;
  return result;
}
