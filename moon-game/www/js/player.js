// =========================================================
//  Joueur à la première personne + outil en main (viewmodel)
// =========================================================
import * as THREE from 'three';
import { R, GRAVITY, EYE, TOOLS } from './config.js';
import { heightAt } from './moon.js';

const UP = new THREE.Vector3(0, 1, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion();

export class Player {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.fwd = new THREE.Vector3(0, 0, -1);
    this.up = new THREE.Vector3(0, 1, 0);
    this.pitch = -0.25;
    this.grounded = false;
    this.stepDist = 0; this.footSide = 1; this.bob = 0;
    this.target = new THREE.Vector3(); this.targetDir = new THREE.Vector3(); this.hasTarget = false;
    this.fuel = 0; this.jumpHeld = false; this.airTime = 0; this.maxAlt = 0;
  }
  spawn(dir, fwd) {
    this.up.copy(dir).normalize();
    const h = heightAt(this.up.x, this.up.y, this.up.z);
    this.pos.copy(this.up).multiplyScalar(R + h + 0.05);
    this.vel.set(0, 0, 0);
    if (fwd) this.fwd.copy(fwd);
    else { this.fwd.set(0, 1, 0); }
    this.fwd.addScaledVector(this.up, -this.fwd.dot(this.up));
    if (this.fwd.lengthSq() < 1e-6) this.fwd.set(1, 0, 0).addScaledVector(this.up, -this.up.x);
    this.fwd.normalize();
  }
  groundRadius(d, hover) { return R + heightAt(d.x, d.y, d.z) + (hover ? 1.3 : 0); }

  update(dt, inp, opt) {
    // opt : { speed, jumpV, jetMax, vehicle, hover, sens, frozen }
    const up = this.up.copy(this.pos).normalize();
    this.fwd.addScaledVector(up, -this.fwd.dot(up)).normalize();
    // regard
    this.fwd.applyAxisAngle(up, -inp.lookX * opt.sens);
    this.pitch = THREE.MathUtils.clamp(this.pitch - inp.lookY * opt.sens, -1.5, 1.45);
    inp.lookX = 0; inp.lookY = 0;
    const right = v1.crossVectors(this.fwd, up).normalize();
    // déplacement
    const wish = v2.set(0, 0, 0);
    if (!opt.frozen) wish.addScaledVector(this.fwd, inp.my).addScaledVector(right, inp.mx);
    if (wish.lengthSq() > 1) wish.normalize();
    const radial = this.vel.dot(up);
    const horiz = this.vel.clone().addScaledVector(up, -radial);
    const target = wish.multiplyScalar(opt.speed);
    const acc = this.grounded ? (opt.vehicle ? 5 : 10) : (opt.hover ? 5 : 2.5);
    horiz.lerp(target, Math.min(1, acc * dt));
    this.vel.copy(horiz).addScaledVector(up, radial);
    // gravité lunaire
    this.vel.addScaledVector(up, -GRAVITY * dt);
    // saut / petits bonds / jetpack
    const moving = target.lengthSq() > 0.5;
    if (this.grounded) {
      this.fuel = Math.min(opt.jetMax, this.fuel + dt * 1.5);
      if (inp.jump && !this.jumpHeld && !opt.hover) { this.vel.addScaledVector(up, opt.jumpV); this.grounded = false; this.jumped = true; }
      else if (moving && !opt.vehicle && !opt.hover && inp.hop) { this.vel.addScaledVector(up, 1.05); this.grounded = false; }
    } else if (inp.jump && this.jumpHeld && opt.jetMax > 0 && this.fuel > 0) {
      this.vel.addScaledVector(up, (GRAVITY + 2.6) * dt);
      this.fuel -= dt;
      this.jetting = true;
    }
    if (!(inp.jump && opt.jetMax > 0 && !this.grounded)) this.jetting = false;
    this.jumpHeld = inp.jump;
    // intégration
    const before = this.pos.clone();
    this.pos.addScaledVector(this.vel, dt);
    const d = v1.copy(this.pos).normalize();
    const gr = this.groundRadius(d, opt.hover);
    const r = this.pos.length();
    const wasAir = !this.grounded;
    if (r <= gr + 0.02) {
      this.pos.copy(d).multiplyScalar(gr);
      const rv = this.vel.dot(d);
      if (rv < 0) this.vel.addScaledVector(d, -rv);
      if (wasAir) { this.landed = this.airTime > 0.3; this.airTime = 0; }
      this.grounded = true;
    } else { this.grounded = false; this.airTime += dt; }
    if (opt.hover && r > gr + 0.02 && r < gr + 0.6 && !inp.jump) { this.pos.copy(d).multiplyScalar(gr); this.grounded = true; }
    this.alt = this.pos.length() - (R + heightAt(d.x, d.y, d.z));
    this.maxAlt = Math.max(this.maxAlt, this.alt);
    const moved = before.distanceTo(this.pos);
    this.walked = moved;
    if (this.grounded && !opt.vehicle && !opt.hover) {
      this.stepDist += moved;
      if (this.stepDist > 0.62) { this.stepDist = 0; this.footSide *= -1; this.footstep = true; }
    }
    this.bob += moved * 2.2;
    this.updateCamera(opt);
  }
  updateCamera(opt) {
    const up = v1.copy(this.pos).normalize();
    const right = v2.crossVectors(this.fwd, up).normalize();
    const eye = opt.vehicle ? 2.5 : opt.hover ? 1.4 : EYE;
    this.camera.position.copy(this.pos).addScaledVector(up, eye);
    m4.makeBasis(right, up, this.fwd.clone().negate());
    this.camera.quaternion.setFromRotationMatrix(m4);
    q1.setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.pitch);
    this.camera.quaternion.multiply(q1);
  }
  // point visé sur le sol
  computeTarget(tool, radiusMul) {
    const cam = this.camera;
    const dir = v1.set(0, 0, -1).applyQuaternion(cam.quaternion);
    this.hasTarget = false;
    if (tool.vehicle) {
      const up = this.up;
      const p = v2.copy(this.pos).addScaledVector(this.fwd, tool.front);
      this.targetDir.copy(p).normalize();
      this.target.copy(this.targetDir).multiplyScalar(R + heightAt(this.targetDir.x, this.targetDir.y, this.targetDir.z));
      this.hasTarget = true;
      void up;
      return;
    }
    const reach = tool.reach + tool.r * radiusMul;
    const o = cam.position;
    for (let s = 0.3; s <= reach; s += 0.08) {
      const p = v2.copy(o).addScaledVector(dir, s);
      const l = p.length();
      const d = this.targetDir.copy(p).divideScalar(l);
      if (l <= R + heightAt(d.x, d.y, d.z)) {
        this.target.copy(d).multiplyScalar(R + heightAt(d.x, d.y, d.z));
        this.hasTarget = true;
        return;
      }
    }
  }
}

// ---------- outil tenu en main ----------
export class ViewModel {
  constructor(env) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.01, 10);
    this.scene.environment = env;
    this.hemi = new THREE.HemisphereLight(0xdfe6ff, 0x3a3530, 0.5);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 2.5);
    this.lamp = new THREE.PointLight(0xfff2d8, 0, 3, 1.5);
    this.lamp.position.set(0, 0.1, 0);
    this.scene.add(this.hemi, this.sun, this.lamp);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.models = {};
    this.current = null;
    this.t = 0;
  }
  mat(c, metal, rough, extra) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, metalness: metal, roughness: rough }, extra || {})); }
  glove() {
    const g = new THREE.Group();
    const w = this.mat(0xf2f2ee, 0, 0.75);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.1), w); g.add(palm);
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.035, 4, 8), w); f.position.set(-0.03 + i * 0.02, 0.03, -0.045); f.rotation.x = 1.2; g.add(f); }
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.12, 16), this.mat(0xd8dadf, 0.1, 0.6)); cuff.rotation.x = Math.PI / 2; cuff.position.z = 0.1; g.add(cuff);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.008, 8, 24), this.mat(0x5a7fb0, 0.6, 0.4)); ring.position.z = 0.05; g.add(ring);
    return g;
  }
  build(tool) {
    if (this.models[tool.id]) return this.models[tool.id];
    const g = new THREE.Group();
    const silver = this.mat(0xd9dde2, 1, 0.22);
    const s = { teaspoon: 0.75, tablespoon: 1.05, ladle: 1.3 }[tool.id];
    if (s) {
      const hand = this.glove(); hand.position.set(0, -0.02, 0.06); g.add(hand);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.012 * s, 0.006, 0.18 * s * (tool.id === 'ladle' ? 1.8 : 1)), silver);
      handle.position.set(0, 0.005, -0.06 * s * (tool.id === 'ladle' ? 1.8 : 1)); g.add(handle);
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.03 * s * (tool.id === 'ladle' ? 1.8 : 1), 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), this.mat(0xd9dde2, 1, 0.2, { side: THREE.DoubleSide }));
      bowl.scale.set(1, 0.55, 1.4);
      bowl.position.set(0, 0.01, -0.17 * s * (tool.id === 'ladle' ? 1.65 : 1)); g.add(bowl);
      const heap = new THREE.Mesh(new THREE.SphereGeometry(0.024 * s * (tool.id === 'ladle' ? 1.7 : 1), 10, 8), this.mat(0x8e8a84, 0, 1));
      heap.scale.set(1, 0.5, 1.3); heap.position.copy(bowl.position).y += 0.004; heap.visible = false; g.add(heap);
      g.userData.heap = heap;
    } else if (tool.id === 'shovel') {
      const hand = this.glove(); hand.position.set(0, -0.02, 0.06); g.add(hand);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 10), this.mat(0xffd23a, 0, 0.5)); h.rotation.x = Math.PI / 2; h.position.z = -0.1; g.add(h);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.01, 0.13), this.mat(0xe53935, 0, 0.45)); blade.position.set(0, -0.005, -0.3); g.add(blade);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.01), this.mat(0xe53935, 0, 0.45)); lip.position.set(0, 0.012, -0.235); g.add(lip);
      const heap = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), this.mat(0x8e8a84, 0, 1)); heap.scale.set(1, 0.35, 1); heap.position.set(0, 0.008, -0.3); heap.visible = false; g.add(heap);
      g.userData.heap = heap;
    } else if (tool.id === 'handbrush' || tool.id === 'broom') {
      const big = tool.id === 'broom';
      const hand = this.glove(); hand.position.set(0, -0.02, 0.06); g.add(hand);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, big ? 0.9 : 0.16, 10), this.mat(big ? 0x8a5a2b : 0x2e86de, 0, 0.6));
      h.rotation.x = Math.PI / 2; h.position.z = big ? -0.42 : -0.08; g.add(h);
      const head = new THREE.Group(); head.position.set(0, -0.01, big ? -0.88 : -0.19); g.add(head);
      head.add(new THREE.Mesh(new THREE.BoxGeometry(big ? 0.34 : 0.13, 0.025, 0.05), this.mat(big ? 0x2a2f38 : 0x2e86de, 0.2, 0.5)));
      const bri = this.mat(0xf0c341, 0, 1);
      for (let i = 0; i < (big ? 22 : 12); i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.05, 0.045), bri); b.position.set(-(big ? 0.16 : 0.06) + i * (big ? 0.0152 : 0.011), -0.035, 0); head.add(b); }
      if (big) { g.rotation.x = -0.35; }
      g.userData.head = head;
    } else if (tool.id === 'handvac' || tool.id === 'backvac') {
      const back = tool.id === 'backvac';
      const hand = this.glove(); hand.position.set(0, -0.03, 0.08); g.add(hand);
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.14, 8, 16), this.mat(back ? 0x8a7bff : 0xff8a2a, 0.3, 0.4)); body.rotation.x = Math.PI / 2; body.position.z = -0.04; g.add(body);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 16), this.mat(0x9fd8ff, 0.1, 0.05, { transparent: true, opacity: 0.45 })); tank.rotation.x = Math.PI / 2; tank.position.set(0, 0.05, -0.06); g.add(tank);
      const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 6, 16), this.mat(0x8e8a84, 0, 1)); swirl.position.copy(tank.position); g.add(swirl);
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(back ? 0.05 : 0.02, back ? 0.03 : 0.03, back ? 0.5 : 0.25, 12), this.mat(0x2a2f38, 0.4, 0.4)); nozzle.rotation.x = Math.PI / 2; nozzle.position.z = back ? -0.38 : -0.24; g.add(nozzle);
      const glowR = new THREE.Mesh(new THREE.TorusGeometry(back ? 0.05 : 0.026, 0.006, 6, 20), this.mat(0x000000, 0, 1, { emissive: 0x5ff0ff, emissiveIntensity: 3 })); glowR.position.z = back ? -0.63 : -0.36; g.add(glowR);
      g.userData.swirl = swirl; g.userData.glow = glowR;
    } else if (tool.vehicle) {
      const col = { rover: 0xf2c14e, harvester: 0x5fd39a, plasma: 0x8a7bff }[tool.id];
      const dash = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.5), this.mat(0x1b1f26, 0.4, 0.6)); dash.position.set(0, -0.62, -0.95); g.add(dash);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.025, 0.04), this.mat(col, 0.3, 0.6)); trim.position.set(0, -0.535, -0.72); g.add(trim);
      for (let i = 0; i < 3; i++) {
        const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.06), this.mat(0x000000, 0, 1, { emissive: [0x2f9fc0, 0x3fa070, 0xb08a3a][i], emissiveIntensity: 0.7 }));
        sc.position.set(-0.3 + i * 0.3, -0.5, -1.0); sc.rotation.x = -0.9; g.add(sc);
      }
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 32), this.mat(0x15181d, 0.3, 0.7)); wheel.position.set(-0.05, -0.56, -0.66); wheel.rotation.x = -1.0; g.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), this.mat(col, 0.4, 0.5)); hub.position.copy(wheel.position); hub.rotation.x = 0.57; g.add(hub);
      for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.4, 0.03), this.mat(0x2a2f38, 0.4, 0.5)); p.position.set(sx * 1.05, 0.05, -0.95); p.rotation.z = sx * 0.28; g.add(p); }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.06), this.mat(0x2a2f38, 0.4, 0.5)); roof.position.set(0, 0.74, -0.85); g.add(roof);
      if (tool.id === 'plasma') { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.014, 8, 32), this.mat(0x000000, 0, 1, { emissive: 0x9f8bff, emissiveIntensity: 2 })); ring.position.set(0.45, -0.45, -0.85); ring.rotation.x = -1.1; g.add(ring); g.userData.ring = ring; }
      g.userData.wheel = wheel;
      g.userData.vehicle = true;
    }
    g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
    this.models[tool.id] = g;
    return g;
  }
  setTool(tool) {
    if (this.current) this.root.remove(this.current);
    this.current = this.build(tool);
    this.tool = tool;
    this.root.add(this.current);
    this.swap = 0.35;
  }
  update(dt, st) {
    // st : { moving, cleaning, collecting, rate, sunCam (dir en repère caméra), dark, lampOn, steer, bob }
    this.t += dt;
    const g = this.current; if (!g) return;
    const veh = g.userData.vehicle;
    this.swap = Math.max(0, this.swap - dt);
    const bob = st.moving ? Math.sin(st.bob * 2) * 0.012 : Math.sin(this.t * 1.5) * 0.003;
    const sway = Math.cos(st.bob) * (st.moving ? 0.01 : 0.002);
    if (veh) {
      g.position.set(0, bob * 0.3 - this.swap, 0);
      if (g.userData.wheel) g.userData.wheel.rotation.z = THREE.MathUtils.lerp(g.userData.wheel.rotation.z, -st.steer * 1.2, Math.min(1, dt * 6));
      if (g.userData.ring) g.userData.ring.rotation.z += dt * 4;
    } else {
      const base = this.tool.id === 'broom' ? [0.16, -0.2, -0.22] : [0.17, -0.17, -0.3];
      let px = base[0] + sway, py = base[1] + bob - this.swap, pz = base[2], rx = 0.15, ry = -0.1, rz = 0;
      if (st.cleaning) {
        const ph = (this.t * st.rate) % 1;
        const k = Math.sin(ph * Math.PI);
        if (this.tool.id === 'handbrush' || this.tool.id === 'broom') { px += Math.sin(this.t * st.rate * Math.PI * 2) * 0.05; rz = Math.sin(this.t * st.rate * Math.PI * 2) * 0.25; rx = 0.35; }
        else if (this.tool.id === 'handvac' || this.tool.id === 'backvac') { px += Math.sin(this.t * 3) * 0.02; rx = 0.45; py += Math.sin(this.t * 40) * 0.002; }
        else { rx = 0.25 + k * 0.7; pz -= k * 0.06; py -= k * 0.04; }
      }
      g.position.set(px, py, pz);
      g.rotation.set(rx, ry, rz);
      if (g.userData.heap) g.userData.heap.visible = st.collecting && ((this.t * st.rate) % 1) > 0.45;
      if (g.userData.swirl) { g.userData.swirl.rotation.z += dt * (st.cleaning ? 30 : 2); g.userData.swirl.visible = st.collecting; }
      if (g.userData.glow) g.userData.glow.material.emissiveIntensity = st.cleaning ? 5 : 1;
    }
    this.sun.position.copy(st.sunCam).multiplyScalar(5);
    this.sun.intensity = Math.max(0, st.sunCam.y + 0.3) * 2.6 * (1 - st.dark * 0.9);
    this.hemi.intensity = 0.25 + (1 - st.dark) * 0.35;
    this.lamp.intensity = st.lampOn ? 0.8 : 0;
  }
}
