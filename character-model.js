(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.AlgebraCharacter = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function createPose(options) {
    const state = options || {};
    const phase = Number.isFinite(state.walkPhase) ? state.walkPhase : 0;
    const time = Number.isFinite(state.time) ? state.time : 0;
    const moving = state.moving === true;
    const running = state.running === true;
    const jumping = state.jumping === true;
    const stride = moving ? (running ? 0.72 : 0.46) : 0;
    const swing = Math.sin(phase) * stride;
    const leftLeg = jumping ? -0.24 : (swing === 0 ? 0 : swing);
    const rightLeg = jumping ? 0.24 : (swing === 0 ? 0 : -swing);
    const leftArm = jumping ? -0.56 : (swing === 0 ? 0 : -swing * 0.78);
    const rightArm = jumping ? 0.56 : (swing === 0 ? 0 : swing * 0.78);

    return {
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      jumping,
      bodyBob: jumping ? 0.06 : (moving
        ? Math.abs(Math.sin(phase * 2)) * (running ? 0.075 : 0.035)
        : Math.max(0, Math.sin(time * 1.7)) * 0.018),
      torsoLean: jumping ? -0.08 : (moving ? (running ? 0.13 : 0.055) : 0),
      headTilt: jumping ? -0.06 : (moving ? -swing * 0.07 : 0)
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
      jumping: Number.isFinite(actor.y) && actor.y > 0.05,
      time: Number.isFinite(time) ? time : 0
    });
    const bodyY = pose.bodyBob;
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

    // Backpack and torso layers.
    part(0, 1.36 + bodyY, -0.31, 0.48, 0.74, 0.24, "#6f5943", 0, 0);
    part(0, 1.37 + bodyY, 0, 0.72, 0.82, 0.48, "#314f60", 0, 0);
    part(0, 1.48 + bodyY, 0.245, 0.39, 0.52, 0.045, "#e2d4b7", pose.torsoLean, 0);
    part(0, 1.02 + bodyY, 0.02, 0.73, 0.16, 0.49, "#73513d", 0, 0);
    part(0, 1.88 + bodyY, 0.02, 0.42, 0.13, 0.43, "#d4a65e", 0, 0);
    part(0, 1.76 + bodyY, 0.255, 0.11, 0.26, 0.045, "#e9c66c", 0, 0);
    part(0, 1.92 + bodyY, 0, 0.27, 0.2, 0.27, "#c99b76", 0, 0);

    // Head, hair, face and ears.
    part(0, 2.2 + bodyY, 0.015, 0.62, 0.62, 0.57, "#c99472", pose.headTilt, 0);
    part(0, 2.48 + bodyY, -0.015, 0.66, 0.2, 0.61, "#493a32", 0, 0);
    part(-0.285, 2.31 + bodyY, -0.01, 0.12, 0.28, 0.48, "#493a32", 0, 0);
    part(0.285, 2.31 + bodyY, -0.01, 0.12, 0.28, 0.48, "#493a32", 0, 0);
    part(-0.13, 2.22 + bodyY, 0.303, 0.075, 0.07, 0.035, "#25343b", 0, 0);
    part(0.13, 2.22 + bodyY, 0.303, 0.075, 0.07, 0.035, "#25343b", 0, 0);
    part(0, 2.12 + bodyY, 0.31, 0.09, 0.08, 0.045, "#a66d54", 0, 0);
    part(-0.335, 2.17 + bodyY, 0.01, 0.1, 0.16, 0.15, "#c99472", 0, 0);
    part(0.335, 2.17 + bodyY, 0.01, 0.1, 0.16, 0.15, "#c99472", 0, 0);

    // Articulated arms and gloves.
    const leftShoulder = { x: -0.43, y: 1.72 + bodyY, z: 0 };
    const rightShoulder = { x: 0.43, y: 1.72 + bodyY, z: 0 };
    const leftElbow = segment(leftShoulder.x, leftShoulder.y, leftShoulder.z, 0.43, 0.23, 0.25, pose.leftArm, "#314f60");
    const rightElbow = segment(rightShoulder.x, rightShoulder.y, rightShoulder.z, 0.43, 0.23, 0.25, pose.rightArm, "#314f60");
    const elbowBend = actor.isMoving ? 0.22 : 0.1;
    const leftHand = segment(leftElbow.x, leftElbow.y, leftElbow.z, 0.39, 0.19, 0.2, pose.leftArm + elbowBend, "#c99472");
    const rightHand = segment(rightElbow.x, rightElbow.y, rightElbow.z, 0.39, 0.19, 0.2, pose.rightArm + elbowBend, "#c99472");
    part(leftHand.x, leftHand.y - 0.06, leftHand.z + 0.035, 0.2, 0.17, 0.2, "#5c4639", 0, 0);
    part(rightHand.x, rightHand.y - 0.06, rightHand.z + 0.035, 0.2, 0.17, 0.2, "#5c4639", 0, 0);

    // Articulated legs, knees and boots.
    const leftHip = { x: -0.19, y: 0.96 + bodyY, z: 0 };
    const rightHip = { x: 0.19, y: 0.96 + bodyY, z: 0 };
    const leftKnee = segment(leftHip.x, leftHip.y, leftHip.z, 0.43, 0.27, 0.29, pose.leftLeg, "#40515d");
    const rightKnee = segment(rightHip.x, rightHip.y, rightHip.z, 0.43, 0.27, 0.29, pose.rightLeg, "#40515d");
    const leftLower = segment(leftKnee.x, leftKnee.y, leftKnee.z, 0.42, 0.23, 0.25, pose.leftLeg * 0.42, "#344552");
    const rightLower = segment(rightKnee.x, rightKnee.y, rightKnee.z, 0.42, 0.23, 0.25, pose.rightLeg * 0.42, "#344552");
    part(leftLower.x, leftLower.y - 0.035, leftLower.z + 0.12, 0.3, 0.16, 0.43, "#493d36", 0, 0);
    part(rightLower.x, rightLower.y - 0.035, rightLower.z + 0.12, 0.3, 0.16, 0.43, "#493d36", 0, 0);

    return parts;
  }

  return { createPose, drawCharacter };
});
