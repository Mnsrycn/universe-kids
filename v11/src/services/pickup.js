export async function loadPickupContacts(db,childId){
  const snap=await db.collection("meta").where("type","==","pickupContact").where("childId","==",childId).get();
  return snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"ar"));
}
export async function savePickupContact(db,childId,values,id=""){
  const name=String(values.name||"").trim(),relation=String(values.relation||"").trim();
  if(!name||!relation)throw new Error("اسم الشخص وصلة القرابة مطلوبان.");
  const data={type:"pickupContact",childId,name,relation,phone:String(values.phone||"").trim(),until:String(values.until||""),active:values.active===true,notes:String(values.notes||"").trim()};
  if(id)await db.collection("meta").doc(id).update(data);
  else await db.collection("meta").add(data);
}
export async function togglePickupContact(db,id,active){
  await db.collection("meta").doc(id).update({active:!active});
}

export async function loadPickupLogs(db,session,childId){
 if(session.role!=="admin")return [];
 const snap=await db.collection("meta").where("type","==","pickupLog").where("childId","==",childId).get();
 return snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.when||"").localeCompare(a.when||""));
}
export async function recordPickupHandover(db,session,childId,contactId,when,note=""){
 if(session.role!=="admin")throw new Error("تسجيل استلام الطفل متاح للمدير فقط.");
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when)||when>localDateTime())throw new Error("وقت الاستلام غير صحيح أو مستقبلي.");
 const ref=db.collection("meta").doc(contactId),logRef=db.collection("meta").doc();
 await db.runTransaction(async tx=>{
  const snap=await tx.get(ref);if(!snap.exists)throw new Error("الشخص المخول غير موجود.");
  const row=snap.data(),date=when.slice(0,10);
  if(row.type!=="pickupContact"||row.childId!==childId||row.active!==true||(row.until&&row.until<date))throw new Error("التخويل غير ساري في تاريخ الاستلام.");
  tx.set(logRef,{type:"pickupLog",childId,contactId,person:row.name||"",relation:row.relation||"",when,note:String(note||"").trim(),verified:true,recordedBy:session.user?.email||"",createdAt:new Date().toISOString()});
 });
}
function localDateTime(){const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16);}
