const admin=s=>s.role==="admin";
export async function loadOperations(db,session){
 if(!admin(session))throw new Error("الأدوات الإدارية متاحة للمدير فقط.");
 const [meta,children]=await Promise.all([db.collection("meta").get(),db.collection("children").get()]);
 const rows=meta.docs.map(d=>({id:d.id,...d.data()}));
 return {rows:rows.filter(x=>x.type==="nurseryExtra"&&!x.archived),profiles:rows.filter(x=>x.type==="childProfile"),children:children.docs.map(d=>({id:d.id,...d.data()}))};
}
export async function saveOperation(db,session,kind,values,id=""){
 if(!admin(session))throw new Error("الحفظ متاح للمدير فقط.");
 const allowed=["rewards","calendar","meals","album","reports","stock","birthdays","tasks"];
 if(!allowed.includes(kind))throw new Error("نوع السجل غير مدعوم.");
 const data={type:"nurseryExtra",kind,updatedAt:new Date().toISOString()};
 for(const [key,value] of Object.entries(values)){if(key==="photo"){if(value)data.photo=value;continue;}if(["points","qty","minimum"].includes(key)){const n=Number(value||0);if(!Number.isFinite(n)||n<0)throw new Error("القيمة الرقمية غير صحيحة.");data[key]=n;}else data[key]=String(value??"").trim();}
 if(kind!=="stock"&&!data.name&&!data.child)throw new Error("أدخل عنوان السجل أو اختر الطفل.");
 if(data.date&&!/^\d{4}-\d{2}-\d{2}$/.test(data.date))throw new Error("التاريخ غير صحيح.");
 if(data.end&&data.date&&data.end<data.date)throw new Error("تاريخ النهاية يسبق البداية.");
 if(kind==="album"&&!data.photo&&!id)throw new Error("أضف صورة للألبوم.");
 if(id){const ref=db.collection("meta").doc(id),snap=await ref.get();if(!snap.exists||snap.data().type!=="nurseryExtra")throw new Error("السجل غير موجود.");await ref.update(data);return id;}
 data.createdAt=new Date().toISOString();return (await db.collection("meta").add(data)).id;
}
export async function archiveOperation(db,session,id){
 if(!admin(session))throw new Error("الأرشفة متاحة للمدير فقط.");
 const ref=db.collection("meta").doc(id),snap=await ref.get();if(!snap.exists||snap.data().type!=="nurseryExtra")throw new Error("السجل غير موجود.");
 await ref.update({archived:true,archivedAt:new Date().toISOString(),archivedBy:session.user?.uid||""});
}
export async function loadReports(db,session,month){
 if(!admin(session))throw new Error("التقارير المالية متاحة للمدير فقط.");
 if(!/^\d{4}-\d{2}$/.test(month))throw new Error("حدد شهراً صحيحاً.");
 const names=["children","tutoring","attendance","payments","periodHistory","meta","staffSalaryPayments","staffAttendance","monthlyArchives","staffAdvances","debtLedger"];
 const snaps=await Promise.all(names.map(n=>db.collection(n).get()));
 const data={};names.forEach((n,i)=>data[n]=snaps[i].docs.map(d=>({id:d.id,...d.data()})));
 const inMonth=v=>typeof v==="string"&&v.slice(0,7)===month;
 const payments=data.payments.filter(x=>inMonth(x.at)),expenses=data.meta.filter(x=>x.type==="expense"&&inMonth(x.date)),salary=data.staffSalaryPayments.filter(x=>inMonth(x.paidAt)),staffAttendance=data.staffAttendance.filter(x=>inMonth(x.date)),archives=data.monthlyArchives.sort((a,b)=>(b.period||"").localeCompare(a.period||"")),advances=data.staffAdvances.filter(x=>inMonth(x.date)),advanceRepayments=data.staffAdvances.flatMap(x=>(Array.isArray(x.settlements)?x.settlements:[]).filter(z=>inMonth(z.date)).map(z=>({...z,name:x.name||"سلفة موظف",staffId:x.staffId}))),debtCreated=data.debtLedger.filter(x=>inMonth(x.createdAt)),debtRepayments=data.debtLedger.flatMap(x=>(Array.isArray(x.settlements)?x.settlements:[]).filter(z=>inMonth(z.date)).map(z=>({...z,name:x.childName||x.childId,debtId:x.id})));
 const attendance=data.attendance.filter(x=>inMonth(x.date));
 return {month,children:data.children.length,tutoring:data.tutoring.length,attendance:attendance.length,present:attendance.filter(x=>x.status==="p").length,absent:attendance.filter(x=>x.status==="a").length,staffAttendance:staffAttendance.length,staffPresent:staffAttendance.filter(x=>x.status==="p").length,staffAbsent:staffAttendance.filter(x=>x.status==="a").length,archives,payments,expenses,salary,advances,advanceRepayments,debtCreated,debtRepayments,debtOutstanding:data.debtLedger.reduce((n,x)=>n+(Number(x.remaining)||0),0),debtCollected:debtRepayments.reduce((n,x)=>n+(Number(x.amount)||0),0),advanceTotal:advances.reduce((n,x)=>n+(Number(x.amount)||0),0),advanceRepaymentTotal:advanceRepayments.reduce((n,x)=>n+(Number(x.amount)||0),0),history:data.periodHistory.filter(x=>!x.paid),revenue:payments.reduce((n,x)=>n+(Number(x.amount)||0),0),expensesTotal:expenses.reduce((n,x)=>n+(Number(x.amount)||0),0),payrollTotal:salary.reduce((n,x)=>n+(Number(x.net)||0),0)};
}
export async function createMonthlyArchive(db,session,month){
 if(!admin(session))throw new Error("الأرشفة الشهرية متاحة للمدير فقط.");
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new Error("الشهر المحدد غير صحيح.");
 const parent=db.collection("monthlyArchives").doc(month),existing=await parent.get();
 if(existing.exists&&existing.data().status==="closed")throw new Error("يوجد أرشيف مغلق لهذا الشهر بالفعل.");
 if(existing.exists&&existing.data().status==="building")throw new Error("توجد عملية أرشفة قيد التنفيذ؛ لا تبدأ نسخة مكررة.");
 if(existing.exists&&existing.data().status==="error"){
  const oldRows=await parent.collection("records").get();
  for(let i=0;i<oldRows.docs.length;i+=350){const cleanup=db.batch();oldRows.docs.slice(i,i+350).forEach(doc=>cleanup.delete(doc.ref));await cleanup.commit();}
  await parent.delete();
 }
 await parent.set({period:month,status:"building",startedAt:new Date().toISOString(),createdBy:session.user?.uid||""});
 const names=["children","tutoring","attendance","payments","periodHistory","meta","settings","staffAttendance","staffPayrollSettings","staffAdvances","staffLeaves","staffSalaryPayments","debtLedger"];
 try{
  const snaps=await Promise.all(names.map(n=>db.collection(n).get()));

  const selected=[];
  names.forEach((name,i)=>snaps[i].docs.forEach(doc=>{
   const value=doc.data()||{},date=value.date||value.at||value.paidAt||value.end||value.when||"";
   const include=["children","tutoring","settings","staffPayrollSettings"].includes(name)
    ?true:name==="periodHistory"?String(value.end||"").slice(0,7)===month
    :name==="debtLedger"?(String(value.createdAt||"").slice(0,7)===month||(Array.isArray(value.settlements)&&value.settlements.some(x=>String(x.date||"").slice(0,7)===month)))\n    :name==="meta"?(value.type==="childProfile"||value.type==="childProfileHistory"||value.type==="pickupContact"||value.type==="nurseryExtra"&&String(value.date||"").slice(0,7)===month||value.type==="expense"&&String(value.date||"").slice(0,7)===month||value.type==="pickupLog"&&String(value.when||"").slice(0,7)===month)
    :String(date).slice(0,7)===month;
   if(include)selected.push({source:name,originalId:doc.id,data:JSON.parse(JSON.stringify(value))});
  }));
  const batchSize=20;
  for(let i=0;i<selected.length;i+=batchSize){
   const batch=db.batch();
   selected.slice(i,i+batchSize).forEach((item,index)=>{
    const safe=(item.originalId+"").replace(/[^A-Za-z0-9_-]/g,"_").slice(0,100);
    batch.set(parent.collection("records").doc(item.source+"_"+safe),{...item,period:month});
   });
   await batch.commit();
  }
  await parent.update({status:"closed",completedAt:new Date().toISOString(),recordCount:selected.length,collections:names});
  return selected.length;
 }catch(error){
  await parent.update({status:"error",error:String(error.message||error).slice(0,500),failedAt:new Date().toISOString()});
  throw error;
 }
}

export async function loadMonthlyArchive(db,session,month){
 if(!admin(session))throw new Error("عرض الأرشيف الشهري متاح للمدير فقط.");
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new Error("الشهر المحدد غير صحيح.");
 const parent=db.collection("monthlyArchives").doc(month),snap=await parent.get();
 if(!snap.exists||snap.data().status!=="closed")throw new Error("الأرشيف غير موجود أو لم يكتمل إنشاؤه.");
 const records=await parent.collection("records").get();
 return {month,summary:snap.data(),records:records.docs.map(d=>({id:d.id,...d.data()}))};
}
