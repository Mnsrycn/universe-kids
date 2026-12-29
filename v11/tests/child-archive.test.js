import test from "node:test";
import assert from "node:assert/strict";
import { archiveInactiveChildren, restoreArchivedChild } from "../src/services/children.js";

function dbFixture(children,attendance){
 const store=new Map(Object.entries(children).map(([id,row])=>[id,{...row}]));
 const attendanceRows=attendance.map((row,i)=>({id:"a"+i,data:()=>row}));
 return {
  store,
  collection(name){
   if(name==="children")return {
    async get(){return {docs:[...store.entries()].map(([id,row])=>({id,data:()=>row}))};},
    doc(id){return {async update(patch){store.set(id,{...store.get(id),...patch});},async get(){const row=store.get(id);return {exists:!!row,data:()=>row||{}};}};}
   };
   if(name==="attendance")return {where(field,op,value){return {async get(){return {docs:attendanceRows.filter(d=>d.data()[field]===value)};}};}};
   throw new Error("Unexpected collection "+name);
  }
 };
}

test("admin soft-archives children with no presence for 60 days but keeps recent enrolments and active attendees",async()=>{
 const db=dbFixture({
  old:{name:"قديم",start:"2026-08-01"},
  new:{name:"حديث",start:"2026-11-01"},
  present:{name:"منتظم",start:"2026-08-01"},
  already:{name:"مؤرشف",start:"2026-08-01",archived:true}
 },[
  {childId:"present",mode:"k",status:"p",date:"2026-11-20"},
  {childId:"old",mode:"k",status:"a",date:"2026-12-20"}
 ]);
 const result=await archiveInactiveChildren(db,{role:"admin"},"2026-12-29");
 assert.equal(result.archived,1);
 assert.equal(db.store.get("old").archived,true);
 assert.equal(db.store.get("old").archiveReason,"no-presence-60-days");
 assert.equal(db.store.get("new").archived,undefined);
 assert.equal(db.store.get("present").archived,undefined);
 assert.equal(db.store.get("already").archived,true);
});

test("non-admin cannot trigger automatic child archival",async()=>{
 const db={collection(){throw new Error("must not query");}};
 const result=await archiveInactiveChildren(db,{role:"secretary"},"2026-12-29");
 assert.deepEqual(result,{archived:0,ids:[]});
});

test("administrator and secretary can restore an archived child",async()=>{
 const db=dbFixture({kid:{name:"طفل",archived:true}},[]);
 await assert.rejects(restoreArchivedChild(db,{role:"infant"},"kid"),/متاحة/);
 await restoreArchivedChild(db,{role:"secretary",user:{uid:"sec"}},"kid");
 assert.equal(db.store.get("kid").archived,false);
 assert.equal(db.store.get("kid").restoredBy,"sec");
});
