import { CatmullRomCurve3, Vector3 } from 'three';

// Even-numbered knots are project stops. The knots in between bend the flight past each world's limb.
const knots = [
  [0, 0, 0], [-9, -2, -25], [-13, 3, -55], [-21, 7, -80], [0, -2, -110],
  [-8, -7, -138], [3, 4, -165], [-10, 6, -193], [4, 1, -221],
];
export const flightPath = new CatmullRomCurve3(knots.map((p) => new Vector3(...p)), false, 'centripetal');

export const worldPositions = [0, .25, .5, .75, 1].map((t) => {
  const direction = flightPath.getTangent(t);
  const right = direction.clone().cross(new Vector3(0, 1, 0)).normalize();
  return flightPath.getPoint(t).addScaledVector(direction, 17).addScaledVector(right, 13)
    .add(new Vector3(0, 3.5, 0)).toArray();
});
