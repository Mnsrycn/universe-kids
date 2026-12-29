const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
const addDays=(value,n)=>{const [y,m,d]=value.split("-").map(Number);const x=new Date(Date.UTC(y,m-1,d+n));return [x.getUTCFullYear(),String(x.getUTCMonth()+1).padStart(2,"0"),String(x.getUTCDate()).padStart(2,"0")].join("-");};
const pkey=(id,start)=>id+"_"+start;
function childFee(row,prices){return Math.max(0,Number(prices[row.plan==="half"?"half":"full"])||0)+(row.meal?Math.max(0,Number(prices.meal)||0):0)+(row.transport?Math.max(0,Number(prices.transport)||0):0);}
function amountFor(row,kind,prices){return kind==="tutoring"?Math.max(0,Number(prices.tut)||0):childFee(row,prices);}
export async function loadFinance(db,session){
  const [children,tutoring,payments,history,priceDoc,expenses,attendance,nurseryAttendance,debtLedger]=await Promise.all([
    db.collection("children").get(),db.collection("tutoring").get(),db.collection("payments").get(),
    db.collection("periodHistory").get(),db.collection("settings").doc("prices").get(),
    (session.role==="admin"?db.collection("meta").where("type","==","expense").get():Promise.resolve({docs:[]})),
    db.collection("attendance").where("mode","==","s").get(),db.collection("attendance").where("mode","==","k").get(),db.collection("debtLedger").get()
  ]);
  const rows=[...children.docs.map(d=>({id:d.id,kind:"children",...d.data()})).filter(x=>x.archived!==true),...tutoring.docs.map(d=>({id:d.id,kind:"tutoring",...d.data(),sessions:attendance.docs.filter(a=>{const x=a.data();return x.childId===d.id&&x.status==="p"&&x.date>=(d.data().start||"0000-00-00");}).length}))];
  const prices=priceDoc.exists?priceDoc.data():{};
  const debtReview=nurseryAttendance.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.debtReviewRequired===true&&x.status==="p"&&!x.debtEntryId).map(x=>{
    const child=rows.find(r=>r.id===x.childId&&r.kind==="children");
    const fee=child?childFee(child,prices):0;
    return {...x,childName:child?.name||x.childId,suggestedAmount:Math.max(0,Math.round(fee/30))};
  });
  return {rows,payments:payments.docs.map(d=>({docId:d.id,...d.data()})),history:history.docs.map(d=>({id:d.id,...d.data()})),prices,expenses:expenses.docs.map(d=>({id:d.id,...d.data()})),debtReview,debtLedger:debtLedger.docs.map(d=>({id:d.id,...d.data()}))};
}
export async function savePrices(db,session,values){
  if(session.role!=="admin")throw new Error("تعديل الأسعار متاح للمدير فقط.");
  const keys=["full","half","meal","transport","tut"];
  const prices={};
  for(const key of keys){const value=Number(values[key]??0);if(!Number.isFinite(value)||value<0)throw new Error("تحقق من قيم الأسعار.");prices[key]=Math.round(value);}
  await db.collection("settings").doc("prices").set(prices,{merge:true});
  return prices;
}
export async function recordPayment(db,session,kind,id,prices,todayValue=today()){
  if(!["admin","secretary"].includes(session.role))throw new Error("ليس لديك صلاحية تسجيل الدفع.");
  if(!["children","tutoring"].includes(kind))throw new Error("نوع الاشتراك غير صحيح.");
  const ref=db.collection(kind).doc(id),snap=await ref.get();
  if(!snap.exists)throw new Error("لم يعد سجل المشترك موجوداً.");
  const row={id,...snap.data()},start=row.start||todayValue;
  const end=kind==="children"?(row.end||addDays(start,30)):"";
  const historySnap=kind==="tutoring"?await db.collection("attendance").where("mode","==","s").get():null;
  const used=historySnap?historySnap.docs.filter(d=>{const a=d.data();return a.childId===id&&a.status==="p"&&a.date>=start&&a.date<=todayValue;}).length:0;
  const target=Math.max(1,Number(row.target)||8);
  const cycleComplete=kind==="children"?todayValue>end:used>=target;
  const renew=cycleComplete;
  const nextStart=renew?todayValue:start;
  const amount=amountFor(row,kind,prices);
  if(!Number.isFinite(amount)||amount<=0)throw new Error("حدد سعر الاشتراك من إعدادات الأسعار أولاً.");
  const paymentRef=db.collection("payments").doc(pkey(id,nextStart));
  const oldPaymentRef=db.collection("payments").doc(pkey(id,start));
  const archiveRef=db.collection("periodHistory").doc(id+"_"+start);
  await db.runTransaction(async tx=>{
    const current=await tx.get(ref);
    const oldPayment=await tx.get(oldPaymentRef);
    const newPayment=nextStart===start?oldPayment:await tx.get(paymentRef);
    const archive=renew?await tx.get(archiveRef):null;
    if(!current.exists)throw new Error("لم يعد سجل المشترك موجوداً.");
    if((current.data().start||todayValue)!==start)throw new Error("تغيرت فترة الاشتراك. أعد تحميل الصفحة.");
    if(nextStart===start&&oldPayment.exists)throw new Error("الدفع مسجل لهذه الفترة بالفعل.");
    if(nextStart!==start&&newPayment.exists)throw new Error("الدفع مسجل للفترة الجديدة بالفعل.");
    if(renew){
      const archived={childId:id,kind,name:row.name||"",year:row.year||"",subject:row.subject||"",start,end:kind==="children"?end:todayValue,target,...(kind==="tutoring"?{present:used}:{}),amount,paid:oldPayment.exists,archivedAt:new Date().toISOString()};
      if(archive.exists) tx.update(archiveRef,{paid:oldPayment.exists});
      else tx.set(archiveRef,archived);
    }
    const periodEnd=kind==="children"?(renew?addDays(todayValue,30):end):null;
    tx.set(paymentRef,{id,kind,name:row.name||"",subject:row.subject||"",plan:row.plan||"",meal:!!row.meal,transport:!!row.transport,start:nextStart,periodEnd,amount,at:todayValue,createdAt:new Date().toISOString(),recordedBy:session.user?.uid||""});
    if(renew){if(kind==="children")tx.update(ref,{start:nextStart,end:periodEnd});else tx.update(ref,{start:nextStart});}
    else if(kind==="children"&&!current.data().end)tx.update(ref,{end:periodEnd});
  });
  return {amount,start:nextStart,periodEnd:kind==="children"?(renew?addDays(todayValue,30):end):null,renewed:renew,receipt:{id:pkey(id,nextStart),childId:id,name:row.name||"",kind,subject:row.subject||"",plan:row.plan||"",start:nextStart,periodEnd:kind==="children"?(renew?addDays(todayValue,30):end):null,amount,at:todayValue,status:"مدفوع"}};
}
export async function addExpense(db,session,values){
  if(session.role!=="admin")throw new Error("إضافة المصاريف متاحة للمدير فقط.");
  const name=String(values.name||"").trim(),date=String(values.date||""),amount=Number(values.amount),category=String(values.category||"أخرى");
  if(!name||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(amount)||amount<=0)throw new Error("أدخل البيان والتاريخ والمبلغ بشكل صحيح.");
  const doc=await db.collection("meta").add({type:"expense",name,date,amount:Math.round(amount),cat:category});
  return doc.id;
}
export async function deleteExpense(db,session,id){
  if(session.role!=="admin")throw new Error("حذف المصاريف متاح للمدير فقط.");
  const ref=db.collection("meta").doc(id),snap=await ref.get();
  if(!snap.exists||snap.data().type!=="expense")throw new Error("سجل المصروف غير موجود.");
  await ref.delete();
}

/**
 * Creates one prorated nursery-fee debt for one attended day after expiry.
 * The amount is proposed from the current 30-day fee (fee / 30), and must
 * be explicitly confirmed by an administrator before it enters the ledger.
 */
export async function createAttendanceDebt(db,session,attendanceId,amount,note=""){
  if(session.role!=="admin")throw new Error("إنشاء الديون ومراجعتها متاح للمدير فقط.");
  const value=Math.round(Number(amount));
  if(!Number.isFinite(value)||value<=0)throw new Error("أدخل مبلغ دين صحيحاً.");
  const attendanceRef=db.collection("attendance").doc(attendanceId);
  const debtRef=db.collection("debtLedger").doc(attendanceId);
  await db.runTransaction(async tx=>{
    const attendanceSnap=await tx.get(attendanceRef);
    if(!attendanceSnap.exists)throw new Error("سجل الحضور غير موجود.");
    const a=attendanceSnap.data();
    if(a.mode!=="k"||a.status!=="p"||a.debtReviewRequired!==true||a.debtEntryId)throw new Error("هذا السجل غير مؤهل لإنشاء دين أو تمت معالجته سابقاً.");
    const childSnap=await tx.get(db.collection("children").doc(a.childId));
    if(!childSnap.exists)throw new Error("ملف الطفل غير موجود.");
    const priceSnap=await tx.get(db.collection("settings").doc("prices"));
    const child=childSnap.data(),prices=priceSnap.exists?priceSnap.data():{};
    const fee=childFee(child,prices);
    if(value>fee)throw new Error("لا يمكن أن يتجاوز مبلغ اليوم قيمة الاشتراك الكامل.");
    const existing=await tx.get(debtRef);
    if(existing.exists)throw new Error("يوجد دين مسجل لهذا اليوم بالفعل.");
    const debt={attendanceId,childId:a.childId,childName:child.name||"",group:a.group||child.g||"",date:a.date,amount:value,settled:0,remaining:value,status:"open",basis:"daily-prorata",monthlyFee:fee,note:String(note||"").trim(),createdAt:new Date().toISOString(),createdBy:session.user?.uid||""};
    tx.set(debtRef,debt);
    tx.update(attendanceRef,{debtEntryId:attendanceId,debtReviewRequired:false,debtReviewedAt:new Date().toISOString(),debtReviewedBy:session.user?.uid||""});
  });
  return {id:attendanceId,amount:value};
}
export async function settleAttendanceDebt(db,session,debtId,amount,note=""){
  if(session.role!=="admin"&&session.role!=="secretary")throw new Error("تسوية الديون متاحة للإدارة والسكرتيرة فقط.");
  const value=Math.round(Number(amount));
  if(!Number.isFinite(value)||value<=0)throw new Error("أدخل مبلغ تسوية صحيحاً.");
  const ref=db.collection("debtLedger").doc(debtId);
  await db.runTransaction(async tx=>{
    const snap=await tx.get(ref);
    if(!snap.exists)throw new Error("سجل الدين غير موجود.");
    const row=snap.data(),remaining=Math.max(0,Number(row.remaining??(Number(row.amount)-Number(row.settled||0))));
    if(remaining<=0)throw new Error("هذا الدين مسدد بالكامل.");
    if(value>remaining)throw new Error("مبلغ التسوية أكبر من المتبقي.");
    const settlements=Array.isArray(row.settlements)?row.settlements.slice():[];
    settlements.push({amount:value,date:today(),note:String(note||"").trim(),recordedBy:session.user?.uid||"",createdAt:new Date().toISOString()});
    const settled=(Number(row.settled)||0)+value,next=remaining-value;
    tx.update(ref,{settled,remaining:next,status:next===0?"paid":"partial",settlements,updatedAt:new Date().toISOString()});
  });
  return true;
}
