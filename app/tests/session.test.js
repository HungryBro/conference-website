// Checks the 30-day login sessions in backend/Code.gs with fake Apps Script services.
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "../../backend/Code.gs"), "utf8");
const store = {}, cache = {};
let uuid = 0;
const g = {
  PropertiesService: { getScriptProperties: () => ({
    getProperties: () => ({ ...store }), getProperty: (k) => store[k] ?? null,
    setProperty: (k, v) => { store[k] = v; }, deleteProperty: (k) => { delete store[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: (k) => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
  Utilities: { getUuid: () => "u" + ++uuid },
};
const f = new Function(...Object.keys(g), src + "\nreturn { newSession_, getSession_, dropSession_ };")(...Object.values(g));

const t = f.newSession_("sess_", "a@x.org");
assert.strictEqual(f.getSession_("sess_" + t), "a@x.org");
delete cache["sess_" + t];                                   // cache expired, e.g. next day
assert.strictEqual(f.getSession_("sess_" + t), "a@x.org");   // still logged in from properties
store["sess_" + t] = JSON.stringify({ e: "a@x.org", x: Date.now() - 1 }); delete cache["sess_" + t];
assert.strictEqual(f.getSession_("sess_" + t), null);        // past 30 days
assert.ok(!("sess_" + t in store));
const r = f.newSession_("rsess_", "b@x.org");
f.dropSession_("rsess_" + r);                                // logout
assert.strictEqual(f.getSession_("rsess_" + r), null);
console.log("sessions: OK");
