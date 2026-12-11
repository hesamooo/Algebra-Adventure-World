(function (root) {
  "use strict";

  function populate(add) {
    if (typeof add !== "function") throw new TypeError("World detail builder requires the add function.");
    let count = 0;
    const put = (...args) => { add(...args); count += 1; };

    // Raised sidewalks and clear lane markings around the central cross roads.
    put(-8, 0.02, 0, 2.2, 0.12, 210, "#999b89");
    put(8, 0.02, 0, 2.2, 0.12, 210, "#999b89");
    put(0, 0.02, -8, 210, 0.12, 2.2, "#999b89");
    put(0, 0.02, 8, 210, 0.12, 2.2, "#999b89");
    for (let z = -96; z <= 96; z += 14) put(0, 0.015, z, 0.28, 0.035, 5.2, "#e3d8b8");
    for (let x = -96; x <= 96; x += 14) put(x, 0.015, 0, 5.2, 0.035, 0.28, "#e3d8b8");
    for (let i = -4; i <= 4; i += 1) {
      put(i * 1.25, 0.04, -7.2, 0.78, 0.05, 2.2, "#e7e0ca");
      put(i * 1.25, 0.04, 7.2, 0.78, 0.05, 2.2, "#e7e0ca");
    }

    // Low-cost street lamps: static geometry is merged by the existing world batcher.
    for (let z = -84; z <= 84; z += 28) {
      for (const x of [-10.2, 10.2]) {
        put(x, 2.0, z, 0.20, 4.0, 0.20, "#46565a");
        put(x, 4.08, z, 0.72, 0.28, 0.72, "#e8d7a2");
        put(x + (x < 0 ? 0.30 : -0.30), 3.76, z, 0.72, 0.12, 0.12, "#46565a");
      }
    }
    for (let x = -84; x <= 84; x += 28) {
      for (const z of [-10.2, 10.2]) {
        put(x, 2.0, z, 0.20, 4.0, 0.20, "#46565a");
        put(x, 4.08, z, 0.72, 0.28, 0.72, "#e8d7a2");
        put(x, 3.76, z + (z < 0 ? 0.30 : -0.30), 0.12, 0.12, 0.72, "#46565a");
      }
    }

    // Riverside nature strip east of the existing city, with a traversable bridge.
    put(94, -0.08, 0, 13, 0.12, 210, "#4f9bb1");
    put(85.8, -0.02, 0, 2.2, 0.16, 210, "#b7a77e");
    put(102.2, -0.02, 0, 2.2, 0.16, 210, "#b7a77e");
    put(94, 0.42, 0, 25, 0.60, 8.5, "#8f7658");
    put(94, 1.02, -3.9, 25, 0.82, 0.24, "#d0b486");
    put(94, 1.02, 3.9, 25, 0.82, 0.24, "#d0b486");
    put(79, 0.08, 0, 16, 0.12, 4.2, "#b9a783");

    // A compact woodland park in the southwest, away from the existing quest hubs.
    put(-91, -0.02, 70, 31, 0.14, 49, "#7e9867");
    put(-91, 0.08, 70, 4.4, 0.16, 43, "#b8a27e");
    const tree = (x, z, scale) => {
      put(x, 0.62 * scale, z, 0.32 * scale, 1.24 * scale, 0.32 * scale, "#715139");
      put(x, 1.55 * scale, z, 1.45 * scale, 1.48 * scale, 1.45 * scale, "#39794b");
      put(x - 0.28 * scale, 1.92 * scale, z + 0.08 * scale, 1.02 * scale, 1.05 * scale, 1.02 * scale, "#4c9053");
      put(x + 0.20 * scale, 1.82 * scale, z - 0.10 * scale, 0.95 * scale, 0.96 * scale, 0.95 * scale, "#5a9b58");
    };
    for (const x of [-104, -96, -86, -78]) {
      tree(x, 48, 0.9);
      tree(x, 91, 0.82);
    }
    for (const z of [57, 69, 81]) {
      tree(-105, z, 0.78);
      tree(-77, z, 0.82);
    }

    // Benches, rocks and a readable park entrance sign.
    for (const z of [61, 82]) {
      put(-91, 0.48, z, 3.2, 0.18, 0.72, "#8d6849");
      put(-91, 0.82, z - 0.30, 3.2, 0.72, 0.16, "#8d6849");
      put(-92.1, 0.20, z, 0.16, 0.42, 0.16, "#4f5551");
      put(-89.9, 0.20, z, 0.16, 0.42, 0.16, "#4f5551");
    }
    for (let i = 0; i < 7; i += 1) put(-102 + i * 3.2, 0.38, 95, 1.0, 0.75, 0.9, i % 2 ? "#77766f" : "#8c897e");
    put(-91, 1.9, 47, 0.22, 3.8, 0.22, "#594a38");
    put(-91, 3.12, 47, 6.8, 1.55, 0.32, "#d8c18d");
    put(-91, 3.12, 47.20, 5.8, 0.82, 0.10, "#4e6b64");

    return { count, districts: ["مرکز شهری", "رودخانه شرقی", "پارک جنگلی جنوب‌غربی"] };
  }

  const api = { populate };
  if (root) root.AlgebraWorldDetails = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
