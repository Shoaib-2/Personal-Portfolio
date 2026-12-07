import { CatmullRomCurve3, Euler, Matrix4, Plane, Quaternion, Ray, Raycaster, Sphere, Vector2, Vector3 } from 'three';
import { homeDistance, planets } from '../lib/planetScene';

const vector = (point) => new Vector3(...point);
const curve = (knots) => new CatmullRomCurve3(knots.map(vector));
const home = [0, 0, homeDistance];
// One banking pass leaves the planets above the rising Earth horizon. The next
// section takes over on the globe; the introduction never needs a separate flight mode.
const track = curve([
  home, [1.12, .48, 10.9], [3.1, 1.18, 7.7], [4.8, 1.62, 5.4], [5.9, 1.18, 2.7], [6.2, .6, -.8],
]);
const gaze = curve([
  [0, 0, 0], [.32, .03, -.2], [.70, -.20, -.78], [.96, -.48, -1.5], [1.4, -.85, -2.75], [1.6, -1.3, -4.2],
]);

export function createPilot() {
  const eye = new Vector3();
  const target = new Vector3();
  const head = new Vector2();
  return function update(camera, dt, scroll, inspecting, pointer) {
    // Position is a function of scroll distance, never elapsed time. Back scrolling,
    // deep links and restored browser positions all land at the same point on the path.
    // Lead the turn while the visitor can still see the full ring, then coast
    // as foreground material clears the frame and the Earth artwork comes up.
    const progress = 1 - (1 - scroll) ** 1.6;
    track.getPoint(progress, eye);
    gaze.getPoint(progress, target);
    const steer = pointer.active && !inspecting;
    const smoothing = 1 - Math.exp(-Math.min(dt, .15) * 4.8);
    head.x += ((steer ? pointer.x : 0) - head.x) * smoothing;
    head.y += ((steer ? pointer.y : 0) - head.y) * smoothing;
    eye.x += head.x * .32;
    eye.y += head.y * .23;
    target.x += head.x * .11;
    target.y += head.y * .08;
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.rotateZ(.12 * Math.sin(progress * Math.PI));
    camera.updateMatrixWorld();
  };
}

const bodies = planets.map((world) => {
  const centre = vector(world.position);
  const orientation = new Quaternion().setFromEuler(new Euler(...world.tilt));
  const scale = new Vector3(1, world.flattening, 1).multiplyScalar(world.radius);
  const transform = new Matrix4().compose(centre, orientation, scale);
  return { world, sphere: new Sphere(centre, world.radius), transform, inverse: transform.clone().invert() };
});
const saturn = bodies[0].sphere;
const ringPlane = new Plane().setFromNormalAndCoplanarPoint(
  new Vector3(0, 1, 0).applyEuler(new Euler(...bodies[0].world.tilt)), saturn.center);

export function makePicker(camera) {
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const contact = new Vector3();
  const cloud = new Sphere();
  const unitSphere = new Sphere(new Vector3(), 1);
  const localRay = new Ray();
  const relative = new Vector3();
  return (x, y, last, impact) => {
    raycaster.setFromCamera(ndc.set(x, y), camera);
    const ray = raycaster.ray;
    let closest = Infinity;
    let hit = null;
    function consider(body) {
      const distance = contact.distanceToSquared(ray.origin);
      if (distance >= closest) return;
      closest = distance;
      hit = body.world.id;
      relative.copy(contact).sub(body.sphere.center).divideScalar(body.world.radius).toArray(impact);
    }
    for (const body of bodies) {
      // Match the oblate, tilted surface. A bounding sphere would react to empty
      // sky above Saturn's poles and place the break away from the visible limb.
      localRay.copy(ray).applyMatrix4(body.inverse);
      if (localRay.intersectSphere(unitSphere, contact)) {
        contact.applyMatrix4(body.transform);
        consider(body);
      }
    }
    if (ray.intersectPlane(ringPlane, contact)) {
      const radius = contact.distanceTo(saturn.center) / saturn.radius;
      if (radius >= 1.2 && radius <= 2.13 && Math.abs(radius - 1.912) > .013) consider(bodies[0]);
    }
    if (hit || !last) return hit;
    // Loose material remains reachable outside its old silhouette, but an intact
    // neighbour always wins the hit test over this expanded volume.
    const body = bodies.find(({ world }) => world.id === last);
    if (!body) return null;
    cloud.copy(body.sphere);
    cloud.radius *= last === 'saturn' ? 2.45 : 1.85;
    return ray.intersectsSphere(cloud) ? last : null;
  };
}
