function setD(rows, r, c, ch) { if (c < 0 || c > 11) return; rows[r] = rows[r].slice(0, c) + ch + rows[r].slice(c + 1); }
function legsD(view, f) {
  var l = view === "side" ? [4, 5] : [3, 4], r = view === "side" ? [6, 7] : [7, 8];
  var a = ["............", "............"];
  function put(row, cols, ch) { for (var i = 0; i < cols.length; i++) setD(a, row, cols[i], ch); }
  if (f === 2) { put(0, l, "L"); put(0, r, "L"); put(1, l, "o"); put(1, r, "o"); }
  else if (f === 0) { put(0, l, "L"); put(0, r, "o"); put(1, l, "o"); }
  else { put(0, l, "o"); put(0, r, "L"); put(1, r, "o"); }
  return a;
}
// c: plate, pal, H crown, B brim, back (nape, 6 chars), b: 4 front body rows (6 chars), s: 4 side body rows (4 chars), over(view, f, rows)
function skinD(name, idea, c) {
  var front = ["...HHHHHH...", "...HHHHHH...", ".kBBBBBBBBk.", "...kkkkkk..."].concat(c.b.map(function (x) { return "..k" + x + "k.."; }));
  var back = front.slice(); back[3] = "..." + c.back + "..."; if (c.bb) for (var i = 0; i < 4; i++) back[4 + i] = "..k" + c.bb[i] + "k..";
  var side = ["...HHHHHH...", "...HHHHHH...", "..kBBBBBBBBk", "...HHkkkk..."].concat(c.s.map(function (x) { return "...k" + x + "k..."; }));
  var bodies = { front: front, back: back, side: side };
  DESIGNS.push({ name: name, idea: idea, draw: function (p, pose) {
    var view = Math.abs(pose.facingX) > Math.abs(pose.facingY) ? "side" : pose.facingY < 0 ? "back" : "front";
    var moving = pose.motion >= 0.15, s = Math.sin(pose.stride);
    var f = !moving ? 2 : s >= 0 ? 0 : 1, fl = s >= 0 ? 0 : 1;
    var rows = bodies[view].concat(legsD(view, f));
    if (c.over) c.over(view, fl, rows);
    if (moving && Math.abs(s) > 0.7) rows = ["............"].concat(rows.slice(0, 8), [rows[9]]);
    var MK = ["...######...", "..########..", "############", "############", "############", "############", "############", "############", "..########..", "...######..."];
    rows = rows.map(function (ln, i) { return ln.split("").map(function (ch, j) { return MK[i][j] === "#" ? ch : "."; }).join(""); });
    p.hull(c.plate);
    p.pixels(rows, c.pal, { mirror: view === "side" && pose.facingX < 0 });
  } });
}
var K = "#140F18";

skinD("Herald", "Wine and gold split tabard under a plumed cap, carrying a short banner whose tip flutters with each step.", {
  plate: "#F3E6E6", pal: { H: "#8A2438", B: "#5A1626", k: K, W: "#8A2438", w: "#5A1626", G: "#D9A93A", g: "#9A6F1E", P: "#7A5A3A", F: "#E8E2D4", L: "#5A1626", o: K, N: "#D9A93A" },
  back: "wwwwww", b: ["WWWGGG", "WWWGGG", "wwwggg", "WWWGGG"], bb: ["GGGWWW", "GGGWWW", "gggwww", "GGGWWW"], s: ["WWGG", "WWGG", "wwgg", "WWGG"],
  over: function (v, f, r) { var q = v === "side" ? 1 : 10, t = f ? 4 : 3; for (var i = 3; i < 8; i++) setD(r, i, q, "P"); setD(r, t, q + (q === 1 ? -1 : 1), "N"); setD(r, t + 1, q + (q === 1 ? -1 : 1), "N"); setD(r, 0, 8, "F"); } });

skinD("Miner", "A yellow hard hat with one bright lamp, dusty work clothes and a small lantern swinging at one side.", {
  plate: "#F0EBDD", pal: { H: "#E8C23A", B: "#A8861E", k: K, D: "#7A6E60", d: "#4F4639", O: "#E0873A", L: "#4F4639", o: K, Y: "#FFF0B0", b: "#8A6A20", A: "#E0873A" },
  back: "dddddd", b: ["DDDDDD", "DDDDDD", "OOOOOO", "dddddd"], s: ["DDDD", "DDDD", "OOOO", "dddd"],
  over: function (v, f, r) { if (v === "front") setD(r, 1, 5, "Y"); var q = v === "side" ? 1 : 10, t = f ? 6 : 5; setD(r, t, q, "b"); setD(r, t + 1, q, "A"); } });

skinD("Courier", "A travelling coat and flat cap, a satchel strapped across the body and a red scarf end trailing behind.", {
  plate: "#F1E8DC", pal: { H: "#5A6068", B: "#3A4048", k: K, r: "#8A4A2A", n: "#5A2E1A", s: "#3A2410", t: "#C99A5A", R: "#C9302C", L: "#5A2E1A", o: K },
  back: "qqqqqq".replace(/q/g, "n"), b: ["rrRrrr", "rsrrrr", "nnsnnn", "rrrsrr"], bb: ["rrrrrr", "rrrrsr", "nnnsnn", "rrsrrr"], s: ["rrrr", "rsrr", "nsnn", "rrsr"],
  over: function (v, f, r) { if (v !== "side") { setD(r, 5, 5, v === "front" ? "R" : "r"); setD(r, 6, 10, "t"); setD(r, 7, 10, "t"); } else { setD(r, 4, 2, "R"); setD(r, 4, 1, "R"); setD(r, f ? 3 : 5, 1, "R"); setD(r, 6, 2, "t"); setD(r, 7, 2, "t"); } } });

skinD("Bellringer Monk", "A saffron robe with a rope belt and the hood up, ringing a small brass hand bell that swings per step.", {
  plate: "#F7EDD3", pal: { H: "#E0A52A", B: "#E0A52A", k: K, S: "#E0A52A", s: "#B07A18", n: "#7A4A1A", L: "#B07A18", o: K, M: "#E8C860", m: "#8A6A20" },
  back: "SSSSSS", b: ["SSSSSS", "SSSSSS", "nnnnnn", "ssssss"], s: ["SSSS", "SSSS", "nnnn", "ssss"],
  over: function (v, f, r) { var q = v === "side" ? 1 : 10, t = f ? 6 : 5; setD(r, t, q, "M"); setD(r, t + 1, q, "m"); } });

skinD("Night Watch", "A long blue-grey coat under a wide kettle hat, a lantern on a short pole as the only warm light.", {
  plate: "#E7ECF2", pal: { H: "#5E7284", B: "#3E4C5A", k: K, c: "#3A4A5E", C: "#26303F", P: "#5A4A3A", A: "#F0A030", a: "#FFE08A", L: "#26303F", o: K },
  back: "CCCCCC", b: ["CCCCCC", "cccccc", "cccCcc", "CCCCCC"], s: ["CCCC", "cccc", "ccCc", "CCCC"],
  over: function (v, f, r) { var q = v === "side" ? 1 : 10; for (var i = 5; i < 8; i++) setD(r, i, q, "P"); setD(r, 3, f ? (q === 1 ? 0 : 11) : q, "A"); setD(r, 4, q, "a"); } });
