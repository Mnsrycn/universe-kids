import test from "node:test";
import assert from "node:assert/strict";
import { loadTutoring, createTutoring } from "../src/services/tutoring.js";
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
