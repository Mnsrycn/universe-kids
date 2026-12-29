import test from "node:test";
import assert from "node:assert/strict";
import { markAttendance } from "../src/services/attendance.js";

function fakeDb(initial=[]){
  const docs=initial.map(row=>({id:row.id,data:()=>row.data}));
  const writes=[];
  const db={writes,collection(name){
    return {where(field,op,value){
      const selected=docs.filter(doc=>op==="=="&&doc.data()[field]===value);
      return {where(){return this;},async get(){return {docs:selected,size:selected.length};}};
    },async get(){return {docs,size:docs.length};},
    doc(id){return {async set(data){writes.push({name,id,data});}};}};
  }};
  return db;
}
test("nursery attendance is accepted after subscription expiry and flagged for debt review",async()=>{
  const db=fakeDb();
  await markAttendance(db,{role:"admin"},{id:"kid1",g:"tam",start:"2026-01-01"},"p","2026-02-01","k","2026-12-29");
  assert.equal(db.writes.length,1);
  assert.equal(db.writes[0].data.status,"p");
  assert.equal(db.writes[0].data.subscriptionExpired,true);
  assert.equal(db.writes[0].data.debtReviewRequired,true);
});
test("nursery attendance allows a date on the rolling period end without debt flag",async()=>{
  const db=fakeDb();
  await markAttendance(db,{role:"admin"},{id:"kid1",g:"tam",start:"2026-01-01"},"p","2026-01-31","k","2026-12-29");
  assert.equal(db.writes.length,1);
  assert.equal(db.writes[0].data.mode,"k");
  assert.equal(db.writes[0].data.group,"tam");
  assert.equal(db.writes[0].data.debtReviewRequired,false);
});
test("nursery attendance still rejects dates before enrollment",async()=>{
  const db=fakeDb();
  await assert.rejects(markAttendance(db,{role:"admin"},{id:"kid1",g:"tam",start:"2026-01-01"},"p","2025-12-31","k","2026-12-29"),/التاريخ يسبق بداية الاشتراك/);
  assert.equal(db.writes.length,0);
});
test("tutoring attendance blocks a ninth present session",async()=>{
  const days=[1,2,3,6,7,8,9,10];
  const initial=days.map(day=>({id:"tut1_2026-12-"+String(day).padStart(2,"0"),data:{childId:"tut1",date:"2026-12-"+String(day).padStart(2,"0"),status:"p",mode:"s"}}));
  const db=fakeDb(initial);
  await assert.rejects(markAttendance(db,{role:"tutoring"},{id:"tut1",start:"2026-12-01",target:8},"p","2026-12-05","s","2026-12-29"),/اكتملت الحصص/);
  assert.equal(db.writes.length,0);
});
