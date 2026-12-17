(function () {
  function sat(u, v, lim) { var s = Math.abs(u) + Math.abs(v); return s > lim ? [u * lim / s, v * lim / s] : [u, v]; }
  function fac(pose) { var l = Math.hypot(pose.facingX, pose.facingY); return l < 0.01 ? [0, 1] : [pose.facingX / l, pose.facingY / l]; }

  DESIGNS.push({ name: "Carapace", idea: "Two wing-case plates part and flutter at the seam with each step.",
    draw: function (p, pose) {
      var f = fac(pose), m = pose.motion, s = Math.sin(pose.stride * 2) * m, g = 0.05 + 0.1 * m * (0.5 + 0.5 * Math.abs(s));
      p.inset(0.12, "#16222A");
      [-1, 1].forEach(function (d) {
        var dv = d * s * 0.12 + f[1] * 0.05 * m, w = 0.8;
        var pl = [[g, -0.74], [0.42, -0.78], [0.84, -0.48], [0.84, 0.4], [0.5, 0.78], [g, 0.74]];
        p.poly(pl.map(function (q) { return [d * q[0], Math.max(-0.88, Math.min(0.88, q[1] * 0.9 + dv))]; }), "#2F7C80");
        p.poly([[0.66, -0.4], [0.76, -0.3], [0.76, 0.25], [0.66, 0.25]].map(function (q) { return [d * q[0], q[1] + dv * 0.7]; }), "#5FB3B0");
      });
      var c = sat(f[0] * 0.1 * m, f[1] * 0.1 * m, 0.1);
      p.poly([[c[0], c[1] - 0.2], [c[0] + 0.14, c[1]], [c[0], c[1] + 0.2], [c[0] - 0.14, c[1]]], p.C.paleGold);
    } });

  DESIGNS.push({ name: "Ranger", idea: "Forest cloak with quiver strap and buckle; the hem ripples and trails behind.",
    draw: function (p, pose) {
      var f = fac(pose), m = pose.motion, k, pts = [], base = 0.62 - f[1] * 0.1 * m, sh = -f[0] * 0.1 * m;
      p.inset(0.12, "#2E5A3A");
      p.poly([[-0.5, -0.78], [0.5, -0.78], [0.78, -0.3], [0.78, 0.5], [-0.78, 0.5], [-0.78, -0.3]], "#3F7A4D");
      for (k = 0; k <= 8; k++) {
        var u = -0.8 + k * 0.2, v = base + 0.12 * Math.sin(pose.stride * 2 + k * 1.1) * m + 0.02 * Math.sin(pose.t * 1.5 + k);
        v = Math.min(v, 1.38 - Math.abs(u * 0.9 + sh), 0.86);
        pts.push([u * 0.9 + sh, v]);
      }
      p.poly([[-0.72, 0.1]].concat(pts, [[0.72, 0.1]]), "#6FB07A");
      p.poly([[-0.7, -0.78], [-0.45, -0.78], [0.7, 0.3], [0.7, 0.5], [0.5, 0.5], [-0.7, -0.55]], "#6B4A2A");
      p.poly([[-0.76, 0.12], [0.76, 0.12], [0.76, 0.28], [-0.76, 0.28]], "#3B2A1A");
      p.poly([[-0.14, 0.07], [0.14, 0.07], [0.14, 0.33], [-0.14, 0.33]], p.C.paleGold);
    } });

  DESIGNS.push({ name: "Stone Golem", idea: "Three stacked blocks shift per step while ember seams flare on each footfall.",
    draw: function (p, pose) {
      var m = pose.motion, sw = Math.sin(pose.stride) * 0.09 * m, pulse = Math.pow(Math.abs(Math.cos(pose.stride)), 4) * m;
      p.inset(0.12, "#3A3640");
      [-0.25, 0.25].forEach(function (y) { p.poly([[-0.85, y - 0.09], [0.85, y - 0.09], [0.85, y + 0.09], [-0.85, y + 0.09]], p.C.ember, 0.35 + 0.65 * pulse + 0.03 * Math.sin(pose.t * 2)); });
      [[-0.8, -0.3, 0.55, 1, "#A09EA8"], [-0.2, 0.2, 0.8, -1, "#8C8A93"], [0.3, 0.8, 0.55, 1, "#6E6B76"]].forEach(function (b) {
        var d = b[3] * sw, w = b[2], v0 = b[0] + 0.03, v1 = b[1] - 0.03 + (b[0] > 0 ? 0 : 0);
        p.poly([[-w + d, v0], [w + d, v0], [w + d, v1], [-w + d, v1]].map(function (q) { return [Math.max(-0.88, Math.min(0.88, q[0])), q[1]]; }), b[4]);
        p.poly([[-w + d + 0.1, v0 + 0.08], [w + d - 0.1, v0 + 0.08], [w + d - 0.1, v0 + 0.16], [-w + d + 0.1, v0 + 0.16]], "#D0CED6", 0.5);
      });
    } });

  DESIGNS.push({ name: "Arcanist", idea: "Night-blue robe with a rune circle; three light motes orbit, leaning toward facing.",
    draw: function (p, pose) {
      var f = fac(pose), m = pose.motion, k, a;
      p.inset(0.12, "#1B2650");
      p.inset(0.3, "#27387A");
      p.circle(0, 0.05, 0.55, "#9BBBEA");
      p.circle(0, 0.05, 0.42, "#1B2650");
      p.poly([[0, -0.22], [0.2, 0.05], [0, 0.32], [-0.2, 0.05]], "#9BBBEA");
      for (k = 0; k < 3; k++) {
        a = pose.t * (0.8 + 1.5 * m) + pose.stride * 0.5 + k * 2.094;
        var q = sat(Math.cos(a) * 0.62 + f[0] * 0.2 * m, Math.sin(a) * 0.5 + f[1] * 0.2 * m, 1.3);
        p.circle(q[0], q[1], 0.2, "#FFF3C4");
        p.circle(q[0], q[1], 0.11, "#F3DFA3");
      }
    } });

  DESIGNS.push({ name: "Rotor Drone", idea: "Dark chassis with four spinning rotors and a heading bar along facing.",
    draw: function (p, pose) {
      var f = fac(pose), m = pose.motion, ang = pose.stride * 3 + pose.t * 1.5, ang2 = Math.atan2(f[1], f[0]);
      p.inset(0.12, "#262B33");
      p.poly([[-0.4, -0.55], [0.4, -0.55], [0.55, -0.3], [0.55, 0.3], [0.4, 0.55], [-0.4, 0.55], [-0.55, 0.3], [-0.55, -0.3]], "#3E4652");
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d, i) {
        var u = d[0] * 0.64, v = d[1] * 0.5, a = ang * (i % 2 ? -1 : 1);
        p.circle(u, v, 0.34, "#8FA3B0", 0.3 + 0.45 * m);
        [0, Math.PI / 2].forEach(function (o) {
          var c = Math.cos(a + o) * 0.28, n = Math.sin(a + o) * 0.28, w = 0.06;
          p.poly([[u - c - n * w / 0.28 * 0.5 * 0, v - n], [u + c, v + n]].length ? [[u - c + n * 0.2, v - n - c * 0.2], [u + c + n * 0.2, v + n - c * 0.2], [u + c - n * 0.2, v + n + c * 0.2], [u - c - n * 0.2, v - n + c * 0.2]] : [], "#E4ECF0", 1 - 0.55 * m);
        });
        p.circle(u, v, 0.08, "#262B33");
      });
      p.ellipse(f[0] * 0.22, f[1] * 0.18, 0.28, 0.08, p.C.ember, 1, ang2);
    } });
})();
