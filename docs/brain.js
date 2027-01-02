import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const SELECTED_COLOR = "#d4a017";
const FADED_OPACITY = 0.1;
const CAMERA_DISTANCE = 330;
const CLICK_TOLERANCE = 5;

const VIEWS = {
  left: [-1, 0.15, 0],
  right: [1, 0.15, 0],
  front: [0, 0.15, -1],
  top: [0, 1, 0.01],
};

export async function createBrain(container, { onSelect, onHover, onLabelMove }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 1, 1000);
  const light = new THREE.DirectionalLight("#ffffff", 1.6);
  light.position.set(-0.4, 0.8, 0.6);
  camera.add(light);
  scene.add(camera, new THREE.AmbientLight("#ffffff", 1.9));

  const { scene: model } = await new GLTFLoader().loadAsync("data/brain.glb");
  const meshes = [];
  model.traverse((node) => {
    if (!node.isMesh) return;
    node.geometry.computeVertexNormals();
    node.material = new THREE.MeshLambertMaterial();
    meshes[Number(node.name.replace("region_", ""))] = node;
  });
  model.position.sub(new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3()));
  scene.add(model);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minDistance = 120;
  controls.maxDistance = 500;

  let colors = meshes.map(() => "#cccccc");
  let hidden = new Set();
  let selected = [];

  function topOf(mesh) {
    const box = new THREE.Box3().setFromObject(mesh);
    return box.getCenter(new THREE.Vector3()).setY(box.max.y);
  }

  function labelPosition() {
    if (selected.length === 0) return null;
    const [nearest] = selected
      .map((index) => topOf(meshes[index]))
      .sort((a, b) => a.distanceTo(camera.position) - b.distanceTo(camera.position));
    const { x, y } = nearest.project(camera);
    return { x: ((x + 1) / 2) * container.clientWidth, y: ((1 - y) / 2) * container.clientHeight };
  }

  function render() {
    renderer.render(scene, camera);
    onLabelMove(labelPosition());
  }

  function paint() {
    meshes.forEach((mesh, index) => {
      const isSelected = selected.includes(index);
      const isFaded = !isSelected && (selected.length > 0 || hidden.has(index));
      mesh.material.color.set(isSelected ? SELECTED_COLOR : colors[index]);
      mesh.material.opacity = isFaded ? FADED_OPACITY : 1;
      mesh.material.transparent = isFaded;
      mesh.material.depthWrite = !isFaded;
      mesh.material.needsUpdate = true;
    });
    render();
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    render();
  }

  function regionAt(event) {
    const box = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      -((event.clientY - box.top) / box.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const targets = meshes.filter((_, index) => !hidden.has(index));
    const [hit] = raycaster.intersectObjects(targets);
    return hit ? meshes.indexOf(hit.object) : null;
  }

  function setView(name) {
    camera.position.set(...VIEWS[name]).setLength(CAMERA_DISTANCE);
    controls.update();
    render();
  }

  let pressedAt = null;
  renderer.domElement.addEventListener("pointerdown", (event) => {
    pressedAt = [event.clientX, event.clientY];
    controls.enableZoom = true;
  });
  renderer.domElement.addEventListener("click", (event) => {
    const moved = Math.hypot(event.clientX - pressedAt[0], event.clientY - pressedAt[1]);
    if (moved < CLICK_TOLERANCE) onSelect(regionAt(event));
  });
  renderer.domElement.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && !event.buttons) onHover(regionAt(event), event);
  });
  renderer.domElement.addEventListener("pointerleave", () => {
    controls.enableZoom = false;
    onHover(null);
  });
  controls.addEventListener("change", render);
  new ResizeObserver(resize).observe(container);

  setView("left");
  resize();

  return {
    setView,
    setColors(newColors) {
      colors = newColors;
      paint();
    },
    setHidden(indexes) {
      hidden = new Set(indexes);
      paint();
    },
    select(indexes) {
      selected = indexes;
      paint();
    },
  };
}
