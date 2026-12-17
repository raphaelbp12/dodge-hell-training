function rect(u0, v0, u1, v1) { return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; }

DESIGNS.push({ name: "Lantern Warden", idea: "A lantern frame whose ember core sways against the movement and flickers faster as it speeds up.",
  draw: function (p, pose) {
    var C = p.C, m = pose.motion, sx = -pose.facingX * 0.16 * m, sy = -pose.facingY * 0.16 * m;
    var fl = Math.sin(pose.t * (5 + 16 * m)) * 0.05 * (0.4 + m);
    p.inset(0.1, C.shadow);
    p.circle(sx, sy, 0.72 + fl, C.ember, 0.3);
    p.circle(sx, sy, 0.5 + fl, C.ember, 0.6);
    p.circle(sx, sy, 0.3 + fl, C.paleGold);
    p.poly(rect(-0.62, -0.82, -0.46, 0.82), C.brass);
    p.poly(rect(0.46, -0.82, 0.62, 0.82), C.brass);
    p.poly(rect(-0.62, -0.84, 0.62, -0.68), C.brass);
    p.poly(rect(-0.62, 0.68, 0.62, 0.84), C.brass);
    p.poly(rect(-0.1, -0.84, 0.1, -0.68), C.brass);
  } });

DESIGNS.push({ name: "Treadwalker", idea: "A small tracked walker: the tread marks scroll with each step and a lamp on the dome turns toward the movement.",
  draw: function (p, pose) {
    var C = p.C, m = pose.motion, dir = pose.facingY < -0.3 ? -1 : 1, off = (pose.stride / Math.PI) * 0.35 * dir;
    p.inset(0.1, C.stoneDark);
    [-1, 1].forEach(function (s) {
      p.poly([[s * 0.88, -0.45], [s * 0.78, -0.68], [s * 0.46, -0.68], [s * 0.46, 0.68], [s * 0.78, 0.68], [s * 0.88, 0.45]], C.shadow);
      for (var k = -1; k < 5; k++) {
        var v = -0.62 + ((k * 0.35 + off % 0.35 + 0.35) % 1.4);
        if (v > -0.64 && v < 0.6) p.poly(rect(Math.min(s * 0.5, s * 0.84), v, Math.max(s * 0.5, s * 0.84), v + 0.1), C.stone);
      }
    });
    var fx = pose.facingX * 0.12 * m, fy = pose.facingY * 0.12 * m;
    p.circle(fx, fy, 0.4, C.steel);
    p.circle(fx - 0.08, fy - 0.1, 0.18, C.sage, 0.7);
    p.circle(fx + pose.facingX * 0.3, fy + pose.facingY * 0.3, 0.1, C.paleGold);
  } });

DESIGNS.push({ name: "Hooded Pilgrim", idea: "A wine robe and a purple hood seen from above; the hem panels swing alternately with each step.",
  draw: function (p, pose) {
    var C = p.C, m = pose.motion, sw = Math.sin(pose.stride) * 0.12 * m, lean = pose.facingX * 0.1 * m;
    p.inset(0.1, C.cape);
    p.poly(rect(-0.7, 0.3 + sw, -0.03, 0.76 + sw), "#A83850");
    p.poly(rect(0.03, 0.3 - sw, 0.7, 0.76 - sw), "#3E0F1B");
    p.poly(rect(-0.7, 0.26, 0.7, 0.32), C.shadow, 0.6);
    p.ellipse(lean, -0.3, 0.56, 0.52, C.royal);
    p.poly(rect(lean - 0.03, -0.78, lean + 0.03, -0.02), "#33194F");
    p.ellipse(lean - 0.12, -0.48, 0.2, 0.16, "#8A5EB8", 0.8);
    p.poly([[-0.14, 0.12], [0.1, 0.12], [0.16, 0.3], [-0.2, 0.3]], C.paleGold);
    p.circle(-0.02, 0.16, 0.1, C.gold);
  } });

DESIGNS.push({ name: "Great Helm", idea: "A knight's great helm in steel with a thin cross-shaped slit, rivets and a crest that bobs per step.",
  draw: function (p, pose) {
    var C = p.C, m = pose.motion, bob = Math.abs(Math.sin(pose.stride)) * 0.1 * m, tilt = pose.facingX * 0.25 * m;
    p.inset(0.1, C.steel);
    p.inset(0.3, "#4F7886");
    p.poly([[-0.1 + tilt, -0.84 + bob], [0.1 + tilt, -0.84 + bob], [0.08, -0.42], [-0.08, -0.42]], C.paleGold);
    p.poly(rect(-0.6, -0.04, 0.6, 0.1), C.shadow);
    p.poly(rect(-0.06, -0.36, 0.06, 0.6), C.shadow);
    [[-0.66, -0.5], [0.66, -0.5], [-0.66, 0.5], [0.66, 0.5]].forEach(function (r) { p.circle(r[0] * 0.85, r[1] * 0.85, 0.07, C.white); });
  } });

DESIGNS.push({ name: "Gyro Sphere", idea: "Gimbal rings that roll in the direction of travel while an amber core leans toward the facing.",
  draw: function (p, pose) {
    var C = p.C, m = pose.motion, a = pose.stride * 0.8 + pose.t * 0.2 * (1 - m), turn = Math.atan2(pose.facingY, pose.facingX);
    p.inset(0.1, "#1C2744");
    p.ellipse(0, 0, 0.84, 0.84, C.moon);
    p.ellipse(0, 0, 0.7, 0.7, "#1C2744");
    p.ellipse(0, 0, 0.62 * Math.abs(Math.cos(a)) + 0.07, 0.62, C.night, 1, turn);
    p.ellipse(0, 0, 0.62 * Math.abs(Math.sin(a)) + 0.07, 0.62, C.moon, 1, turn);
    p.ellipse(0, 0, 0.5 * Math.abs(Math.sin(a)) + 0.04, 0.5, "#1C2744", 1, turn);
    p.circle(pose.facingX * 0.14 * m, pose.facingY * 0.14 * m, 0.27, C.ember);
    p.circle(pose.facingX * 0.14 * m - 0.07, pose.facingY * 0.14 * m - 0.08, 0.1, C.paleGold);
  } });
