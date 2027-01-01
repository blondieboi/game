var mathReward = document.querySelector("#math-reward");
var mathQuestion = document.querySelector("#math-question");
var mathAnswer = document.querySelector("#math-answer");
var mathFeedback = document.querySelector("#math-feedback");
var mathVisual = document.querySelector("#math-visual");
var mathClose = document.querySelector("#math-close");
var mathForm = document.querySelector("#math-form");
var readingForm = document.querySelector("#reading-form");
var readingPassage = document.querySelector("#reading-passage");
var readingQuestion = document.querySelector("#reading-question");
var readingChoices = document.querySelector("#reading-choices");
var logicForm = document.querySelector("#logic-form");
var logicTitle = document.querySelector("#logic-title");
var logicPromptText = document.querySelector("#logic-prompt-text");
var logicMachine = document.querySelector("#logic-machine");
var logicChoices = document.querySelector("#logic-choices");
var shopPanel = document.querySelector("#shop-panel");
var shopClose = document.querySelector("#shop-close");
var shopItems = document.querySelector("#shop-items");
var labPanel = document.querySelector("#lab-panel");
var labClose = document.querySelector("#lab-close");
var labStartTest = document.querySelector("#lab-start-test");
var labItems = document.querySelector("#lab-items");
var inventoryPanel = document.querySelector("#inventory-panel");
var inventoryClose = document.querySelector("#inventory-close");
var inventoryItems = document.querySelector("#inventory-items");
var emeraldCounter = document.querySelector("#emerald-counter");
var diamondCounter = document.querySelector("#diamond-counter");
var rubyCounter = document.querySelector("#ruby-counter");
var emeraldCounterValue = emeraldCounter.querySelector(".counter-value");
var diamondCounterValue = diamondCounter.querySelector(".counter-value");
var rubyCounterValue = rubyCounter.querySelector(".counter-value");

var g = null;

function setGameRef(gameRef) {
  g = gameRef;
}

var activeProblem = null;
var pendingCluster = null;
var currentReadingProblem = null;
var currentLogicProblem = null;
var pendingChallenge = null;
var gameStatusClearTimer = null;
var GAME_STATUS_CLEAR_DELAY = 4000;

function clearGameStatusTimer() {
  if (!gameStatusClearTimer) return;
  window.clearTimeout(gameStatusClearTimer);
  gameStatusClearTimer = null;
}

function setGameStatusText(message, { autoClear = false } = {}) {
  clearGameStatusTimer();
  gameStatus.textContent = message;

  if (!autoClear || !message) return;

  gameStatusClearTimer = window.setTimeout(() => {
    if (gameStatus.textContent === message) {
      gameStatus.textContent = "";
    }
    gameStatusClearTimer = null;
  }, GAME_STATUS_CLEAR_DELAY);
}

function setMathFeedback(message) {
  mathFeedback.textContent = message;
  mathFeedback.hidden = !message;
}

function closeMathPanel({ restoreCluster = false } = {}) {
  gameUI.target = null;
  if (typeof resetMobileInput === "function") resetMobileInput();
  if (restoreCluster && pendingCluster) pendingCluster.userData.available = true;
  mathPanel.hidden = true;
  mathVisual.innerHTML = "";
  logicMachine.innerHTML = "";
  logicChoices.innerHTML = "";
  activeProblem = null;
  currentReadingProblem = null;
  currentLogicProblem = null;
  pendingChallenge = null;
  pendingCluster = null;
  setMathFeedback("");
  focusGameCanvas();
}

function clearGameState() {
  activeProblem = null;
  pendingCluster = null;
  currentReadingProblem = null;
  currentLogicProblem = null;
  pendingChallenge = null;
}

function closeShop() {
  if (typeof resetMobileInput === "function") resetMobileInput();
  if (!gameUI.shopOpen) return;
  gameUI.shopOpen = false;
  shopPanel.hidden = true;
  focusGameCanvas();
}

function closeLabBench({ restoreFocus = true } = {}) {
  if (typeof resetMobileInput === "function") resetMobileInput();
  if (!gameUI.labOpen) return;
  gameUI.labOpen = false;
  labPanel.hidden = true;
  if (restoreFocus) focusGameCanvas();
}

function closeInventory() {
  if (typeof resetMobileInput === "function") resetMobileInput();
  if (!gameUI.inventoryOpen) return;
  gameUI.inventoryOpen = false;
  inventoryPanel.hidden = true;
  focusGameCanvas();
}

function focusGameCanvas() {
  if (g && g.running && canUseMobileMovement()) gameCanvas.focus();
}

function updateResourceCounters() {
  emeraldCounterValue.textContent = resources.emeralds;
  diamondCounterValue.textContent = resources.diamonds;
  rubyCounterValue.textContent = resources.rubies;
}

function distance2D(a, b) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.hypot(dx, dz);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function smoothStep(edge0, edge1, value) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function terrainNoise(x, z) {
  return (
    Math.sin(x * 0.085 + z * 0.035) * 0.55 +
    Math.cos(z * 0.075 - x * 0.025) * 0.42 +
    Math.sin((x + z) * 0.045) * 0.34
  );
}

function terrainFlattenFactor(x, z) {
  let factor = 1;
  for (const pad of terrainPads) {
    const distance = Math.hypot(x - pad.x, z - pad.z);
    factor = Math.min(factor, smoothStep(pad.radius * 0.45, pad.radius, distance));
  }
  return factor;
}

function getTerrainHeight(x, z) {
  const rolling = terrainNoise(x, z) * terrainFlattenFactor(x, z) * 0.72;
  const edgeDistance = Math.max(Math.abs(x), Math.abs(z));
  const edgeRise = smoothStep(WORLD_EDGE_START + 4, WORLD_LIMIT + 10, edgeDistance) * 1.4;
  return rolling + edgeRise;
}

function createTerrainMesh() {
  const geometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 140, 140);
  const positions = geometry.attributes.position;
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const z = -positions.getY(i);
    const height = getTerrainHeight(x, z);
    positions.setZ(i, height);
    landscapeTint(x, z, color);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  positions.needsUpdate = true;
  geometry.computeVertexNormals();

  const ground = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.96 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}

function material(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5 });
}

var _gradientMap = null;
function getGradientMap() {
  if (!_gradientMap) {
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 1;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 32, 0);
    grad.addColorStop(0, '#555555');
    grad.addColorStop(0.39, '#555555');
    grad.addColorStop(0.4, '#888888');
    grad.addColorStop(0.59, '#888888');
    grad.addColorStop(0.6, '#c8c8c8');
    grad.addColorStop(0.79, '#c8c8c8');
    grad.addColorStop(0.8, '#ffffff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 1);
    _gradientMap = new THREE.CanvasTexture(canvas);
    _gradientMap.minFilter = THREE.NearestFilter;
    _gradientMap.magFilter = THREE.NearestFilter;
  }
  return _gradientMap;
}

function toonMat(color) {
  return new THREE.MeshToonMaterial({ color, gradientMap: getGradientMap() });
}

function box(width, height, depth, mat, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

function sphere(radius, mat, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 24), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

function limb(radius, height, mat, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 20), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

function ellipsoid(radius, mat, x, y, z, sx, sy, sz) {
  const mesh = sphere(radius, mat, x, y, z);
  mesh.scale.set(sx, sy, sz);
  return mesh;
}

function createWorldObjects(scene, trees) {
  addTrees(scene, trees);

  createPond(scene);
  createCampfire(scene);
  createRuins(scene);
  createDecorations(scene);
}

function addTrees(scene, trees) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3a8c42, roughness: 0.85 });
  const darkLeafMat = new THREE.MeshStandardMaterial({ color: 0x2d6b33, roughness: 0.85 });
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x4a9c52, roughness: 0.85 });

  const treePositions = [
    [-10, -8], [-7, -11], [-4, -9], [3, -10], [8, -9],
    [11, -6], [-12, -4], [-9, -2], [10, -3], [13, 0],
    [-13, 2], [11, 3], [8, 7], [-10, 6], [-6, 9],
    [0, 10], [5, 9], [-11, 9], [13, -8], [-4, 12],
    [12, 11], [-13, -9], [4, -12], [-8, -12],
    [18, -16], [-20, -6], [-18, -16], [22, 5], [25, -14],
    [-25, 10], [20, 18], [-22, 20], [28, -22], [-35, -18],
    [15, 26], [-16, 24], [30, 15], [-28, 25], [-32, 0],
    [34, -10], [-36, -14], [32, 22], [-34, 20], [26, 30],
    [-30, 32], [35, -28], [-35, -30], [28, -34], [-26, -35],
    [36, 12], [-34, -8], [-38, 8], [0, 34], [-4, -34],
    [18, -32], [-18, -30], [10, 36], [-12, 36], [38, -18],
  ];

  treePositions.forEach(([x, z]) => {
    if (Math.abs(x + 30) < 3 && z > -24 && z < -13) return;
    if (Math.hypot(x + 6, z - 8) < 3.6 || Math.hypot(x + 12, z - 8) < 4.65 || Math.hypot(x, z + 21) < 5.7) return;
    if (Math.abs(x - z) < 2.5 && x > 0 && x < 22) return;
    if (Math.abs(x) < 2.6 && z < 0) return;
    const scale = 1.2 + Math.random() * 1.0;
    const groundY = getTerrainHeight(x, z);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * scale, 0.3 * scale, 2.0 * scale, 5),
      trunkMat,
    );
    trunk.position.set(x, groundY + scale, z);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    scene.add(trunk);

    const mat = Math.random() > 0.5 ? leafMat : darkLeafMat;
    const foliage = new THREE.Mesh(
      new THREE.ConeGeometry(1.0 * scale, 1.8 * scale, 6),
      mat,
    );
    foliage.position.set(x, groundY + 1.6 * scale, z);
    foliage.rotation.y = Math.random() * Math.PI;
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    scene.add(foliage);

    trees.push({ x, z, radius: 0.5, trunk, foliage, width: scale * 1.05 });
  });

  const bushPositions = [
    [-8, -6], [-2, -11], [6, -8], [-11, 0], [9, 0],
    [-7, 7], [4, 11], [-9, 11], [11, 8], [-11, -7],
    [2, -6], [-5, 5], [7, -4],
    [-17, 14], [14, -17], [20, 10], [-20, -12], [16, 20],
    [-24, -5], [24, -8], [-14, 22], [10, -22], [-26, 16],
    [30, -5], [-30, 5], [34, 18], [-34, -18], [28, -28],
    [-28, 28], [22, 32], [-22, -32], [-36, -24], [36, 24],
    [0, -28], [32, 0], [-32, 0], [0, 30],
  ];

  bushPositions.forEach(([x, z]) => {
    if (Math.hypot(x + 12, z - 8) < 4.6 || Math.hypot(x + 6, z - 8) < 2) return;
    if (Math.hypot(x - 19, z - 19) < 2.3 || Math.hypot(x - 2.85, z + 5.8) < 1.7) return;
    const size = 0.6 + Math.random() * 0.5;
    const groundY = getTerrainHeight(x, z);
    const bush = new THREE.Mesh(
      new THREE.SphereGeometry(size, 6, 5),
      bushMat,
    );
    bush.position.set(x, groundY + size * 0.7, z);
    bush.castShadow = true;
    bush.receiveShadow = true;
    scene.add(bush);
  });

  addBoundaryForest(scene, trees, trunkMat, leafMat, darkLeafMat);
}

function addBoundaryForest(scene, trees, trunkMat, leafMat, darkLeafMat) {
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x3d8b50, roughness: 0.96 });
  for (let i = 0; i < 76; i += 1) {
    const angle = (i / 76) * Math.PI * 2;
    const radius = (WORLD_LIMIT + 4 + (i % 5) * 0.9) / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const groundY = getTerrainHeight(x, z);
    const scale = 1.7 + (i % 4) * 0.32;

    if (i % 3 === 0) {
      const hillRadius = 3.0 + (i % 4) * 0.45;
      const hillHeight = 2.6 + (Math.floor(i / 3) % 3) * 0.3;
      const maxDirection = Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
      const hillDistance = (WORLD_LIMIT + hillRadius + 5) / maxDirection + (i % 5) * 0.7;
      const hillX = Math.cos(angle) * hillDistance;
      const hillZ = Math.sin(angle) * hillDistance;
      const hillGroundY = getTerrainHeight(hillX, hillZ);
      const hill = new THREE.Mesh(new THREE.ConeGeometry(hillRadius, hillHeight, 7), hillMat);
      hill.position.set(hillX, hillGroundY + hillHeight / 2 + 0.03, hillZ);
      hill.rotation.y = angle;
      hill.castShadow = true;
      hill.receiveShadow = true;
      scene.add(hill);
    }

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * scale, 0.32 * scale, 2.0 * scale, 5),
      trunkMat,
    );
    trunk.position.set(x, groundY + scale, z);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    scene.add(trunk);

    const foliage = new THREE.Mesh(
      new THREE.ConeGeometry(1.1 * scale, 2.0 * scale, 6),
      i % 2 === 0 ? leafMat : darkLeafMat,
    );
    foliage.position.set(x, groundY + 1.75 * scale, z);
    foliage.rotation.y = angle + Math.PI * 0.25;
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    scene.add(foliage);

    trees.push({ x, z, radius: 1.0, trunk, foliage, width: scale * 1.05 });
  }
}

function createPond(scene) {
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x23afd5,
    transparent: true,
    opacity: 0.5,
    roughness: 0.1,
    metalness: 0.3,
  });
  const pond = new THREE.Mesh(new THREE.CircleGeometry(4, 24), waterMat);
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(-12, getTerrainHeight(-12, 8) + 0.075, 8);
  pond.receiveShadow = true;
  scene.add(pond);

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7a7a7a, roughness: 0.9 });
  const rockPositions = [
    [-15.5, 8.5], [-14, 11.5], [-10, 11], [-8.5, 9],
    [-8, 6.5], [-10, 5], [-14, 5.5], [-16, 6.5],
  ];
  rockPositions.forEach(([x, z]) => {
    const size = 0.3 + Math.random() * 0.5;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(size), rockMat);
    rock.position.set(x, getTerrainHeight(x, z) + size * 0.4, z);
    rock.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  });
}

function createCampfire(scene) {
  const logMat = new THREE.MeshStandardMaterial({ color: 0x5a3518, roughness: 0.92 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3d2714, roughness: 0.95 });
  const emberMat = new THREE.MeshStandardMaterial({ color: 0xff6a1a, emissive: 0xff3b00, emissiveIntensity: 0.85 });
  const ashMat = new THREE.MeshStandardMaterial({ color: 0x3b3832, roughness: 1 });
  const stoneMats = [
    new THREE.MeshStandardMaterial({ color: 0x6c6a61, roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ color: 0x858071, roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ color: 0x504f4b, roughness: 0.95 }),
  ];
  const flameMats = [
    new THREE.MeshStandardMaterial({ color: 0xff3318, emissive: 0xff2200, emissiveIntensity: 1.1, transparent: true, opacity: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0xff8a18, emissive: 0xff6600, emissiveIntensity: 1.2, transparent: true, opacity: 0.82 }),
    new THREE.MeshStandardMaterial({ color: 0xffe37a, emissive: 0xffb300, emissiveIntensity: 1.35, transparent: true, opacity: 0.78 }),
  ];

  const fire = new THREE.Group();
  fire.position.set(-18, getTerrainHeight(-18, 18), 18);

  const ash = new THREE.Mesh(new THREE.CircleGeometry(0.95, 18), ashMat);
  ash.rotation.x = -Math.PI / 2;
  ash.position.y = 0.012;
  ash.receiveShadow = true;
  fire.add(ash);

  for (let i = 0; i < 13; i += 1) {
    const angle = (i / 13) * Math.PI * 2;
    const stone = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.16 + Math.random() * 0.07),
      stoneMats[i % stoneMats.length],
    );
    stone.position.set(Math.cos(angle) * 0.85, 0.11, Math.sin(angle) * 0.85);
    stone.scale.y = 0.55 + Math.random() * 0.35;
    stone.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    stone.castShadow = true;
    stone.receiveShadow = true;
    fire.add(stone);
  }

  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.1, 7), i % 2 === 0 ? logMat : barkMat);
    log.position.set(Math.cos(angle) * 0.24, 0.16, Math.sin(angle) * 0.24);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = angle + 0.4;
    log.castShadow = true;
    log.receiveShadow = true;
    fire.add(log);
  }

  const embers = new THREE.Mesh(new THREE.SphereGeometry(0.22, 9, 7), emberMat);
  embers.scale.set(1.2, 0.35, 1);
  embers.position.set(0, 0.13, 0);
  fire.add(embers);

  for (let i = 0; i < 5; i += 1) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18 - i * 0.015, 0.75 - i * 0.07, 7), flameMats[i % flameMats.length]);
    const angle = (i / 5) * Math.PI * 2;
    flame.position.set(Math.cos(angle) * 0.08, 0.58 + i * 0.045, Math.sin(angle) * 0.08);
    flame.rotation.set((Math.random() - 0.5) * 0.35, angle, (Math.random() - 0.5) * 0.35);
    flame.castShadow = true;
    fire.add(flame);
  }

  for (let i = 0; i < 8; i += 1) {
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.025, 5, 4), emberMat);
    const angle = Math.random() * Math.PI * 2;
    spark.position.set(Math.cos(angle) * (0.12 + Math.random() * 0.25), 0.8 + Math.random() * 0.75, Math.sin(angle) * (0.12 + Math.random() * 0.25));
    fire.add(spark);
  }

  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2 + 0.35;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.35, 7), logMat);
    seat.position.set(Math.cos(angle) * 1.7, 0.2, Math.sin(angle) * 1.7);
    seat.rotation.z = Math.PI / 2;
    seat.rotation.y = -angle;
    seat.castShadow = true;
    seat.receiveShadow = true;
    fire.add(seat);
  }

  const glow = new THREE.PointLight(0xff7a18, 1.15, 9);
  glow.position.set(0, 1.05, 0);
  fire.add(glow);

  scene.add(fire);
}

function createRuins(scene) {
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78756b, roughness: 0.94 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x56544f, roughness: 0.96 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x426a3f, roughness: 0.9 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x3c8a4d, roughness: 0.88 });

  const ruins = new THREE.Group();
  ruins.position.set(23, getTerrainHeight(23, 23), 23);

  function addBlock(width, height, depth, mat, x, y, z, rotY) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
    block.position.set(x, y, z);
    block.rotation.y = rotY || 0;
    block.castShadow = true;
    block.receiveShadow = true;
    ruins.add(block);
    return block;
  }

  function addColumn(x, z, pieces, radius, broken) {
    let y = 0;
    for (let i = 0; i < pieces; i += 1) {
      const height = 0.34 + Math.random() * 0.12;
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.9, radius, height, 10), i % 2 === 0 ? stoneMat : darkStoneMat);
      drum.position.set(x + (Math.random() - 0.5) * 0.06, y + height / 2, z + (Math.random() - 0.5) * 0.06);
      drum.rotation.y = Math.random() * Math.PI;
      drum.rotation.x = broken && i === pieces - 1 ? 0.12 : 0;
      drum.castShadow = true;
      drum.receiveShadow = true;
      ruins.add(drum);
      y += height + 0.02;
    }
    addBlock(radius * 2.4, 0.16, radius * 2.4, stoneMat, x, y + 0.08, z, Math.random() * 0.4);
  }

  for (let x = -1; x <= 1; x += 1) {
    for (let z = -1; z <= 1; z += 1) {
      if (Math.random() > 0.2) {
        const tile = addBlock(1.05, 0.06, 1.05, Math.random() > 0.35 ? stoneMat : darkStoneMat, x * 0.95, 0.03, z * 0.95, (Math.random() - 0.5) * 0.2);
        tile.position.y = 0.02 + Math.random() * 0.02;
      }
    }
  }

  addColumn(-1.45, -0.95, 5, 0.24, false);
  addColumn(1.45, -0.95, 4, 0.24, true);
  addColumn(-1.45, 1.1, 2, 0.22, true);
  addColumn(1.35, 1.25, 3, 0.22, true);

  for (let i = 0; i < 9; i += 1) {
    const angle = -Math.PI * 0.86 + i * (Math.PI * 0.72 / 8);
    const archStone = addBlock(0.34, 0.24, 0.42, i % 2 === 0 ? stoneMat : darkStoneMat, Math.cos(angle) * 1.5, 1.8 + Math.sin(angle) * 0.7, -0.95, -angle);
    archStone.rotation.z = angle + Math.PI / 2;
  }

  addBlock(0.35, 1.2, 0.42, stoneMat, -1.45, 0.92, -0.95, 0.04);
  addBlock(0.35, 0.95, 0.42, darkStoneMat, 1.45, 0.78, -0.95, -0.08);
  addBlock(1.8, 0.22, 0.4, darkStoneMat, 0.35, 1.15, 1.2, 0.18);

  for (let i = 0; i < 17; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 1.1 + Math.random() * 2.1;
    const rubble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + Math.random() * 0.18), i % 2 === 0 ? stoneMat : darkStoneMat);
    rubble.position.set(Math.cos(angle) * dist, 0.08, Math.sin(angle) * dist);
    rubble.scale.y = 0.45 + Math.random() * 0.6;
    rubble.rotation.set(Math.random() * 4, Math.random() * 4, Math.random() * 4);
    rubble.castShadow = true;
    rubble.receiveShadow = true;
    ruins.add(rubble);
  }

  const mossSpots = [
    [-0.8, 0.08, -0.2], [0.55, 0.09, 0.35], [1.35, 1.32, 1.2], [-1.45, 1.85, -0.95],
  ];
  mossSpots.forEach(([x, y, z]) => {
    const moss = new THREE.Mesh(new THREE.CircleGeometry(0.22 + Math.random() * 0.16, 7), mossMat);
    moss.position.set(x, y + 0.01, z);
    moss.rotation.x = -Math.PI / 2;
    moss.rotation.z = Math.random() * Math.PI;
    ruins.add(moss);
  });

  for (let i = 0; i < 10; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.1 + Math.random() * 0.05, 0.38 + Math.random() * 0.18, 5), grassMat);
    tuft.position.set(Math.cos(angle) * (0.9 + Math.random() * 1.9), 0.18, Math.sin(angle) * (0.9 + Math.random() * 1.9));
    tuft.rotation.y = Math.random() * Math.PI;
    tuft.castShadow = true;
    ruins.add(tuft);
  }

  scene.add(ruins);
}

function createDecorations(scene) {
  const flowerMat1 = new THREE.MeshStandardMaterial({ color: 0xff6b8a, roughness: 0.6 });
  const flowerMat2 = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.6 });
  const flowerMat3 = new THREE.MeshStandardMaterial({ color: 0xff9ff3, roughness: 0.6 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3a8c42, roughness: 0.8 });
  const mushroomCap = new THREE.MeshStandardMaterial({ color: 0xcc4444, roughness: 0.7 });
  const mushroomStem = new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.8 });
  const patchMats = [
    new THREE.MeshStandardMaterial({ color: 0x3f9b58, roughness: 0.98 }),
    new THREE.MeshStandardMaterial({ color: 0x74b95b, roughness: 0.98 }),
    new THREE.MeshStandardMaterial({ color: 0x8f7d54, roughness: 0.98 }),
    new THREE.MeshStandardMaterial({ color: 0x5aa866, roughness: 0.98 }),
  ];

  function groundPatch(x, z, radius, mat, stretch) {
    const patch = new THREE.Mesh(new THREE.CircleGeometry(radius, 9), mat);
    patch.rotation.x = -Math.PI / 2;
    patch.rotation.z = Math.random() * Math.PI;
    patch.scale.set(stretch, 0.7 + Math.random() * 0.5, 1);
    patch.position.set(x, getTerrainHeight(x, z) + 0.022, z);
    patch.receiveShadow = true;
    scene.add(patch);
  }

  function flower(x, z, mat) {
    const groundY = getTerrainHeight(x, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.25, 4), stemMat);
    stem.position.set(x, groundY + 0.12, z);
    scene.add(stem);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), mat);
    head.position.set(x, groundY + 0.28, z);
    scene.add(head);
  }

  function mushroom(x, z) {
    const groundY = getTerrainHeight(x, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.18, 6), mushroomStem);
    stem.position.set(x, groundY + 0.09, z);
    scene.add(stem);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.1, 6), mushroomCap);
    cap.position.set(x, groundY + 0.22, z);
    scene.add(cap);
  }

  const flowerSpots = [
    [-2, 4], [3, -5], [-5, -3], [7, -8], [-8, 12],
    [6, 14], [-14, -4], [16, -6], [-18, 10], [14, 16],
    [10, -14], [-6, -10], [22, 8], [-24, -8], [0, -16],
    [28, -18], [-30, 14], [20, 26], [-20, -24], [34, 4],
    [-34, -6], [12, -30], [-12, 30], [30, -30], [-30, -30],
    [36, 20], [-36, -20], [0, 36], [26, -36], [-26, 36],
  ];
  flowerSpots.forEach(([x, z], i) => {
    flower(x, z, [flowerMat1, flowerMat2, flowerMat3][i % 3]);
  });

  const mushroomSpots = [
    [-3, 6], [9, -7], [12, 5], [-7, -8], [-16, 14],
    [18, -12], [-22, -6], [8, 20],
    [26, -24], [-28, 18], [32, -8], [-32, 10],
    [14, 28], [-14, -28], [34, -26], [-34, 26],
    [0, -32], [22, 34], [-22, -34],
  ];
  mushroomSpots.forEach(([x, z]) => mushroom(x, z));

  const patchSpots = [
    [-6, 3], [5, 2], [11, -5], [-12, -9], [18, -18], [25, -24],
    [-17, 18], [-21, 15], [20, 22], [26, 18], [-28, 6], [31, -11],
    [-34, -18], [36, 21], [8, 29], [-10, 33], [34, -33], [-32, 30],
    [2, -27], [-22, -28], [16, 36], [-37, 2], [42, 5], [-44, -8],
  ];
  patchSpots.forEach(([x, z], index) => {
    groundPatch(x, z, 0.6 + (index % 4) * 0.18, patchMats[index % patchMats.length], 1.1 + (index % 3) * 0.35);
  });
}

function syncPixelPet() {
  if (!g) return;
  if (g.pixelPet) {
    g.scene.remove(g.pixelPet);
    g.pixelPet = null;
  }
  if (!activePixelPet) return;
  g.pixelPet = createPixelPet(activePixelPet);
  if (g.avatar) {
    g.pixelPet.position.set(
      g.avatar.position.x - 0.9,
      getTerrainHeight(g.avatar.position.x - 0.9, g.avatar.position.z + 0.75) + 0.75,
      g.avatar.position.z + 0.75,
    );
  }
  g.scene.add(g.pixelPet);
}

function createPixelPet(petId) {
  const group = new THREE.Group();
  const rubyMat = new THREE.MeshStandardMaterial({
    color: 0xd92757,
    emissive: 0x6b0d25,
    emissiveIntensity: 0.3,
    roughness: 0.28,
    metalness: 0.08,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x26323a, roughness: 0.72 });
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xffd36a,
    emissive: 0xffb84a,
    emissiveIntensity: 0.4,
    roughness: 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9ee8ff,
    emissive: 0x1b7f91,
    emissiveIntensity: 0.22,
    transparent: true,
    opacity: 0.66,
    roughness: 0.12,
  });

  function addPetPart(mesh, x, y, z, rx, ry, rz) {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  if (petId === "minirobot") {
    addPetPart(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.36), rubyMat), 0, 0.28, 0, 0, 0, 0);
    addPetPart(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.16), glassMat), 0, 0.34, 0.2, 0, 0, 0);
    addPetPart(new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), lightMat), -0.1, 0.36, 0.29, 0, 0, 0);
    addPetPart(new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), lightMat), 0.1, 0.36, 0.29, 0, 0, 0);
    addPetPart(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 8), darkMat), -0.15, 0.02, 0.02, 0, 0, 0);
    addPetPart(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 8), darkMat), 0.15, 0.02, 0.02, 0, 0, 0);
  } else if (petId === "gnistdronare") {
    addPetPart(new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 12), rubyMat), 0, 0.34, 0, 0, 0, 0);
    addPetPart(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 8, 28), glassMat), 0, 0.34, 0, Math.PI / 2, 0, 0);
    addPetPart(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), lightMat), 0, 0.64, 0, 0, 0, 0);
    const glow = new THREE.PointLight(0xff5d84, 0.55, 4);
    glow.position.set(0, 0.45, 0);
    group.add(glow);
  } else {
    addPetPart(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), rubyMat), 0, 0.28, 0, 0.15, 0.3, 0.08);
    addPetPart(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.04), lightMat), 0, 0.32, 0.25, 0, 0, 0);
    addPetPart(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), darkMat), -0.1, 0.4, 0.25, 0, 0, 0);
    addPetPart(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), darkMat), 0.1, 0.4, 0.25, 0, 0, 0);
  }

  group.userData.petId = petId;
  group.scale.setScalar(0.85);
  return group;
}

function updatePixelPet(delta) {
  if (!g || !g.avatar) return;
  if (activePixelPet && !g.pixelPet) {
    syncPixelPet();
  }
  if (!g.pixelPet) return;

  const side = g.scratch.petSide.set(-Math.cos(g.avatar.rotation.y), 0, Math.sin(g.avatar.rotation.y));
  const back = g.scratch.petBack.set(-Math.sin(g.avatar.rotation.y), 0, -Math.cos(g.avatar.rotation.y));
  const target = g.scratch.petTarget
    .copy(g.avatar.position)
    .add(side.multiplyScalar(0.8))
    .add(back.multiplyScalar(0.95));
  target.y = getTerrainHeight(target.x, target.z) + 0.68 + Math.sin(g.clock.elapsedTime * 3.4) * 0.08;
  g.pixelPet.position.lerp(target, Math.min(delta * 5.5, 1));
  g.pixelPet.rotation.y += delta * 1.8;
}

function createAvatar(state = characterState) {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  const head = new THREE.Group();
  const skin = toonMat(colorLookup[state.skin]);
  const shirt = toonMat(colorLookup[state.shirtColor]);
  const pants = toonMat(colorLookup[state.pantsColor]);
  const hair = toonMat(colorLookup[state.hairColor]);
  const eyes = toonMat(colorLookup[state.eyes]);
  const accent = toonMat(colorLookup[state.badgeColor]);
  const ink = toonMat('#232337');
  const cream = toonMat('#fff2d6');
  const leather = toonMat('#824633');
  const gold = toonMat('#ffbb38');
  root.userData.visual = visual;
  root.userData.head = head;
  root.add(visual);
  visual.add(head);
  head.position.y = 1.65;

  // A soft square silhouette keeps the face and the backpack readable at game scale.
  const rounded = new THREE.SphereGeometry(1, 28, 20);
  const position = rounded.attributes.position;
  const soften = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.72);
  for (let i = 0; i < position.count; i += 1) {
    position.setXYZ(i, soften(position.getX(i)), soften(position.getY(i)), soften(position.getZ(i)));
  }
  rounded.computeVertexNormals();

  function cushion(parent, mat, x, y, z, width, height, depth, tilt = 0) {
    const mesh = new THREE.Mesh(rounded, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    mesh.rotation.z = tilt;
    parent.add(mesh);
    return mesh;
  }

  function stroke(parent, mat, points, thickness) {
    const path = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(path, 12, thickness, 6, false), mat));
  }

  cushion(head, skin, 0, 0, 0, 0.39, 0.36, 0.335);
  const blush = toonMat('#ef937c');
  const glint = toonMat('#fffdf1');
  const pupils = new THREE.Group();
  root.userData.pupils = pupils;
  head.add(pupils);
  const focused = state.face === 'face-focus';
  for (const side of [-1, 1]) {
    const x = side * 0.147;
    head.add(ellipsoid(0.074, skin, side * 0.386, -0.035, 0, 0.78, 1.13, 0.72));
    const cheek = ellipsoid(0.043, blush, side * 0.243, -0.088, 0.297, 1.12, 0.48, 0.24);
    cheek.rotation.y = side * 0.42;
    head.add(cheek);
    if (state.face === 'face-calm') {
      stroke(head, ink, [[x - 0.054, 0, 0.329], [x, 0.021, 0.336], [x + 0.054, 0, 0.329]], 0.012);
    } else {
      pupils.add(ellipsoid(0.065, ink, x, 0, 0.328, 0.82, 1.27, 0.36));
      pupils.add(ellipsoid(0.053, eyes, x, -0.007, 0.34, 0.81, 1.2, 0.34));
      pupils.add(sphere(0.022, glint, x - 0.014, 0.031, 0.353));
      pupils.add(sphere(0.009, glint, x + 0.02, -0.035, 0.355));
    }
    cushion(head, hair, x, 0.116, 0.322, 0.058, 0.013, 0.013, side * (focused ? 0.32 : -0.09));
  }
  if (state.face === 'face-apoc') {
    cushion(head, ink, 0, -0.175, 0.292, 0.312, 0.118, 0.094);
    for (const x of [-0.06, 0, 0.06]) {
      cushion(head, accent, x, -0.17, 0.385, 0.013, 0.052, 0.009);
    }
  } else {
    head.add(ellipsoid(0.03, skin, 0, -0.065, 0.334, 1, 0.74, 0.8));
    stroke(head, ink, [[-0.084, -0.132, 0.328], [0, focused ? -0.144 : -0.175, 0.32], [0.084, -0.132, 0.328]], 0.012);
  }

  const style = state.hair;
  cushion(head, hair, 0, 0.196, -0.072, 0.422, 0.253, 0.36);
  cushion(head, hair, 0, 0.025, -0.212, 0.402, 0.32, 0.195);
  for (const side of [-1, 1]) {
    cushion(head, hair, side * 0.354, 0.139, 0.106, 0.069, 0.17, 0.12, -side * 0.15);
  }
  if (style === 'hair-curly') {
    for (let i = 0; i < 12; i += 1) {
      const t = i * Math.PI / 6;
      head.add(sphere(0.131, hair, 0.323 * Math.sin(t), 0.275 + 0.033 * (i % 2), 0.27 * Math.cos(t)));
    }
  } else if (style === 'hair-long') {
    for (let i = -2; i <= 2; i += 1) {
      cushion(head, hair, i * 0.15, -0.15, -0.27, 0.115, 0.49 - 0.042 * Math.abs(i), 0.142, i * 0.048);
    }
    cushion(head, hair, -0.16, 0.28, 0.244, 0.22, 0.103, 0.122, 0.51);
    cushion(head, hair, 0.16, 0.28, 0.244, 0.22, 0.103, 0.122, -0.51);
  } else if (style === 'hair-short') {
    for (let i = -2; i <= 2; i += 1) {
      cushion(head, hair, i * 0.129, 0.3 - i * i * 0.018, 0.236, 0.092, 0.11, 0.1, -0.44);
    }
  } else {
    cushion(head, hair, -0.086, 0.295, 0.265, 0.314, 0.13, 0.142, 0.31);
    cushion(head, hair, 0.238, 0.276, 0.233, 0.152, 0.118, 0.128, -0.66);
    cushion(head, hair, 0.08, 0.424, 0.077, 0.14, 0.061, 0.103, 0.42);
  }

  cushion(visual, pants, 0, 0.627, 0, 0.302, 0.125, 0.19);
  cushion(visual, shirt, 0, 0.97, 0, 0.336, 0.364, 0.221);
  cushion(visual, cream, 0, 0.691, 0, 0.332, 0.044, 0.22);
  cushion(visual, accent, 0, 1.31, 0, 0.327, 0.105, 0.278);
  cushion(visual, accent, -0.134, 1.185, 0.224, 0.071, 0.16, 0.041, -0.26);
  cushion(visual, leather, 0, 0.974, -0.25, 0.305, 0.31, 0.16);
  cushion(visual, accent, 0, 0.927, -0.37, 0.244, 0.184, 0.091);
  cushion(visual, leather, 0, 1.108, -0.362, 0.27, 0.124, 0.094);
  cushion(visual, gold, 0, 1.041, -0.461, 0.054, 0.057, 0.012, Math.PI / 4);
  cushion(visual, cream, 0.091, 1.021, 0.221, 0.085, 0.085, 0.02, Math.PI / 4);
  cushion(visual, accent, 0.091, 1.021, 0.244, 0.055, 0.055, 0.015, Math.PI / 4);
  for (const side of [-1, 1]) {
    const prefix = side < 0 ? 'left' : 'right';
    cushion(visual, leather, side * 0.234, 1.097, 0.164, 0.042, 0.195, 0.035, -side * 0.138);
    const arm = new THREE.Group();
    arm.position.set(side * 0.363, 1.215, 0);
    arm.rotation.z = side * 0.153;
    cushion(arm, shirt, 0, -0.151, 0, 0.115, 0.234, 0.131);
    cushion(arm, cream, 0, -0.323, 0, 0.116, 0.049, 0.134);
    cushion(arm, skin, 0, -0.44, 0.018, 0.106, 0.12, 0.111);
    arm.add(sphere(0.052, skin, -side * 0.072, -0.421, 0.084));
    const leg = new THREE.Group();
    leg.position.set(side * 0.158, 0.623, 0);
    cushion(leg, pants, 0, -0.186, 0, 0.144, 0.234, 0.16);
    cushion(leg, ink, 0, -0.466, 0.044, 0.151, 0.139, 0.215);
    cushion(leg, cream, 0, -0.573, 0.044, 0.154, 0.05, 0.22);
    cushion(leg, accent, 0, -0.39, 0.023, 0.151, 0.036, 0.168);
    visual.add(arm, leg);
    root.userData[prefix + 'Arm'] = arm;
    root.userData[prefix + 'Leg'] = leg;
  }
  visual.traverse((part) => {
    if (part.isMesh) part.castShadow = true;
  });
  return root;
}

function disposeAvatar(root) {
  const geometries = new Set();
  const materials = new Set();
  root.traverse((part) => {
    if (!part.isMesh) return;
    geometries.add(part.geometry);
    materials.add(part.material);
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((mat) => mat.dispose());
}

function animateAvatar(hadInput, delta) {
  const parts = g.avatar.userData;
  const time = g.clock.elapsedTime;
  const stride = hadInput ? Math.sin(time * 12) : 0;
  const ease = Math.min(delta * 14, 1);
  parts.leftArm.rotation.x += (stride * 0.48 - parts.leftArm.rotation.x) * ease;
  parts.rightArm.rotation.x += (-stride * 0.48 - parts.rightArm.rotation.x) * ease;
  parts.leftLeg.rotation.x += (-stride * 0.54 - parts.leftLeg.rotation.x) * ease;
  parts.rightLeg.rotation.x += (stride * 0.54 - parts.rightLeg.rotation.x) * ease;
  parts.visual.position.y = hadInput ? Math.abs(stride) * 0.068 : Math.sin(time * 2.8) * 0.012;
  parts.visual.rotation.z = stride * 0.045;
  parts.head.rotation.z = -stride * 0.062;
  parts.head.rotation.y = hadInput ? 0 : Math.sin(time * 1.7) * 0.094;
  parts.pupils.scale.y = Math.abs(time % 4 - 2) < 0.075 ? 0.1 : 1;
}

function applyWorldMood() {
  const mood = backgroundLookup[characterState.background] || backgroundLookup["background-sunny"];
  g.scene.background = new THREE.Color(mood.sky);
  g.scene.fog = new THREE.Fog(mood.fog, 36, 119);
  g.ground.material.color.setHex(characterState.background === 'background-night' ? 0x658495 : 0xffffff);
  g.sunLight.intensity = characterState.background === 'background-night' ? 0.35 : 0.95;
}

function collidesWithTrees(position, trees) {
  for (const tree of trees) {
    const dx = position.x - tree.x;
    const dz = position.z - tree.z;
    if (dx * dx + dz * dz < (PLAYER_RADIUS + tree.radius) * (PLAYER_RADIUS + tree.radius)) {
      return true;
    }
  }
  return false;
}

function collidesWithStore(position) {
  const dx = Math.abs(position.x - storePosition.x);
  const dz = Math.abs(position.z - storePosition.z);
  return dx < storeHalfWidth + PLAYER_RADIUS && dz < storeHalfDepth + PLAYER_RADIUS;
}

function collidesWithLab(position) {
  const dx = Math.abs(position.x - labPosition.x);
  const dz = Math.abs(position.z - labPosition.z);
  return dx < labHalfWidth + PLAYER_RADIUS && dz < labHalfDepth + PLAYER_RADIUS;
}

function ensureCollectibleClusters() {
  if (!g.collectibleClusters.length) {
    for (const stop of TRAIL_STOPS) g.collectibleClusters.push(stop.cluster);
    spawnCollectibleCluster('emerald', { x: 2.85, z: -5.8 });
    spawnCollectibleCluster('diamond', { x: -3.1, z: -4.4 });
    for (let i = 0; i < 7; i += 1) {
      spawnCollectibleCluster(i % 2 ? 'diamond' : 'emerald');
    }
  }
  refreshTrail();
}

function spawnCollectibleCluster(kind, position = findOpenSpawnPoint()) {
  const cluster = createGemCluster(kind);
  cluster.position.set(position.x, getTerrainHeight(position.x, position.z), position.z);
  g.collectibleClusters.push(cluster);
  g.scene.add(cluster);
}

function findOpenSpawnPoint() {
  // Start at a random cell and search the full map if nearby cells are blocked.
  const side = WORLD_EDGE_START * 2 + 1;
  const start = Math.floor(Math.random() * side * side);
  for (let i = 0; i < side * side; i += 1) {
    const index = (start + i) % (side * side);
    const x = index % side - WORLD_EDGE_START;
    const z = Math.floor(index / side) - WORLD_EDGE_START;
    const point = { x, z };
    if (g.avatar && distance2D(g.avatar.position, point) < 6) continue;
    if (distance2D(point, storePosition) < 7 || distance2D(point, labPosition) < 8) continue;
    if (distance2D(point, { x: -12, z: 8 }) < 5 || distance2D(point, { x: -18, z: 18 }) < 3) continue;
    if (distance2D(point, { x: 23, z: 23 }) < 5 || Math.hypot(x, z + 21) < 5) continue;
    if (g.trees.some((tree) => distance2D(point, tree) < tree.radius + 2.4)) continue;
    if (g.collectibleClusters.some((cluster) => distance2D(point, cluster.position) < 5)) continue;
    return point;
  }
}

function checkForCollectibleChallenge() {
  if (!mathPanel.hidden || !g.avatar || gameUI.shopOpen || gameUI.labOpen || gameUI.inventoryOpen) return;

  gameUI.target = nearestCluster();
}

function nearestCluster() {
  let target = null;
  let nearest = 3.2;
  for (const cluster of g.collectibleClusters) {
    if (!cluster.userData.available) continue;
    const distance = distance2D(g.avatar.position, cluster.position);
    if (distance > nearest) continue;
    nearest = distance;
    target = cluster;
  }
  return target;
}

function openMathPanel(cluster) {
  if (cluster.userData.kind === 'logic') {
    openLogicLab(cluster);
    return;
  }
  pendingCluster = cluster;
  pendingCluster.userData.available = false;
  pendingChallenge = createChallenge(cluster.userData.kind);
  mathReward.textContent = rewardText(
    pendingChallenge.kind,
    pendingChallenge.reward,
    pendingChallenge.level,
    true,
  );
  mathReward.className = `math-reward math-reward--${cluster.userData.kind}`;
  setMathFeedback("");
  mathPanel.hidden = false;
  setGameStatusText("");

  if (cluster.userData.kind === "diamond") {
    mathForm.hidden = true;
    readingForm.hidden = false;
    logicForm.hidden = true;
    currentReadingProblem = makeReadingProblem(pendingChallenge.level);
    if (!currentReadingProblem) {
      closeMathPanel({ restoreCluster: true });
      setGameStatusText("Du har svarat på alla läsfrågor just nu.", { autoClear: true });
      return;
    }
    readingPassage.textContent = currentReadingProblem.passage;
    readingQuestion.textContent = currentReadingProblem.question;
    readingChoices.innerHTML = "";
    currentReadingProblem.options.forEach((option, index) => {
      const btn = document.createElement("button");
      btn.className = "choice-btn";
      btn.type = "button";
      btn.textContent = option;
      btn.addEventListener("click", () => submitReadingAnswer(index));
      readingChoices.appendChild(btn);
    });
    activeProblem = null;
    return;
  }

  mathForm.hidden = false;
  readingForm.hidden = true;
  logicForm.hidden = true;
  activeProblem = makeMathProblem(pendingChallenge.level);
  if (!activeProblem) {
    closeMathPanel({ restoreCluster: true });
    setGameStatusText("Du har svarat på alla mattefrågor just nu.", { autoClear: true });
    return;
  }
  mathQuestion.textContent = activeProblem.prompt || "Räkna ut:";
  mathVisual.innerHTML = renderColumnVisual(activeProblem);
  mathAnswer.value = "";
  currentReadingProblem = null;
  currentLogicProblem = null;
  mathAnswer.focus();
}

function createChallenge(kind) {
  const skill = kind === "diamond" ? "reading" : kind === "logic" ? "logic" : "math";
  const level = learningProgress[skill].level;
  return {
    kind,
    skill,
    level,
    attempts: 0,
    reward: rewardForChallenge(kind, level),
    progressRecorded: false,
  };
}

function rewardForChallenge(kind, level) {
  if (kind === "logic") return level + 1;
  if (kind === "diamond") return level;
  return level + 1;
}

function recordLearningAnswer(skill, correct) {
  const progress = learningProgress[skill];
  if (progress.fixed) return;
  progress.recent.push(Boolean(correct));
  if (progress.recent.length > 5) progress.recent.shift();
  if (progress.recent.length < 5) {
    saveGame();
    return;
  }

  const correctCount = progress.recent.filter(Boolean).length;
  const wrongCount = progress.recent.length - correctCount;
  if (correctCount >= 4) {
    progress.level = Math.min(progress.level + 1, levelSamples[skill].length);
    progress.recent = [];
  } else if (wrongCount >= 3) {
    progress.level = Math.max(progress.level - 1, 1);
    progress.recent = [];
  }
  saveGame();
}

function recordChallengeResult(correct) {
  if (!pendingChallenge || pendingChallenge.progressRecorded) return;
  pendingChallenge.progressRecorded = true;
  recordLearningAnswer(pendingChallenge.skill, correct);
}

function getAnsweredQuestions(skill) {
  const progress = learningProgress[skill];
  if (!progress) return [];
  if (!Array.isArray(progress.answered)) progress.answered = [];
  return progress.answered;
}

function markAnsweredQuestion(skill, problem) {
  if (!problem || !problem.id) return;
  const answered = getAnsweredQuestions(skill);
  if (!answered.includes(problem.id)) answered.push(problem.id);
  saveGame();
}

function pickUnansweredProblem(skill, problems) {
  const answered = getAnsweredQuestions(skill);
  if (!problems.length) return null;
  const seen = new Set(answered);
  let available = problems.filter((problem) => !seen.has(problem.id));
  if (!available.length) {
    // Reopen only this pool, keeping the last few questions out of rotation.
    const ids = new Set(problems.map((problem) => problem.id));
    const recent = answered.filter((id) => ids.has(id)).slice(-Math.min(4, problems.length - 1));
    learningProgress[skill].answered = answered.filter((id) => !ids.has(id)).concat(recent);
    available = problems.filter((problem) => !recent.includes(problem.id));
  }

  const picked = available[Math.floor(Math.random() * available.length)];
  const options = picked.options ? picked.options.slice() : undefined;
  let answer = picked.answer;
  if (options) {
    for (let i = options.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    if (skill === 'reading') answer = options.indexOf(picked.options[picked.answer]);
  }
  return {
    ...picked,
    answer,
    options,
    items: picked.items ? picked.items.slice() : undefined,
    accepted: picked.accepted ? picked.accepted.slice() : undefined,
    rejected: picked.rejected ? picked.rejected.slice() : undefined,
  };
}

function makeMathProblems(level) {
  if (level === 5) return makeAdvancedSums(level);
  const problems = [];

  if (level === 1) {
    for (let left = 1; left <= 5; left += 1) {
      for (let right = 1; right < 10 - left + 1; right += 1) {
        problems.push({ id: `math-1-add-${left}-${right}`, left, right, operator: "+", answer: left + right, level });
      }
    }
    for (let left = 3; left <= 10; left += 1) {
      for (let right = 0; right < left; right += 1) {
        problems.push({ id: `math-1-sub-${left}-${right}`, left, right, operator: "-", answer: left - right, level });
      }
    }
    return problems;
  }

  if (level === 2) {
    for (let left = 4; left <= 13; left += 1) {
      for (let right = 2; right <= 20 - left; right += 1) {
        problems.push({ id: `math-2-add-${left}-${right}`, left, right, operator: "+", answer: left + right, level });
      }
    }
    for (let left = 10; left <= 20; left += 1) {
      const maxRight = Math.min(left, 12);
      for (let right = 1; right <= maxRight; right += 1) {
        problems.push({ id: `math-2-sub-${left}-${right}`, left, right, operator: "-", answer: left - right, level });
      }
    }
    return problems;
  }

  if (level === 3) {
    for (let target = 10; target <= 20; target += 1) {
      for (let missing = 2; missing < target - 1; missing += 1) {
        const shown = target - missing;
        problems.push({ id: `math-3-right-${target}-${missing}`, left: shown, right: "?", operator: "+", answer: missing, target, level });
        problems.push({ id: `math-3-left-${target}-${missing}`, left: "?", right: shown, operator: "+", answer: missing, target, level });
      }
    }
    return problems;
  }

  [2, 3, 4, 5, 10].forEach((groupSize) => {
    for (let groups = 2; groups <= 10; groups += 1) {
      problems.push({
        id: `math-4-groups-${groups}-${groupSize}`,
        left: groups,
        right: groupSize,
        operator: "×",
        answer: groups * groupSize,
        level,
        prompt: "Räkna grupperna:",
      });
    }
  });
  [2, 3, 4, 5, 10].forEach((groupSize) => {
    for (let groups = 2; groups <= 10; groups += 1) {
      problems.push({
        id: `math-4-missing-${groups}-${groupSize}`,
        left: "?",
        right: groupSize,
        operator: "×",
        answer: groups,
        target: groups * groupSize,
        level,
        prompt: "Vilket tal saknas?",
      });
    }
  });
  return problems;
}

function makeMathProblem(level) {
  if (level === 4 && Math.random() < 0.75) {
    return pickUnansweredProblem('math', makeAdvancedSums(level));
  }
  return pickUnansweredProblem("math", makeMathProblems(level));
}

function makeReadingProblem(level) {
  if (level === 1) {
    const simpleQuestions = [
      {
        id: "reading-1-mira-hatt",
        passage: "Mira har en gul hatt. Hon går till parken.",
        question: "Vad har Mira?",
        options: ["En gul hatt", "En blå bil", "En röd bok"],
        answer: 0,
      },
      {
        id: "reading-1-leo-fiskar",
        passage: "Leo ser tre fiskar i dammen. Fiskarna simmar snabbt.",
        question: "Hur många fiskar ser Leo?",
        options: ["Två", "Tre", "Fem"],
        answer: 1,
      },
      {
        id: "reading-1-nora-vaska",
        passage: "Nora packar en macka och ett äpple i sin väska.",
        question: "Vad packar Nora?",
        options: ["En macka och ett äpple", "En boll och en sko", "En sten och en pinne"],
        answer: 0,
      },
      {
        id: "reading-1-ida-boll",
        passage: "Ida sparkar en röd boll på gården. Bollen rullar till bänken.",
        question: "Vilken färg har bollen?",
        options: ["Röd", "Grön", "Svart"],
        answer: 0,
      },
      {
        id: "reading-1-max-bok",
        passage: "Max läser en bok om rymden. Han sitter i soffan.",
        question: "Vad läser Max om?",
        options: ["Rymden", "Havet", "Skogen"],
        answer: 0,
      },
      {
        id: "reading-1-alva-kaka",
        passage: "Alva bakar en kaka med sin farmor. Kakan luktar gott.",
        question: "Vad bakar Alva?",
        options: ["En kaka", "En soppa", "En pizza"],
        answer: 0,
      },
      {
        id: "reading-1-tage-cykel",
        passage: "Tage cyklar till skolan. Han har en blå hjälm.",
        question: "Vad har Tage på huvudet?",
        options: ["En blå hjälm", "En gul krona", "En röd keps"],
        answer: 0,
      },
      {
        id: "reading-1-liv-hund",
        passage: "Liv går ut med sin hund. Hunden heter Bosse.",
        question: "Vad heter hunden?",
        options: ["Bosse", "Milo", "Sally"],
        answer: 0,
      },
      {
        id: "reading-1-noel-sten",
        passage: "Noel hittar en blank sten vid sjön. Han lägger stenen i fickan.",
        question: "Var hittar Noel stenen?",
        options: ["Vid sjön", "I köket", "På taket"],
        answer: 0,
      },
      {
        id: "reading-1-ella-lampa",
        passage: "Ella tänder lampan i rummet. Nu kan hon se sina pennor.",
        question: "Vad tänder Ella?",
        options: ["Lampan", "Spisen", "Radion"],
        answer: 0,
      },
      {
        id: "reading-1-axel-batar",
        passage: "Axel ser två båtar på vattnet. Den ena båten är vit.",
        question: "Hur många båtar ser Axel?",
        options: ["Två", "Fyra", "Sex"],
        answer: 0,
      },
      {
        id: "reading-1-saga-morot",
        passage: "Saga ger en morot till kaninen. Kaninen tuggar snabbt.",
        question: "Vad får kaninen?",
        options: ["En morot", "Ett päron", "En pinne"],
        answer: 0,
      },
      {
        id: "reading-1-milo-sand",
        passage: "Milo bygger ett torn av sand. Tornet står nära hinken.",
        question: "Vad bygger Milo?",
        options: ["Ett torn", "En bro", "Ett hus av trä"],
        answer: 0,
      },
      {
        id: "reading-1-freja-snosre",
        passage: "Freja knyter sitt skosnöre innan hon springer.",
        question: "Vad knyter Freja?",
        options: ["Sitt skosnöre", "Sin halsduk", "Sin väska"],
        answer: 0,
      },
      {
        id: "reading-1-oliver-sang",
        passage: "Oliver sjunger en sång för sin lillebror. Lillebror ler.",
        question: "Vad gör Oliver?",
        options: ["Sjunger en sång", "Målar en dörr", "Sover i soffan"],
        answer: 0,
      },
    ];
    return pickUnansweredProblem("reading", simpleQuestions);
  }

  if (level === 3) {
    const sequenceQuestions = [
      {
        id: "reading-3-sam-karta",
        passage: "Först hittade Sam en karta vid trädet. Sedan följde han stigen till sjön. Till slut såg han en blå kristall bakom en sten.",
        question: "Vad gjorde Sam efter att han hittade kartan?",
        options: ["Han följde stigen till sjön", "Han köpte en hatt", "Han gick hem direkt"],
        answer: 0,
      },
      {
        id: "reading-3-elin-regnjacka",
        passage: "Elin hörde åskan mullra. Därför tog hon på sig regnjackan innan hon gick ut. När regnet kom var hon torr.",
        question: "Varför tog Elin på sig regnjackan?",
        options: ["För att hon hörde åskan", "För att hon skulle sova", "För att hon tappade nyckeln"],
        answer: 0,
      },
      {
        id: "reading-3-amir-kristall",
        passage: "Vid ruinen låg tre stenar i rad. Den första var liten, den andra var större och den tredje var störst. Amir lade en kristall på den största stenen.",
        question: "Var lade Amir kristallen?",
        options: ["På den största stenen", "I ryggsäcken", "Under bron"],
        answer: 0,
      },
      {
        id: "reading-3-mina-bro",
        passage: "Mina såg att bron var trasig. Hon gick runt sjön och hittade en liten spång. Sedan kunde hon fortsätta till tornet.",
        question: "Vad gjorde Mina efter att hon såg den trasiga bron?",
        options: ["Hon gick runt sjön", "Hon simmade över", "Hon klättrade i tornet"],
        answer: 0,
      },
      {
        id: "reading-3-viggo-fron",
        passage: "Viggo lade tre frön i jorden. Han täckte dem med jord och vattnade försiktigt. Efter några dagar kom små gröna blad upp.",
        question: "Vad gjorde Viggo direkt efter att han lade fröna i jorden?",
        options: ["Han täckte dem med jord", "Han plockade bladen", "Han målade krukan"],
        answer: 0,
      },
      {
        id: "reading-3-ebba-lykta",
        passage: "Ebba tände sin lykta när grottan blev mörk. Hon såg fotspår i sanden och följde dem till en dörr.",
        question: "Varför tände Ebba lyktan?",
        options: ["För att grottan blev mörk", "För att dörren var öppen", "För att sanden var varm"],
        answer: 0,
      },
      {
        id: "reading-3-jon-ryggsack",
        passage: "Jon packade vatten, karta och kompass. När stigen delade sig tog han fram kartan och valde vägen mot berget.",
        question: "Vad använde Jon när stigen delade sig?",
        options: ["Kartan", "Vattnet", "En blomma"],
        answer: 0,
      },
      {
        id: "reading-3-siri-brev",
        passage: "Siri hittade ett brev under mattan. På brevet stod det: 'Gå till brunnen.' Siri sprang till brunnen och hittade en ny ledtråd.",
        question: "Vart gick Siri efter att hon läste brevet?",
        options: ["Till brunnen", "Till köket", "Till stranden"],
        answer: 0,
      },
      {
        id: "reading-3-oskar-klocka",
        passage: "Oskar skulle möta sin vän klockan tre. När klockan blev halv tre tog han på sig jackan och gick mot torget.",
        question: "Varför gick Oskar mot torget?",
        options: ["För att möta sin vän", "För att köpa glass", "För att leta efter jackan"],
        answer: 0,
      },
      {
        id: "reading-3-maja-stegen",
        passage: "Maja såg ett äpple högt upp i trädet. Hon hämtade en stege, klättrade upp och plockade äpplet.",
        question: "Vad gjorde Maja innan hon klättrade upp?",
        options: ["Hon hämtade en stege", "Hon åt äpplet", "Hon målade trädet"],
        answer: 0,
      },
      {
        id: "reading-3-hugo-spar",
        passage: "Hugo följde små spår i snön. Spåren gick förbi staketet och slutade vid en sovande katt.",
        question: "Var slutade spåren?",
        options: ["Vid en sovande katt", "Vid en cykel", "Vid en brasa"],
        answer: 0,
      },
      {
        id: "reading-3-tuva-marknad",
        passage: "Tuva hade fem mynt. Hon köpte ett päron för två mynt och en bulle för ett mynt. Sedan hade hon två mynt kvar.",
        question: "Vad köpte Tuva först?",
        options: ["Ett päron", "En bulle", "En mössa"],
        answer: 0,
      },
      {
        id: "reading-3-nils-fackla",
        passage: "Nils bar en fackla genom tunneln. När vinden blåste ut lågan stannade han och tände den igen med en tändsticka.",
        question: "Vad gjorde Nils när lågan slocknade?",
        options: ["Han tände den igen", "Han kastade facklan", "Han sprang hem"],
        answer: 0,
      },
      {
        id: "reading-3-ruth-damm",
        passage: "Ruth såg att dammen var nästan tom. Hon öppnade kranen vid bäcken och väntade tills vattnet steg.",
        question: "Vad hände efter att Ruth öppnade kranen?",
        options: ["Vattnet steg", "Dammen frös", "Bäcken försvann"],
        answer: 0,
      },
      {
        id: "reading-3-adam-stjarna",
        passage: "Adam ritade en karta med tre märken: en måne, en stjärna och en sol. Skatten låg vid märket som såg ut som en stjärna.",
        question: "Vilket märke visade var skatten låg?",
        options: ["Stjärnan", "Månen", "Solen"],
        answer: 0,
      },
    ];
    return pickUnansweredProblem("reading", sequenceQuestions);
  }

  if (level === 4) {
    const inferenceQuestions = [
      {
        id: "reading-4-lina-regn",
        passage: "Lina såg mörka moln över skogen. Hon lade ner sin bok i väskan och sprang mot vindskyddet. Strax efter började droppar slå mot taket.",
        question: "Vad förstod Lina troligen?",
        options: ["Att det skulle börja regna", "Att solen skulle bli starkare", "Att väskan var tom"],
        answer: 0,
      },
      {
        id: "reading-4-omar-vattna",
        passage: "Omar hittade en skylt där det stod: 'Här växer inga blommor utan vatten.' Marken var torr och blommorna hängde. Omar fyllde sin kanna vid dammen.",
        question: "Vad tänkte Omar göra?",
        options: ["Vattna blommorna", "Måla skylten", "Räkna stenar"],
        answer: 0,
      },
      {
        id: "reading-4-sara-nyckel",
        passage: "En liten nyckel låg bredvid den låsta kistan. På kistan fanns samma stjärna som på nyckeln. Sara log och plockade upp nyckeln.",
        question: "Varför log Sara?",
        options: ["Hon trodde att nyckeln passade", "Hon ville kasta nyckeln", "Hon hittade sin mössa"],
        answer: 0,
      },
      {
        id: "reading-4-teo-fonster",
        passage: "Teo såg att fönstret stod öppet och att pappren låg utspridda över golvet. Han stängde fönstret innan han samlade ihop pappren.",
        question: "Vad trodde Teo troligen hade hänt?",
        options: ["Vinden hade blåst in", "Någon hade målat pappren", "Golvet hade blivit varmt"],
        answer: 0,
      },
      {
        id: "reading-4-hanna-skor",
        passage: "Hannas skor var leriga när hon kom in. Ute på gården fanns stora vattenpölar efter nattens oväder.",
        question: "Varför var Hannas skor leriga?",
        options: ["Hon hade gått ute efter regnet", "Hon hade bakat bröd", "Hon hade suttit i soffan"],
        answer: 0,
      },
      {
        id: "reading-4-ali-ljud",
        passage: "Ali hörde ett svagt pip från skåpet. När han öppnade dörren låg hans lilla robot där med blinkande batterilampa.",
        question: "Varför pep det från skåpet?",
        options: ["Robotens batteri var svagt", "Skåpet sjöng", "Dörren var målad"],
        answer: 0,
      },
      {
        id: "reading-4-nova-kaka",
        passage: "Nova lade kakorna högt upp på hyllan. När hon kom tillbaka stod en stol bredvid hyllan och burken var tom.",
        question: "Vad kan Nova ana?",
        options: ["Någon använde stolen för att nå kakorna", "Kakorna blev till stenar", "Hyllan blev högre"],
        answer: 0,
      },
      {
        id: "reading-4-melker-kompass",
        passage: "Melker såg att kompassen pekade åt norr. Han vände kartan så att norr på kartan låg åt samma håll och började gå.",
        question: "Varför vände Melker kartan?",
        options: ["För att lättare hitta rätt riktning", "För att kartan var blöt", "För att kompassen var tung"],
        answer: 0,
      },
      {
        id: "reading-4-signe-lampa",
        passage: "Signe tryckte på lampknappen men inget hände. Hon såg att sladden inte satt i väggen och kröp ner bakom bordet.",
        question: "Vad tänkte Signe troligen göra?",
        options: ["Sätta i sladden", "Rita på bordet", "Byta skor"],
        answer: 0,
      },
      {
        id: "reading-4-loke-fisk",
        passage: "Loke såg ringar på vattenytan och små bubblor nära bryggan. Han tog fram sitt metspö och satte sig tyst.",
        question: "Vad trodde Loke troligen?",
        options: ["Att det fanns fisk nära bryggan", "Att bryggan skulle flyga", "Att vattnet var tomt"],
        answer: 0,
      },
      {
        id: "reading-4-juni-halsduk",
        passage: "Juni såg frost på gräset när hon öppnade dörren. Hon gick tillbaka in och hämtade sin tjocka halsduk.",
        question: "Varför hämtade Juni halsduken?",
        options: ["Det verkade kallt ute", "Hon skulle bada", "Hon ville putsa fönstret"],
        answer: 0,
      },
      {
        id: "reading-4-vidar-bibliotek",
        passage: "Vidar viskade när han frågade efter en bok. Runt honom satt andra barn och läste tyst vid små bord.",
        question: "Var var Vidar troligen?",
        options: ["På ett bibliotek", "På en fotbollsplan", "I en simhall"],
        answer: 0,
      },
      {
        id: "reading-4-meja-snigel",
        passage: "Efter regnet såg Meja små blanka spår på stenen. Vid slutet av ett spår satt en snigel under ett blad.",
        question: "Vad hade troligen gjort de blanka spåren?",
        options: ["Snigeln", "En penna", "En cykel"],
        answer: 0,
      },
      {
        id: "reading-4-aron-karta",
        passage: "Aron gick först åt fel håll och kom till en återvändsgränd. Han studerade kartan igen, vände om och hittade porten.",
        question: "Vad hjälpte Aron att hitta porten?",
        options: ["Att han tittade på kartan igen", "Att han stängde ögonen", "Att han tappade kartan"],
        answer: 0,
      },
      {
        id: "reading-4-iris-mynt",
        passage: "Iris lade ett mynt i automaten och tryckte på knappen. Maskinen surrade och en biljett gled ut.",
        question: "Vad köpte Iris troligen?",
        options: ["En biljett", "En blomma", "En kudde"],
        answer: 0,
      },
    ];
    return pickUnansweredProblem('reading', inferenceQuestions.concat(extraPassages()));
  }

  const pool = readingQuestions.filter((problem) => (problem.level || 2) === level);
  const source = (pool.length > 0 ? pool : readingQuestions).map((problem, index) => ({
    id: `reading-${level}-${index}-${problem.question}`,
    ...problem,
  }));
  return pickUnansweredProblem("reading", source);
}

function openLogicLab(cluster = null) {
  closeLabBench({ restoreFocus: false });
  pendingCluster = cluster;
  if (cluster) cluster.userData.available = false;
  pendingChallenge = createChallenge("logic");
  currentLogicProblem = makeLogicProblem(pendingChallenge.level);
  if (!currentLogicProblem) {
    closeMathPanel({ restoreCluster: true });
    setGameStatusText("Pixel: Du har löst alla logikproblem just nu.", { autoClear: true });
    return;
  }
  activeProblem = null;
  currentReadingProblem = null;
  mathReward.textContent = rewardText("logic", pendingChallenge.reward, pendingChallenge.level, true);
  mathReward.className = "math-reward math-reward--logic";
  setMathFeedback("");
  mathForm.hidden = true;
  readingForm.hidden = true;
  logicForm.hidden = false;
  logicTitle.textContent = currentLogicProblem.title;
  logicPromptText.textContent = currentLogicProblem.prompt;
  renderLogicProblem(currentLogicProblem);
  mathPanel.hidden = false;
  labPrompt.hidden = true;
  setGameStatusText("");
}

function makeLogicProblem(level) {
  return pickUnansweredProblem("logic", makeLogicProblems(level));
}

function makeLogicProblems(level) {
  const problems = makePatternProblems(level).concat(makeSortingProblems(level), makeRuleProblems(level));
  return level === 4 ? problems.concat(makeClueProblems()) : problems;
}

function makePatternProblems(level) {
  if (level === 1) {
    const patternSets = [
      { sequence: ["blå cirkel", "röd triangel", "blå cirkel", "röd triangel"], answer: "blå cirkel", options: ["blå cirkel", "röd triangel", "gul stjärna"] },
      { sequence: ["gul stjärna", "gul stjärna", "grön fyrkant", "gul stjärna", "gul stjärna"], answer: "grön fyrkant", options: ["grön fyrkant", "gul stjärna", "blå cirkel"] },
      { sequence: ["måne", "sol", "måne", "sol"], answer: "måne", options: ["måne", "sol", "moln"] },
      { sequence: ["röd", "röd", "blå", "röd", "röd"], answer: "blå", options: ["blå", "röd", "gul"] },
      { sequence: ["1", "2", "1", "2"], answer: "1", options: ["1", "2", "3"] },
      { sequence: ["liten", "stor", "liten", "stor"], answer: "liten", options: ["liten", "stor", "mellan"] },
      { sequence: ["triangel", "triangel", "cirkel", "triangel", "triangel"], answer: "cirkel", options: ["cirkel", "triangel", "fyrkant"] },
      { sequence: ["A", "B", "A", "B"], answer: "A", options: ["A", "B", "C"] },
      { sequence: ["hög", "låg", "hög", "låg"], answer: "hög", options: ["hög", "låg", "tyst"] },
      { sequence: ["äpple", "päron", "äpple", "päron"], answer: "äpple", options: ["äpple", "päron", "banan"] },
    ];
    return patternSets.map((picked, index) => ({
      id: `logic-1-pattern-${index}`,
      title: "Mönstermaskinen",
      prompt: "Maskinen har tappat nästa symbol. Vad kommer sedan?",
      kind: "pattern",
      items: picked.sequence,
      answer: picked.answer,
      options: picked.options,
    }));
  }

  if (level === 2) {
    const patternSets = [
      { sequence: ["1", "3", "5", "7"], answer: "9", options: ["8", "9", "10"] },
      { sequence: ["A", "B", "B", "A", "B", "B"], answer: "A", options: ["A", "B", "C"] },
      { sequence: ["2", "4", "6", "8"], answer: "10", options: ["9", "10", "12"] },
      { sequence: ["röd", "blå", "grön", "röd", "blå"], answer: "grön", options: ["grön", "röd", "gul"] },
      { sequence: ["cirkel", "fyrkant", "fyrkant", "cirkel", "fyrkant"], answer: "fyrkant", options: ["cirkel", "fyrkant", "triangel"] },
      { sequence: ["10", "9", "8", "7"], answer: "6", options: ["5", "6", "8"] },
      { sequence: ["A", "C", "E", "G"], answer: "I", options: ["H", "I", "J"] },
      { sequence: ["sol", "sol", "måne", "sol", "sol"], answer: "måne", options: ["måne", "sol", "stjärna"] },
      { sequence: ["3", "6", "9", "12"], answer: "15", options: ["14", "15", "18"] },
      { sequence: ["liten", "mellan", "stor", "liten", "mellan"], answer: "stor", options: ["stor", "liten", "hög"] },
    ];
    return patternSets.map((picked, index) => ({
      id: `logic-2-pattern-${index}`,
      title: "Mönstermaskinen",
      prompt: "Hitta regeln och välj nästa ruta.",
      kind: "pattern",
      items: picked.sequence,
      answer: picked.answer,
      options: picked.options,
    }));
  }

  const patternSets = level === 3 ? [
    { sequence: ["röd cirkel", "blå triangel", "gul fyrkant", "röd cirkel", "blå triangel"], answer: "gul fyrkant", options: ["gul fyrkant", "röd triangel", "blå cirkel"] },
    { sequence: ["2", "4", "8", "16"], answer: "32", options: ["20", "24", "32"] },
    { sequence: ["1", "4", "7", "10"], answer: "13", options: ["12", "13", "14"] },
    { sequence: ["A", "B", "D", "E", "G"], answer: "H", options: ["H", "I", "J"] },
    { sequence: ["grön liten", "grön stor", "blå liten", "blå stor", "grön liten"], answer: "grön stor", options: ["grön stor", "blå liten", "röd stor"] },
    { sequence: ["5", "10", "20", "40"], answer: "80", options: ["60", "80", "100"] },
    { sequence: ["sol", "måne", "stjärna", "sol", "måne"], answer: "stjärna", options: ["stjärna", "sol", "moln"] },
    { sequence: ["triangel", "cirkel", "cirkel", "fyrkant", "triangel", "cirkel", "cirkel"], answer: "fyrkant", options: ["fyrkant", "triangel", "cirkel"] },
  ] : [
    { sequence: ["3", "6", "12", "24"], answer: "48", options: ["36", "42", "48"] },
    { sequence: ["1", "1", "2", "3", "5"], answer: "8", options: ["6", "8", "10"] },
    { sequence: ["A1", "B2", "C3", "D4"], answer: "E5", options: ["E5", "E4", "F5"] },
    { sequence: ["röd liten", "röd stor", "blå liten", "blå stor", "gul liten"], answer: "gul stor", options: ["gul stor", "röd liten", "blå liten"] },
    { sequence: ["20", "17", "14", "11"], answer: "8", options: ["7", "8", "9"] },
    { sequence: ["2", "3", "5", "8", "12"], answer: "17", options: ["16", "17", "20"] },
    { sequence: ["cirkel 1", "triangel 2", "fyrkant 3", "cirkel 4"], answer: "triangel 5", options: ["triangel 5", "fyrkant 5", "cirkel 5"] },
    { sequence: ["kall", "varm", "varmare", "kall", "varm"], answer: "varmare", options: ["varmare", "kallare", "ljusare"] },
  ];
  return patternSets.map((picked, index) => ({
    id: `logic-${level}-pattern-${index}`,
    title: "Mönstermaskinen",
    prompt: "Regeln är lite lurigare nu. Vilken ruta fortsätter mönstret?",
    kind: "pattern",
    items: picked.sequence,
    answer: picked.answer,
    options: picked.options,
  }));
}

function makeSortingProblems(level) {
  if (level === 1) {
    const sortSets = [
      { id: "number", prompt: "Maskinen sorterar från minst till störst. Vilket tal ligger fel?", items: ["2", "4", "7", "6", "9"], answer: "6", options: ["4", "6", "9"] },
      { id: "color", prompt: "Färgerna ska växla röd, blå. Vilken ruta ligger fel?", items: ["röd", "blå", "röd", "röd", "blå"], answer: "andra röd", options: ["första röd", "andra röd", "blå"] },
      { id: "size", prompt: "Orden ska gå liten, mellan, stor. Vilket ord ligger fel?", items: ["liten", "mellan", "stor", "mellan"], answer: "mellan", options: ["liten", "stor", "mellan"] },
      { id: "days", prompt: "Dagarna ska komma i rätt ordning. Vilken dag ligger fel?", items: ["måndag", "tisdag", "torsdag", "onsdag"], answer: "torsdag", options: ["tisdag", "torsdag", "onsdag"] },
    ];
    return sortSets.map((picked) => ({
      id: `logic-1-sort-${picked.id}`,
      title: "Sorteringsröret",
      prompt: picked.prompt,
      kind: "sort",
      items: picked.items,
      answer: picked.answer,
      options: picked.options,
    }));
  }

  if (level === 2) {
    const sortSets = [
      { id: "words", prompt: "Orden ska ligga i alfabetisk ordning. Vilket ord ligger fel?", items: ["apa", "bil", "dator", "citron", "eka"], answer: "citron", options: ["bil", "dator", "citron"] },
      { id: "tens", prompt: "Talen ska öka med tio. Vilket tal stör ordningen?", items: ["10", "20", "30", "50", "40"], answer: "50", options: ["30", "50", "40"] },
      { id: "length", prompt: "Orden ska bli längre och längre. Vilket ord ligger fel?", items: ["ko", "sol", "stol", "bok", "karta"], answer: "bok", options: ["sol", "bok", "karta"] },
      { id: "months", prompt: "Månaderna ska komma i ordning. Vilken månad ligger fel?", items: ["mars", "april", "juni", "maj"], answer: "juni", options: ["april", "juni", "maj"] },
    ];
    return sortSets.map((picked) => ({
      id: `logic-2-sort-${picked.id}`,
      title: "Sorteringsröret",
      prompt: picked.prompt,
      kind: "sort",
      items: picked.items,
      answer: picked.answer,
      options: picked.options,
    }));
  }

  const sortSets = level === 3 ? [
    { id: 'plus-three', prompt: 'Talen ska öka med 3. Vilket tal behöver bytas ut?', items: ['3', '6', '10', '12', '15'], answer: '10', options: ['6', '10', '12'] },
    { id: "double", prompt: "Talen ska dubbleras. Vilket tal ligger fel?", items: ["2", "4", "8", "12", "16"], answer: "12", options: ["8", "12", "16"] },
    { id: "alphabet", prompt: "Bokstäverna hoppar över en bokstav varje gång. Vilken ligger fel?", items: ["A", "C", "E", "H", "I"], answer: "H", options: ["E", "H", "I"] },
    { id: "shape-color", prompt: "Formerna ska först sorteras efter färg, sedan form. Vilken bryter ordningen?", items: ["blå cirkel", "blå fyrkant", "grön cirkel", "röd cirkel", "grön fyrkant"], answer: "röd cirkel", options: ["grön cirkel", "röd cirkel", "grön fyrkant"] },
  ] : [
    { id: 'pairs', prompt: 'Varje färg ska börja med en liten ruta och sluta med en stor. Vilken ruta har fel storlek?', items: ['röd liten', 'röd stor', 'blå liten', 'blå stor', 'grön liten', 'grön liten'], answer: 'Sista rutan', options: ['Första rutan', 'Tredje rutan', 'Sista rutan'] },
    { id: "minus-four", prompt: "Talen ska minska med 4. Vilket tal ligger fel?", items: ["28", "24", "20", "18", "12"], answer: "18", options: ["20", "18", "12"] },
    { id: "vowels", prompt: "Orden ska sorteras efter antal vokaler. Vilket ord stör regeln?", items: ["bil", "kaka", "banan", "sol", "melodi"], answer: "sol", options: ["kaka", "sol", "melodi"] },
    { id: "mixed-code", prompt: "Koderna ska öka med en bokstav och ett tal. Vilken kod ligger fel?", items: ["A1", "B2", "C3", "E4", "E5"], answer: "E4", options: ["C3", "E4", "E5"] },
  ];
  return sortSets.map((picked) => ({
    id: `logic-${level}-sort-${picked.id}`,
    title: "Sorteringsröret",
    prompt: picked.prompt,
    kind: "sort",
    items: picked.items,
    answer: picked.answer,
    options: picked.options,
  }));
}

function makeRuleProblems(level) {
  if (level === 1) {
    const ruleSets = [
      { id: "even", prompt: "Maskinen gillar 2, 4 och 8. Den gillar inte 3, 5 och 7. Vilken regel använder den?", accepted: ["2", "4", "8"], rejected: ["3", "5", "7"], answer: "Jämna tal", options: ["Jämna tal", "Tal större än 5", "Tal med två siffror"] },
      { id: "red", prompt: "Maskinen gillar röd boll, röd bil och röd hatt. Den gillar inte blå boll eller gul hatt.", accepted: ["röd boll", "röd bil", "röd hatt"], rejected: ["blå boll", "gul hatt"], answer: "Röda saker", options: ["Röda saker", "Runda saker", "Saker med hjul"] },
      { id: "animals", prompt: "Maskinen gillar katt, hund och häst. Den gillar inte stol, sten och sko.", accepted: ["katt", "hund", "häst"], rejected: ["stol", "sten", "sko"], answer: "Djur", options: ["Djur", "Möbler", "Saker av sten"] },
      { id: "small", prompt: "Maskinen gillar liten boll och liten bok. Den gillar inte stor boll eller stor bok.", accepted: ["liten boll", "liten bok"], rejected: ["stor boll", "stor bok"], answer: "Små saker", options: ["Små saker", "Alla böcker", "Alla bollar"] },
    ];
    return ruleSets.map((picked) => ({
      id: `logic-1-rule-${picked.id}`,
      title: "Regeldetektiven",
      prompt: picked.prompt,
      kind: "rule",
      accepted: picked.accepted,
      rejected: picked.rejected,
      answer: picked.answer,
      options: picked.options,
    }));
  }

  if (level === 2) {
    const ruleSets = [
      { id: "three-letters", prompt: "Maskinen gillar orden sol, ros och vas. Den gillar inte sten, blomma och karta.", accepted: ["sol", "ros", "vas"], rejected: ["sten", "blomma", "karta"], answer: "Tre bokstäver", options: ["Tre bokstäver", "Börjar på s", "Saker i rymden"] },
      { id: "ends-a", prompt: "Maskinen gillar apa, kaka och stjärna. Den gillar inte sol, hus och träd.", accepted: ["apa", "kaka", "stjärna"], rejected: ["sol", "hus", "träd"], answer: "Slutar på a", options: ["Slutar på a", "Börjar på s", "Är djur"] },
      { id: "greater-five", prompt: "Maskinen gillar 6, 9 och 12. Den gillar inte 1, 3 och 5.", accepted: ["6", "9", "12"], rejected: ["1", "3", "5"], answer: "Större än 5", options: ["Större än 5", "Mindre än 5", "Jämna tal"] },
      { id: "round", prompt: "Maskinen gillar boll, hjul och apelsin. Den gillar inte bok, dörr och penna.", accepted: ["boll", "hjul", "apelsin"], rejected: ["bok", "dörr", "penna"], answer: "Runda saker", options: ["Runda saker", "Saker att läsa", "Saker av trä"] },
    ];
    return ruleSets.map((picked) => ({
      id: `logic-2-rule-${picked.id}`,
      title: "Regeldetektiven",
      prompt: picked.prompt,
      kind: "rule",
      accepted: picked.accepted,
      rejected: picked.rejected,
      answer: picked.answer,
      options: picked.options,
    }));
  }

  const ruleSets = level === 3 ? [
    { id: "blue", prompt: "Maskinen gillar blå cirklar och blå fyrkanter, men inte röda cirklar.", accepted: ["blå cirkel", "blå fyrkant"], rejected: ["röd cirkel", "gul fyrkant"], answer: "Blå former", options: ["Blå former", "Bara cirklar", "Gula former"] },
    { id: "multiples-four", prompt: "Maskinen gillar 4, 8 och 16. Den gillar inte 6, 10 och 14.", accepted: ["4", "8", "16"], rejected: ["6", "10", "14"], answer: "Delbart med 4", options: ["Delbart med 4", "Udda tal", "Mindre än 10"] },
    { id: "starts-s", prompt: "Maskinen gillar sol, sten och saga. Den gillar inte måne, blomma och karta.", accepted: ["sol", "sten", "saga"], rejected: ["måne", "blomma", "karta"], answer: "Börjar på s", options: ["Börjar på s", "Slutar på a", "Har fyra bokstäver"] },
    { id: "two-attributes", prompt: "Maskinen gillar små blå saker. Den gillar inte stora blå saker eller små röda saker.", accepted: ["liten blå boll", "liten blå bok"], rejected: ["stor blå boll", "liten röd bok"], answer: "Små blå saker", options: ["Små blå saker", "Alla blå saker", "Alla små saker"] },
  ] : [
    { id: "small-red-corners", prompt: "Maskinen gillar små röda former med hörn, men inte stora röda former eller små blå former.", accepted: ["liten röd triangel", "liten röd fyrkant"], rejected: ["stor röd triangel", "liten blå fyrkant"], answer: "Små röda former med hörn", options: ["Små röda former med hörn", "Alla röda former", "Alla små former"] },
    { id: "prime-small", prompt: "Maskinen gillar 2, 3, 5 och 7. Den gillar inte 1, 4, 6 och 8.", accepted: ["2", "3", "5", "7"], rejected: ["1", "4", "6", "8"], answer: "Primtal under 10", options: ["Primtal under 10", "Jämna tal", "Tal större än 5"] },
    { id: "double-letter", prompt: "Maskinen gillar orden glass, boll och kaffe. Den gillar inte sol, karta och bok.", accepted: ["glass", "boll", "kaffe"], rejected: ["sol", "karta", "bok"], answer: "Har dubbel bokstav", options: ["Har dubbel bokstav", "Slutar på a", "Är mat"] },
    { id: "not-red-round", prompt: "Maskinen gillar blå cirklar och gröna cirklar. Den gillar inte röda cirklar eller blå fyrkanter.", accepted: ["blå cirkel", "grön cirkel"], rejected: ["röd cirkel", "blå fyrkant"], answer: "Cirklar som inte är röda", options: ["Cirklar som inte är röda", "Alla blå former", "Alla cirklar"] },
  ];
  return ruleSets.map((picked) => ({
    id: `logic-${level}-rule-${picked.id}`,
    title: "Regeldetektiven",
    prompt: picked.prompt,
    kind: "rule",
    accepted: picked.accepted,
    rejected: picked.rejected,
    answer: picked.answer,
    options: picked.options,
  }));
}

function renderLogicProblem(problem) {
  logicMachine.innerHTML = "";
  logicChoices.innerHTML = "";

  if (problem.kind === "rule") {
    appendRuleColumn("Maskinen gillar", problem.accepted, "logic-good");
    appendRuleColumn("Maskinen säger nej", problem.rejected, "logic-bad");
  } else {
    const track = document.createElement("div");
    track.className = `logic-track logic-track--${problem.kind}`;
    problem.items.forEach((item) => {
      track.appendChild(createLogicTile(item));
    });
    if (problem.kind === 'pattern') {
      const missing = createLogicTile('?');
      missing.classList.add('logic-missing');
      track.appendChild(missing);
    }
    logicMachine.appendChild(track);
  }

  problem.options.forEach((option) => {
    const btn = document.createElement("button");
    btn.className = "choice-btn logic-choice-btn";
    btn.type = "button";
    btn.textContent = option;
    btn.addEventListener("click", () => submitLogicAnswer(option));
    logicChoices.appendChild(btn);
  });
}

function appendRuleColumn(label, items, className) {
  const column = document.createElement("div");
  column.className = `logic-rule-column ${className}`;
  const title = document.createElement("div");
  title.className = "logic-rule-title";
  title.textContent = label;
  column.appendChild(title);
  items.forEach((item) => {
    column.appendChild(createLogicTile(item));
  });
  logicMachine.appendChild(column);
}

function createLogicTile(text) {
  const tile = document.createElement("div");
  tile.className = "logic-tile";
  tile.textContent = text;
  return tile;
}

function renderColumnVisual(problem) {
  if (problem.second) {
    return `<span class="math-inline">${problem.left} ${problem.operator} ${problem.right} ${problem.second} ${problem.extra} = ?</span>`;
  }
  if (problem.target !== undefined) {
    return `<span class="math-inline">${problem.left} ${problem.operator} ${problem.right} = ${problem.target}</span>`;
  }
  return `<span class="math-inline">${problem.left} ${problem.operator} ${problem.right} = ?</span>`;
}

function submitMathAnswer(event) {
  event.preventDefault();

  if (!activeProblem || !pendingCluster || !pendingChallenge) return;

  if (!/^[0-9]+$/.test(mathAnswer.value.trim())) {
    setMathFeedback('Skriv ett helt tal med siffror.');
    mathAnswer.focus();
    return;
  }
  const answer = Number(mathAnswer.value.trim());
  pendingChallenge.attempts += 1;

  if (answer === activeProblem.answer) {
    const firstTry = pendingChallenge.attempts === 1;
    recordChallengeResult(firstTry);
    markAnsweredQuestion("math", activeProblem);
    const earned = collectGemCluster(pendingCluster);
    const message = 'Rätt! +' + rewardText(pendingChallenge.kind, earned, 0, false);
    const discovery = pendingChallenge.discovery;
    closeMathPanel();
    setGameStatusText(discovery ? message + ' · ' + discovery : message, { autoClear: true });
    return;
  }

  recordChallengeResult(false);
  mathReward.textContent = rewardText(pendingChallenge.kind, pendingChallenge.reward, pendingChallenge.level, false);
  setMathFeedback(mathHint(activeProblem));
  mathAnswer.select();
}

function submitReadingAnswer(chosenIndex) {
  if (!currentReadingProblem || !pendingCluster || !pendingChallenge) return;

  pendingChallenge.attempts += 1;
  if (chosenIndex === currentReadingProblem.answer) {
    const firstTry = pendingChallenge.attempts === 1;
    recordChallengeResult(firstTry);
    markAnsweredQuestion("reading", currentReadingProblem);
    const earned = collectGemCluster(pendingCluster);
    const message = 'Rätt! +' + rewardText(pendingChallenge.kind, earned, 0, false);
    const discovery = pendingChallenge.discovery;
    closeMathPanel();
    setGameStatusText(discovery ? message + ' · ' + discovery : message, { autoClear: true });
    return;
  }

  recordChallengeResult(false);
  mathReward.textContent = rewardText(pendingChallenge.kind, pendingChallenge.reward, pendingChallenge.level, false);
  setMathFeedback(currentReadingProblem.hint || 'Läs frågan igen. Leta efter en mening i texten som stöder ditt svar.');
}

function submitLogicAnswer(chosenOption) {
  if (!currentLogicProblem || !pendingChallenge) return;

  pendingChallenge.attempts += 1;
  if (chosenOption === currentLogicProblem.answer) {
    const firstTry = pendingChallenge.attempts === 1;
    recordChallengeResult(firstTry);
    markAnsweredQuestion('logic', currentLogicProblem);
    let earned;
    if (pendingCluster) {
      earned = collectGemCluster(pendingCluster);
    } else {
      earned = pendingChallenge.reward + (firstTry ? 1 : 0);
      resources.rubies += earned;
      updateResourceCounters();
      saveGame();
    }
    const message = 'Rätt! +' + rewardText(pendingChallenge.kind, earned, 0, false);
    const discovery = pendingChallenge.discovery;
    closeMathPanel();
    setGameStatusText(discovery ? message + ' · ' + discovery : message, { autoClear: true });
    return;
  }

  recordChallengeResult(false);
  mathReward.textContent = rewardText(pendingChallenge.kind, pendingChallenge.reward, pendingChallenge.level, false);
  setMathFeedback(currentLogicProblem.hint || (currentLogicProblem.kind === 'rule'
    ? 'Jämför båda grupperna. Vad har alla på vänster sida gemensamt?'
    : 'Jämför två rutor i taget. Hur ändras talet, färgen eller formen?'));
}

function collectGemCluster(cluster) {
  const firstTryBonus = pendingChallenge.attempts === 1 ? 1 : 0;
  const value = pendingChallenge.reward + firstTryBonus;
  if (cluster.userData.kind === 'logic') {
    resources.rubies += value;
  } else if (cluster.userData.kind === 'diamond') {
    resources.diamonds += value;
  } else {
    resources.emeralds += value;
  }

  updateResourceCounters();

  if (cluster.userData.stop) {
    pendingChallenge.discovery = stampStop(cluster.userData.stop);
  } else {
    const position = findOpenSpawnPoint();
    cluster.position.set(position.x, getTerrainHeight(position.x, position.z), position.z);
    cluster.userData.available = true;
  }
  saveGame();
  return value;
}

function rewardText(kind, value, level, firstTryBonus) {
  if (kind === "logic") {
    const bonusText = firstTryBonus ? " (+1 bonus första försöket)" : "";
    return `${level ? 'Nivå ' + level + ': ' : ''}${value} ${value === 1 ? "rubin" : "rubiner"}${bonusText}`;
  }
  const noun = kind === "diamond" ? "diamant" : "smaragd";
  const plural = kind === "diamond" ? "diamanter" : "smaragder";
  const levelText = level ? `Nivå ${level}: ` : "";
  const bonusText = firstTryBonus ? " (+1 bonus första försöket)" : "";
  return `${levelText}${value} ${value === 1 ? noun : plural}${bonusText}`;
}

function createPixelPetPreview(itemId, altText = "") {
  const preview = document.createElement("span");
  preview.className = `lab-item-icon pet-preview pet-preview--${itemId}`;

  if (!altText) {
    preview.setAttribute("aria-hidden", "true");
  }

  const image = document.createElement("img");
  image.className = "pet-preview-image";
  image.alt = altText;
  image.src = `assets/pixel-pets/${itemId}.png`;
  preview.appendChild(image);

  return preview;
}

function openLabBench() {
  if (typeof resetMobileInput === "function") resetMobileInput();
  if (gameUI.labOpen) return;
  gameUI.labOpen = true;
  labItems.scrollTop = 0;
  renderLabBench();
  labPanel.hidden = false;
  labPrompt.hidden = true;
}

function buyPixelPet(itemId) {
  const item = pixelPetItems.find((pet) => pet.id === itemId);
  if (!item || ownedPixelPets.has(itemId) || resources.rubies < item.rubyCost) return;
  resources.rubies -= item.rubyCost;
  ownedPixelPets.add(itemId);
  if (rewardGoal === itemId) rewardGoal = null;
  updateResourceCounters();
  renderLabBench();
  saveGame();
}

function equipPixelPet(itemId, shouldSave = true) {
  if (!ownedPixelPets.has(itemId)) return;
  activePixelPet = itemId;
  syncPixelPet();
  renderLabBench();
  if (shouldSave) saveGame();
}

function unequipPixelPet() {
  if (!activePixelPet) return;
  activePixelPet = null;
  syncPixelPet();
  renderInventoryItems();
  saveGame();
}

function buyBrainrot(itemId) {
  const item = brainrotShopItems.find((i) => i.id === itemId);
  if (!item || ownedBrainrots.has(itemId)) return;
  if (resources.emeralds < item.emeraldCost || resources.diamonds < item.diamondCost) return;

  resources.emeralds -= item.emeraldCost;
  resources.diamonds -= item.diamondCost;
  ownedBrainrots.add(itemId);
  if (rewardGoal === itemId) rewardGoal = null;
  updateResourceCounters();
  renderShop();
  saveGame();
}

function getBrainrotRarityLabel(rarity) {
  if (rarity === "mythic") return "Mytisk";
  if (rarity === "legendary") return "Legendarisk";
  if (rarity === "epic") return "Episk";
  if (rarity === "rare") return "Sällsynt";
  if (rarity === "uncommon") return "Ovanlig";
  return "Vanlig";
}

function createBrainrotCardArt(item) {
  const art = document.createElement("div");
  art.className = `brainrot-card-art brainrot-card-art-${item.id}`;

  const fallback = document.createElement("span");
  fallback.className = "brainrot-card-fallback";
  fallback.textContent = item.emoji;

  const image = document.createElement("img");
  image.className = "brainrot-card-image";
  image.alt = item.name;
  image.hidden = true;
  image.addEventListener("load", function () {
    image.hidden = false;
    fallback.hidden = true;
  });
  image.addEventListener("error", function () {
    image.remove();
  });
  image.src = `assets/brainrots/${item.id}.png`;

  art.appendChild(image);
  art.appendChild(fallback);
  return art;
}

function createPixelPetCardArt(item) {
  const art = document.createElement("div");
  art.className = `companion-card-art companion-card-art-${item.id}`;

  const preview = createPixelPetPreview(item.id, item.name);
  preview.classList.add("companion-card-preview");
  art.appendChild(preview);
  return art;
}

function createInventorySection(title, modifier) {
  const section = document.createElement("section");
  section.className = `inventory-section inventory-section-${modifier}`;

  const heading = document.createElement("div");
  heading.className = "inventory-section-title";
  heading.textContent = title;

  const grid = document.createElement("div");
  grid.className = "inventory-section-grid";

  section.appendChild(heading);
  section.appendChild(grid);
  inventoryItems.appendChild(section);
  return grid;
}

function renderInventoryItems() {
  inventoryItems.innerHTML = "";
  if (ownedBrainrots.size === 0 && ownedPixelPets.size === 0) {
    const empty = document.createElement("div");
    empty.className = "inventory-empty";
    empty.textContent = "Inga saker ännu. Handla i butiken eller bygg vid Pixelbänken!";
    inventoryItems.appendChild(empty);
    return;
  }

  if (ownedBrainrots.size > 0) {
    const brainrotGrid = createInventorySection("Brainrot-kort", "brainrots");
    brainrotShopItems
      .filter((item) => ownedBrainrots.has(item.id))
      .forEach((item) => {
        const card = document.createElement("div");
        card.className = `inventory-card brainrot-card rarity-${item.rarity || "common"}`;

        const name = document.createElement("div");
        name.className = "brainrot-card-name";
        name.textContent = item.name;

        const rarity = document.createElement("span");
        rarity.className = "brainrot-card-rarity";
        rarity.textContent = getBrainrotRarityLabel(item.rarity);

        const desc = document.createElement("p");
        desc.className = "brainrot-card-desc";
        desc.textContent = item.description;

        card.appendChild(createBrainrotCardArt(item));
        card.appendChild(name);
        card.appendChild(rarity);
        card.appendChild(desc);
        brainrotGrid.appendChild(card);
      });
  }

  if (ownedPixelPets.size > 0) {
    const companionGrid = createInventorySection("Följeslagare", "companions");
    pixelPetItems
      .filter((item) => ownedPixelPets.has(item.id))
      .forEach((item) => {
        const active = activePixelPet === item.id;
        const card = document.createElement("div");
        card.className = active ? "inventory-card companion-card companion-card-active" : "inventory-card companion-card";

        const name = document.createElement("div");
        name.className = "companion-card-name";
        name.textContent = item.name;

        const desc = document.createElement("p");
        desc.className = "companion-card-desc";
        desc.textContent = item.description;

        const button = document.createElement("button");
        button.className = "buy-btn companion-equip-btn";
        button.textContent = active ? 'Ta av' : 'Ta med';
        if (active) {
          button.addEventListener("click", unequipPixelPet);
        } else {
          button.addEventListener("click", () => {
            equipPixelPet(item.id);
            renderInventoryItems();
          });
        }

        card.appendChild(createPixelPetCardArt(item));
        card.appendChild(name);
        card.appendChild(desc);
        card.appendChild(button);
        companionGrid.appendChild(card);
      });
  }
}

function openShop() {
  if (typeof resetMobileInput === "function") resetMobileInput();
  if (gameUI.shopOpen) return;
  gameUI.shopOpen = true;
  shopItems.scrollTop = 0;
  renderShop();
  shopPanel.hidden = false;
  storePrompt.hidden = true;
}

function openInventory() {
  if (typeof resetMobileInput === "function") resetMobileInput();
  if (gameUI.inventoryOpen) return;
  gameUI.inventoryOpen = true;
  renderInventoryItems();
  inventoryPanel.hidden = false;
}

mathPanel.addEventListener("submit", submitMathAnswer);
mathClose.addEventListener("click", () => closeMathPanel({ restoreCluster: true }));
shopClose.addEventListener("click", closeShop);
labClose.addEventListener("click", closeLabBench);
labStartTest.addEventListener('click', () => openLogicLab());
inventoryClose.addEventListener("click", closeInventory);
