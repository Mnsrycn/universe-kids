const groupForRole={infant:"inf",preschool:"tam",preparatory:"tah"};
export async function loadChildren(db,session){
  let query=db.collection("children");
  if(groupForRole[session.role]) query=query.where("g","==",groupForRole[session.role]);
  const snap=await query.get();
  return snap.docs.map(doc=>({id:doc.id,...doc.data()})).sort((a,b)=>(a.num||9999)-(b.num||9999)||String(a.name||"").localeCompare(String(b.name||""),"ar"));
}
export async function createChild(db,input){
  const name=String(input.name||"").trim();
  if(!name) throw new Error("اكتب اسم الطفل.");
  if(!["inf","tam","tah"].includes(input.group)) throw new Error("القسم المحدد غير صحيح.");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(input.start||"")) throw new Error("تاريخ بداية الاشتراك غير صحيح.");
  if(input.start>localDate()) throw new Error("لا يمكن بدء اشتراك بتاريخ مستقبلي.");
  const snap=await db.collection("children").where("g","==",input.group).get();
  const max=snap.docs.reduce((n,d)=>Math.max(n,Number(d.data().num)||0),0);
  const end=addDays(input.start,30);
  const doc=await db.collection("children").add({name,g:input.group,num:max+1,target:24,start:input.start,end,phone:String(input.phone||"").trim(),plan:input.plan==="half"?"half":"full",meal:!!input.meal,transport:!!input.transport,...(validPhoto(input.photo)?{photo:input.photo}:{})});
  return doc.id;
}
function localDate(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);}
function addDays(date,days){const [y,m,d]=date.split("-").map(Number);const x=new Date(Date.UTC(y,m-1,d+days));return [x.getUTCFullYear(),String(x.getUTCMonth()+1).padStart(2,"0"),String(x.getUTCDate()).padStart(2,"0")].join("-");}

export async function deleteChild(db,session,childId){
  if(!["admin","secretary"].includes(session.role))throw new Error("ليس لديك صلاحية حذف الأطفال.");
  if(!childId)throw new Error("سجل الطفل غير محدد.");
  await db.collection("children").doc(childId).delete();
}

export async function updateChild(db,session,childId,input){
  if(!["admin","secretary"].includes(session.role))throw new Error("ليس لديك صلاحية تعديل بيانات الأطفال.");
  const name=String(input.name||"").trim();
  if(!name)throw new Error("اكتب اسم الطفل.");
  if(!["inf","tam","tah"].includes(input.group))throw new Error("القسم المحدد غير صحيح.");
  const ref=db.collection("children").doc(childId),snap=await ref.get();
  if(!snap.exists)throw new Error("سجل الطفل غير موجود.");
  const current=snap.data(),next={name,g:input.group,phone:String(input.phone||"").trim(),plan:input.plan==="half"?"half":"full",meal:!!input.meal,transport:!!input.transport,target:Math.max(1,Math.floor(Number(input.target)||24))};
  if(current.g!==input.group){
    const groupSnap=await db.collection("children").where("g","==",input.group).get();
    const max=groupSnap.docs.reduce((n,d)=>Math.max(n,Number(d.data().num)||0),0);
    next.num=max+1;
  }
  if(validPhoto(input.photo))next.photo=input.photo;
  await ref.update(next);
  return next;
}

function validPhoto(value){return typeof value==="string"&&/^data:image\/(jpeg|png|webp);base64,/.test(value)&&value.length<=380000;}
