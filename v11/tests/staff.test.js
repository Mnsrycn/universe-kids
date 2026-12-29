import test from "node:test";
import assert from "node:assert/strict";
import {loadStaff,saveStaffMember,recordStaffAttendance,savePayrollSettings,recordSalaryPayment,addStaffAdvance,settleStaffAdvance,addStaffLeave} from "../src/services/staff.js";
function fakeDb(seed={}){
 const stores=new Map(Object.entries(seed).map(([k,v])=>[k,new Map(Object.entries(v).map(([id,d])=>[id,{...d}]))]));
 const store=n=>{if(!stores.has(n))stores.set(n,new Map());return stores.get(n);};
 const snap=r=>{const d=store(r.name).get(r.id);return {exists:!!d,data:()=>d||{}};};
 const ref=(name,id)=>({name,id});
 const db={stores,collection(name){return {doc(id){const r=ref(name,id);return {...r,async get(){return snap(r);},async set(d,o){store(name).set(id,o?.merge?{...(store(name).get(id)||{}),...d}:{...d});},async update(d){store(name).set(id,{...store(name).get(id),...d});}};},async get(){return {docs:[...store(name).entries()].map(([id,d])=>({id,data:()=>d}))};},async add(d){const id="new"+store(name).size;store(name).set(id,{...d});return {id};},where(field,op,value){return {async get(){const docs=[...store(name).entries()].filter(([,d])=>op==="=="?d[field]===value:true).map(([id,d])=>({id,data:()=>d}));return {docs};}};}};},async runTransaction(fn){const tx={async get(r){return snap(r);},set(r,d){store(r.name).set(r.id,{...d});},update(r,d){store(r.name).set(r.id,{...store(r.name).get(r.id),...d});}};return fn(tx);}};
 return db;
}
const staff={s1:{type:"staffMember",name:"مربية",role:"مربية",active:true}};
test("secretary can record employee attendance but cannot edit staff profile",async()=>{const db=fakeDb({meta:staff});await recordStaffAttendance(db,{role:"secretary",user:{uid:"sec"}},"s1","2026-12-28","a");assert.equal(db.stores.get("staffAttendance").get("s1_2026-12-28").status,"a");await assert.rejects(saveStaffMember(db,{role:"secretary"},{name:"x",role:"y"}),/فقط/);});
test("future or invalid staff attendance is rejected",async()=>{const db=fakeDb({meta:staff});await assert.rejects(recordStaffAttendance(db,{role:"admin"},"s1","2099-01-01","p"),/غير صحيحة/);});
test("admin can create staff profile and save payroll configuration",async()=>{const db=fakeDb();const id=await saveStaffMember(db,{role:"admin"},{name:"مربية",role:"مربية"});await savePayrollSettings(db,{role:"admin"},id,{amount:"30000",periodDays:"30",deductionPerAbsence:"1000",startDate:"2026-11-01"});assert.equal(db.stores.get("staffPayrollSettings").get(id).amount,30000);});
test("salary payment applies configured absence deductions and cannot be duplicated",async()=>{const db=fakeDb({meta:staff,staffPayrollSettings:{s1:{staffId:"s1",amount:30000,periodDays:30,deductionPerAbsence:1000,startDate:"2026-11-01"}},staffAttendance:{"s1_2026-11-05":{staffId:"s1",date:"2026-11-05",status:"a"},"s1_2026-11-06":{staffId:"s1",date:"2026-11-06",status:"a"}}});const result=await recordSalaryPayment(db,{role:"admin",user:{uid:"adm"}},"s1","2026-11-30");assert.equal(result.absences,2);assert.equal(result.net,28000);await assert.rejects(recordSalaryPayment(db,{role:"admin"},"s1","2026-11-30"),/صرف/);});
test("salary payment is blocked before period end",async()=>{const db=fakeDb({meta:staff,staffPayrollSettings:{s1:{amount:30000,periodDays:30,deductionPerAbsence:0,startDate:"2026-11-01"}}});await assert.rejects(recordSalaryPayment(db,{role:"admin"},"s1","2026-11-20"),/لم تنتهِ/);});
test("advances support partial settlement and prevent overpayment",async()=>{const db=fakeDb({meta:staff});const id=await addStaffAdvance(db,{role:"admin"},"s1",{amount:5000,date:"2026-11-01"});await settleStaffAdvance(db,{role:"admin"},id,2000);assert.equal(db.stores.get("staffAdvances").get(id).repaid,2000);await assert.rejects(settleStaffAdvance(db,{role:"admin"},id,4000),/أكبر/);});
test("admin can record leave and secretary cannot",async()=>{const db=fakeDb({meta:staff});await addStaffLeave(db,{role:"admin"},"s1",{start:"2026-12-01",end:"2026-12-03",reason:"راحة"});assert.equal(db.stores.get("staffLeaves").size,1);await assert.rejects(addStaffLeave(db,{role:"secretary"},"s1",{start:"2026-12-01",end:"2026-12-03"}),/فقط/);});
test("loadStaff limits secretary data to staff and attendance",async()=>{const db=fakeDb({meta:staff,staffAttendance:{a:{staffId:"s1",date:"2026-12-28",status:"p"}},staffPayrollSettings:{s1:{amount:30000}},staffAdvances:{a:{amount:1}}});const data=await loadStaff(db,{role:"secretary"},"2026-12-28");assert.equal(data.staff.length,1);assert.equal(data.payroll.length,0);assert.equal(data.advances.length,0);});

test("admin can edit an existing staff member without changing document identity",async()=>{
 const db=fakeDb({meta:{s1:{type:"staffMember",name:"اسم قديم",role:"مربية",active:true}}});
 await saveStaffMember(db,{role:"admin"},{name:"اسم جديد",role:"مساعدة",active:true},"s1");
 assert.equal(db.stores.get("meta").size,1);
 assert.equal(db.stores.get("meta").get("s1").name,"اسم جديد");
 assert.equal(db.stores.get("meta").get("s1").type,"staffMember");
});

test("payroll pays the oldest unpaid 30-day period instead of skipping arrears",async()=>{
 const db=fakeDb({meta:staff,staffPayrollSettings:{s1:{staffId:"s1",amount:30000,periodDays:30,deductionPerAbsence:0,startDate:"2026-11-01"}}});
 const first=await recordSalaryPayment(db,{role:"admin"},"s1","2026-12-29");
 assert.equal(first.period.start,"2026-11-01");
 assert.equal(first.period.end,"2026-11-30");
 assert.equal(db.stores.get("staffPayrollSettings").get("s1").lastPaidAt,"2026-11-30");
 await assert.rejects(recordSalaryPayment(db,{role:"admin"},"s1","2026-12-29"),/لم تنتهِ/);
});
