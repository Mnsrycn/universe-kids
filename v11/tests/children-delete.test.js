import test from "node:test";
import assert from "node:assert/strict";
import { deleteChild, updateChild } from "../src/services/children.js";
function fakeDb(){const calls=[];return {calls,collection(name){return {doc(id){return {async delete(){calls.push({name,id});}};}};}};}
test("admin can delete a child record",async()=>{const db=fakeDb();await deleteChild(db,{role:"admin"},"kid1");assert.deepEqual(db.calls,[{name:"children",id:"kid1"}]);});
test("secretary can delete a child record",async()=>{const db=fakeDb();await deleteChild(db,{role:"secretary"},"kid2");assert.deepEqual(db.calls,[{name:"children",id:"kid2"}]);});
test("teacher roles cannot delete child records",async()=>{const db=fakeDb();await assert.rejects(deleteChild(db,{role:"infant"},"kid3"),/ليس لديك صلاحية/);assert.equal(db.calls.length,0);});

test("secretary can update a child's details without changing subscription dates",async()=>{const calls=[];const db={collection(name){return {doc(id){return {async get(){return {exists:true,data:()=>({name:"قديم",g:"tam",start:"2026-12-01",end:"2026-12-31"})};},async update(data){calls.push({name,id,data});}};},where(){return {async get(){return {docs:[]};}};}};}};await updateChild(db,{role:"secretary"},"kid1",{name:"جديد",group:"tam",phone:"0550",plan:"half",meal:"on",target:"24"});assert.equal(calls[0].data.name,"جديد");assert.equal(calls[0].data.plan,"half");assert.equal("start" in calls[0].data,false);assert.equal("end" in calls[0].data,false);});
test("teacher cannot update child details",async()=>{const db={collection(){throw new Error("should not access db");}};await assert.rejects(updateChild(db,{role:"infant"},"kid1",{name:"x",group:"inf"}),/صلاحية/);});

test("child photo updates accept compressed image data",async()=>{
 const photo="data:image/jpeg;base64,"+"a".repeat(100);
 const calls=[];
 const db={collection(name){return {doc(id){return {async get(){return {exists:true,data:()=>({name:"طفل",g:"tam",start:"2026-12-01",end:"2026-12-31"})};},async update(data){calls.push(data);}};},where(){return {async get(){return {docs:[]};}};}};}};
 await updateChild(db,{role:"secretary"},"kid1",{name:"طفل",group:"tam",photo});
 assert.equal(calls[0].photo,photo);
});
