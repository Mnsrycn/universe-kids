const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
export async function loadTutoring(db){
  const [studentsSnap,attendanceSnap]=await Promise.all([
    db.collection("tutoring").get(),
    db.collection("attendance").where("mode","==","s").get()
  ]);
  const sessions={};
  attendanceSnap.docs.forEach(doc=>{const row=doc.data();if(row.status==="p"){if(!sessions[row.childId])sessions[row.childId]=[];sessions[row.childId].push(row.date);}});
  return studentsSnap.docs.filter(doc=>doc.data().archived!==true).map(doc=>{const row=doc.data();const start=row.start||"0000-00-00";return {id:doc.id,...row,sessions:(sessions[doc.id]||[]).filter(date=>date>=start).length};})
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

export async function updateTutoring(db,session,id,input){
 if(!["admin","secretary"].includes(session.role))throw new Error("ليس لديك صلاحية تعديل سجلات الدعم.");
 const name=String(input.name||"").trim(),subject=String(input.subject||"").trim(),year=String(input.year||"").trim(),target=Math.max(1,Math.min(30,Math.floor(Number(input.target)||8)));
 if(!name||!subject||!year)throw new Error("اسم التلميذ والمادة والسنة مطلوبة.");
 const ref=db.collection("tutoring").doc(id),snap=await ref.get();if(!snap.exists||snap.data().archived===true)throw new Error("سجل التلميذ غير موجود.");
 await ref.update({name,subject,year,target,phone:String(input.phone||"").trim(),updatedAt:new Date().toISOString()});
}
export async function archiveTutoring(db,session,id){
 if(!["admin","secretary"].includes(session.role))throw new Error("ليس لديك صلاحية أرشفة سجلات الدعم.");
 const ref=db.collection("tutoring").doc(id),snap=await ref.get();if(!snap.exists)throw new Error("سجل التلميذ غير موجود.");
 await ref.update({archived:true,archivedAt:new Date().toISOString()});
}

export async function loadTutoringHistory(db,session){
 if(!["admin","secretary"].includes(session.role))return [];
 const snap=await db.collection("periodHistory").where("kind","==","tutoring").get();
 return snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.end||b.start||"").localeCompare(a.end||a.start||""));
}
