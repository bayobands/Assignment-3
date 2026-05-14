// camera.js — Camera class for CSE 160 Assignment 3
// Handles view matrix, projection matrix, and all movement/rotation

class Camera {
  constructor() {
    this.fov = 60;
    this.eye = new Vector3([0, 1.5, 5]);   // start position
    this.at  = new Vector3([0, 1.5, 0]);   // look target
    this.up  = new Vector3([0, 1, 0]);

    this.viewMatrix       = new Matrix4();
    this.projectionMatrix = new Matrix4();

    this.speed = 0.2;
    this.panSpeed = 5; // degrees

    this._updateMatrices();
  }

  _updateMatrices() {
    const e = this.eye.elements, a = this.at.elements, u = this.up.elements;
    this.viewMatrix.setLookAt(
      e[0], e[1], e[2],
      a[0], a[1], a[2],
      u[0], u[1], u[2]
    );
    this.projectionMatrix.setPerspective(
      this.fov,
      canvas.width / canvas.height,
      0.1, 1000
    );
  }

  // -------- Movement --------
  moveForward() {
    let f = new Vector3();
    f.set(this.at);
    f.sub(this.eye);
    f.normalize();
    f.mul(this.speed);
    this.eye.add(f);
    this.at.add(f);
    this._updateMatrices();
  }

  moveBackwards() {
    let b = new Vector3();
    b.set(this.eye);
    b.sub(this.at);
    b.normalize();
    b.mul(this.speed);
    this.eye.add(b);
    this.at.add(b);
    this._updateMatrices();
  }

  moveLeft() {
    let f = new Vector3(); f.set(this.at); f.sub(this.eye);
    let s = this.up.cross(f);
    s.normalize();
    s.mul(this.speed);
    this.eye.add(s);
    this.at.add(s);
    this._updateMatrices();
  }

  moveRight() {
    let f = new Vector3(); f.set(this.at); f.sub(this.eye);
    let s = f.cross(this.up);
    s.normalize();
    s.mul(this.speed);
    this.eye.add(s);
    this.at.add(s);
    this._updateMatrices();
  }

  // -------- Rotation (pan) --------
  panLeft() { this._pan(this.panSpeed); }
  panRight() { this._pan(-this.panSpeed); }

  _pan(degrees) {
    let f = new Vector3(); f.set(this.at); f.sub(this.eye);
    let rot = new Matrix4();
    const u = this.up.elements;
    rot.setRotate(degrees, u[0], u[1], u[2]);
    let fPrime = rot.multiplyVector3(f);
    const e = this.eye.elements, fp = fPrime.elements;
    this.at.elements[0] = e[0] + fp[0];
    this.at.elements[1] = e[1] + fp[1];
    this.at.elements[2] = e[2] + fp[2];
    this._updateMatrices();
  }

  // -------- Mouse look --------
  panByPixels(dx, dy) {
    // horizontal pan
    this._pan(dx * 0.2);
    // vertical tilt (pitch around side vector)
    let f = new Vector3(); f.set(this.at); f.sub(this.eye);
    let side = f.cross(this.up);
    side.normalize();
    const s = side.elements;
    let rot = new Matrix4();
    rot.setRotate(-dy * 0.2, s[0], s[1], s[2]);
    let fPrime = rot.multiplyVector3(f);
    const e = this.eye.elements, fp = fPrime.elements;
    this.at.elements[0] = e[0] + fp[0];
    this.at.elements[1] = e[1] + fp[1];
    this.at.elements[2] = e[2] + fp[2];
    this._updateMatrices();
  }
}
