const sections=[
  ["المعلومات الشخصية",[["dob","تاريخ الميلاد","date"],["birthplace","مكان الميلاد"],["address","العنوان"],["parent1","اسم الأب"],["parent2","اسم الأم"],["emergencyName","جهة اتصال للطوارئ"],["emergencyPhone","هاتف الطوارئ","tel"],["pickup","الأشخاص المخولون بالاستلام","textarea"]]],
  ["الصحة والتلقيحات",[["allergies","الحساسية المعروفة","textarea"],["healthNotes","ملاحظات صحية","textarea"],["vaccines","التلقيحات المسجلة","textarea"],["doctor","الطبيب أو جهة الاتصال"],["healthUpdated","تاريخ آخر تحديث صحي","date"]]],
  ["التطور والملاحظات",[["language","اللغة والتواصل","textarea"],["motor","المهارات الحركية","textarea"],["social","التفاعل والسلوك","textarea"],["learning","التعلم والأنشطة","textarea"],["notes","ملاحظات المربية","textarea"],["reviewDate","تاريخ التقييم","date"]]]
];
export {sections as childProfileSections};
export async function loadChildProfile(db,childId){
  const snap=await db.collection("meta").doc("childProfile_"+childId).get();
  return snap.exists?(snap.data()||{}):{};
}
export async function loadChildProfileHistory(db,childId){
  const snap=await db.collection("meta").where("type","==","childProfileHistory").where("childId","==",childId).get();
  return snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.changedAt||"").localeCompare(a.changedAt||""));
}
export async function saveChildProfile(db,childId,values,session={}){
  const ref=db.collection("meta").doc("childProfile_"+childId),previous=await ref.get();
  if(previous.exists){
    await db.collection("meta").add({type:"childProfileHistory",childId,changedAt:new Date().toISOString(),changedBy:session.user?.email||session.user?.uid||"",snapshot:previous.data()||{}});
  }
  const data={type:"childProfile",childId};
  for(const [,fields] of sections)for(const [key] of fields)data[key]=String(values[key]||"").trim();
  await ref.set(data,{merge:true});
}
