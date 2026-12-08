// node retarget-imports.mjs <file> <fromModule> <json name->module>: re-point named imports at the module that declares them.
import { readFileSync, writeFileSync } from "node:fs";
const [file, fromModule, mapJson] = process.argv.slice(2);
const map = JSON.parse(mapJson);
let text = readFileSync(file, "utf8");
const pattern = new RegExp(`import (type )?\{([^}]*)\} from "${fromModule.replace(/[.]/g, "\.")}";`, "g");
let hits = 0;
text = text.replace(pattern, (whole, typeOnly, list) => {
  const buckets = new Map();
  for (const raw of list.split(",").map((part) => part.trim()).filter(Boolean)) {
    const name = raw.replace(/^type /, "").split(" as ")[0];
    const target = map[name] ?? fromModule;
    buckets.set(target, [...(buckets.get(target) ?? []), raw]);
  }
  hits++;
  return [...buckets].map(([target, names]) => `import ${typeOnly ?? ""}{ ${names.join(", ")} } from "${target}";`).join("\n");
});
writeFileSync(file, text);
console.log(`${file}: ${hits} import(s) rewritten`);
