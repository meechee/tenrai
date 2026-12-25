// Renderer, camera, three shadow maps (hero, street, city) and the order a frame is drawn in
import * as THREE from 'three'; import { U, casters } from './gl.js'; import { Post } from './post.js';
THREE.ColorManagement.enabled = false;
const T = new THREE.Vector3(), F = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0), BIAS = new THREE.Matrix4();
export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, reversedDepthBuffer: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.info.autoReset = false; r.setPixelRatio(1); r.debug.checkShaderErrors = /manual|debug/.test(location.search);
    const rev = this.rev = r.capabilities.reversedDepthBuffer; if (rev) BIAS.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1); else BIAS.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(62, 1, 0.3, 5e7); this.cam._reversedDepth = rev; this.post = new Post(r); this.scale = 1; this.samples = 4; this.maxDpr = 1.5; this.frustum = new THREE.Frustum(); this.m4 = new THREE.Matrix4();
    this.maps = [34, 210, 1500].map((R, i) => { const c = new THREE.OrthographicCamera(-R, R, R, -R, 1, 4200); c.layers.set(i + 1); c._reversedDepth = rev; return { R, cam: c, i, age: 99, at: new THREE.Vector3(1e9, 0, 0) }; }); this.shadowSize(2048); this.frame = 0; this.cityDirty = 0;
  }
  shadowSize(n) {
    if (this.sn === n) return; this.sn = n; for (const m of this.maps) { m.rt?.depthTexture.dispose(); m.rt?.dispose(); const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = this.rev ? THREE.GreaterEqualCompare : THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; m.rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: d }); m.tex = d; m.age = 99; U['tSh' + m.i].value = d; }
  }
  fit(w, h, dpr) { const k = Math.min(dpr, this.maxDpr) * this.scale, a = Math.max(2, Math.round(w * k)), b = Math.max(2, Math.round(h * k)); if (this.cw !== a || this.ch !== b) { this.cw = a; this.ch = b; this.r.setSize(a, b, false); } this.post.size(a, b, this.samples); this.cam.aspect = w / h; }
  aim() { const c = this.cam; c.updateProjectionMatrix(); c.updateMatrixWorld(); U.uEye.value.copy(c.position); U.uCam.value.copy(c.position).add(U.uOrg.value); U.uGL.value.copy(U.uGC.value).sub(U.uOrg.value); this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), THREE.WebGLCoordinateSystem, this.rev); }
  shadows(focus) {
    if (!U.uShOn.value) return; const fwd = this.cam.getWorldDirection(F); const sun = U.uSun.value; let swapped = false;
    for (const m of this.maps) {
      m.age++; const R = m.R, aim = this.aimAt ??= new THREE.Vector3(); aim.copy(focus).addScaledVector(fwd, m.i === 0 ? 0 : R * 0.55); if (m.i === 0) aim.copy(focus);
      const moved = m.at.distanceTo(aim), due = m.i === 0 || (m.i === 1 ? (m.age >= 2 || moved > R * 0.3) : (m.age >= (this.cityDirty > 0 ? 5 : 40) || moved > R * 0.22)) || m.sun?.dot(sun) < 0.99999; if (!due) continue;
      m.age = 0; m.at.copy(aim); (m.sun ??= new THREE.Vector3()).copy(sun); const c = m.cam, t = (R * 2) / this.sn; Z.copy(sun).normalize(); X.copy(Math.abs(Z.y) > 0.99 ? SIDE : UPV).cross(Z).normalize(); Y.copy(Z).cross(X);
      const a = Math.round(aim.dot(X) / t) * t, b = Math.round(aim.dot(Y) / t) * t, d = Math.round(aim.dot(Z)); c.position.set(0, 0, 0).addScaledVector(X, a).addScaledVector(Y, b).addScaledVector(Z, d + 2100); c.up.copy(Math.abs(Z.y) > 0.99 ? SIDE : UPV); c.lookAt(T.copy(c.position).sub(Z)); c.updateProjectionMatrix(); c.updateMatrixWorld();
      U.uShM.value[m.i].multiplyMatrices(BIAS, this.m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
      if (!swapped) { swapped = true; for (const o of casters) { o.userData.lit = o.material; o.material = o.userData.lit.userData.shadow; } this.held = this.maps.map((q) => U['tSh' + q.i].value); for (const q of this.maps) U['tSh' + q.i].value = null; }
      for (const o of casters) { const n = o.userData.per; if (n) o.geometry.instanceCount = n[m.i]; } this.r.setRenderTarget(m.rt); this.r.clear(); this.r.render(this.scene, c);
    }
    if (swapped) { for (const o of casters) { o.material = o.userData.lit; if (o.userData.per) o.geometry.instanceCount = o.userData.per[2]; } for (const q of this.maps) U['tSh' + q.i].value = this.held[q.i]; }
    const s = this.rev ? 1 : -1; U.uShB.value.set(0.00004 * s, 0.00016 * s, 0.0007 * s); if (this.cityDirty > 0) this.cityDirty--;
  }
  // Builds every shader before the first flight, so nothing stutters the first time it appears
  warm() { const r = this.r; r.setRenderTarget(this.post.main); r.compile(this.scene, this.cam); for (const o of casters) { o.userData.lit = o.material; o.material = o.userData.lit.userData.shadow; } r.setRenderTarget(this.maps[0].rt); r.compile(this.scene, this.maps[0].cam); for (const o of casters) o.material = o.userData.lit; r.setRenderTarget(null); }
  draw(focus) { const r = this.r; this.frame++; r.info.reset(); this.shadows(focus); r.setRenderTarget(this.post.main); r.setClearColor(0x000000, 0); r.clear(); r.render(this.scene, this.cam); this.post.finish(this.cam); }
}
