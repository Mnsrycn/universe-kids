const groupForRole={infant:"inf",preschool:"tam",preparatory:"tah"};
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
const periodEnd=student=>{const end=student.end||"";if(end.length===10&&end[4]==="-"&&end[7]==="-")return end;const [y,m,d]=(student.start||today()).split("-").map(Number);const x=new Date(Date.UTC(y,m-1,d+30));return [x.getUTCFullYear(),String(x.getUTCMonth()+1).padStart(2,"0"),String(x.getUTCDate()).padStart(2,"0")].join("-");};
export async function loadAttendance(db,session,date=today(),modeOverride=null){
  const tutoring=modeOverride==="s"||(!modeOverride&&session.role==="tutoring");
  let students;
  if(tutoring){const snap=await db.collection("tutoring").get();students=snap.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.archived!==true);}
  else{let q=db.collection("children");if(groupForRole[session.role])q=q.where("g","==",groupForRole[session.role]);const snap=await q.get();students=snap.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.archived!==true);}
  let aq=db.collection("attendance");
  if(tutoring)aq=aq.where("mode","==","s");
  else if(groupForRole[session.role])aq=aq.where("mode","==","k").where("group","==",groupForRole[session.role]);
  const attendanceSnap=await aq.get(),records=attendanceSnap.docs.map(d=>({id:d.id,...d.data()})),byId={};
  records.filter(r=>r.date===date).forEach(r=>byId[r.childId]=r);
  return {students,byId,records,date,tutoring};
}
export async function markAttendance(db,session,student,status,date,modeOverride=null,todayValue=today()){
  if(!["p","a"].includes(status))throw new Error("حالة الحضور غير صحيحة.");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>todayValue)throw new Error("لا يمكن تسجيل تاريخ مستقبلي.");
  const tutoring=modeOverride==="s"||(!modeOverride&&session.role==="tutoring"),group=groupForRole[session.role];
  if(!tutoring&&group&&student.g!==group)throw new Error("لا يمكنك تسجيل الحضور خارج قسمك.");
  if(date<(student.start||"0000-00-00"))throw new Error("التاريخ يسبق بداية الاشتراك.");
  if(tutoring){
    const history=await db.collection("attendance").where("mode","==","s").get();
    const existing=history.docs.find(d=>d.id===student.id+"_"+date);
    const used=history.docs.filter(d=>{const r=d.data();return r.childId===student.id&&r.status==="p"&&r.date>=(student.start||"0000-00-00")&&r.date<=todayValue;}).length;
    if(used>=Math.max(1,Number(student.target)||8)&&!(existing&&existing.data().status==="p"))throw new Error("اكتملت الحصص المحددة لهذا التلميذ. راجع الإدارة لتجديد الفترة.");
  }
  const mode=tutoring?"s":"k",groupValue=tutoring?"":(group||student.g||"tam"),id=student.id+"_"+date;
  const expired=!tutoring&&date>periodEnd(student);
  const ref=db.collection("attendance").doc(id),existing=await ref.get();
  if(existing.exists){
    const previous=existing.data()||{};
    if(previous.childId!==student.id||previous.date!==date
      ||(previous.mode&&previous.mode!==mode)
      ||(previous.group&&previous.group!==groupValue)){
      throw new Error("سجل الحضور الموجود لا يطابق الطفل أو القسم المحدد.");
    }
    await ref.update({status,...(expired&&status==="p"&&!previous.debtEntryId&&previous.debtReviewRequired!==true?{subscriptionExpired:true,debtReviewRequired:true}:{}),...(status==="a"&&!previous.debtEntryId&&previous.debtReviewRequired===true?{debtReviewRequired:false}:{})});
  }else{
    await ref.set({childId:student.id,date,status,mode,group:groupValue,...(expired?{subscriptionExpired:true,debtReviewRequired:true}:{subscriptionExpired:false,debtReviewRequired:false})});
  }
}
