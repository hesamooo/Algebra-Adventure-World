(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.AlgebraCharacter = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  // Local +Z is the hero's forward direction. All pieces are lightweight
  // cuboids so the character works in the game's existing WebGL renderer.
  function createPose(options) {
    const state = options || {};
    const phase = Number.isFinite(state.walkPhase) ? state.walkPhase : 0;
    const time = Number.isFinite(state.time) ? state.time : 0;
    const moving = state.moving === true;
    const running = state.running === true;
    const jumping = state.jumping === true;
    const gait = moving ? Math.sin(phase) : 0;
    const stride = running ? 0.72 : 0.43;
    const swing = gait * stride;

    return {
      leftLeg: jumping ? -0.34 : swing,
      rightLeg: jumping ? 0.34 : (swing === 0 ? 0 : -swing),
      leftArm: jumping ? -1.95 : (swing === 0 ? 0 : -swing * 0.82),
      rightArm: jumping ? 1.95 : (swing === 0 ? 0 : swing * 0.82),
      kneeBend: jumping ? 0.5 : (running ? Math.max(0, -Math.cos(phase)) * 0.34 : 0.08),
      jumping,
      bodyBob: jumping ? 0.08 : (moving
        ? Math.abs(Math.sin(phase * 2)) * (running ? 0.085 : 0.035)
        : Math.max(0, Math.sin(time * 1.7)) * 0.018),
      torsoLean: jumping ? -0.08 : (moving ? (running ? 0.14 : 0.045) : 0),
      headTilt: jumping ? -0.06 : (moving ? -gait * 0.045 : 0)
    };
  }

  function drawCharacter(scene, actor, time) {
    if (!scene || typeof scene.box !== "function" || !actor) return 0;

    const originX = Number.isFinite(actor.x) ? actor.x : 0;
    const originY = Number.isFinite(actor.y) ? actor.y : 0;
    const originZ = Number.isFinite(actor.z) ? actor.z : 0;
    const yaw = Number.isFinite(actor.yaw) ? actor.yaw : 0;
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const pose = createPose({
      walkPhase: Number.isFinite(actor.walk) ? actor.walk : 0,
      moving: actor.isMoving === true,
      running: actor.isRunning === true,
      jumping: (Number.isFinite(actor.y) && actor.y > 0.05)
        || (Number.isFinite(actor.vy) && actor.vy > 0.05),
      time: Number.isFinite(time) ? time : 0
    });
    const bob = pose.bodyBob;
    let parts = 0;

    function part(x, y, z, sx, sy, sz, tint, rx, rz) {
      const worldX = originX + x * cosYaw + z * sinYaw;
      const worldZ = originZ - x * sinYaw + z * cosYaw;
      scene.box(
        worldX, originY + y, worldZ, sx, sy, sz, tint,
        { rx: rx || 0, ry: yaw, rz: rz || 0 }
      );
      parts += 1;
    }

    function segment(pivotX, pivotY, pivotZ, length, width, depth, angle, tint) {
      const endY = pivotY - Math.cos(angle) * length;
      const endZ = pivotZ + Math.sin(angle) * length;
      part(
        pivotX,
        pivotY - Math.cos(angle) * length * 0.5,
        pivotZ + Math.sin(angle) * length * 0.5,
        width, length, depth, tint, angle, 0
      );
      return { x: pivotX, y: endY, z: endZ };
    }

    // Backpack and padded red hood, visible behind the shoulders.
    part(0, 1.52 + bob, -0.39, 0.58, 0.78, 0.3, "#263b52");
    part(0, 1.24 + bob, -0.56, 0.42, 0.28, 0.1, "#3c5268");
    part(0, 1.54 + bob, -0.57, 0.31, 0.22, 0.08, "#536a80");
    part(0, 1.96 + bob, -0.17, 0.59, 0.42, 0.28, "#a9272b");
    part(0, 1.88 + bob, -0.02, 0.48, 0.19, 0.2, "#d43b35");

    // White pi shirt, red open hoodie, zipper, belt and backpack straps.
    part(0, 1.47 + bob, 0.015, 0.51, 0.79, 0.48, "#b92e32", pose.torsoLean, 0);
    part(0, 1.47 + bob, 0.265, 0.34, 0.61, 0.045, "#eee9df", pose.torsoLean, 0);
    part(-0.235, 1.47 + bob, 0.285, 0.11, 0.63, 0.06, "#d33b36", pose.torsoLean, 0);
    part(0.235, 1.47 + bob, 0.285, 0.11, 0.63, 0.06, "#d33b36", pose.torsoLean, 0);
    part(0, 1.75 + bob, 0.302, 0.045, 0.09, 0.035, "#d6b06d");
    // Three raised bars form the pi symbol on the shirt.
    part(0, 1.61 + bob, 0.299, 0.23, 0.045, 0.025, "#29333b");
    part(-0.075, 1.49 + bob, 0.299, 0.045, 0.22, 0.025, "#29333b");
    part(0.075, 1.49 + bob, 0.299, 0.045, 0.22, 0.025, "#29333b");
    part(-0.28, 1.57 + bob, 0.205, 0.075, 0.66, 0.09, "#263c50", 0, -0.13);
    part(0.28, 1.57 + bob, 0.205, 0.075, 0.66, 0.09, "#263c50", 0, 0.13);
    part(0, 1.03 + bob, 0.02, 0.7, 0.15, 0.48, "#303c49");
    part(0, 1.04 + bob, 0.27, 0.16, 0.13, 0.045, "#d8b56e");
    part(0.31, 1.04 + bob, 0.025, 0.12, 0.1, 0.38, "#4a5660");

    // Neck, face, ears, expressive eyes and layered dark hair.
    part(0, 1.94 + bob, 0.03, 0.22, 0.2, 0.22, "#c99472");
    part(0, 2.25 + bob, 0.035, 0.62, 0.65, 0.57, "#c99472", pose.headTilt, 0);
    part(-0.345, 2.18 + bob, 0.025, 0.105, 0.17, 0.16, "#c99472");
    part(0.345, 2.18 + bob, 0.025, 0.105, 0.17, 0.16, "#c99472");
    part(0, 2.54 + bob, -0.015, 0.69, 0.22, 0.62, "#302b2c");
    part(-0.23, 2.48 + bob, 0.055, 0.22, 0.17, 0.49, "#3b3030");
    part(0.19, 2.48 + bob, 0.07, 0.24, 0.16, 0.48, "#493632");
    part(-0.18, 2.64 + bob, -0.01, 0.2, 0.13, 0.24, "#4b3731", 0, -0.25);
    part(0.03, 2.68 + bob, -0.04, 0.22, 0.12, 0.25, "#382d2b", 0, 0.18);
    part(0.24, 2.59 + bob, -0.02, 0.18, 0.12, 0.25, "#49352f", 0, 0.28);
    part(-0.15, 2.35 + bob, 0.314, 0.16, 0.055, 0.035, "#45322d", 0, -0.08);
    part(0.15, 2.35 + bob, 0.314, 0.16, 0.055, 0.035, "#45322d", 0, 0.08);
    part(-0.13, 2.27 + bob, 0.322, 0.105, 0.09, 0.035, "#f7eee0");
    part(0.13, 2.27 + bob, 0.322, 0.105, 0.09, 0.035, "#f7eee0");
    part(-0.12, 2.27 + bob, 0.345, 0.045, 0.065, 0.025, "#26343a");
    part(0.14, 2.27 + bob, 0.345, 0.045, 0.065, 0.025, "#26343a");
    part(0, 2.16 + bob, 0.35, 0.075, 0.07, 0.06, "#ad765c");
    part(0, 2.08 + bob, 0.337, 0.16, 0.025, 0.025, "#744b42");

    // Sleeves, articulated forearms, fingerless gloves and illuminated wrist tech.
    const leftShoulder = { x: -0.43, y: 1.77 + bob, z: 0 };
    const rightShoulder = { x: 0.43, y: 1.77 + bob, z: 0 };
    const leftElbow = segment(leftShoulder.x, leftShoulder.y, leftShoulder.z, 0.43, 0.27, 0.29, pose.leftArm, "#c73535");
    const rightElbow = segment(rightShoulder.x, rightShoulder.y, rightShoulder.z, 0.43, 0.27, 0.29, pose.rightArm, "#c73535");
    const leftHand = segment(leftElbow.x, leftElbow.y, leftElbow.z, 0.37, 0.23, 0.25, pose.leftArm * 0.74 + 0.12, "#bd3034");
    const rightHand = segment(rightElbow.x, rightElbow.y, rightElbow.z, 0.37, 0.23, 0.25, pose.rightArm * 0.74 + 0.12, "#bd3034");
    part(leftHand.x, leftHand.y - 0.04, leftHand.z + 0.025, 0.22, 0.16, 0.22, "#303b47");
    part(rightHand.x, rightHand.y - 0.04, rightHand.z + 0.025, 0.22, 0.16, 0.22, "#303b47");
    part(leftHand.x, leftHand.y + 0.04, leftHand.z + 0.1, 0.19, 0.07, 0.06, "#c99472");
    part(rightHand.x, rightHand.y + 0.04, rightHand.z + 0.1, 0.19, 0.07, 0.06, "#c99472");
    part(leftHand.x - 0.1, leftHand.y + 0.02, leftHand.z + 0.06, 0.08, 0.12, 0.18, "#222d3a");
    part(leftHand.x - 0.1, leftHand.y + 0.02, leftHand.z + 0.16, 0.07, 0.055, 0.045, "#38c5d5");
    part(rightHand.x + 0.1, rightHand.y + 0.02, rightHand.z + 0.06, 0.08, 0.12, 0.18, "#222d3a");

    // Dark blue cargo trousers, pockets, reinforced knees and sneakers.
    const leftHip = { x: -0.19, y: 0.98 + bob, z: 0 };
    const rightHip = { x: 0.19, y: 0.98 + bob, z: 0 };
    const leftKnee = segment(leftHip.x, leftHip.y, leftHip.z, 0.46, 0.29, 0.31, pose.leftLeg, "#26384b");
    const rightKnee = segment(rightHip.x, rightHip.y, rightHip.z, 0.46, 0.29, 0.31, pose.rightLeg, "#26384b");
    part(-0.34, 0.77 + bob, 0.09, 0.12, 0.23, 0.24, "#34495b");
    part(0.34, 0.77 + bob, 0.09, 0.12, 0.23, 0.24, "#34495b");
    part(-0.19, 0.72 + bob, 0.18, 0.3, 0.22, 0.08, "#4a4b4a");
    part(0.19, 0.72 + bob, 0.18, 0.3, 0.22, 0.08, "#4a4b4a");
    const lowerLeft = segment(leftKnee.x, leftKnee.y, leftKnee.z, 0.43, 0.24, 0.27,
      pose.leftLeg * 0.25 + pose.kneeBend, "#1f3042");
    const lowerRight = segment(rightKnee.x, rightKnee.y, rightKnee.z, 0.43, 0.24, 0.27,
      pose.rightLeg * 0.25 + pose.kneeBend, "#1f3042");
    part(lowerLeft.x, lowerLeft.y - 0.02, lowerLeft.z + 0.12, 0.3, 0.13, 0.1, "#52606a");
    part(lowerRight.x, lowerRight.y - 0.02, lowerRight.z + 0.12, 0.3, 0.13, 0.1, "#52606a");
    part(lowerLeft.x, lowerLeft.y - 0.1, lowerLeft.z + 0.16, 0.33, 0.18, 0.45, "#e3e4df");
    part(lowerRight.x, lowerRight.y - 0.1, lowerRight.z + 0.16, 0.33, 0.18, 0.45, "#e3e4df");
    part(lowerLeft.x, lowerLeft.y - 0.015, lowerLeft.z + 0.2, 0.31, 0.1, 0.3, "#47535e");
    part(lowerRight.x, lowerRight.y - 0.015, lowerRight.z + 0.2, 0.31, 0.1, 0.3, "#47535e");
    part(lowerLeft.x, lowerLeft.y + 0.035, lowerLeft.z + 0.33, 0.22, 0.035, 0.035, "#c83a36");
    part(lowerRight.x, lowerRight.y + 0.035, lowerRight.z + 0.33, 0.22, 0.035, 0.035, "#c83a36");

    return parts;
  }

  return { createPose, drawCharacter };
});
