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
