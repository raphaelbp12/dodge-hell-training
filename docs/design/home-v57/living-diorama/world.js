/* Living Diorama renderer.
   Every world sprite is drawn into an SVG where 1 unit = 1 world pixel, rasterized onto a
   small canvas, then shown 4x larger with pixelated sampling, so curves, light and shading
   all land on the same chunky pixel grid. HTML text sits on top, aligned to that grid. */

const C = {
  grassA: "#2e4e39", grassB: "#32543d", tuft: "#4a774e", tuftDk: "#21402b",
  treeDk: "#16301f", treeMid: "#24472d", treeHi: "#3a6a3f",
  stone: "#7b786b", stoneDk: "#55524a", stoneLt: "#9d998b", slab: "#4b4a44", slabLt: "#68665d",
  wood: "#8a5a34", woodDk: "#4b2f1a", woodLt: "#c4935a",
  roof: "#3d7b72", roofDk: "#2a5852", roofLt: "#5fa396",
  wall: "#9c9584", wallDk: "#6f695c",
  tower: "#5b6377", towerDk: "#40465a", towerLt: "#7b849a", towerTop: "#262a37",
  void: "#12151f", lamp: "#ffc35a", ember: "#e8792f", flame: "#f8b84a", core: "#fff1b8",
  water: "#0f2f3c", waterLt: "#1f5666",
  cloth: "#6b2431", clothDk: "#4a1822", gold: "#d7a744",
  steel: "#bcc3cf", steelDk: "#7d8597", cloak: "#2e3c63", cloakLt: "#41548a", shield: "#d9d3c2", cross: "#a8323a",
  night: "#0a1228",
};

/* Six encounters, in challenge order for the tower and hall order for the doors. */
const ENCOUNTERS = [
  { id: "killer-bee-queen", name: "Killer Bee Queen", accent: "#F2A91E" },
  { id: "crystal-worm", name: "Crystal Worm", accent: "#69E8EA" },
  { id: "loom", name: "Loom", accent: "#C3A6F0" },
  { id: "miasma", name: "Miasma", accent: "#A6D45C" },
  { id: "patience", name: "Shatters: Patience", accent: "#E3C98F" },
  { id: "celestial", name: "O3: Celestial", accent: "#8FB2FF" },
];

/* 7 x 7 pixel emblems: bands, chains, weaves, auras. Nothing pointed. */
const EMBLEMS = {
  "killer-bee-queen": ["..###..", ".#####.", ".......", "#######", ".......", ".#####.", "..###.."],
  "crystal-worm": [".....##", ".....##", "...##..", "...##..", ".......", "###....", "###...."],
  loom: [".#...#.", "#######", ".#...#.", ".#...#.", ".#...#.", "#######", ".#...#."],
  miasma: ["..##...", ".####..", "######.", "#######", ".#####.", ".......", ".#.#.#."],
  patience: ["#######", ".#####.", "..###..", "...#...", "..#.#..", ".#...#.", "#######"],
  celestial: ["..###..", ".#...#.", "#.....#", "#..#..#", "#.....#", ".#...#.", "..###.."],
};

let S = [];
const rect = (x, y, w, h, c, o) =>
  S.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"${o == null ? "" : ` opacity="${o}"`}/>`);
const oval = (cx, cy, rx, ry, c, o) =>
  S.push(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c}"${o == null ? "" : ` opacity="${o}"`}/>`);
const pix = (rows, x, y, c, o) =>
  rows.forEach((row, j) => [...row].forEach((ch, i) => ch === "#" && rect(x + i, y + j, 1, 1, c, o)));

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEFS = `
<defs>
  <pattern id="cob" width="10" height="6" patternUnits="userSpaceOnUse">
    <rect width="10" height="6" fill="${C.stone}"/>
    <rect y="5" width="10" height="1" fill="${C.stoneDk}"/>
    <rect x="9" width="1" height="3" fill="${C.stoneDk}"/>
    <rect x="4" y="3" width="1" height="2" fill="${C.stoneDk}"/>
    <rect width="4" height="1" fill="${C.stoneLt}"/>
    <rect x="5" y="3" width="3" height="1" fill="${C.stoneLt}"/>
  </pattern>
</defs>`;

/* ---------- sprites ---------- */

function grass(w, h, seed = 7) {
  for (let ty = 0; ty < h; ty += 16)
    for (let tx = 0; tx < w; tx += 16) rect(tx, ty, 16, 16, (tx / 16 + ty / 16) % 2 ? C.grassA : C.grassB);
  const r = rng(seed);
  for (let i = 0; i < (w * h) / 90; i++) {
    const x = Math.floor(r() * w), y = Math.floor(r() * h);
    rect(x, y, 1, 1, C.tuft);
    rect(x, y + 1, 1, 1, C.tuftDk);
  }
}

function tree(cx, cy, R) {
  oval(cx + 2, cy + R * 0.7, R, R * 0.45, "#0b1a10", 0.6);
  oval(cx, cy, R, R * 0.9, C.treeDk);
  oval(cx - 1, cy - 1, R - 2, R * 0.9 - 2, C.treeMid);
  oval(cx - R / 3, cy - R / 3, R * 0.42, R * 0.36, C.treeHi);
}

function bush(cx, cy, R) {
  oval(cx, cy, R, R * 0.7, C.treeDk);
  oval(cx - 1, cy - 1, R * 0.6, R * 0.4, C.treeMid);
}

function banner(c, y, accent, emblem) {
  rect(c - 7, y - 1, 14, 1, C.woodDk);
  rect(c - 6, y, 12, 10, accent);
  rect(c - 5, y + 10, 10, 1, accent);
  rect(c + 5, y, 1, 10, "#000", 0.25);
  pix(EMBLEMS[emblem], c - 3, y + 1, "#16120e", 0.85);
}

function door(c, y) {
  rect(c - 8, y, 16, 18, C.woodDk);
  rect(c - 6, y + 2, 12, 16, "#24180f");
  rect(c - 5, y + 6, 10, 12, "#5a3a1e");
  rect(c - 8, y + 17, 16, 1, C.stoneLt);
}

function hall(x, y, w) {
  const roofH = 44, wallTop = y + roofH;
  rect(x + w, y + 5, 5, roofH + 27, "#06100a", 0.45); // cast shadow, moon at upper left
  rect(x, y, w, roofH, C.roof);
  for (let k = 0; k * 5 < roofH; k++) {
    rect(x, y + k * 5, w, 1, C.roofDk);
    for (let sx = x + (k % 2) * 4; sx < x + w; sx += 8) rect(sx, y + k * 5 + 1, 1, 4, C.roofDk);
  }
  rect(x, y, w, 2, C.roofLt);
  rect(x, y + roofH - 3, w, 3, C.roofDk);
  rect(x + 4, wallTop, w - 8, 32, C.wall);
  rect(x + 4, wallTop, w - 8, 2, C.wallDk);
  rect(x + 4, wallTop + 30, w - 8, 2, C.wallDk);
  const doorCenters = ENCOUNTERS.map((_, i) => x + w / 2 + (i - 2.5) * 30);
  doorCenters.forEach((c, i) => {
    if (i < 5) rect(c + 14, wallTop + 2, 2, 28, C.woodDk);
    door(c, wallTop + 14);
    banner(c, wallTop + 2, ENCOUNTERS[i].accent, ENCOUNTERS[i].id);
  });
  rect(x + 4, wallTop + 2, 2, 28, C.woodDk);
  rect(x + w - 6, wallTop + 2, 2, 28, C.woodDk);
  return doorCenters;
}

function signBoard(cx, y, w, h) {
  rect(cx - w / 2 + 6, y - 6, 1, 6, C.woodDk);
  rect(cx + w / 2 - 7, y - 6, 1, 6, C.woodDk);
  rect(cx - w / 2, y, w, h, C.woodDk);
  rect(cx - w / 2 + 1, y + 1, w - 2, h - 2, C.woodLt);
  for (let ly = y + 6; ly < y + h - 1; ly += 6) rect(cx - w / 2 + 1, ly, w - 2, 1, C.wood, 0.5);
}

function tower(cx, top, w) {
  const x = cx - w / 2, bodyTop = top + 6, base = 124;
  rect(x + w, bodyTop + 8, 6, base - bodyTop - 8, "#06100a", 0.45);
  const bands = [[0, 8, C.towerDk], [8, 16, C.tower], [24, 20, C.towerLt], [44, 50, C.tower], [94, 24, C.towerDk], [118, w - 118, "#353b4c"]];
  bands.forEach(([o, bw, c]) => rect(x + o, bodyTop, bw, base - bodyTop, c));
  for (let ly = bodyTop + 6, k = 0; ly < base; ly += 6, k++) {
    rect(x, ly, w, 1, "#000", 0.25);
    for (let sx = x + (k % 2) * 6; sx < x + w; sx += 12) rect(sx, ly + 1, 1, 5, "#000", 0.18);
  }
  oval(cx, top, w / 2, 12, C.towerLt);
  oval(cx, top - 1, w / 2 - 10, 8, C.towerTop);
  for (let mx = x + 4; mx <= x + w - 4; mx += 11) {
    const t = (mx - cx) / (w / 2);
    const my = top + 12 * Math.sqrt(Math.max(0, 1 - t * t));
    rect(mx - 3, my - 5, 6, 5, C.towerLt);
    rect(mx - 3, my - 5, 6, 1, "#9aa3b8");
    rect(mx + 2, my - 4, 1, 4, C.towerDk);
  }
  // beacon brazier on the roof: a soft glow, no beam
  rect(cx - 6, top - 3, 12, 4, "#2b2b30");
  oval(cx, top - 5, 5, 4, C.ember);
  oval(cx, top - 5, 3, 2.5, C.flame);
  oval(cx, top - 4, 1.5, 1.2, C.core);
  [x + 16, x + w - 20].forEach((wx) => {
    rect(wx, 84, 4, 7, C.void);
    rect(wx + 1, 85, 2, 6, "#6b4f22");
  });
  const gates = [-40, 0, 40].map((o) => cx + o);
  gates.forEach((c, i) => gate(c, 124, i + 1));
  return gates;
}

/* An arched gate standing on `base`, with one lamp per difficulty step. */
function gate(c, base, lamps) {
  const y = base - 21;
  oval(c, y, 12, 6, C.towerDk);
  rect(c - 12, y, 24, 21, C.towerDk);
  oval(c, y + 1, 9, 5, C.void);
  rect(c - 9, y + 1, 18, 20, C.void);
  rect(c - 7, base - 6, 14, 6, "#3b3020");
  for (let n = 0; n < lamps; n++) rect(c + (n - (lamps - 1) / 2) * 5 - 1, y - 10, 2, 2, C.lamp);
}

function cobbleShapes() {
  S.push(`<g fill="url(#cob)">
    <rect x="18" y="126" width="192" height="16"/>
    <rect x="300" y="126" width="132" height="16"/>
    <rect x="200" y="128" width="110" height="16"/>
    <ellipse cx="240" cy="166" rx="64" ry="32"/>
    <rect x="232" y="190" width="16" height="32"/>
  </g>`);
  rect(18, 142, 192, 1, C.stoneDk);
  rect(300, 142, 132, 1, C.stoneDk);
}

function slab(cx, y, w) {
  rect(cx - w / 2, y, w, 12, C.slab);
  rect(cx - w / 2, y, w, 1, C.slabLt);
  rect(cx - w / 2, y + 11, w, 1, "#2d2c28");
}

function pool(cx, cy, accent) {
  oval(cx, cy + 2, 30, 19, "#06100a", 0.5);
  oval(cx, cy, 30, 19, C.stoneLt);
  oval(cx, cy, 27, 16, C.stoneDk);
  oval(cx, cy + 1, 25, 14, C.water);
  oval(cx, cy + 1, 18, 9, C.waterLt, 0.6);
  oval(cx, cy + 1, 12, 6, C.water);
  // preview: the last fight's pattern, a chain of beads spiralling inward
  for (let i = 0; i < 11; i++) {
    const a = i * 0.72, rr = 20 - i * 1.6;
    const px = cx + Math.cos(a) * rr, py = cy + 1 + Math.sin(a) * rr * 0.52;
    const s = Math.max(1, 3 - i * 0.2);
    oval(px, py, s + 1.5, s + 0.8, accent, 0.25);
    oval(px, py, s, s * 0.8, accent);
  }
}

function avatar(cx, cy) {
  oval(cx, cy + 9, 8, 2.5, "#05080c", 0.55);
  oval(cx, cy + 2, 7, 8, C.cloak);
  oval(cx - 2, cy, 4, 4, C.cloakLt);
  oval(cx, cy - 5, 4, 3.6, C.steel);
  oval(cx - 1, cy - 6, 1.8, 1.4, "#e4e8ef");
  rect(cx - 8, cy, 8, 9, C.steelDk);
  rect(cx - 7, cy + 1, 6, 7, C.shield);
  rect(cx - 6, cy + 8, 4, 1, C.shield);
  rect(cx - 5, cy + 2, 2, 5, C.cross);
  rect(cx - 6, cy + 3, 4, 1, C.cross);
}

function lampPost(x, y) {
  rect(x, y - 14, 2, 16, C.woodDk);
  rect(x - 2, y - 18, 6, 5, "#2b2b30");
  rect(x - 1, y - 17, 4, 3, C.lamp);
}

function campfire(cx, cy) {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    oval(cx + Math.cos(a) * 10, cy + 3 + Math.sin(a) * 5, 2.2, 1.6, C.stoneLt);
  }
  rect(cx - 7, cy + 2, 14, 2, C.woodDk);
  rect(cx - 2, cy - 1, 4, 7, C.wood);
  oval(cx, cy - 3, 6, 7, C.ember);
  oval(cx + 0.5, cy - 2, 4, 5, C.flame);
  oval(cx, cy, 2, 2.5, C.core);
  // log benches
  rect(cx - 30, cy + 2, 14, 4, C.wood);
  rect(cx - 30, cy + 2, 14, 1, C.woodLt);
  rect(cx - 8, cy + 14, 16, 4, C.wood);
  rect(cx - 8, cy + 14, 16, 1, C.woodLt);
}

function noticeBoard(x, y, w, h) {
  rect(x + 4, y + h - 2, 2, 8, C.woodDk);
  rect(x + w - 6, y + h - 2, 2, 8, C.woodDk);
  rect(x + 2, y + h + 4, w - 4, 2, "#05080c", 0.4);
  rect(x, y, w, h, C.woodDk);
  rect(x + 1, y + 1, w - 2, h - 2, C.woodLt);
  rect(x - 1, y - 2, w + 2, 3, C.woodDk); // little roof
  rect(x + w - 10, y + 4, 7, 9, "#d8cfb4");
  rect(x + w - 7, y + 4, 1, 1, C.cross);
}

/* ---------- light ---------- */

function lighting(w, h, lights) {
  // Light falls off in three hard bands, like hand-placed pixel-art light, not a smooth gradient.
  const rings = (x, y, r, fill, o, steps) =>
    steps.map((k) => `<circle cx="${x}" cy="${y}" r="${Math.round(r * k)}" fill="${fill}" opacity="${o}"/>`).join("");
  S.push(`<mask id="m"><rect width="${w}" height="${h}" fill="#fff"/>${lights
    .map(([x, y, r]) => rings(x, y, r, "#000", 0.34, [1, 0.7, 0.42]))
    .join("")}</mask>`);
  S.push(`<rect width="${w}" height="${h}" fill="${C.night}" opacity=".62" mask="url(#m)"/>`);
  S.push(
    `<g style="mix-blend-mode:screen">${lights
      .map(([x, y, r, k]) => rings(x, y, r, k === "cyan" ? "#69E8EA" : "#ffae45", 0.07, [0.6, 0.34]))
      .join("")}</g>`,
  );
}

function fireflies(n, w, h, seed) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const edge = r() < 0.5;
    const x = edge ? (r() < 0.5 ? 10 + r() * 30 : w - 40 + r() * 30) : 20 + r() * (w - 40);
    const y = edge ? 30 + r() * (h - 60) : r() < 0.5 ? 18 + r() * 10 : h - 22 + r() * 10;
    oval(x, y, 2.5, 2.5, C.lamp, 0.18);
    rect(Math.round(x), Math.round(y), 1, 1, "#fff2a8");
  }
}

/* ---------- rasterize ---------- */

function paint(canvas, w, h, draw) {
  S = [];
  draw();
  const host = document.createElement("div");
  host.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${DEFS}${S.join("")}</svg>`;
  const xml = new XMLSerializer().serializeToString(host.firstElementChild);
  const img = new Image();
  img.onload = () => {
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(img, 0, 0);
    URL.revokeObjectURL(img.src);
  };
  img.src = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
}

/* ---------- the home scene ---------- */

function drawHome() {
  const W = 480, H = 270;
  grass(W, H);
  cobbleShapes();
  ENCOUNTERS.forEach((_, i) => slab(39 + i * 30, 128, 28));
  [326, 366, 406].forEach((c) => slab(c, 128, 30));
  pool(240, 84, ENCOUNTERS[1].accent);
  rect(204, 106, 72, 10, C.slab);
  rect(204, 106, 72, 1, C.slabLt);
  const doors = hall(18, 48, 192);
  signBoard(114, 58, 84, 22);
  tower(366, 40, 132);
  signBoard(366, 60, 84, 22);
  // forest edge
  for (let x = -4; x < W + 10; x += 17) tree(x, 6 + ((x * 7) % 5), 13);
  for (let y = 34; y < H; y += 17) {
    tree(2, y, 11);
    tree(W - 2, y + 6, 11);
  }
  for (let x = 14; x < 130; x += 17) tree(x, H + 2, 12);
  for (let x = 356; x < W; x += 17) tree(x, H + 2, 12);
  [[150, 256, 8], [128, 214, 6], [350, 214, 7], [446, 150, 7], [34, 150, 6], [360, 176, 5]].forEach(([x, y, r]) => bush(x, y, r));
  // controls slab, bottom left
  rect(26, 236, 92, 22, C.slab);
  rect(26, 236, 92, 1, C.slabLt);
  rect(26, 257, 92, 1, "#2d2c28");
  lampPost(194, 196);
  lampPost(284, 196);
  campfire(240, 232);
  noticeBoard(262, 206, 84, 40);
  avatar(240, 160);
  // title banner strung between two posts
  rect(142, 2, 3, 40, C.woodDk);
  rect(335, 2, 3, 40, C.woodDk);
  rect(142, 5, 196, 1, C.woodDk);
  rect(150, 6, 180, 34, C.cloth);
  for (let i = 0; i < 9; i++) oval(160 + i * 20, 40, 9, 4, C.cloth);
  rect(150, 8, 180, 1, C.gold);
  rect(150, 37, 180, 1, C.gold);
  rect(150, 6, 180, 1, C.clothDk);
  rect(143, 0, 2, 3, C.lamp);
  rect(336, 0, 2, 3, C.lamp);
  lighting(W, H, [
    ...doors.map((c) => [c, 116, 15]),
    [114, 118, 44],
    [326, 112, 18], [366, 112, 18], [406, 112, 18],
    [366, 34, 34], [366, 110, 40],
    [240, 86, 40, "cyan"],
    [195, 180, 26], [285, 180, 26],
    [240, 228, 62], [304, 226, 40],
    [240, 160, 30],
    [144, 6, 30], [337, 6, 30], [240, 24, 44],
    [114, 66, 40], [366, 70, 40],
    [72, 247, 26],
  ]);
  fireflies(16, W, H, 3);
}

/* ---------- the system sheet ---------- */

const PALETTE = [
  ["Night", C.night], ["Moss", C.grassA], ["Verdigris", C.roof], ["Slate", C.tower], ["Plank", C.woodLt],
  ["Lamp", C.lamp], ["Ember", C.ember], ["Oxblood", C.cloth], ["Camp indigo", "#4e56b4"], ["Chalk", "#ece3cc"],
];

function panel(x, y, w, h) {
  rect(x + 1, y + h, w - 2, 2, "#05070c", 0.6);
  rect(x + 1, y, w - 2, h, "#182030");
  rect(x, y + 1, w, h - 2, "#182030");
  rect(x + 1, y, w - 2, 1, "#3b4458");
  rect(x, y + 1, 1, h - 2, "#2c3446");
}

function drawSystem() {
  const W = 480, H = 270;
  grass(W, H, 11);
  rect(0, 0, W, H, C.night, 0.5);
  for (let x = -4; x < W + 10; x += 17) tree(x, -2 + ((x * 7) % 5), 9);
  // header cloth
  rect(12, 4, 186, 32, C.cloth);
  for (let i = 0; i < 9; i++) oval(22 + i * 20, 36, 9, 4, C.cloth);
  rect(12, 6, 186, 1, C.gold);
  rect(12, 33, 186, 1, C.gold);
  [[12, 46], [168, 46], [324, 46], [12, 156], [168, 156], [324, 156]].forEach(([x, y]) => panel(x, y, 144, y === 46 ? 104 : 106));
  // palette tiles and the encounter banners
  PALETTE.forEach(([, c], i) => {
    const x = 18 + (i % 5) * 28, y = 60 + Math.floor(i / 5) * 30;
    rect(x - 1, y - 1, 14, 14, "#05070c");
    rect(x, y, 12, 12, c);
    rect(x, y, 12, 1, "#fff", 0.18);
  });
  ENCOUNTERS.forEach((e, i) => banner(24 + i * 23, 126, e.accent, e.id));
  // prompt states: a hall door with its banner, and the Hard gate
  rect(176, 94, 32, 32, C.wall);
  rect(176, 94, 32, 2, C.wallDk);
  banner(192, 96, ENCOUNTERS[1].accent, ENCOUNTERS[1].id);
  door(192, 108);
  rect(252, 90, 52, 36, C.tower);
  rect(252, 90, 52, 1, C.towerLt);
  gate(278, 126, 3);
  avatar(226, 132);
  // sample panel: the plaque that rises beside a door
  signBoard(240, 176, 128, 56);
  banner(192, 184, ENCOUNTERS[1].accent, ENCOUNTERS[1].id);
  // discord: campfire
  campfire(436, 126);
  // preview pool
  pool(362, 214, ENCOUNTERS[1].accent);
}
