import test from "node:test";
import assert from "node:assert/strict";
import { loadChildProfile, loadChildProfileHistory, saveChildProfile } from "../src/services/childProfiles.js";
test("child profile reuses the legacy meta document path and field names",async()=>{
  let stored=null;
  const db={collection(name){assert.equal(name,"meta");return {doc(id){assert.equal(id,"childProfile_child-7");return {async get(){return {exists:!!stored,data:()=>stored};},async set(data,options){assert.deepEqual(options,{merge:true});stored={...(stored||{}),...data};}};}};}};
  assert.deepEqual(await loadChildProfile(db,"child-7"),{});
  await saveChildProfile(db,"child-7",{dob:"2021-04-02",parent1:"ولي الأمر",allergies:"",notes:"متابعة"});
  const loaded=await loadChildProfile(db,"child-7");
  assert.equal(loaded.type,"childProfile");
  assert.equal(loaded.childId,"child-7");
  assert.equal(loaded.dob,"2021-04-02");
  assert.equal(loaded.parent1,"ولي الأمر");
  assert.equal(loaded.notes,"متابعة");
  assert.equal(loaded.allergies,"");
});

test("saving an existing child profile preserves the previous version",async()=>{
 const rows=new Map([["childProfile_kid-8",{type:"childProfile",childId:"kid-8",notes:"نسخة قديمة"}]]);
 let serial=0;
 const db={collection(name){
  assert.equal(name,"meta");
  return {
   doc(id){return {async get(){const value=rows.get(id);return {exists:!!value,data:()=>value||{}};},async set(value,options){rows.set(id,{...(rows.get(id)||{}),...value});}};},
   async add(value){const id="history-"+(++serial);rows.set(id,value);return {id};},
   where(field,op,value){return {where(field2,op2,value2){return {async get(){return {docs:[...rows.entries()].filter(([,row])=>row[field]===value&&row[field2]===value2).map(([id,row])=>({id,data:()=>row}))};}};}};}
  };
 }};
 await saveChildProfile(db,"kid-8",{notes:"نسخة جديدة"},{user:{email:"admin@example.test"}});
 const history=await loadChildProfileHistory(db,"kid-8");
 assert.equal(history.length,1);
 assert.equal(history[0].snapshot.notes,"نسخة قديمة");
 assert.equal(history[0].changedBy,"admin@example.test");
 assert.equal(rows.get("childProfile_kid-8").notes,"نسخة جديدة");
});
