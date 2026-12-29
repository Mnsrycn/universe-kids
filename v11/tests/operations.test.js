import test from "node:test";
import assert from "node:assert/strict";
import {loadOperations,saveOperation,archiveOperation,loadReports} from "../src/services/operations.js";
function fakeDb(seed={}){
 const stores=new Map(Object.entries(seed).map(([k,v])=>[k,new Map(Object.entries(v).map(([id,d])=>[id,{...d}]))]));
 const store=n=>{if(!stores.has(n))stores.set(n,new Map());return stores.get(n);};
 const ref=(name,id)=>({name,id});
 const snap=r=>{const d=store(r.name).get(r.id);return {exists:!!d,data:()=>d||{}};};
 return {stores,collection(name){return {doc(id){const r=ref(name,id);return {...r,async get(){return snap(r);},async update(d){store(name).set(id,{...store(name).get(id),...d});},async set(d){store(name).set(id,{...d});}};},async get(){return {docs:[...store(name).entries()].map(([id,d])=>({id,data:()=>d}))};},async add(d){const id="new"+store(name).size;store(name).set(id,{...d});return {id};},where(field,op,value){return {async get(){return {docs:[...store(name).entries()].filter(([,d])=>op==="=="?d[field]===value:true).map(([id,d])=>({id,data:()=>d}))};}};}};};
}
test("only admin can access nursery operations",async()=>{const db=fakeDb();await assert.rejects(loadOperations(db,{role:"secretary"}),/المدير/);await assert.rejects(saveOperation(db,{role:"secretary"},"calendar",{name:"مناسبة"}),/المدير/);});
test("admin can save and archive an operation without deleting its history",async()=>{const db=fakeDb();const id=await saveOperation(db,{role:"admin"},"calendar",{name:"بداية السنة",date:"2026-09-01",notes:"ملاحظة"});assert.equal(db.stores.get("meta").get(id).type,"nurseryExtra");await archiveOperation(db,{role:"admin"},id);assert.equal(db.stores.get("meta").get(id).archived,true);});
test("invalid operation dates and negative stock values are rejected",async()=>{const db=fakeDb();await assert.rejects(saveOperation(db,{role:"admin"},"calendar",{name:"x",date:"bad"}),/التاريخ/);await assert.rejects(saveOperation(db,{role:"admin"},"stock",{name:"حليب",qty:-1,minimum:2}),/رقمية/);});
test("reports aggregate monthly revenue expenses payroll and attendance",async()=>{const db=fakeDb({children:{c1:{name:"طفل"}},tutoring:{t1:{name:"طالب"}},attendance:{a1:{date:"2026-12-01",status:"p"},a2:{date:"2026-12-02",status:"a"}},payments:{p1:{at:"2026-12-03",amount:1000}},meta:{e1:{type:"expense",date:"2026-12-04",amount:300}},staffSalaryPayments:{s1:{paidAt:"2026-12-05",net:500}}});const r=await loadReports(db,{role:"admin"},"2026-12");assert.equal(r.revenue,1000);assert.equal(r.expensesTotal,300);assert.equal(r.payrollTotal,500);assert.equal(r.present,1);assert.equal(r.absent,1);});
