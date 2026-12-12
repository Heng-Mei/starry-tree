export function frameCamera(camera, width, height) {
  const aspect = width / height;
  const portrait = aspect <= 1.1;
  const shift = portrait ? 0 : .075;
  const distance = portrait ? Math.max(23.1, 10.35 / aspect) : 18.1;
  const center = portrait ? 5.28 : 4.38;
  const angle = portrait ? -Math.max(.023, .305 - aspect * .238) : 0;
  const polar = 1.62;
  camera.fov = 36.5;
  camera.setViewOffset(width, height, -shift * width, 0, width, height);
  const position = camera.position.clone().setFromSphericalCoords(distance, polar, angle);
  position.y += center;
  return { polar, angle, distance, center, position };
}

export function lens(camera, ratio) {
  const fov = 36.5 * Math.max(.65, ratio ** .42);
  if (Math.abs(camera.fov - fov) > .001) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

export function flyIn(camera, target, view, seconds) {
  const u = Math.min(1, seconds / 5.85);
  const remaining = 1 - u * u * (3 - 2 * u);
  camera.position.setFromSphericalCoords(
    view.distance * (1 + .32 * remaining),
    view.polar - .41 * remaining,
    view.angle - .76 * remaining,
  ).add(target);
  camera.lookAt(target);
}
