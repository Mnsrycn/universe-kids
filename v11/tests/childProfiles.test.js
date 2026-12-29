import test from "node:test";
import assert from "node:assert/strict";
import { loadChildProfile, saveChildProfile } from "../src/services/childProfiles.js";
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
