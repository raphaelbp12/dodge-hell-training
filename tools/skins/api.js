// Skin design harness: draws a design in the hull frame and checks it stays inside the hitbox.
// Works in the browser (globals) and in Node (module.exports).
(function (root) {
  // Hitbox: beveled octagon 0.556 x 0.467 tiles. In half-extent units (u right, v down):
  // |u| <= 1, |v| <= 1, |u| + |v| <= 1.6.
  var HALF_W_TILES = 0.278, HALF_H_TILES = 0.2335;
  var OCTAGON = [[-0.6, -1], [0.6, -1], [1, -0.6], [1, 0.6], [0.6, 1], [-0.6, 1], [-1, 0.6], [-1, -0.6]];
  var PLAYER_WHITE = "#F0F5EF";
  var EPS = 1e-6;
  // Colours designs may use (the game's decor palette plus a few neutrals). Others are allowed if they read on white and on the dark floor.
  var C = {
    white: PLAYER_WHITE, ink: "#241A2C", shadow: "#0A070E", gold: "#B8862A", goldDark: "#7A5418",
    cape: "#7A2335", royal: "#4A2A6A", moon: "#9BBBEA", night: "#3F5A96", steel: "#6F9AA8",
    green: "#4E8A5A", sage: "#B7E7C5", brass: "#B08D4B", paleGold: "#F3DFA3", stone: "#8C8A93",
    stoneDark: "#55525C", ember: "#E0873A", cream: "#E8E2D4", slate: "#3A3446",
  };

  function inside(u, v) {
    return Math.abs(u) <= 1 + EPS && Math.abs(v) <= 1 + EPS && Math.abs(u) + Math.abs(v) <= 1.6 + EPS;
  }

  // A pen in the hull frame. `ctx` may be null (check only). unitX/unitY: pixels per half-extent unit.
  // Radii are multiples of the smaller unit, like the game's Pen.
  function makePen(ctx, cx, cy, unitX, unitY, onPoint) {
    var ru = Math.min(unitX, unitY);
    var X = function (u) { return cx + u * unitX; };
    var Y = function (v) { return cy + v * unitY; };
    function note(u, v) { if (onPoint) onPoint(u, v); }
    function fill(colour, alpha) {
      if (!ctx) return;
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.fillStyle = colour;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    var p = {
      C: C,
      /** Polygon from [[u, v], ...] points. */
      poly: function (points, colour, alpha) {
        if (ctx) ctx.beginPath();
        points.forEach(function (pt, i) {
          note(pt[0], pt[1]);
          if (ctx) { if (i === 0) ctx.moveTo(X(pt[0]), Y(pt[1])); else ctx.lineTo(X(pt[0]), Y(pt[1])); }
        });
        if (ctx) ctx.closePath();
        fill(colour, alpha);
        return p;
      },
      /** Circle: radius in multiples of the smaller unit (so it stays round on screen). */
      circle: function (u, v, r, colour, alpha) {
        return p.ellipse(u, v, (r * ru) / unitX, (r * ru) / unitY, colour, alpha, 0);
      },
      /** Ellipse with radii in u and v units, turned by `turn` radians. */
      ellipse: function (u, v, radiusU, radiusV, colour, alpha, turn) {
        var cos = Math.cos(turn || 0), sin = Math.sin(turn || 0), pts = [];
        for (var i = 0; i < 24; i++) {
          var a = (i / 24) * Math.PI * 2, pu = Math.cos(a) * radiusU, pv = Math.sin(a) * radiusV;
          pts.push([u + pu * cos - pv * sin, v + pu * sin + pv * cos]);
        }
        return p.poly(pts, colour, alpha);
      },
      /**
       * Pixel sprite over the hull box: `rows` are equal-length strings (12 x 10 is the house grid, see PIXEL_MASK_12x10),
       * each char a key of `palette` (a colour string) or "." for nothing. opts: mirror (flip left-right),
       * dx / dy (shift in whole cells, e.g. a 1-pixel bob), alpha.
       */
      pixels: function (rows, palette, opts) {
        opts = opts || {};
        var H = rows.length, W = rows[0].length, cw = 2 / W, ch = 2 / H;
        for (var r = 0; r < H; r++)
          for (var c = 0; c < W; c++) {
            var key = rows[r][opts.mirror ? W - 1 - c : c];
            if (key === "." || key === " ") continue;
            var colour = palette[key];
            if (!colour) throw new Error("no palette colour for '" + key + "'");
            var u0 = -1 + (c + (opts.dx || 0)) * cw, v0 = -1 + (r + (opts.dy || 0)) * ch;
            note(u0, v0); note(u0 + cw, v0); note(u0 + cw, v0 + ch); note(u0, v0 + ch);
            if (ctx) {
              // Snapped to whole pixels so neighbouring cells never leave a seam.
              var x0 = Math.round(X(u0)), y0 = Math.round(Y(v0));
              ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
              ctx.fillStyle = colour;
              ctx.fillRect(x0, y0, Math.round(X(u0 + cw)) - x0, Math.round(Y(v0 + ch)) - y0);
              ctx.globalAlpha = 1;
            }
          }
        return p;
      },
      /** Fills the whole hull (the hitbox) in one colour. */
      hull: function (colour, alpha) { return p.poly(OCTAGON, colour || PLAYER_WHITE, alpha); },
      /** The hull shrunk toward the centre by `inset` (0..1 of the half extents): handy for inner panels and rims. */
      inset: function (inset, colour, alpha) {
        var k = 1 - inset;
        return p.poly(OCTAGON.map(function (pt) { return [pt[0] * k, pt[1] * k]; }), colour, alpha);
      },
    };
    return p;
  }

  // Poses the checker sweeps: facings x speeds x gait phases x times.
  function checkPoses() {
    var poses = [], s = Math.SQRT1_2;
    var facings = [[1, 0], [-1, 0], [0, 1], [0, -1], [s, s], [-s, -s], [s, -s], [-s, s], [0, 0]];
    facings.forEach(function (f) {
      [0, 0.5, 1].forEach(function (motion) {
        for (var k = 0; k < 16; k++)
          poses.push({ facingX: f[0], facingY: f[1], motion: motion, stride: (k / 16) * Math.PI * 2, t: k * 0.37 });
      });
    });
    return poses;
  }

  /** Every point a design draws outside the hitbox, over all checked poses. */
  function checkDesign(design) {
    var bad = 0, worst = 0, shapes = 0;
    checkPoses().forEach(function (pose) {
      var pen = makePen(null, 0, 0, HALF_W_TILES * 32, HALF_H_TILES * 32, function (u, v) {
        shapes++;
        if (!inside(u, v)) {
          bad++;
          worst = Math.max(worst, Math.abs(u) - 1, Math.abs(v) - 1, Math.abs(u) + Math.abs(v) - 1.6);
        }
      });
      design.draw(pen, pose);
    });
    return { outside: bad, worst: worst, points: shapes };
  }

  /** Draws a design at a centre and scale (pixels per tile), with the hull filled first like the game does. */
  function drawDesign(ctx, design, pose, cx, cy, pixelsPerTile) {
    var pen = makePen(ctx, cx, cy, HALF_W_TILES * pixelsPerTile, HALF_H_TILES * pixelsPerTile, null);
    pen.hull(PLAYER_WHITE);
    design.draw(pen, pose);
  }

  /** Strokes the hitbox outline (for the overlay). */
  function strokeHitbox(ctx, cx, cy, pixelsPerTile, colour) {
    var ux = HALF_W_TILES * pixelsPerTile, uy = HALF_H_TILES * pixelsPerTile;
    ctx.beginPath();
    OCTAGON.forEach(function (pt, i) {
      var x = cx + pt[0] * ux, y = cy + pt[1] * uy;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  /**
   * Movement like the game's EntityDecor: a loop of walks and stops at 7 tiles/s.
   * Returns a stepper: call it with dt seconds, it updates and returns the pose.
   */
  function walker() {
    var route = [[1, 0, 1.4], [0, 0, 0.7], [0, 1, 1.0], [0, 0, 0.5], [-1, 0, 1.4], [0, 0, 0.7], [0, -1, 1.0], [0.7071, 0.7071, 0.9], [0, 0, 0.9]];
    var leg = 0, legT = 0, pose = { facingX: 0, facingY: 1, motion: 0, stride: 0, t: 0 };
    var SPEED = 7.06, STEP_TILES = 1.25, EASE = 0.25;
    return function (dt) {
      legT += dt;
      while (legT > route[leg][2]) { legT -= route[leg][2]; leg = (leg + 1) % route.length; }
      var dx = route[leg][0], dy = route[leg][1], moving = dx !== 0 || dy !== 0;
      var frames = dt * 60;
      var ease = 1 - Math.pow(1 - EASE, frames);
      if (moving) { pose.facingX += (dx - pose.facingX) * ease; pose.facingY += (dy - pose.facingY) * ease; }
      pose.motion += ((moving ? 1 : 0) - pose.motion) * ease;
      if (moving) pose.stride = (pose.stride + ((SPEED * dt) / STEP_TILES) * Math.PI) % (Math.PI * 2);
      pose.t += dt;
      return { pose: pose, dx: moving ? dx * SPEED : 0, dy: moving ? dy * SPEED : 0 };
    };
  }

  // Cells of the 12 x 10 pixel grid that lie wholly inside the hitbox ("#"); "." cells must stay empty.
  var PIXEL_MASK_12x10 = ["...######...", "..########..", "############", "############", "############", "############", "############", "############", "..########..", "...######..."];
  var api = { PIXEL_MASK_12x10: PIXEL_MASK_12x10, OCTAGON: OCTAGON, C: C, PLAYER_WHITE: PLAYER_WHITE, inside: inside, makePen: makePen, checkDesign: checkDesign, drawDesign: drawDesign, strokeHitbox: strokeHitbox, walker: walker, HALF_W_TILES: HALF_W_TILES, HALF_H_TILES: HALF_H_TILES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SkinAPI = api;
  if (!root.DESIGNS) root.DESIGNS = [];
})(typeof globalThis !== "undefined" ? globalThis : this);
