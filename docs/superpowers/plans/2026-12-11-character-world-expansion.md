# Character and Open-World Visual Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the hero and environment visuals while preserving the current WebGL game and all existing educational content.

**Architecture:** Keep the custom WebGL renderer and add two isolated visual modules: one for the articulated player and one for static exploration scenery. Load both before the existing game loop and pass their geometry through existing draw helpers and the current static-world batch.

**Tech Stack:** JavaScript, custom WebGL, Node.js built-in test runner, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-11-character-world-expansion-design.md`

## Global Constraints
- Do not change `academy-data.js`, `academy.js`, `data.js`, `world-mode.js`, or `study-tools.js`.
- Preserve all 87 academy topics, 12 world regions, current missions, calculator, guide, local saves and rewards.
- Do not replace the current WebGL renderer or add a mandatory remote runtime dependency.
- Keep new environment geometry in the static-world batch.
- Character and environment modules must remain optional-safe, with the current fallback character retained.

## Review Focus
- First-run load ordering when either visual module fails to load.
- Character poses at idle, walk, run and airborne states; confirm no NaN transforms.
- Camera-relative movement and facing direction with non-zero camera yaw.
- Static environment decorations remain inside map bounds and do not block the path to NPCs.
- Existing academy and study-tool scripts remain loaded and untouched.

---

### Task 1: Articulated character

**Files:**
- Create: `character-model.js`
- Modify: `game.js`
- Modify: `index.html`
- Test: `tests/character-model.test.js`
- Test: `tests/game-visual-integration.test.js`

**Interfaces:**
- Produces: `createPose(options)` and `drawCharacter(scene, actor, time)` on `window.AlgebraCharacter`.
- Consumes: existing `box(x,y,z,sx,sy,sz,color,rotation)` draw helper and actor position, yaw, walk phase, movement, running and jump height.

- [x] Add pose tests for idle, opposite limb swing, faster running cadence and airborne pose.
- [x] Add articulated low-poly character using existing box geometry.
- [x] Extend rotation handling to accept Euler rotations while preserving numeric Y-rotation calls.
- [x] Connect movement flags and airborne height to the existing game loop.
- [ ] Verify visual animation in a real browser across all poses.

### Task 2: Open-world visual dressing

**Files:**
- Create: `world-environment.js`
- Modify: `game.js`
- Test: `tests/world-environment.test.js`

**Interfaces:**
- Produces: `decorateWorld({add, tree})` on `window.AlgebraWorldEnvironment`.
- Consumes: existing static object and tree helpers before `buildStaticWorld()`.

- [x] Add tests for twelve routes, path segment count, street lamps, rocks and vegetation.
- [x] Add route paving, signboards, lighting, tree groves, rocks, benches and low hills.
- [x] Insert the decorations before the existing static geometry batch is built.
- [ ] Inspect navigation in a live browser and adjust collisions if needed.

### Task 3: Preserve learning integration and verify

**Files:**
- Modify: `README.md`
- Test: `tests/game-visual-integration.test.js`
- Existing educational files: read-only

**Interfaces:**
- Keep the existing `AlgebraGameAPI` and `AlgebraWorldScene` contract unchanged.

- [x] Add integration assertions for script order and visual module hooks.
- [x] Keep academy and study-tool script tags in the page.
- [ ] Run the complete GitHub Actions suite and inspect the PR diff.
- [ ] Perform manual browser verification on the target device.

**Verification command:** `node --check` for all root JavaScript files and `node --test tests/*.test.js`.
**Expected:** all syntax checks pass and every test reports PASS.
