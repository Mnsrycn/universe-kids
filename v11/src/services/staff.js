const localToday=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
const addDays=(value,n)=>{const [y,m,d]=value.split("-").map(Number);const x=new Date(Date.UTC(y,m-1,d+n));return [x.getUTCFullYear(),String(x.getUTCMonth()+1).padStart(2,"0"),String(x.getUTCDate()).padStart(2,"0")].join("-");};
const money=n=>(Number(n)||0).toLocaleString("fr-FR")+" د.ج";
const safeDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||""));
const admin=s=>s.role==="admin",manager=s=>["admin","secretary"].includes(s.role);
export async function loadStaff(db,session,today=localToday()){
 if(!manager(session))throw new Error("لا تملك صلاحية الوصول إلى الموظفين.");
 const month=today.slice(0,7);
 const [staffSnap,attSnap]=await Promise.all([
  db.collection("meta").where("type","==","staffMember").get(),
  db.collection("staffAttendance").get()
 ]);
 const staff=staffSnap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.name||"").localeCompare(b.name||"","ar"));
 const attendance=attSnap.docs.map(d=>({id:d.id,...d.data()}));
 if(!admin(session))return {staff,attendance:attendance.filter(x=>(x.date||"").slice(0,7)===month),payroll:[],advances:[],leaves:[],salaryPayments:[],month,today};
 const [paySnap,advSnap,leaveSnap,salarySnap]=await Promise.all([
  db.collection("staffPayrollSettings").get(),db.collection("staffAdvances").get(),
  db.collection("staffLeaves").get(),db.collection("staffSalaryPayments").get()
 ]);
 return {staff,attendance,payroll:paySnap.docs.map(d=>({id:d.id,...d.data()})),advances:advSnap.docs.map(d=>({id:d.id,...d.data()})),leaves:leaveSnap.docs.map(d=>({id:d.id,...d.data()})),salaryPayments:salarySnap.docs.map(d=>({id:d.id,...d.data()})),month,today};
}
export async function saveStaffMember(db,session,values,id=""){
 if(!admin(session))throw new Error("إدارة بيانات الموظفين متاحة للمدير فقط.");
 const name=String(values.name||"").trim(),role=String(values.role||"").trim(),phone=String(values.phone||"").trim(),group=String(values.group||"").trim();
 if(!name||!role)throw new Error("أدخل اسم الموظف والمهمة.");
 const data={type:"staffMember",name,role,phone,group,active:values.active!==false,updatedAt:new Date().toISOString()};
 if(id){const ref=db.collection("meta").doc(id),snap=await ref.get();if(!snap.exists||snap.data().type!=="staffMember")throw new Error("الموظف غير موجود.");await ref.update(data);return id;}
 data.createdAt=new Date().toISOString();return (await db.collection("meta").add(data)).id;
}
export async function setStaffActive(db,session,id,active){
 if(!admin(session))throw new Error("هذا الإجراء متاح للمدير فقط.");
 const ref=db.collection("meta").doc(id),snap=await ref.get();if(!snap.exists||snap.data().type!=="staffMember")throw new Error("الموظف غير موجود.");
 await ref.update({active:!!active,updatedAt:new Date().toISOString()});
}
export async function recordStaffAttendance(db,session,staffId,date,status){
 if(!manager(session))throw new Error("ليس لديك صلاحية تسجيل دوام الموظفين.");
 if(!safeDate(date)||date>localToday()||!["p","a"].includes(status))throw new Error("بيانات الحضور غير صحيحة.");
 const person=await db.collection("meta").doc(staffId).get();if(!person.exists||person.data().type!=="staffMember"||person.data().active===false)throw new Error("الموظف غير موجود أو غير نشط.");
 const id=staffId+"_"+date,ref=db.collection("staffAttendance").doc(id),old=await ref.get();
 const data={staffId,name:person.data().name||"",date,status,recordedBy:session.user?.uid||"",updatedAt:new Date().toISOString()};
 if(old.exists)await ref.update(data);else await ref.set({...data,createdAt:new Date().toISOString()});
}
export async function savePayrollSettings(db,session,staffId,values){
 if(!admin(session))throw new Error("إعداد الرواتب متاح للمدير فقط.");
 const amount=Math.round(Number(values.amount)),periodDays=Math.round(Number(values.periodDays||30)),deduction=Math.round(Number(values.deductionPerAbsence||0)),startDate=String(values.startDate||"");
 if(!Number.isFinite(amount)||amount<0||!Number.isInteger(periodDays)||periodDays<1||periodDays>366||!Number.isFinite(deduction)||deduction<0||!safeDate(startDate))throw new Error("تحقق من الأجر ومدة الدورة والخصم وتاريخ البداية.");
 const person=await db.collection("meta").doc(staffId).get();if(!person.exists||person.data().type!=="staffMember")throw new Error("الموظف غير موجود.");
 await db.collection("staffPayrollSettings").doc(staffId).set({staffId,amount,periodDays,deductionPerAbsence:deduction,startDate,updatedAt:new Date().toISOString()},{merge:true});
}
function periodFor(config,today){
 const days=Math.max(1,Number(config.periodDays)||30);let start=config.lastPaidAt?addDays(config.lastPaidAt,1):(config.startDate||today);
 if(!safeDate(start))start=today;
 while(addDays(start,days)<=today)start=addDays(start,days);
 return {start,end:addDays(start,days-1),days};
}
export async function recordSalaryPayment(db,session,staffId,today=localToday()){
 if(!admin(session))throw new Error("صرف الرواتب متاح للمدير فقط.");
 const configRef=db.collection("staffPayrollSettings").doc(staffId),configSnap=await configRef.get();
 if(!configSnap.exists)throw new Error("يجب ضبط أجر الموظف أولاً.");
 const config=configSnap.data(),period=periodFor(config,today);
 if(today<period.end)throw new Error("لم تنتهِ دورة الأجر بعد؛ راجع تاريخ نهاية الفترة قبل الصرف.");
 const [person,attSnap,leaveSnap]=await Promise.all([db.collection("meta").doc(staffId).get(),db.collection("staffAttendance").where("staffId","==",staffId).get(),db.collection("staffLeaves").where("staffId","==",staffId).get()]);
 if(!person.exists||person.data().type!=="staffMember")throw new Error("الموظف غير موجود.");
 const leaves=leaveSnap.docs.map(d=>d.data());const absences=attSnap.docs.filter(d=>{const x=d.data();const onLeave=leaves.some(l=>l.start<=x.date&&l.end>=x.date);return x.status==="a"&&!onLeave&&x.date>=period.start&&x.date<=period.end;}).length;
 const gross=Math.max(0,Number(config.amount)||0),deduction=Math.min(gross,absences*(Number(config.deductionPerAbsence)||0)),net=gross-deduction;
 const paymentId=staffId+"_"+period.start,paymentRef=db.collection("staffSalaryPayments").doc(paymentId);
 await db.runTransaction(async tx=>{const [fresh,existing]=await Promise.all([tx.get(configRef),tx.get(paymentRef)]);if(!fresh.exists)throw new Error("إعداد الأجر غير موجود.");if(existing.exists)throw new Error("تم صرف أجر هذه الفترة سابقاً.");if((fresh.data().lastPaidAt||"")!==(config.lastPaidAt||""))throw new Error("تغيرت دورة الأجر؛ أعد تحميل الصفحة.");tx.set(paymentRef,{staffId,name:person.data().name||"",start:period.start,end:period.end,paidAt:today,gross,absences,deduction,net,recordedBy:session.user?.uid||"",createdAt:new Date().toISOString()});tx.update(configRef,{lastPaidAt:period.end,updatedAt:new Date().toISOString()});});
 return {gross,absences,deduction,net,period};
}
export async function addStaffAdvance(db,session,staffId,values){
 if(!admin(session))throw new Error("تسجيل السلف متاح للمدير فقط.");
 const amount=Math.round(Number(values.amount)),date=String(values.date||localToday()),note=String(values.note||"").trim();
 if(!Number.isFinite(amount)||amount<=0||!safeDate(date))throw new Error("أدخل مبلغ السلفة وتاريخاً صحيحاً.");
 const person=await db.collection("meta").doc(staffId).get();if(!person.exists||person.data().type!=="staffMember")throw new Error("الموظف غير موجود.");
 return (await db.collection("staffAdvances").add({staffId,name:person.data().name||"",amount,date,note,repaid:0,createdAt:new Date().toISOString()})).id;
}
export async function settleStaffAdvance(db,session,id,amount){
 if(!admin(session))throw new Error("تسوية السلف متاحة للمدير فقط.");
 const value=Math.round(Number(amount));if(!Number.isFinite(value)||value<=0)throw new Error("أدخل مبلغ تسوية صحيحاً.");
 const ref=db.collection("staffAdvances").doc(id),settledAt=localToday();
 await db.runTransaction(async tx=>{
  const snap=await tx.get(ref);if(!snap.exists)throw new Error("السلفة غير موجودة.");
  const row=snap.data(),remaining=Math.max(0,Number(row.amount)-Number(row.repaid||0));
  if(value>remaining)throw new Error("مبلغ التسوية أكبر من الرصيد المتبقي.");
  const settlements=Array.isArray(row.settlements)?row.settlements.slice():[];
  settlements.push({amount:value,date:settledAt,recordedBy:session.user?.uid||"",createdAt:new Date().toISOString()});
  tx.update(ref,{repaid:(Number(row.repaid)||0)+value,settlements,updatedAt:new Date().toISOString()});
 });
}
export async function addStaffLeave(db,session,staffId,values){
 if(!admin(session))throw new Error("إدارة إجازات الموظفين متاحة للمدير فقط.");
 const start=String(values.start||""),end=String(values.end||""),reason=String(values.reason||"").trim();
 if(!safeDate(start)||!safeDate(end)||end<start)throw new Error("تحقق من تاريخ بداية ونهاية الإجازة.");
 const person=await db.collection("meta").doc(staffId).get();if(!person.exists||person.data().type!=="staffMember")throw new Error("الموظف غير موجود.");
 return (await db.collection("staffLeaves").add({staffId,name:person.data().name||"",start,end,reason,createdAt:new Date().toISOString()})).id;
}
export const staffMoney=money;
