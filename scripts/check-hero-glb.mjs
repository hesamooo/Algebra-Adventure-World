import fs from 'node:fs';

const path = process.argv[2] || 'assets/hero/Algebra_Hero.glb';
const data = fs.readFileSync(path);
if (data.length < 100_000 || data.length > 45 * 1024 * 1024) {
  throw new Error(`Unexpected GLB size: ${data.length} bytes`);
}
if (data.toString('utf8', 0, 4) !== 'glTF' || data.readUInt32LE(4) !== 2) {
  throw new Error('The generated character is not a GLB 2.0 file.');
}

let offset = 12;
let json;
while (offset + 8 <= data.length) {
  const length = data.readUInt32LE(offset);
  const type = data.readUInt32LE(offset + 4);
  offset += 8;
  if (offset + length > data.length) throw new Error('GLB chunk length is invalid.');
  if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8', offset, offset + length).trim());
  offset += length;
}
if (!json) throw new Error('GLB JSON chunk is missing.');

const animationNames = (json.animations || []).map(a => String(a.name || '').toLowerCase());
const required = ['idle', 'walk', 'run', 'jump'];
const missing = required.filter(name => !animationNames.some(actual => actual.includes(name)));
if (missing.length) {
  throw new Error(`GLB is missing animations: ${missing.join(', ')}. Found: ${animationNames.join(', ')}`);
}
const jointCount = json.skins?.[0]?.joints?.length || 0;
if (jointCount < 25) throw new Error(`GLB skeleton is too small: ${jointCount} joints.`);
console.log(`Validated ${path}: ${(data.length / 1024 / 1024).toFixed(2)} MiB, ${jointCount} joints, ${animationNames.join(', ')}`);
