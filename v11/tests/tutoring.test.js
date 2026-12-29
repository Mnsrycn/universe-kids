import test from "node:test";
import assert from "node:assert/strict";
import { loadTutoring, loadTutoringHistory, createTutoring } from "../src/services/tutoring.js";
test("tutoring roster counts only attended sessions since current cycle start",async()=>{
  const students=[{id:"t1",data:()=>({name:"تلميذ",subject:"رياضيات",year:"2026/2027",start:"2026-12-10",target:8})}];
  const attendance=[
    {id:"t1_2026-12-01",data:()=>({childId:"t1",date:"2026-12-01",status:"p",mode:"s"})},
    {id:"t1_2026-12-11",data:()=>({childId:"t1",date:"2026-12-11",status:"p",mode:"s"})},
    {id:"t1_2026-12-12",data:()=>({childId:"t1",date:"2026-12-12",status:"a",mode:"s"})}
  ];
  const db={collection(name){if(name==="tutoring")return {async get(){return {docs:students};}};return {where(){return this;},async get(){return {docs:attendance};}};}};
  const rows=await loadTutoring(db);
  assert.equal(rows[0].sessions,1);
  assert.equal(rows[0].target,8);
});
test("tutoring registration stores legacy-compatible fields and target",async()=>{
  let saved=null;
  const db={collection(name){assert.equal(name,"tutoring");return {async get(){return {docs:[]};},async add(data){saved=data;return {id:"new-tutoring"};}};}};
  const id=await createTutoring(db,{name:"طالب",subject:"رياضيات",year:"2026/2027",start:"2026-01-01",target:8,phone:"0550000000"});
  assert.equal(id,"new-tutoring");
  assert.equal(saved.name,"طالب");assert.equal(saved.target,8);assert.equal(saved.num,1);
});

test("managers can view archived tutoring cycles while teachers cannot query finance history",async()=>{
 let calls=0;
 const db={collection(name){assert.equal(name,"periodHistory");return {where(field,op,value){assert.equal(field,"kind");assert.equal(value,"tutoring");return {async get(){calls++;return {docs:[{id:"t1_2026-10-01",data:()=>({kind:"tutoring",childId:"t1",name:"تلميذ",start:"2026-10-01",end:"2026-10-31",present:8,target:8,paid:true})}]};}};}};}};
 const rows=await loadTutoringHistory(db,{role:"admin"});
 assert.equal(rows.length,1);assert.equal(rows[0].paid,true);
 assert.deepEqual(await loadTutoringHistory(db,{role:"tutoring"}),[]);
 assert.equal(calls,1);
});
