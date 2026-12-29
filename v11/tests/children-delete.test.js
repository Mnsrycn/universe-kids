import test from "node:test";
import assert from "node:assert/strict";
import { deleteChild } from "../src/services/children.js";
function fakeDb(){const calls=[];return {calls,collection(name){return {doc(id){return {async delete(){calls.push({name,id});}};}};}};}
test("admin can delete a child record",async()=>{const db=fakeDb();await deleteChild(db,{role:"admin"},"kid1");assert.deepEqual(db.calls,[{name:"children",id:"kid1"}]);});
test("secretary can delete a child record",async()=>{const db=fakeDb();await deleteChild(db,{role:"secretary"},"kid2");assert.deepEqual(db.calls,[{name:"children",id:"kid2"}]);});
test("teacher roles cannot delete child records",async()=>{const db=fakeDb();await assert.rejects(deleteChild(db,{role:"infant"},"kid3"),/ليس لديك صلاحية/);assert.equal(db.calls.length,0);});
