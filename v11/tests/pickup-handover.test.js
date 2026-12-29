import test from "node:test";
import assert from "node:assert/strict";
import {recordPickupHandover,loadPickupLogs} from "../src/services/pickup.js";
function fakeDb(){
 const rows=new Map([["contact-1",{type:"pickupContact",childId:"kid-1",name:"الأب",relation:"والد",active:true}]]);
 let serial=0;
 const ref=id=>({id});
 const snap=r=>({exists:rows.has(r.id),data:()=>rows.get(r.id)||{}});
 const db={rows,collection(name){assert.equal(name,"meta");return {doc(id){const r=ref(id||"generated-"+(++serial));return {...r,async get(){return snap(r);},async update(value){rows.set(r.id,{...rows.get(r.id),...value});}};},where(field,op,value){return {where(field2,op2,value2){return {async get(){return {docs:[...rows.entries()].filter(([,x])=>x[field]===value&&x[field2]===value2).map(([id,x])=>({id,data:()=>x}));}};}};}};}},async runTransaction(fn){const tx={async get(r){return snap(r);},set(r,value){rows.set(r.id,{...value});}};return fn(tx);}};
 return db;
}
function localDateTime(){const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset()-1);return d.toISOString().slice(0,16);}
test("verified pickup handover creates a child-linked immutable log",async()=>{
 const db=fakeDb();
 await recordPickupHandover(db,{role:"admin",user:{email:"admin@example.test"}},"kid-1","contact-1",localDateTime(),"تم التحقق");
 const row=[...db.rows.values()].find(x=>x.type==="pickupLog");
 assert.equal(row.childId,"kid-1");assert.equal(row.person,"الأب");assert.equal(row.verified,true);
 const logs=await loadPickupLogs(db,{role:"admin"},"kid-1");assert.equal(logs.length,1);
});
test("pickup handover rejects inactive or unrelated contacts",async()=>{
 const db=fakeDb();await assert.rejects(recordPickupHandover(db,{role:"admin"},"kid-2","contact-1",localDateTime()),/غير ساري/);
});
test("secretary cannot write pickup handover log",async()=>{
 const db=fakeDb();await assert.rejects(recordPickupHandover(db,{role:"secretary"},"kid-1","contact-1",localDateTime()),/المدير فقط/);
});
