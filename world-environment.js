(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.AlgebraWorldEnvironment = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function decorateWorld(helpers) {
    if (!helpers || typeof helpers.add !== "function" || typeof helpers.tree !== "function") {
      throw new Error("world decoration requires drawing helpers");
    }

    let staticObjects = 0;
    let routeSegments = 0;
    let lamps = 0;
    let rocks = 0;
    let trees = 0;

    function add(x, y, z, sx, sy, sz, color, rotation) {
      helpers.add(x, y, z, sx, sy, sz, color, rotation || 0);
      staticObjects += 1;
    }

    function point(angle, distance, side) {
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);
      return {
        x: dx * distance - dz * (side || 0),
        z: dz * distance + dx * (side || 0)
      };
    }

    for (let route = 0; route < 12; route += 1) {
      const angle = -Math.PI / 2 + route * Math.PI * 2 / 12;
      const rotation = Math.atan2(Math.cos(angle), Math.sin(angle));

      // Seven broad paving stones per route form a readable radial trail.
      for (let distance = 26; distance <= 74; distance += 8) {
        const p = point(angle, distance, 0);
        add(p.x, 0.018, p.z, 5.6, 0.12, 8.2, "#b8aa8c", rotation);
        routeSegments += 1;
      }

      // Warm street lights sit outside the walkable line.
      [36, 64].forEach(distance => {
        [-1, 1].forEach(side => {
          const p = point(angle, distance, side * 6.4);
          add(p.x, 2.45, p.z, 0.28, 4.9, 0.28, "#4e5a57");
          add(p.x, 4.95, p.z, 0.95, 0.32, 0.95, "#e4c978");
          lamps += 1;
        });
      });

      // Tree groves and rock clusters create softer natural borders.
      [-1, 1].forEach(side => {
        const grove = point(angle, 48, side * 13);
        helpers.tree(grove.x, grove.z, 0.9);
        trees += 1;

        const rock = point(angle, 94, side * 11);
        add(rock.x, 0.72, rock.z, 3.2, 1.45, 2.8, "#7b8077", rotation * 0.4);
        add(rock.x + Math.cos(angle) * 1.2, 1.35, rock.z + Math.sin(angle) * 1.2,
          1.7, 1.25, 1.8, "#92968c", rotation * 0.25);
        rocks += 1;
      });

      // Small district signboards sit beside the approach, not in the path.
      const sign = point(angle, 80, 8.5);
      add(sign.x, 1.2, sign.z, 0.24, 2.4, 0.24, "#70543b");
      add(sign.x, 2.28, sign.z, 2.25, 0.95, 0.22, "#d7c398", rotation);
    }

    // A quiet green ring and seating make the central plaza feel inhabited.
    for (let i = 0; i < 8; i += 1) {
      const angle = i * Math.PI / 4;
      const p = point(angle, 18, 0);
      helpers.tree(p.x, p.z, 0.68);
      trees += 1;
    }
    for (let i = 0; i < 4; i += 1) {
      const angle = i * Math.PI / 2;
      const p = point(angle, 11, 0);
      const rotation = angle;
      add(p.x, 0.6, p.z, 2.8, 0.25, 0.7, "#725b43", rotation);
      add(p.x, 0.96, p.z - 0.2, 2.8, 0.65, 0.18, "#94734f", rotation);
    }

    // Low hills and boulders make the edge of the map less empty.
    const outskirts = [-Math.PI / 4, Math.PI / 4, 3 * Math.PI / 4, 5 * Math.PI / 4];
    outskirts.forEach((angle, index) => {
      const p = point(angle, 100, 0);
      add(p.x, 1.25, p.z, 15 + index * 1.5, 2.5, 12, "#75845f", angle);
      add(p.x + Math.cos(angle) * 4, 2.65, p.z + Math.sin(angle) * 4,
        5.2, 3.4, 5.2, "#7c8178", angle * 0.5);
    });

    return { routes: 12, routeSegments, lamps, rocks, trees, staticObjects };
  }

  return { decorateWorld };
});
