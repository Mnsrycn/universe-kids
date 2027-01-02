import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {initializeTestEnvironment,assertSucceeds,assertFails} from "@firebase/rules-unit-testing";
import {collection,doc,getDoc,getDocs,query,setDoc,updateDoc,where,Timestamp} from "firebase/firestore";

let env;
const projectId="universe-kids-rules-test";
before(async()=>{
 env=await initializeTestEnvironment({projectId,rules:readFileSync("firestore.rules","utf8")});
 await env.withSecurityRulesDisabled(async context=>{
  const db=context.firestore();
  await setDoc(doc(db,"users","sec"),{active:true,role:"secretary"});
  await setDoc(doc(db,"users","inf"),{active:true,role:"infant"});
  await setDoc(doc(db,"settings","auth-guard"),{enabled:true});
  await setDoc(doc(db,"children","kid"),{name:"طفل",g:"inf"});
  await setDoc(doc(db,"attendance","kid_2026-12-28"),{
   childId:"kid",date:"2026-12-28",mode:"k",group:"inf",status:"p",
   subscriptionExpired:true,debtReviewRequired:true
  });
  await setDoc(doc(db,"meta","childProfile_kid"),{type:"childProfile",childId:"kid",notes:"old"});
  await setDoc(doc(db,"periodHistory","kid_period"),{childId:"kid",amount:100,paid:false});
  await setDoc(doc(db,"debtLedger","debt1"),{childId:"kid",amount:100,settled:0,remaining:100,status:"open",settlements:[]});
  const expiry=Timestamp.fromDate(new Date(Date.now()+86400000));
  const expired=Timestamp.fromDate(new Date(Date.now()-86400000));
  await setDoc(doc(db,"parentAccessTokens","valid-token"),{childId:"kid",revoked:false,expiresAt:expiry});
  await setDoc(doc(db,"parentPortalViews","valid-token"),{token:"valid-token",childName:"طفل"});
  await setDoc(doc(db,"parentAccessTokens","expired-token"),{childId:"kid",revoked:false,expiresAt:expired});
 });
});
after(async()=>{await env?.cleanup();});

test("admin access requires a verified email claim", async () => {
 const verified=env.authenticatedContext("admin-verified",{email:"mansouriy499@gmail.com",email_verified:true}).firestore();
 await assertSucceeds(getDoc(doc(verified,"settings","auth-guard")));
 const unverified=env.authenticatedContext("admin-unverified",{email:"mansouriy499@gmail.com",email_verified:false}).firestore();
 await assertFails(getDoc(doc(unverified,"settings","auth-guard")));
 const missingClaim=env.authenticatedContext("admin-no-claim",{email:"mansouriy499@gmail.com"}).firestore();
 await assertFails(getDoc(doc(missingClaim,"settings","auth-guard")));
});

test("secretary can read, create, update child profiles and read/create their history",async()=>{
 const db=env.authenticatedContext("sec",{email:"secretary@example.test"}).firestore();
 await assertSucceeds(getDoc(doc(db,"meta","childProfile_kid")));
 await assertSucceeds(setDoc(doc(db,"meta","childProfile_newKid"),{type:"childProfile",childId:"newKid",allergies:"none"}));
 await assertSucceeds(updateDoc(doc(db,"meta","childProfile_kid"),{notes:"updated"}));
 await assertSucceeds(setDoc(doc(db,"meta","history1"),{type:"childProfileHistory",childId:"kid",snapshot:{notes:"old"}}));
 const history=query(collection(db,"meta"),where("type","==","childProfileHistory"),where("childId","==","kid"));
 await assertSucceeds(getDocs(history));
});

test("other staff cannot read child health profiles or profile history",async()=>{
 const db=env.authenticatedContext("inf",{email:"teacher@example.test"}).firestore();
 await assertFails(getDoc(doc(db,"meta","childProfile_kid")));
 const history=query(collection(db,"meta"),where("type","==","childProfileHistory"),where("childId","==","kid"));
 await assertFails(getDocs(history));
});

test("secretary can reconcile only the paid flag on period history",async()=>{
 const db=env.authenticatedContext("sec",{email:"secretary@example.test"}).firestore();
 await assertSucceeds(updateDoc(doc(db,"periodHistory","kid_period"),{paid:true}));
 await assertFails(updateDoc(doc(db,"periodHistory","kid_period"),{amount:999}));
});

test("secretary may settle an approved debt but cannot create a debt",async()=>{
 const db=env.authenticatedContext("sec",{email:"secretary@example.test"}).firestore();
 await assertSucceeds(getDoc(doc(db,"debtLedger","debt1")));
 await assertSucceeds(updateDoc(doc(db,"debtLedger","debt1"),{settled:40,remaining:60,status:"partial",settlements:[{amount:40,date:"2026-12-29"}],updatedAt:new Date().toISOString()}));
 await assertFails(updateDoc(doc(db,"debtLedger","debt1"),{settled:10,remaining:90,status:"partial",settlements:[{amount:40,date:"2026-12-29"},{amount:-30,date:"2026-12-30"}],updatedAt:new Date().toISOString()}));
 await assertFails(setDoc(doc(db,"debtLedger","debt2"),{amount:50,remaining:50,status:"open"}));
});

test("teachers cannot read finance debt ledger",async()=>{
 const db=env.authenticatedContext("inf",{email:"teacher@example.test"}).firestore();
 await assertFails(getDoc(doc(db,"debtLedger","debt1")));
});

test("parent can read only an active token and its matching limited view",async()=>{
 const db=env.unauthenticatedContext().firestore();
 await assertSucceeds(getDoc(doc(db,"parentAccessTokens","valid-token")));
 await assertSucceeds(getDoc(doc(db,"parentPortalViews","valid-token")));
 await assertFails(getDoc(doc(db,"parentAccessTokens","expired-token")));
 await assertFails(getDoc(doc(db,"parentPortalViews","expired-token")));
});

test("nursery teacher can change attendance status but cannot alter debt-review fields",async()=>{
 const db=env.authenticatedContext("inf",{email:"teacher@example.test"}).firestore();
 await assertSucceeds(updateDoc(doc(db,"attendance","kid_2026-12-28"),{status:"a"}));
 await assertFails(updateDoc(doc(db,"attendance","kid_2026-12-28"),{debtReviewRequired:false}));
 await assertFails(updateDoc(doc(db,"attendance","kid_2026-12-28"),{debtEntryId:"fake"}));
});
test("administrator can reconcile attendance debt-review fields",async()=>{
 const db=env.authenticatedContext("admin",{
  email:"mansouriy499@gmail.com",email_verified:true
 }).firestore();
 await assertSucceeds(updateDoc(doc(db,"attendance","kid_2026-12-28"),{
  debtEntryId:"kid_2026-12-28",debtReviewRequired:false,debtReviewedAt:"2026-12-29",debtReviewedBy:"admin"
 }));
});
test("nursery teacher can record attendance without subscription-expiry fields blocking the write",async()=>{
 const db=env.authenticatedContext("inf",{email:"teacher@example.test"}).firestore();
 await assertSucceeds(setDoc(doc(db,"attendance","kid_2026-12-29"),{
  childId:"kid",date:"2026-12-29",mode:"k",group:"inf",status:"p",
  subscriptionExpired:true,debtReviewRequired:true
 }));
});
