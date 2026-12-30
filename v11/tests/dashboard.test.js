import test from "node:test";
import assert from "node:assert/strict";
import { loadDashboard } from "../src/services/dashboard.js";
import { permissions } from "../src/core/session.js";
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
function mockDb(){
 const rows={children:[{end:"2020-01-01"},{end:"2099-12-31"},{start:"2020-01-01"},{}],tutoring:[{},{}],attendance:[{date:today(),status:"p"},{date:today(),status:"p"},{date:today(),status:"a"}],staffAttendance:[{date:today(),status:"p"},{date:today(),status:"a"}],payments:[{at:today(),amount:1200},{at:"2020-01-01",amount:500}],periodHistory:[{paid:false,amount:700},{paid:true,amount:200}],meta:[{type:"expense",date:today(),amount:300}],staffSalaryPayments:[{paidAt:today(),net:200}]};
 const query=(name,filters=[])=>({
  where(field,operator,value){return query(name,[...filters,[field,operator,value]]);},
  async get(){const docs=rows[name].filter(row=>filters.every(([field,op,value])=>op==="=="?row[field]===value:true)).map(data=>({data:()=>data}));return {size:docs.length,docs};}
 });
 return {collection:name=>query(name)};
}
test("role matrix keeps staff inside assigned work areas",()=>{
 assert.deepEqual(permissions.infant,["dashboard","children","attendance"]);
 assert.deepEqual(permissions.preschool,["dashboard","children","attendance"]);
 assert.deepEqual(permissions.preparatory,["dashboard","children","attendance"]);
 assert.deepEqual(permissions.tutoring,["dashboard","attendance","tutoring"]);
 assert.ok(permissions.admin.includes("reports"));
});
test("admin dashboard returns actual counts from scoped reads",async()=>{
 const result=await loadDashboard(mockDb(),{role:"admin"});
 assert.equal(result.children,4);assert.equal(result.tutoring,2);
 assert.equal(result.present,2);assert.equal(result.absent,1);assert.equal(result.expired,2);assert.equal(result.staffPresent,1);assert.equal(result.staffAbsent,1);assert.equal(result.revenue,1200);assert.equal(result.expenses,300);assert.equal(result.payroll,200);assert.equal(result.net,700);assert.equal(result.debt,700);assert.equal(result.months.length,12);const current=result.months[result.months.length-1];assert.equal(current.in,1200);assert.equal(current.out,500);
});
test("tutoring teacher reads tutoring and tutoring attendance only",async()=>{
 const calls=[];
 const db={collection(name){calls.push(name);return {where(){return this;},async get(){return {size:1,docs:[{data:()=>({status:"p",date:today()})}]};}};}};
 const result=await loadDashboard(db,{role:"tutoring"});
 assert.deepEqual(calls,["tutoring","attendance"]);assert.equal(result.present,1);assert.equal(result.children,null);
});
