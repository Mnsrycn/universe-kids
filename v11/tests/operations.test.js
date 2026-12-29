import test from "node:test";
import assert from "node:assert/strict";
import {loadOperations,saveOperation,archiveOperation,loadReports,loadMonthlyArchive} from "../src/services/operations.js";

function fakeDb(seed={}){
  const stores=new Map();
  for(const [name,rows] of Object.entries(seed)) stores.set(name,new Map(Object.entries(rows).map(([id,row])=>[id,{...row}])));
  const store=name=>{if(!stores.has(name))stores.set(name,new Map());return stores.get(name);};
  const snapshot=(name,id)=>{const value=store(name).get(id);return {exists:!!value,data:()=>value||{}};};
  function collection(name){
    return {
      doc(id){
        return {
          async get(){return snapshot(name,id);},
          async update(value){store(name).set(id,{...store(name).get(id),...value});},
          async set(value){store(name).set(id,{...value});}
        };
      },
      async get(){return {docs:[...store(name).entries()].map(([id,value])=>({id,data:()=>value}))};},
      async add(value){const id="new"+store(name).size;store(name).set(id,{...value});return {id};},
      where(field,op,value){
        return {async get(){const docs=[...store(name).entries()].filter(([,row])=>op!=="=="||row[field]===value).map(([id,row])=>({id,data:()=>row}));return {docs};}};
      }
    };
  }
  return {stores,collection};
}

test("only admin can access nursery operations",async()=>{
 const db=fakeDb();
 await assert.rejects(loadOperations(db,{role:"secretary"}),/فقط/);
 await assert.rejects(saveOperation(db,{role:"secretary"},"calendar",{name:"مناسبة"}),/فقط/);
});
test("admin can save and archive an operation without deleting its history",async()=>{
 const db=fakeDb();
 const id=await saveOperation(db,{role:"admin"},"calendar",{name:"بداية السنة",date:"2026-09-01",notes:"ملاحظة"});
 assert.equal(db.stores.get("meta").get(id).type,"nurseryExtra");
 await archiveOperation(db,{role:"admin"},id);
 assert.equal(db.stores.get("meta").get(id).archived,true);
});
test("invalid operation dates and negative stock values are rejected",async()=>{
 const db=fakeDb();
 await assert.rejects(saveOperation(db,{role:"admin"},"calendar",{name:"x",date:"bad"}),/التاريخ/);
 await assert.rejects(saveOperation(db,{role:"admin"},"stock",{name:"حليب",qty:-1,minimum:2}),/رقمية/);
});
test("reports aggregate monthly revenue expenses payroll and attendance",async()=>{
 const db=fakeDb({
  children:{c1:{name:"طفل"}},tutoring:{t1:{name:"طالب"}},
  attendance:{a1:{date:"2026-12-01",status:"p"},a2:{date:"2026-12-02",status:"a"}},
  payments:{p1:{at:"2026-12-03",amount:1000}},meta:{e1:{type:"expense",date:"2026-12-04",amount:300}},
  staffSalaryPayments:{s1:{paidAt:"2026-12-05",net:500}},staffAttendance:{sa1:{date:"2026-12-06",status:"p"},sa2:{date:"2026-12-07",status:"a"}},monthlyArchives:{dec:{period:"2026-12",status:"closed",recordCount:20}},staffAdvances:{adv1:{name:"مربية",date:"2026-12-08",amount:1000,settlements:[{date:"2026-12-10",amount:400}]}},debtLedger:{d1:{childId:"c1",childName:"طفل",amount:500,settled:200,remaining:300,status:"partial",createdAt:"2026-12-09T10:00:00Z",settlements:[{date:"2026-12-12",amount:200}]}}
 });
 const result=await loadReports(db,{role:"admin"},"2026-12");
 assert.equal(result.revenue,1000);assert.equal(result.expensesTotal,300);assert.equal(result.payrollTotal,500);
 assert.equal(result.present,1);assert.equal(result.absent,1);assert.equal(result.staffPresent,1);assert.equal(result.staffAbsent,1);assert.equal(result.staffAttendance,2);assert.equal(result.archives[0].recordCount,20);assert.equal(result.advanceTotal,1000);assert.equal(result.advanceRepaymentTotal,400);assert.equal(result.debtOutstanding,300);assert.equal(result.debtCollected,200);assert.equal(result.debtRepayments.length,1);
});

test("admin can edit an existing operation without changing its identity",async()=>{
 const db=fakeDb({meta:{op1:{type:"nurseryExtra",kind:"calendar",name:"موعد قديم",date:"2026-09-01"}}});
 await saveOperation(db,{role:"admin"},"calendar",{name:"موعد جديد",date:"2026-09-02"},"op1");
 assert.equal(db.stores.get("meta").size,1);
 assert.equal(db.stores.get("meta").get("op1").name,"موعد جديد");
});

test("admin can open a completed monthly archive snapshot",async()=>{
 const db={collection(name){assert.equal(name,"monthlyArchives");return {doc(month){return {async get(){return {exists:true,data:()=>({period:month,status:"closed",recordCount:1})};},collection(sub){assert.equal(sub,"records");return {async get(){return {docs:[{id:"children_k1",data:()=>({source:"children",originalId:"k1",data:{name:"طفل"}})}]};}};}};}};}};
 const archive=await loadMonthlyArchive(db,{role:"admin"},"2026-12");
 assert.equal(archive.records.length,1);assert.equal(archive.records[0].data.name,"طفل");
 await assert.rejects(loadMonthlyArchive(db,{role:"admin"},"2026-13"),/الشهر/);
 await assert.rejects(loadMonthlyArchive(db,{role:"secretary"},"2026-12"),/للمدير/);
});
