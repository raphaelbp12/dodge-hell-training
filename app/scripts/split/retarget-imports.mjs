// Re-point the named imports of one module at the modules that declare the names.
// Usage: node scripts/split/retarget-imports.mjs <file> <fromModule> '<json name -> module>'
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** `text` with each named import of `fromModule` split by the module in `map`; returns the text and the count. */
export function retargetImports(text, fromModule, map) {
  const pattern = new RegExp(`import (type )?\\{([^}]*)\\} from "${escape(fromModule)}";`, "g");
  let hits = 0;
  const result = text.replace(pattern, (_whole, typeOnly, list) => {
    const buckets = new Map();
    for (const raw of list.split(",").map((part) => part.trim()).filter(Boolean)) {
      const name = raw.replace(/^type /, "").split(" as ")[0];
      const target = map[name] ?? fromModule;
      buckets.set(target, [...(buckets.get(target) ?? []), raw]);
    }
    hits++;
    return [...buckets].map(([target, names]) => `import ${typeOnly ?? ""}{ ${names.join(", ")} } from "${target}";`).join("\n");
  });
  return { text: result, hits };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [file, fromModule, mapJson] = process.argv.slice(2);
  const { text, hits } = retargetImports(readFileSync(file, "utf8"), fromModule, JSON.parse(mapJson));
  writeFileSync(file, text);
  console.log(`${file}: ${hits} import(s) rewritten`);
}
