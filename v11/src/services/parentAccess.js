const groupName=g=>({inf:"الرضّع",tam:"التمهيدي",tah:"التحضيري"}[g]||"غير محدد");
export async function createParentAccess(db,session,child){
 if(!["admin","secretary"].includes(session.role))throw new Error("إنشاء رمز الولي متاح للإدارة والسكرتيرة فقط.");
 if(!child?.id)throw new Error("ملف الطفل غير صالح.");
 if(!window.crypto?.getRandomValues||!window.firebase?.firestore?.Timestamp)throw new Error("المتصفح لا يدعم إنشاء رمز آمن.");
 const bytes=new Uint8Array(32);window.crypto.getRandomValues(bytes);const token=Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("");
 const now=new Date(),expires=new Date(now.getTime()+90*86400000),month=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,7);
 const [attendance,payment]=await Promise.all([db.collection("attendance").where("childId","==",child.id).get(),db.collection("payments").doc(child.id+"_"+(child.start||"")).get()]);
 const records=attendance.docs.map(d=>d.data()).filter(x=>(x.date||"").slice(0,7)===month&&x.mode==="k");
 const expiry=window.firebase.firestore.Timestamp.fromDate(expires);
 const view={token,childName:String(child.name||""),group:groupName(child.g),month,periodStart:child.start||"",periodEnd:child.end||"",paymentStatus:payment.exists?"مدفوع":"غير مسجل",present:records.filter(x=>x.status==="p").length,absent:records.filter(x=>x.status==="a").length,generatedAt:now.toISOString(),expiresAt:expiry};
 const batch=db.batch();
 batch.set(db.collection("parentAccessTokens").doc(token),{childId:child.id,revoked:false,expiresAt:expiry,createdAt:window.firebase.firestore.FieldValue.serverTimestamp(),createdBy:session.user?.uid||""});
 batch.set(db.collection("parentPortalViews").doc(token),view);
 await batch.commit();
 return {token,url:new URL("./parent.html?token="+token,location.href).toString(),expires:expires.toISOString().slice(0,10)};
}

export async function revokeParentAccess(db,session,token){
 if(!["admin","secretary"].includes(session.role))throw new Error("إلغاء رابط الولي متاح للإدارة فقط.");
 if(!/^[a-f0-9]{64}$/.test(String(token||"")))throw new Error("رمز الوصول غير صالح.");
 const ref=db.collection("parentAccessTokens").doc(token),snap=await ref.get();if(!snap.exists)throw new Error("الرابط غير موجود.");
 await ref.update({revoked:true,revokedAt:new Date().toISOString(),revokedBy:session.user?.uid||""});
}
