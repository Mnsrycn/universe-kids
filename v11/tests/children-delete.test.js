import test from "node:test";
import assert from "node:assert/strict";
import { deleteChild, updateChild } from "../src/services/children.js";
import { childrenRowsView } from "../src/views/children.js";
function fakeDb(seed={}){
 const stores=new Map(Object.entries(seed).map(([name,rows])=>[name,new Map(Object.entries(rows).map(([id,data])=>[id,{...data}]))]));
 const calls=[];
 const store=name=>{if(!stores.has(name))stores.set(name,new Map());return stores.get(name);};
 const db={stores,calls,collection(name){return {
  doc(id){return {async get(){const data=store(name).get(id);return {exists:!!data,data:()=>data||{}};},async delete(){calls.push({op:"delete",name,id});store(name).delete(id);},async update(data){calls.push({op:"update",name,id,data});store(name).set(id,{...store(name).get(id),...data});}};},
  where(field,op,value){return {async get(){const docs=[...store(name).entries()].filter(([,data])=>op==="=="&&data[field]===value).map(([id,data])=>({id,ref:{name,id},data:()=>data}));return {docs};}};}
 };},batch(){const ops=[];return {update(ref,data){ops.push(()=>{calls.push({op:"update",name:ref.name,id:ref.id,data});store(ref.name).set(ref.id,{...store(ref.name).get(ref.id),...data});});},async commit(){ops.forEach(fn=>fn());}};}};
 return db;
}
test("deleting a child revokes all active parent QR tokens before removing the child",async()=>{
 const db=fakeDb({children:{kid1:{name:"طفل"}},parentAccessTokens:{
  active1:{childId:"kid1",revoked:false},active2:{childId:"kid1",revoked:false},old:{childId:"kid1",revoked:true},other:{childId:"kid2",revoked:false}
 }});
 await deleteChild(db,{role:"admin",user:{uid:"admin1"}},"kid1");
 assert.equal(db.stores.get("children").has("kid1"),false);
 assert.equal(db.stores.get("parentAccessTokens").get("active1").revoked,true);
 assert.equal(db.stores.get("parentAccessTokens").get("active2").revoked,true);
 assert.equal(db.stores.get("parentAccessTokens").get("active1").revokedBy,"admin1");
 assert.equal(db.stores.get("parentAccessTokens").get("old").revoked,true);
 assert.equal(db.stores.get("parentAccessTokens").get("other").revoked,false);
 assert.ok(db.calls.findIndex(x=>x.name==="parentAccessTokens"&&x.op==="update")<db.calls.findIndex(x=>x.name==="children"&&x.op==="delete"));
});
test("secretary can delete a child and revoke its QR tokens",async()=>{
 const db=fakeDb({children:{kid2:{}},parentAccessTokens:{token:{childId:"kid2",revoked:false}}});
 await deleteChild(db,{role:"secretary",user:{uid:"sec"}},"kid2");
 assert.equal(db.stores.get("parentAccessTokens").get("token").revoked,true);
 assert.equal(db.stores.get("children").has("kid2"),false);
});
test("teacher roles cannot delete child records",async()=>{
 const db=fakeDb({children:{kid3:{}}});
 await assert.rejects(deleteChild(db,{role:"infant"},"kid3"),/ليس لديك صلاحية/);
 assert.equal(db.calls.length,0);
});
test("secretary can update a child's details without changing subscription dates",async()=>{
 const calls=[];
 const db={collection(name){return {doc(id){return {async get(){return {exists:true,data:()=>({name:"قديم",g:"tam",start:"2026-12-01",end:"2026-12-31"})};},async update(data){calls.push({name,id,data});}};},where(){return {async get(){return {docs:[]};}};}};}};
 await updateChild(db,{role:"secretary"},"kid1",{name:"جديد",group:"tam",phone:"0550",plan:"half",meal:"on",target:"24"});
 assert.equal(calls[0].data.name,"جديد");assert.equal(calls[0].data.plan,"half");assert.equal("start" in calls[0].data,false);assert.equal("end" in calls[0].data,false);
});
test("teacher cannot update child details",async()=>{
 const db={collection(){throw new Error("should not access db");}};
 await assert.rejects(updateChild(db,{role:"infant"},"kid1",{name:"x",group:"inf"}),/صلاحية/);
});
test("child photo updates accept compressed image data",async()=>{
 const photo="data:image/jpeg;base64,"+"a".repeat(100),calls=[];
 const db={collection(name){return {doc(id){return {async get(){return {exists:true,data:()=>({name:"طفل",g:"tam",start:"2026-12-01",end:"2026-12-31"})};},async update(data){calls.push(data);}};},where(){return {async get(){return {docs:[]};}};}};}};
 await updateChild(db,{role:"secretary"},"kid1",{name:"طفل",group:"tam",photo});
 assert.equal(calls[0].photo,photo);
});
test("secretary sees the electronic child profile action",()=>{
 const html=childrenRowsView([{id:"kid1",name:"طفل",g:"tam"}],true,true);
 assert.match(html,/data-profile="kid1"/);
});
test("teacher does not see the electronic child profile action",()=>{
 const html=childrenRowsView([{id:"kid1",name:"طفل",g:"tam"}],false,false);
 assert.doesNotMatch(html,/data-profile=/);
});
