// Run: node app/tests/paper-report-csv.test.js
const assert = require("node:assert");
const { toCsv } = require("../src/js/paper-report.js");

assert.strictEqual(toCsv([["รหัส", 'a "b", c'], ["AI-001", "line1\nline2"]]),
  '﻿"รหัส","a ""b"", c"\r\n"AI-001","line1\nline2"\r\n');
for (const bad of ["=1+1", "+1", "-1", "@x", "\t=1", "\r=1"])
  assert.strictEqual(toCsv([[bad]]), `﻿"'${bad}"\r\n`);
assert.strictEqual(toCsv([["a=b", null, undefined, 0]]), '﻿"a=b","","","0"\r\n');
console.log("paper-report CSV: OK");
