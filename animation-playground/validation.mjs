const arities = {M:2, L:2, H:1, V:1, C:6, S:4, Q:4, T:2, Z:0};
const frameRanges = [[0, 7], [-900, 900], [-720, 720], [-90, 90], [.2, 2]];
const styleRanges = {goldAt:[.5, 4.4], tealAt:[.5, 4.4], revealAt:[.7, 4.1]};

export function validateMask(value) {
  if (value.length > 8000) throw new Error('Keep the path under 8,000 characters.');
  const tokens = value.match(/[a-zA-Z]|[+-]?(?:\d+\.?\d*|\.\d+)|[^\s,]/g) ?? [];
  if (tokens.length > 1400 || !/^[Mm]$/.test(tokens[0] ?? '')) {
    throw new Error('Start with M and use up to 1,400 path tokens.');
  }

  let command, count = 0;
  for (const token of tokens) {
    const code = token.toUpperCase();
    if (Object.hasOwn(arities, code)) {
      if (command && arities[command] && (!count || count % arities[command])) {
        throw new Error('Check how many coordinates each path command needs.');
      }
      command = code;
      count = 0;
    } else {
      const number = Number(token);
      if (!command || !arities[command] || !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(token) || !Number.isFinite(number) || Math.abs(number) > 2880) {
        throw new Error('Use M, L, H, V, C, S, Q, T, Z and coordinates between −2880 and 2880.');
      }
      count++;
    }
  }
  if (arities[command] && (!count || count % arities[command])) {
    throw new Error('The last path command is missing coordinates.');
  }
  return tokens.join(' ');
}

export function validateKeyframes(text) {
  if (text.length > 12000) throw new Error('Keep the keyframe list under 12,000 characters.');
  let input;
  try { input = JSON.parse(text); }
  catch { throw new Error('Use valid JSON, with double quotes around the two track names.'); }
  const tracks = ['departure', 'arrival'];
  if (!input || typeof input !== 'object' || Object.keys(input).length !== tracks.length) {
    throw new Error('Include one departure track and one arrival track.');
  }
  for (const name of tracks) {
    const frames = input[name];
    if (!Array.isArray(frames) || frames.length < 2 || frames.length > 32) {
      throw new Error('Each track needs 2–32 keyframes.');
    }
    let previous = -1;
    for (const row of frames) {
      if (!Array.isArray(row) || row.length !== frameRanges.length || !row.every((value, i) => {
        const [min, max] = frameRanges[i];
        return Number.isFinite(value) && value >= min && value <= max;
      })) {
        throw new Error('Each row needs five numbers within the ranges shown below the editor.');
      }
      if (row[0] - previous < .009999) throw new Error('Keyframe times must increase by at least 0.01 seconds.');
      previous = row[0];
    }
  }
  if (input.arrival[0][0] <= input.departure.at(-1)[0]) {
    throw new Error('The arrival track must start after the departure track ends.');
  }
  return {departure:input.departure, arrival:input.arrival};
}

export function validateStyle(input) {
  const result = {};
  for (const name of ['gold', 'teal']) {
    const value = input[name];
    if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error('Use six-digit hex colours.');
    result[name] = value.toLowerCase();
  }
  for (const [name, [min, max]] of Object.entries(styleRanges)) {
    const value = input[name];
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new Error('Keep timing values inside the ranges shown in the editor.');
    }
    result[name] = value;
  }
  return result;
}

export async function validatePng(file) {
  if (file.size > 8 * 1024 * 1024 || file.size < 45) throw new Error('Choose a PNG no larger than 8 MB.');
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  const chunk = offset => String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
  if (!signature.every((byte, i) => byte === bytes[i]) || chunk(8) !== 'IHDR' || view.getUint32(8) !== 13) {
    throw new Error('Choose a PNG image.');
  }
  const width = view.getUint32(16), height = view.getUint32(20);
  if (!width || !height || width !== height || width > 2048) {
    throw new Error('Choose a square PNG, up to 2048 × 2048.');
  }
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const kind = chunk(offset), length = view.getUint32(offset);
    offset += length + 12;
    if (offset > bytes.length) break;
    if (kind === 'acTL') throw new Error('Use a still PNG for the artwork.');
    if (kind === 'IEND' && length === 0 && offset === bytes.length) return new Blob([buffer], {type:'image/png'});
  }
  throw new Error('The PNG is incomplete or contains extra data.');
}
