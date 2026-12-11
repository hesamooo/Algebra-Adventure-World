(function (root) {
  "use strict";

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const DEFAULT_STATE = Object.freeze({
    phase: 0,
    idleTime: 0,
    moveWeight: 0,
    land: 0,
    airborne: false,
    mode: "idle"
  });

  function createState() {
    return {
      phase: 0,
      idleTime: 0,
      moveWeight: 0,
      land: 0,
      airborne: false,
      mode: "idle"
    };
  }

  function updateState(state, input, deltaTime) {
    if (!state || typeof state !== "object") throw new TypeError("A character animation state is required.");
    const dt = clamp(Number(deltaTime) || 0, 0, 0.05);
    const moving = Boolean(input && input.moving);
    const running = Boolean(input && input.running && moving);
    const airborne = Boolean(input && input.airborne);
    const turning = Boolean(input && input.turning);
    const wasAirborne = state.airborne;

    state.idleTime += dt;
    state.phase += dt * (running ? 15 : moving ? 10 : 2.2);
    const targetMove = moving ? 1 : 0;
    state.moveWeight += (targetMove - state.moveWeight) * (1 - Math.exp(-dt * 11));
    state.land = wasAirborne && !airborne ? 1 : Math.max(0, state.land - dt * 4.5);
    state.airborne = airborne;

    if (airborne) state.mode = "jump";
    else if (state.land > 0.05) state.mode = "land";
    else if (running) state.mode = "run";
    else if (moving) state.mode = "walk";
    else if (turning) state.mode = "turn";
    else state.mode = "idle";

    return state;
  }

  function draw(box, actor, state) {
    if (typeof box !== "function") throw new TypeError("A box drawing function is required.");
    if (!actor || !Number.isFinite(actor.x) || !Number.isFinite(actor.z)) {
      throw new TypeError("A character position is required.");
    }

    const s = state || DEFAULT_STATE;
    const x = actor.x;
    const z = actor.z;
    const baseY = Number(actor.y) || 0;
    const yaw = Number(actor.yaw) || 0;
    const isHero = Boolean(actor.isHero);
    const shirt = actor.color || (isHero ? "#d99a45" : "#5d91a0");
    const pants = isHero ? "#314b61" : "#3d5058";
    const skin = "#c98f70";
    const hair = isHero ? "#45352e" : "#354047";
    const move = clamp(Number(s.moveWeight) || 0, 0, 1);
    const phase = Number(s.phase) || 0;
    const jump = clamp(baseY / 1.6, 0, 1);
    const stride = Math.sin(phase) * move;
    const running = s.mode === "run";
    const armSwing = stride * (running ? 0.82 : 0.58);
    const legSwing = stride * (running ? 0.78 : 0.60);
    const idleBreath = Math.sin((Number(s.idleTime) || 0) * 2.2) * 0.012;
    const landingCrouch = clamp(Number(s.land) || 0, 0, 1) * 0.10;
    const bob = idleBreath + Math.abs(Math.sin(phase * 2)) * move * 0.035 - landingCrouch;

    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    function part(localX, localY, localZ, sx, sy, sz, color, rotX, rotZ) {
      const worldX = x + localX * cos + localZ * sin;
      const worldZ = z - localX * sin + localZ * cos;
      box(worldX, baseY + localY + bob, worldZ, sx, sy, sz, color, yaw, rotX || 0, rotZ || 0);
    }

    // Torso, waist and collar.
    part(0, 1.30, 0, 0.72, 0.92, 0.43, shirt);
    part(0, 0.86, 0.015, 0.70, 0.12, 0.45, "#293c48");
    part(0, 1.77, 0.015, 0.33, 0.16, 0.38, "#e6c78a");
    part(0, 1.91, 0, 0.22, 0.18, 0.22, skin);

    // Head and readable facial details.
    part(0, 2.22, 0, 0.55, 0.60, 0.50, skin);
    part(0, 2.50, -0.005, 0.58, 0.19, 0.55, hair);
    part(-0.26, 2.32, -0.005, 0.10, 0.30, 0.48, hair);
    part(0.26, 2.32, -0.005, 0.10, 0.30, 0.48, hair);
    part(-0.13, 2.23, 0.255, 0.07, 0.07, 0.035, "#26343a");
    part(0.13, 2.23, 0.255, 0.07, 0.07, 0.035, "#26343a");
    part(0, 2.11, 0.275, 0.07, 0.08, 0.045, "#b9785d");

    // Arms swing in opposition to the legs.
    const leftArm = -armSwing - jump * 0.28;
    const rightArm = armSwing - jump * 0.28;
    part(-0.48, 1.43, 0, 0.23, 0.62, 0.25, shirt, leftArm);
    part(0.48, 1.43, 0, 0.23, 0.62, 0.25, shirt, rightArm);
    part(-0.49, 1.04, 0.035, 0.19, 0.27, 0.20, skin, leftArm);
    part(0.49, 1.04, 0.035, 0.19, 0.27, 0.20, skin, rightArm);

    // Legs and boots use a separate swing for a visible gait cycle.
    part(-0.19, 0.54 - landingCrouch * 0.25, 0, 0.27, 0.66, 0.29, pants, -legSwing);
    part(0.19, 0.54 - landingCrouch * 0.25, 0, 0.27, 0.66, 0.29, pants, legSwing);
    part(-0.19, 0.15, 0.07, 0.31, 0.20, 0.43, "#28363c", -legSwing * 0.5);
    part(0.19, 0.15, 0.07, 0.31, 0.20, 0.43, "#28363c", legSwing * 0.5);

    if (isHero) {
      // Backpack and a bright chest emblem distinguish the player from NPCs.
      part(0, 1.36, -0.28, 0.40, 0.52, 0.18, "#36566a");
      part(0, 1.42, 0.235, 0.22, 0.25, 0.06, "#f1d17c");
      part(0, 1.42, 0.275, 0.09, 0.11, 0.035, "#3f6572");
    }
  }

  const api = { createState, updateState, draw };
  if (root) root.AlgebraCharacterRig = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
