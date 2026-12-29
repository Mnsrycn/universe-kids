import test from "node:test";
import assert from "node:assert/strict";
import { savePrices, addExpense, deleteExpense, recordPayment, loadFinance } from "../src/services/finance.js";

function fakeDb(seed={}){
 const stores=new Map(Object.entries(seed).map(([k,v])=>[k,new Map(Object.entries(v).map(([id,data])=>[id,{...data}]))]));
 const store=name=>{if(!stores.has(name))stores.set(name,new Map());return stores.get(name);};
 const ref=(name,id)=>({name,id});
 const snapshot=r=>{const data=store(r.name).get(r.id);return {exists:!!data,data:()=>data||{}};};
 const db={stores,collection(name){return {doc(id){const r=ref(name,id);return {...r,async get(){return snapshot(r);},async set(data,opts){store(name).set(id,opts?.merge?{...(store(name).get(id)||{}),...data}:{...data});},async update(data){store(name).set(id,{...store(name).get(id),...data});},async delete(){store(name).delete(id);}};},async add(data){const id="new"+store(name).size;store(name).set(id,{...data});return {id};},async get(){const docs=[...store(name).entries()].map(([id,data])=>({id,data:()=>data}));return {docs};},where(field,op,value){return {async get(){const docs=[...store(name).entries()].filter(([,d])=>op==="=="&&d[field]===value).map(([id,data])=>({id,data:()=>data}));return {docs};}};}};},async runTransaction(fn){const tx={async get(r){return snapshot(r);},set(r,data){store(r.name).set(r.id,{...data});},update(r,data){store(r.name).set(r.id,{...store(r.name).get(r.id),...data});}};return fn(tx);}};
 return db;
}
test("secretary cannot change prices",async()=>{const db=fakeDb();await assert.rejects(savePrices(db,{role:"secretary"},{full:100}),/فقط/);});
test("administrator saves validated price settings",async()=>{const db=fakeDb();await savePrices(db,{role:"admin"},{full:"12000",half:"8000",meal:"1000",tut:"5000"});assert.equal(db.stores.get("settings").get("prices").full,12000);});
test("invalid negative price is rejected",async()=>{const db=fakeDb();await assert.rejects(savePrices(db,{role:"admin"},{full:-1}),/تحقق/);});
test("secretary may record payment and renew an expired nursery period",async()=>{const db=fakeDb({children:{kid1:{name:"طفل",start:"2026-11-01",end:"2026-12-01",plan:"full",meal:true}},settings:{prices:{full:10000,meal:1000}}});const result=await recordPayment(db,{role:"secretary",user:{uid:"sec1"}},"children","kid1",{full:10000,meal:1000},"2026-12-29");assert.equal(result.renewed,true);assert.equal(result.amount,11000);assert.equal(db.stores.get("children").get("kid1").start,"2026-12-29");assert.equal(db.stores.get("payments").get("kid1_2026-12-29").amount,11000);assert.equal(db.stores.get("periodHistory").get("kid1_2026-11-01").paid,false);assert.equal(result.receipt.name,"طفل");assert.equal(result.receipt.status,"مدفوع");assert.equal(result.receipt.amount,11000);});
test("duplicate current-period payment is rejected",async()=>{const db=fakeDb({children:{kid1:{name:"طفل",start:"2026-12-01",end:"2026-12-31",plan:"full"}},payments:{"kid1_2026-12-01":{amount:10000}}});await assert.rejects(recordPayment(db,{role:"secretary"},"children","kid1",{full:10000},"2026-12-29"),/مسجل/);});
test("only administrator may add and delete expenses",async()=>{const db=fakeDb({meta:{e1:{type:"expense",name:"كهرباء",date:"2026-12-01",amount:100}}});await assert.rejects(addExpense(db,{role:"secretary"},{name:"x",date:"2026-12-01",amount:1}),/فقط/);await assert.rejects(deleteExpense(db,{role:"secretary"},"e1"),/فقط/);await deleteExpense(db,{role:"admin"},"e1");assert.equal(db.stores.get("meta").has("e1"),false);});

test("paid expired period can be renewed without duplicating its old payment",async()=>{const db=fakeDb({children:{kid1:{name:"طفل",start:"2026-11-01",end:"2026-12-01",plan:"full"}},payments:{"kid1_2026-11-01":{amount:9000}}});const result=await recordPayment(db,{role:"secretary"},"children","kid1",{full:10000},"2026-12-29");assert.equal(result.renewed,true);assert.equal(db.stores.get("periodHistory").get("kid1_2026-11-01").paid,true);assert.equal(db.stores.get("payments").get("kid1_2026-12-29").amount,10000);});
test("tutoring renews after eight attended sessions",async()=>{const attendance={};for(let i=1;i<=8;i++){const day=String(i).padStart(2,"0");attendance["tut1_2026-12-"+day]={mode:"s",childId:"tut1",date:"2026-12-"+day,status:"p"};}const db=fakeDb({tutoring:{tut1:{name:"تلميذ",start:"2026-12-01",target:8}},attendance});const result=await recordPayment(db,{role:"secretary"},"tutoring","tut1",{tut:5000},"2026-12-29");assert.equal(result.renewed,true);assert.equal(db.stores.get("tutoring").get("tut1").start,"2026-12-29");});

test("transport fee is added only for children enrolled in transport",async()=>{const db=fakeDb({children:{kid1:{name:"طفل",start:"2026-12-01",end:"2026-12-31",plan:"full",transport:true}},attendance:{}});const result=await recordPayment(db,{role:"secretary"},"children","kid1",{full:10000,transport:1500},"2026-12-29");assert.equal(result.amount,11500);});

test("renewal refreshes an existing archive paid flag from the payment ledger",async()=>{
 const db=fakeDb({
  children:{kid1:{name:"طفل",start:"2026-11-01",end:"2026-12-01",plan:"full"}},
  payments:{"kid1_2026-11-01":{amount:10000}},
  periodHistory:{"kid1_2026-11-01":{childId:"kid1",start:"2026-11-01",paid:false,amount:10000}}
 });
 await recordPayment(db,{role:"secretary"},"children","kid1",{full:10000},"2026-12-29");
 assert.equal(db.stores.get("periodHistory").get("kid1_2026-11-01").paid,true);
});

test("finance exposes attendance recorded after subscription expiry for review",async()=>{
 const db=fakeDb({
  children:{kid1:{name:"طفل",start:"2026-11-01",end:"2026-12-01",g:"inf",plan:"full"}},
  attendance:{
   "kid1_2026-12-05":{childId:"kid1",date:"2026-12-05",mode:"k",group:"inf",status:"p",debtReviewRequired:true},
   "kid1_2026-11-20":{childId:"kid1",date:"2026-11-20",mode:"k",group:"inf",status:"p",debtReviewRequired:false},
   "t1_2026-12-05":{childId:"t1",date:"2026-12-05",mode:"s",status:"p"}
  }
 });
 const result=await loadFinance(db,{role:"admin"});
 assert.equal(result.debtReview.length,1);
 assert.equal(result.debtReview[0].childId,"kid1");
});
