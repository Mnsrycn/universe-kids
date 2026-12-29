import test from "node:test";
import assert from "node:assert/strict";
import { savePickupContact, togglePickupContact } from "../src/services/pickup.js";
test("pickup contact writes preserve legacy meta type and child link",async()=>{
  const writes=[];
  const db={collection(name){assert.equal(name,"meta");return {async add(data){writes.push(data);},doc(id){return {async update(data){writes.push({id,...data});}};}};}};
  await savePickupContact(db,"child-9",{name:"الجد",relation:"جد",phone:"0550000000",until:"",active:true,notes:""});
  assert.equal(writes[0].type,"pickupContact");
  assert.equal(writes[0].childId,"child-9");
  assert.equal(writes[0].active,true);
  await savePickupContact(db,"child-9",{name:"الجد",relation:"جد",active:false},"contact-1");
  assert.equal(writes[1].id,"contact-1");
  assert.equal(writes[1].childId,"child-9");
  await togglePickupContact(db,"contact-1",false);
  assert.deepEqual(writes[2],{id:"contact-1",active:true});
});
test("pickup contact requires a name and relation",async()=>{
  const db={collection(){return {async add(){throw new Error("should not write");}};}};
  await assert.rejects(savePickupContact(db,"child-9",{name:"",relation:""}),/مطلوبان/);
});
