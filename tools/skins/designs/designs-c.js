// Skins 11-15: a 8-column figure (cols 2-9) on a themed plate, prop in col 10 (col 1 from behind).
var SKC_TEMPLATE = ["...kkkkkk...", "...cccccc...", ".kbbbbbbbbk.", "..kDDDDDDk..", "..kssssssk..", "..kBBBBBBk..", "..kAAAAAAk..", "..kBBBBBBk..", "...LL..LL...", "...LL..LL..."];
function skinC(sk) {
  function set(rows, r, c, ch) { rows[r] = rows[r].slice(0, c) + ch + rows[r].slice(c + 1); }
  function build(view) {
    var rows = SKC_TEMPLATE.slice(0, 8).map(function (r) { return r.replace("cccccc", "ccccCC").replace("bbbbbbbb", "bbbbbbbg").replace("ssssss", "sssssS").replace("BBBBBB", "BBBBBE"); });
    if (view === "back") rows[3] = rows[3].replace("DDDDDD", "HHHHHH");
    if (view !== "back" && sk.edit) sk.edit.forEach(function (e) { set(rows, e[0], e[1], e[2]); });
    var col = view === "back" ? 1 : 10;
    sk.prop.forEach(function (e) { set(rows, e[0], col, e[1]); });
    return rows;
  }
  var views = { front: build("front"), back: build("back"), side: build("side") };
  var blank = "............";
  var LEGS = [["...LL..LL...", "...LL..LL..."], ["...LL..LL...", "...LL......."], ["...LL..LL...", ".......LL..."]];
  return { name: sk.name, idea: sk.idea, draw: function (p, pose) {
    var view = Math.abs(pose.facingX) > Math.abs(pose.facingY) ? "side" : pose.facingY < 0 ? "back" : "front";
    var moving = pose.motion >= 0.15, s = Math.sin(pose.stride);
    var f = !moving ? 0 : s >= 0 ? 1 : 2, bob = moving && Math.abs(s) > 0.7 ? 1 : 0;
    var pl = {}; for (var k in sk.pal) pl[k] = sk.pal[k];
    if (sk.flick) pl.W = Math.sin(pose.t * 9) > 0 ? sk.flick[0] : sk.flick[1];
    var mirror = view === "side" && pose.facingX < 0;
    p.hull(sk.plate);
    var body = views[view].concat([blank, blank]);
    var legs = [blank, blank, blank, blank, blank, blank, blank, blank].concat(LEGS[f]);
    p.pixels(body, pl, { mirror: mirror, dy: bob });
    p.pixels(legs, pl, { mirror: mirror });
  } };
}
var K = "#140F18";
DESIGNS.push(skinC({ name: "Beekeeper", idea: "Cream suit and wide hat, one dark veil band where a face would be, a smoker puffing grey on one side.", plate: "#F1ECDF",
  pal: { k: K, c: "#F2ECDD", C: "#D8D0BC", b: "#E8E2D4", g: "#C9C0A8", D: "#2A2433", H: "#C9C0A8", s: "#F2ECDD", S: "#D8D0BC", B: "#E8E2D4", E: "#C9C0A8", A: "#E0A02A", L: "#3A3446", q: "#A8A6AE", p: "#7A5418" },
  prop: [[4, "q"], [5, "p"], [6, "p"]] }));
DESIGNS.push(skinC({ name: "Lamplighter", idea: "Charcoal coat and a tall hat, a brass pole whose wick flickers between two yellows.", plate: "#E6E4EC",
  pal: { k: K, c: "#3A3546", C: "#2B2733", b: "#3A3546", g: "#2B2733", D: "#100D15", H: "#2B2733", s: "#6A6279", S: "#4C4658", B: "#5A5368", E: "#463F52", A: "#B08D4B", L: "#2B2733", p: "#B08D4B", W: "#F7D84A" },
  prop: [[3, "W"], [4, "p"], [5, "p"], [6, "p"]], flick: ["#F7D84A", "#F3A83A"] }));
DESIGNS.push(skinC({ name: "Ferryman", idea: "Slate-blue cloak under a wide conical straw hat, one dark hood band, an oar on one side.", plate: "#DEE6EF",
  pal: { k: K, c: "#D8B96A", C: "#B8963F", b: "#D8B96A", g: "#A8873A", D: "#12161E", H: "#2E3D55", s: "#6B83A0", S: "#4A5F7A", B: "#4A5F7A", E: "#2E3D55", A: "#8A5A2E", L: "#2E3D55", o: "#8A5A2E", O: "#B8803F" },
  prop: [[3, "o"], [4, "o"], [5, "O"], [6, "O"]] }));
DESIGNS.push(skinC({ name: "Astronomer", idea: "Indigo robe with two low stars, a pointed hat with a brass band, a small brass telescope.", plate: "#E3E3F1",
  pal: { k: K, c: "#3B3C7A", C: "#25264F", b: "#B08D4B", g: "#8A6B2E", D: "#0F0F26", H: "#25264F", s: "#5558A0", S: "#3B3C7A", B: "#3B3C7A", E: "#25264F", A: "#B08D4B", L: "#25264F", t: "#F3DFA3", l: "#8A6B2E" },
  prop: [[4, "b"], [5, "b"], [6, "l"]], edit: [[5, 7, "t"], [7, 4, "t"]] }));
DESIGNS.push(skinC({ name: "Gardener", idea: "Green apron over a tan shirt, a broad sun hat with one red flower, a watering can on one side.", plate: "#E4EFDE",
  pal: { k: K, c: "#E0C27A", C: "#C4A24F", b: "#E0C27A", g: "#B8963F", D: "#3A2E1C", H: "#B8963F", s: "#C9A66B", S: "#9B7E4A", B: "#4E8A5A", E: "#356B42", A: "#C9A66B", L: "#3A2E1C", f: "#D2353F", n: "#6F9AA8" },
  prop: [[5, "n"], [6, "n"]], edit: [[1, 5, "f"]] }));
