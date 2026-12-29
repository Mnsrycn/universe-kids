const groupName=g=>({inf:"الرضّع",tam:"التمهيدي",tah:"التحضيري"}[g]||"غير محدد");
const localMonth=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,7);};
const childFee=(child,prices)=>Math.max(0,Number(prices[child.plan==="half"?"half":"full"])||0)+(child.meal?Math.max(0,Number(prices.meal)||0):0)+(child.transport?Math.max(0,Number(prices.transport)||0):0);

export async function createParentAccess(db,session,child){
 if(!["admin","secretary"].includes(session.role))throw new Error("إنشاء رمز الولي متاح للإدارة والسكرتيرة فقط.");
 if(!child?.id)throw new Error("ملف الطفل غير صالح.");
 if(!window.crypto?.getRandomValues||!window.firebase?.firestore?.Timestamp)throw new Error("المتصفح لا يدعم إنشاء رمز آمن.");
 const bytes=new Uint8Array(32);window.crypto.getRandomValues(bytes);const token=Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("");
 const now=new Date(),expires=new Date(now.getTime()+60*86400000),month=localMonth();
 const [attendance,payment,priceDoc,debts,oldTokens]=await Promise.all([
  db.collection("attendance").where("childId","==",child.id).get(),
  db.collection("payments").doc(child.id+"_"+(child.start||"")).get(),
  db.collection("settings").doc("prices").get(),
  db.collection("debtLedger").where("childId","==",child.id).get(),
  db.collection("parentAccessTokens").where("childId","==",child.id).get()
 ]);
 const previousMonthTokens=await Promise.all(oldTokens.docs.map(async doc=>{
  const old=doc.data();if(old.month===month)return doc;if(old.month)return null;
  const legacy=await db.collection("parentPortalViews").doc(doc.id).get();
  return legacy.exists&&legacy.data().month===month?doc:null;
 }));
 const records=attendance.docs.map(d=>d.data()).filter(x=>(x.date||"").slice(0,7)===month&&x.mode==="k");
 const prices=priceDoc.exists?priceDoc.data():{},fee=childFee(child,prices),paid=payment.exists?Math.max(0,Number(payment.data().amount)||0):0;
 const debtBalance=debts.docs.reduce((sum,d)=>{const x=d.data();return sum+(x.status==="paid"?0:Math.max(0,Number(x.remaining??(Number(x.amount||0)-Number(x.settled||0)))||0));},0);
 const balance=Math.max(0,fee-paid)+debtBalance;
 const expiry=window.firebase.firestore.Timestamp.fromDate(expires);
 const view={token,childName:String(child.name||""),group:groupName(child.g),month,periodStart:child.start||"",periodEnd:child.end||"",paymentStatus:payment.exists?"مدفوع":"غير مدفوع",fee,paid,balance,debtBalance,present:records.filter(x=>x.status==="p").length,absent:records.filter(x=>x.status==="a").length,generatedAt:now.toISOString(),expiresAt:expiry};
 const batch=db.batch();
 previousMonthTokens.filter(Boolean).forEach(doc=>{if(doc.data().revoked!==true)batch.update(doc.ref,{revoked:true,revokedAt:now.toISOString(),revokedBy:session.user?.uid||""});});
 batch.set(db.collection("parentAccessTokens").doc(token),{childId:child.id,month,revoked:false,expiresAt:expiry,createdAt:window.firebase.firestore.FieldValue.serverTimestamp(),createdBy:session.user?.uid||""});
 batch.set(db.collection("parentPortalViews").doc(token),view);
 await batch.commit();
 return {token,url:new URL("./parent.html?token="+token,location.href).toString(),expires:expires.toISOString().slice(0,10),month};
}

export async function revokeParentAccess(db,session,token){
 if(!["admin","secretary"].includes(session.role))throw new Error("إلغاء رابط الولي متاح للإدارة والسكرتيرة فقط.");
 if(!/^[a-f0-9]{64}$/.test(String(token||"")))throw new Error("رمز الوصول غير صالح.");
 const ref=db.collection("parentAccessTokens").doc(token),snap=await ref.get();if(!snap.exists)throw new Error("الرابط غير موجود.");
 await ref.update({revoked:true,revokedAt:new Date().toISOString(),revokedBy:session.user?.uid||""});
}
