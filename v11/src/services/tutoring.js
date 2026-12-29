const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
export async function loadTutoring(db){
  const [studentsSnap,attendanceSnap]=await Promise.all([
    db.collection("tutoring").get(),
    db.collection("attendance").where("mode","==","s").get()
  ]);
  const sessions={};
  attendanceSnap.docs.forEach(doc=>{const row=doc.data();if(row.status==="p"){if(!sessions[row.childId])sessions[row.childId]=[];sessions[row.childId].push(row.date);}});
  return studentsSnap.docs.map(doc=>{const row=doc.data();const start=row.start||"0000-00-00";return {id:doc.id,...row,sessions:(sessions[doc.id]||[]).filter(date=>date>=start).length};})
    .sort((a,b)=>String(a.year||"").localeCompare(String(b.year||""))||String(a.subject||"").localeCompare(String(b.subject||""),"ar")||(a.num||9999)-(b.num||9999));
}
export async function createTutoring(db,input){
  const name=String(input.name||"").trim(),subject=String(input.subject||"").trim(),year=String(input.year||"").trim();
  const start=String(input.start||"");
  if(!name||!subject||!year)throw new Error("اسم التلميذ والمادة والسنة الدراسية مطلوبة.");
  if(start.length!==10||start[4]!=="-"||start[7]!=="-"||start>today())throw new Error("تاريخ بداية الحصص غير صحيح.");
  const target=Math.max(1,Math.min(30,Math.floor(Number(input.target)||8)));
  const snap=await db.collection("tutoring").get();
  const same=snap.docs.filter(d=>d.data().year===year&&d.data().subject===subject);
  const num=same.reduce((max,d)=>Math.max(max,Number(d.data().num)||0),0)+1;
  const doc=await db.collection("tutoring").add({name,year,subject,start,target,num,phone:String(input.phone||"").trim()});
  return doc.id;
}
