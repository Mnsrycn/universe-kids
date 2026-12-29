import test from "node:test";
import assert from "node:assert/strict";
import { loadDashboard } from "../src/services/dashboard.js";
import { permissions } from "../src/core/session.js";

function mockDb() {
  const rows = {
    children: [{ end:"2026-01-01" }, { end:"2099-12-31" }, {}],
    tutoring: [{},{}],
    attendance: [{ status:"p" }, { status:"p" }, { status:"a" }]
  };
  const query = (name, filters=[]) => ({
    where(field, operator, value) { return query(name,[...filters,[field,operator,value]]); },
    async get() {
      const result = rows[name].filter(row => filters.every(([field,operator,value]) =>
        operator === "==" ? row[field] === value : true));
      return { size:result.length, docs:result.map(data => ({ data:() => data })) };
    }
  });
  return { collection: name => query(name) };
}

test("role matrix keeps each staff account within its assigned work area", () => {
  assert.deepEqual(permissions.infant,["attendance"]);
  assert.deepEqual(permissions.preschool,["attendance"]);
  assert.deepEqual(permissions.preparatory,["attendance"]);
  assert.deepEqual(permissions.tutoring,["tutoring"]);
  assert.ok(permissions.admin.includes("reports"));
});

test("admin dashboard counts children, tutoring and attendance", async () => {
  const result = await loadDashboard(mockDb(),{role:"admin"});
  assert.equal(result.children,3);
  assert.equal(result.tutoring,2);
  assert.equal(result.present,2);
  assert.equal(result.absent,1);
  assert.equal(typeof result.date,"string");
});

test("tutoring teacher dashboard does not request nursery collections", async () => {
  const calls=[];
  const db={collection(name){calls.push(name);return {where(){return this;},async get(){return {size:1,docs:[{data:()=>({status:"p"})}]};}};}};
  const result=await loadDashboard(db,{role:"tutoring"});
  assert.deepEqual(calls,["tutoring","attendance"]);
  assert.equal(result.present,1);
  assert.equal(result.children,null);
});
