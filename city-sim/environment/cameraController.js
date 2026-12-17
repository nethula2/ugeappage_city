import * as T from 'three';

const MIN_TARGET = new T.Vector3(-230, 0, -230);
const MAX_TARGET = new T.Vector3(230, 120, 230);
const MIN_EYE_Y = 10;

export function configureOrbitControls(ctl) {
  ctl.enableDamping = true;
  ctl.dampingFactor = 0.075;
  ctl.maxPolarAngle = 1.38; // ~79 degrees: keeps camera above board & table
  ctl.minPolarAngle = 0.08;
  ctl.minDistance = 42;
  ctl.maxDistance = 1250;
  ctl.screenSpacePanning = false;
  ctl.enableRotate = true;
  ctl.enableZoom = true;
  ctl.zoomToCursor = true;
  ctl.enablePan = true;
}

export function clampCameraRig(cam, ctl) {
  ctl.target.clamp(MIN_TARGET, MAX_TARGET);
  if (cam.position.y < MIN_EYE_Y) {
    cam.position.y = MIN_EYE_Y;
  }
}
