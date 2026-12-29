import test from "node:test";
import assert from "node:assert/strict";
import { recordPickupHandover, loadPickupLogs } from "../src/services/pickup.js";

function fakeDb() {
  const rows = new Map([
    ["contact-1", { type:"pickupContact", childId:"kid-1", name:"الأب", relation:"والد", active:true }]
  ]);
  let serial = 0;
  const db = {
    rows,
    collection(name) {
      assert.equal(name, "meta");
      return {
        doc(id) {
          const ref = { id: id || "generated-" + (++serial) };
          return {
            ...ref,
            async get() {
              const value = rows.get(ref.id);
              return { exists: !!value, data: () => value || {} };
            },
            async update(value) {
              rows.set(ref.id, { ...(rows.get(ref.id) || {}), ...value });
            }
          };
        },
        where(field, operator, value) {
          return {
            where(field2, operator2, value2) {
              return {
                async get() {
                  const docs = [...rows.entries()]
                    .filter(([, row]) => row[field] === value && row[field2] === value2)
                    .map(([id, row]) => ({ id, data: () => row }));
                  return { docs };
                }
              };
            }
          };
        }
      };
    },
    async runTransaction(callback) {
      const tx = {
        async get(ref) {
          const value = rows.get(ref.id);
          return { exists: !!value, data: () => value || {} };
        },
        set(ref, value) {
          rows.set(ref.id, { ...value });
        }
      };
      return callback(tx);
    }
  };
  return db;
}

function localDateTime() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset() - 1);
  return date.toISOString().slice(0, 16);
}

test("verified pickup handover creates a child-linked log", async () => {
  const db = fakeDb();
  await recordPickupHandover(db, { role:"admin", user:{ email:"admin@example.test" } }, "kid-1", "contact-1", localDateTime(), "تم التحقق");
  const row = [...db.rows.values()].find(value => value.type === "pickupLog");
  assert.equal(row.childId, "kid-1");
  assert.equal(row.person, "الأب");
  assert.equal(row.verified, true);
  const logs = await loadPickupLogs(db, { role:"admin" }, "kid-1");
  assert.equal(logs.length, 1);
});

test("pickup handover rejects a contact assigned to another child", async () => {
  const db = fakeDb();
  await assert.rejects(
    recordPickupHandover(db, { role:"admin" }, "kid-2", "contact-1", localDateTime()),
    /غير ساري/
  );
});

test("secretary cannot create pickup handover logs", async () => {
  const db = fakeDb();
  await assert.rejects(
    recordPickupHandover(db, { role:"secretary" }, "kid-1", "contact-1", localDateTime()),
    /المدير فقط/
  );
});
