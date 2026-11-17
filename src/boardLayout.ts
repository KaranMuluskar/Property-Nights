import type { Space } from '../shared/board.js';

export const CORNER_SIZE = .125;

// Coordinates run from -.5 to .5 across the playable square, from GO clockwise.
export function tileLayout(index: number, size: number, kind?: Space['kind']) {
  const sideLength = size / 4;
  const side = Math.floor(index / sideLength);
  const slot = index % sideLength;
  const width = slot === 0 ? CORNER_SIZE : (1 - 2 * CORNER_SIZE) / (sideLength - 1);
  const edge = .5 - CORNER_SIZE / 2;
  const along = slot === 0 ? edge : .5 - CORNER_SIZE - (slot - .5) * width;
  const [x, z] = [[along, edge], [-edge, along], [-along, -edge], [edge, -along]][side];
  const deed = kind === 'property' || kind === 'rail' || kind === 'utility';
  const angle = side * Math.PI / 2 + (deed ? Math.PI : 0);
  return { x, z, width, depth: CORNER_SIZE, angle };
}

export function tokenLayout(index: number, size: number, jailed: boolean, slot: number) {
  const { x, z, angle } = tileLayout(index, size);
  const jailCorner = index === size / 4;
  const across = ((slot % 3) - 1) * (jailCorner ? .016 : .023);
  const row = Math.floor(slot / 3);
  const depth = jailCorner ? (jailed ? -.022 : .021) + row * .010 : -.033 + row * .022;
  return {
    x: x + across * Math.cos(angle) - depth * Math.sin(angle),
    z: z + across * Math.sin(angle) + depth * Math.cos(angle)
  };
}
