(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AlgebraRenderGeometry = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const colorCache = new Map();

  function parseColor(hex) {
    const key = String(hex || '').trim().toLowerCase();
    if (colorCache.has(key)) return colorCache.get(key);
    const value = key.replace(/^#/, '');
    if (!/^[0-9a-f]{6}$/.test(value)) throw new TypeError('Expected a six-digit hexadecimal color.');
    const parsed = [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255];
    colorCache.set(key, parsed);
    return parsed;
  }

  function buildStaticGeometry(objects, cubePositions, cubeNormals) {
    if (!Array.isArray(objects)) throw new TypeError('objects must be an array');
    if (!cubePositions || !cubeNormals || cubePositions.length % 3 !== 0 || cubePositions.length !== cubeNormals.length) {
      throw new TypeError('cube positions and normals must be matching xyz arrays');
    }
    const verticesPerObject = cubePositions.length / 3;
    const vertexCount = objects.length * verticesPerObject;
    const positions = new Float32Array(vertexCount * 3);
    const normals = new Float32Array(vertexCount * 3);
    const colors = new Float32Array(vertexCount * 3);
    let cursor = 0;

    for (const object of objects) {
      const sx = Number(object.sx), sy = Number(object.sy), sz = Number(object.sz);
      const x = Number(object.x), y = Number(object.y), z = Number(object.z);
      const angle = Number(object.rot) || 0;
      const cosine = Math.cos(angle), sine = Math.sin(angle);
      const rgb = parseColor(object.c);
      for (let i = 0; i < cubePositions.length; i += 3) {
        const localX = cubePositions[i] * sx;
        const localY = cubePositions[i + 1] * sy;
        const localZ = cubePositions[i + 2] * sz;
        positions[cursor] = cosine * localX + sine * localZ + x;
        positions[cursor + 1] = localY + y;
        positions[cursor + 2] = -sine * localX + cosine * localZ + z;
        const nx = cubeNormals[i], ny = cubeNormals[i + 1], nz = cubeNormals[i + 2];
        const normalLength = Math.hypot(nx, ny, nz) || 1;
        normals[cursor] = (cosine * nx + sine * nz) / normalLength;
        normals[cursor + 1] = ny / normalLength;
        normals[cursor + 2] = (-sine * nx + cosine * nz) / normalLength;
        colors[cursor] = rgb[0];
        colors[cursor + 1] = rgb[1];
        colors[cursor + 2] = rgb[2];
        cursor += 3;
      }
    }
    return { positions, normals, colors, vertexCount };
  }
  return { parseColor, buildStaticGeometry };
});
