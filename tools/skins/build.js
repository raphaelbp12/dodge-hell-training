// node build.js : assembles the comparison artboards from the template, api.js and the design files.
const fs = require("fs");
const path = require("path");
const here = __dirname;
const read = (name) => fs.readFileSync(path.join(here, name), "utf8");
const api = read("api.js").replace('(typeof globalThis !== "undefined" ? globalThis : this)', "(root)");
const template = read("Main.template.html");

const boards = [
  { file: "Main.dc.html", designs: ["designs/designs-a.js", "designs/designs-b.js"] },
  {
    file: "Pixel.dc.html",
    designs: ["designs/designs-c.js", "designs/designs-d.js"],
    numberFrom: 11,
    text: {
      "<title>Player skins: 10 designs drawn 1:1 with the hitbox</title>": "<title>Player skins: 10 pixel-art designs after the RotMG recipe</title>",
      "Dodge Hell Training · player skins": "Dodge Hell Training · player skins, round 2",
      "Ten characters, each drawn exactly inside the hitbox": "Ten pixel-art characters, built the way RotMG builds its skins",
      "Every shape sits inside the 0.556 × 0.467-tile octagon the bullets hit, so what you see is what can be hit.":
        "Each is a 12 × 10 pixel sprite inside the hitbox, following the recipe learned from RealmEye's Character Skins page: a theme is one palette plus one headpiece or prop, two tones per material, top light, one accent, a dark outline. No faces: hoods, veils and brims stand in for eyes. Front, back and side views follow the movement, and the legs swap with every step.",
    },
  },
];

for (const board of boards) {
  const designs = board.designs.map((name) =>
    read(name).replace(/\bDESIGNS\b/g, "root.DESIGNS").replace(/\bSkinAPI\b/g, "root.SkinAPI"),
  );
  const kit = [api, ...designs].join("\n");
  if (kit.includes("</script")) throw new Error("kit contains </script");
  let html = template.replace("/*KIT*/", () => kit);
  for (const [from, to] of Object.entries(board.text || {})) {
    if (!html.includes(from)) throw new Error("template text not found: " + from.slice(0, 40));
    html = html.replace(from, () => to);
  }
  if (board.numberFrom) html = html.replace("number: (i + 1 < 10 ? '0' : '') + (i + 1),", "number: String(i + " + board.numberFrom + "),");
  // Output goes to a git-ignored *.local folder: the pages are build products.
  fs.mkdirSync(path.join(here, "out.local", "project"), { recursive: true });
  fs.writeFileSync(path.join(here, "out.local", "project", board.file), html);
  console.log("wrote out.local/project/" + board.file, html.length, "chars");
}
