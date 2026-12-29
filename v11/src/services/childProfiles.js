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
export async function saveChildProfile(db,childId,values){
  const data={type:"childProfile",childId};
  for(const [,fields] of sections)for(const [key] of fields)data[key]=String(values[key]||"").trim();
  await db.collection("meta").doc("childProfile_"+childId).set(data,{merge:true});
}
