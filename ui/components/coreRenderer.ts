import * as THREE from "three";

/** Bounded geometry, 30 fps, capped DPI; nothing is rendered offscreen. */
export function mountCore(host: HTMLDivElement, motion: boolean, onContextLost: () => void): () => void {
  host.classList.remove("context-lost");
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 50);
  camera.position.set(0, 0, 6.4);
  const core = new THREE.Group();
  scene.add(core);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => { geometries.push(g); return g; };
  const material = <T extends THREE.Material>(m: T): T => { materials.push(m); return m; };
  const shell = new THREE.Mesh(track(new THREE.IcosahedronGeometry(1.17, 2)), material(new THREE.MeshBasicMaterial({ color: 0x8d72ff, wireframe: true, transparent: true, opacity: .24 })));
  core.add(shell);
  core.add(new THREE.Mesh(track(new THREE.IcosahedronGeometry(.81, 1)), material(new THREE.MeshBasicMaterial({ color: 0x52e4e3, wireframe: true, transparent: true, opacity: .48 }))));
  const count = 190;
  const coordinates = new Float32Array(count * 3);
  const connections: number[] = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const radius = Math.sqrt(1 - y * y);
    const theta = i * Math.PI * (3 - Math.sqrt(5));
    coordinates.set([Math.cos(theta) * radius * 1.45, y * 1.45, Math.sin(theta) * radius * 1.45], i * 3);
  }
  for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) {
    const distance = Math.hypot(coordinates[i * 3]! - coordinates[j * 3]!, coordinates[i * 3 + 1]! - coordinates[j * 3 + 1]!, coordinates[i * 3 + 2]! - coordinates[j * 3 + 2]!);
    if (distance < .42) connections.push(...coordinates.slice(i * 3, i * 3 + 3), ...coordinates.slice(j * 3, j * 3 + 3));
  }
  core.add(new THREE.Points(track(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(coordinates, 3))), material(new THREE.PointsMaterial({ color: 0x9cefff, size: .035, transparent: true, opacity: .95 }))));
  core.add(new THREE.LineSegments(track(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(connections, 3))), material(new THREE.LineBasicMaterial({ color: 0x7163df, transparent: true, opacity: .35 }))));
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(1.85 + i * .14, .008, 4, 96)), material(new THREE.MeshBasicMaterial({ color: i === 1 ? 0x58dfe6 : 0x7b61ff, transparent: true, opacity: i === 1 ? .55 : .25 })));
    ring.rotation.set(Math.PI / 2.7 + i * .27, i * .4, i * .5);
    core.add(ring);
  }
  let frame = 0;
  let previous = 0;
  let visible = true;
  let active = false;
  let x = 0;
  let y = 0;
  let lastX = 0;
  let lastY = 0;
  let destroyed = false;
  let contextLost = false;
  const draw = (now: number) => {
    if (destroyed || contextLost) return;
    if (motion && visible && !document.hidden) frame = requestAnimationFrame(draw);
    if (now - previous < 33 && motion) return;
    const delta = Math.min((now - previous) / 1000, .1);
    previous = now;
    if (motion && !active) y += delta * .12;
    core.rotation.set(x, y, -.16);
    renderer.render(scene, camera);
  };
  const requestDraw = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); };
  const resizeScene = () => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    requestDraw();
  };
  const resize = new ResizeObserver(resizeScene);
  resize.observe(host);
  window.addEventListener("resize", resizeScene);
  const intersection = new IntersectionObserver(entries => { visible = Boolean(entries[0]?.isIntersecting); if (visible) requestDraw(); else cancelAnimationFrame(frame); });
  intersection.observe(host);
  const visibility = () => { if (document.hidden) cancelAnimationFrame(frame); else if (visible) requestDraw(); };
  const down = (e: PointerEvent) => { active = true; lastX = e.clientX; lastY = e.clientY; host.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (!active) return; y += (e.clientX - lastX) * .008; x = Math.max(-.8, Math.min(.8, x + (e.clientY - lastY) * .006)); lastX = e.clientX; lastY = e.clientY; requestDraw(); };
  const up = () => { active = false; };
  const lost = (e: Event) => { e.preventDefault(); contextLost = true; cancelAnimationFrame(frame); host.classList.add("context-lost"); onContextLost(); };
  document.addEventListener("visibilitychange", visibility);
  host.addEventListener("pointerdown", down);
  host.addEventListener("pointermove", move);
  host.addEventListener("pointerup", up);
  host.addEventListener("pointercancel", up);
  renderer.domElement.addEventListener("webglcontextlost", lost);
  requestDraw();
  return () => {
    destroyed = true;
    cancelAnimationFrame(frame);
    resize.disconnect(); intersection.disconnect();
    window.removeEventListener("resize", resizeScene);
    document.removeEventListener("visibilitychange", visibility);
    host.removeEventListener("pointerdown", down); host.removeEventListener("pointermove", move); host.removeEventListener("pointerup", up); host.removeEventListener("pointercancel", up);
    renderer.domElement.removeEventListener("webglcontextlost", lost);
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
    renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
  };
}
