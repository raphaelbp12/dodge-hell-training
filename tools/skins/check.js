// node check.js <designs file> : checks every design in the file stays inside the hitbox.
const path = require("path");
const api = require("./api.js");
globalThis.SkinAPI = api;
globalThis.DESIGNS = [];
require(path.resolve(process.argv[2]));
let failed = 0;
for (const design of globalThis.DESIGNS) {
  let result;
  try {
    result = api.checkDesign(design);
  } catch (error) {
    console.log(`ERROR ${design.name}: ${error.message}`);
    failed++;
    continue;
  }
  const ok = result.outside === 0;
  if (!ok) failed++;
  console.log(`${ok ? "OK  " : "OUT "} ${design.name}: ${result.points} points, ${result.outside} outside, worst excess ${result.worst.toFixed(3)} units`);
}
process.exit(failed ? 1 : 0);
