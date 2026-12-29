import test from "node:test";
import assert from "node:assert/strict";
import { createParentAccess } from "../src/services/parentAccess.js";

function fakeDb(seed={}){
 const stores=new Map(Object.entries(seed).map(([name,rows])=>[name,new Map(Object.entries(rows).map(([id,data])=>[id,{...data}]))]));
 const store=name=>{if(!stores.has(name))stores.set(name,new Map());return stores.get(name);};
 const ref=(name,id)=>({name,id});
 const snap=r=>{const data=store(r.name).get(r.id);return {id:r.id,ref:r,exists:!!data,data:()=>data||{}};};
 const db={
  stores,
  collection(name){return {
   doc(id){const r=ref(name,id);return {...r,async get(){return snap(r);},async set(data){store(name).set(id,{...data});},async update(data){store(name).set(id,{...store(name).get(id),...data});}};},
   where(field,op,value){return {async get(){const docs=[...store(name).entries()].filter(([,d])=>op==="=="&&d[field]===value).map(([id])=>snap(ref(name,id)));return {docs};}};}
  };},
  batch(){const ops=[];return {set(r,data){ops.push(()=>store(r.name).set(r.id,{...data}));},update(r,data){ops.push(()=>store(r.name).set(r.id,{...store(r.name).get(r.id),...data}));},async commit(){ops.forEach(fn=>fn());}};}
 };
 return db;
}
const timestamp={fromDate:date=>({date,toDate:()=>date})};
test("parent QR is secret, 60-day, monthly and replaces an earlier same-month token",async()=>{
 const oldExpiry=new Date(Date.now()+90*86400000);
 const db=fakeDb({
  children:{kid1:{name:"طفل",g:"tam",start:"2026-12-01",end:"2026-12-31",plan:"full",meal:true,transport:true}},
  settings:{prices:{full:10000,meal:1000,transport:1500}},
  payments:{"kid1_2026-12-01":{amount:12500}},
  attendance:{
   a:{childId:"kid1",date:new Date().toISOString().slice(0,7)+"-02",mode:"k",status:"p"},
   b:{childId:"kid1",date:new Date().toISOString().slice(0,7)+"-03",mode:"k",status:"a"}
  },
  debtLedger:{d1:{childId:"kid1",amount:800,remaining:300,status:"partial"}},
  parentAccessTokens:{old:{childId:"kid1",month:new Date().toISOString().slice(0,7),revoked:false,expiresAt:oldExpiry}},
  parentPortalViews:{old:{month:new Date().toISOString().slice(0,7)}}
 });
 globalThis.window={
  crypto:{getRandomValues(bytes){bytes.fill(7);return bytes;}},
  firebase:{firestore:{Timestamp:timestamp,FieldValue:{serverTimestamp:()=>null}}},
  location:{href:"https://example.test/universe-kids/v11/"}
 };
 globalThis.location=globalThis.window.location;
 const result=await createParentAccess(db,{role:"secretary",user:{uid:"sec"}},{id:"kid1",name:"طفل",g:"tam",start:"2026-12-01",end:"2026-12-31",plan:"full",meal:true,transport:true});
 assert.match(result.token,/^[a-f0-9]{64}$/);
 assert.equal(result.expires,new Date(Date.now()+60*86400000).toISOString().slice(0,10));
 assert.equal(db.stores.get("parentAccessTokens").get("old").revoked,true);
 const token=db.stores.get("parentAccessTokens").get(result.token);
 assert.equal(token.month,result.month);
 assert.equal(db.stores.get("parentPortalViews").get(result.token).fee,12500);
 assert.equal(db.stores.get("parentPortalViews").get(result.token).paid,12500);
 assert.equal(db.stores.get("parentPortalViews").get(result.token).balance,300);
 assert.equal(db.stores.get("parentPortalViews").get(result.token).present,1);
 assert.equal(db.stores.get("parentPortalViews").get(result.token).absent,1);
});
test("parent QR cannot be issued by a teacher role",async()=>{
 const db=fakeDb();
 await assert.rejects(createParentAccess(db,{role:"infant"},{id:"kid1"}),/الإدارة والسكرتيرة/);
});
