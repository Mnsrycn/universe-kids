const groupForRole = { infant:"inf", preschool:"tam", preparatory:"tah" };
const localDate = () => { const d=new Date(); return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10); };
export async function loadDashboard(db, session) {
  const today=localDate();
  const result={children:null,tutoring:null,present:null,absent:null,expired:null,date:today};
  const tasks=[];
  if (session.role==="admin" || session.role==="secretary") {
    tasks.push(db.collection("children").get().then(s=>{
      result.children=s.size;
      result.expired=s.docs.filter(d=>typeof d.data().end==="string" && d.data().end<today).length;
    }));
    tasks.push(db.collection("tutoring").get().then(s=>{result.tutoring=s.size;}));
    tasks.push(db.collection("attendance").where("date","==",today).get().then(s=>{
      result.present=s.docs.filter(d=>d.data().status==="p").length;
      result.absent=s.docs.filter(d=>d.data().status==="a").length;
    }));
  } else if (groupForRole[session.role]) {
    const group=groupForRole[session.role];
    tasks.push(db.collection("children").where("g","==",group).get().then(s=>{result.children=s.size;}));
    tasks.push(db.collection("attendance").where("mode","==","k").where("group","==",group).get().then(s=>{
      const rows=s.docs.filter(d=>d.data().date===today);
      result.present=rows.filter(d=>d.data().status==="p").length;
      result.absent=rows.filter(d=>d.data().status==="a").length;
    }));
  } else if (session.role==="tutoring") {
    tasks.push(db.collection("tutoring").get().then(s=>{result.tutoring=s.size;}));
    tasks.push(db.collection("attendance").where("mode","==","s").get().then(s=>{
      const rows=s.docs.filter(d=>d.data().date===today);
      result.present=rows.filter(d=>d.data().status==="p").length;
      result.absent=rows.filter(d=>d.data().status==="a").length;
    }));
  }
  await Promise.all(tasks);
  return result;
}
