// The home camera frames each body like the static artwork, with real space between their orbits.
export const homeDistance = 14;
export const fieldOfView = 40;
export const planets = [
  { id: 'saturn', label: 'ringed planet', x: .53, y: .47, diameter: .48, z: 0,
    flattening: .91, tilt: [.38, 0, .28, 'ZXY'] },
  { id: 'neptune', label: 'blue planet', x: .19, y: .18, diameter: .156, z: -8,
    flattening: .98, tilt: [.14, 0, -.36, 'ZXY'] },
  { id: 'mars', label: 'rocky planet', x: .83, y: .80, diameter: .142, z: -4.5,
    flattening: .995, tilt: [.24, 0, -.18, 'ZXY'] },
].map((world) => {
  const height = 2 * (homeDistance - world.z) * Math.tan(fieldOfView * Math.PI / 360);
  return { ...world, radius: world.diameter * height / 2,
    position: [(world.x - .5) * height * 1.18, (.5 - world.y) * height, world.z] };
});

export const breakMs = 950;
export const returnMs = 1050;

export function returnStart(entry) {
  return Math.max(entry.start + breakMs, entry.leave + 400);
}

export function debrisPhase(entry, now) {
  if (!entry) return -1;
  const expanding = .55 * Math.min(1, Math.max(0, (now - entry.start) / breakMs));
  if (entry.leave === null || now <= returnStart(entry)) return expanding;
  return Math.min(1, .55 + .45 * (now - returnStart(entry)) / returnMs);
}
