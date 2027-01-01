var gameCanvas = document.querySelector("#game-canvas");
var pauseOverlay = document.querySelector("#pause-overlay");
var pauseContinue = document.querySelector("#pause-continue");
var mobileControls = document.querySelector("#mobile-controls");
var mobileJoystick = document.querySelector("#mobile-joystick");
var mobileJoystickThumb = document.querySelector("#mobile-joystick-thumb");
var mobileAction = document.querySelector("#mobile-action");
var mobileInventory = document.querySelector("#mobile-inventory");
var mobilePause = document.querySelector("#mobile-pause");

var game = null;
var keys = new Set();
var mobileInput = {
  active: false,
  pointerId: null,
  x: 0,
  z: 0,
  force: 0,
};

function stopGame() {
  if (game) {
    game.running = false;
    if (game.renderer) game.renderer.setAnimationLoop(null);
  }
  keys.clear();
  gameUI.target = null;
  hudPause.hidden = true;
  gemAction.hidden = true;
  goalTracker.hidden = true;
  resetMobileInput();
  closeMathPanel({ restoreCluster: true });
  closeShop();
  closeLabBench();
  closeInventory();
  clearGameState();
  gameUI.gamePaused = false;
  pauseOverlay.hidden = true;
  storePrompt.hidden = true;
  labPrompt.hidden = true;
  updateMobileAction();
  saveGame();
}

function startGame() {
  titleScreen.hidden = true;
  creatorScreen.hidden = true;
  gameScreen.hidden = false;

  if (!window.THREE) {
    hudPause.hidden = false;
    setGameStatusText("3D-motorn kunde inte laddas. Kontrollera internet och ladda om sidan.");
    return;
  }

  setGameStatusText("");

  if (!game) {
    try {
      game = createGame();
    } catch (error) {
      console.error(error);
      hudPause.hidden = false;
      setGameStatusText('Det gick inte att starta 3D-världen. Öppna pausmenyn för att gå tillbaka.');
      return;
    }
    setGameRef(game);
  }

  game.cameraYaw = Math.PI;
  gameUI.target = null;
  gameUI.nearStore = false;
  gameUI.nearLab = false;
  rebuildAvatar();
  game.avatar.rotation.y = game.cameraYaw;
  game.camera.position.set(0, game.avatar.position.y + 3.65, 6.3);
  game.camera.lookAt(0, game.avatar.position.y + 1.95, 0);
  syncPixelPet();
  applyWorldMood();
  ensureCollectibleClusters();
  updateResourceCounters();
  resizeGame();
  game.running = true;
  clearMovement();
  game.clock.start();
  game.renderer.setAnimationLoop(updateGame);
  setGameStatusText(canUseTouchControls()
    ? 'Gå med spaken. Dra på marken för att se dig omkring.'
    : 'Gå med WASD eller pilarna. Dra för att se dig omkring. Välj med E.', { autoClear: true });
  gameCanvas.focus();
}

function createGame() {
  const renderer = new THREE.WebGLRenderer({
    canvas: gameCanvas,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 160);
  camera.position.set(0, 5.2, 8.5);

  const hemiLight = new THREE.HemisphereLight(0xfff9ed, 0x567469, 0.72);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffffff, 1.1);
  sunLight.position.set(6, 10, 5);
  sunLight.castShadow = true;
  scene.add(sunLight);

  const ground = createTerrainMesh();
  scene.add(ground);

  const trees = [];
  createWorldObjects(scene, trees);
  const stalls = [buildStall(scene, false), buildStall(scene, true)];
  const expedition = createExpedition(scene, trees);
  const collectibleClusters = [];

  return {
    renderer,
    scene,
    camera,
    ground,
    sunLight,
    clock: new THREE.Clock(),
    avatar: null,
    trees,
    collectibleClusters,
    stalls,
    expedition,
    pixelPet: null,
    running: false,
    velocity: new THREE.Vector3(),
    scratch: {
      forward: new THREE.Vector3(),
      right: new THREE.Vector3(),
      newPos: new THREE.Vector3(),
      xOnly: new THREE.Vector3(),
      zOnly: new THREE.Vector3(),
      cameraTarget: new THREE.Vector3(),
      cameraOffset: new THREE.Vector3(),
      cameraPosition: new THREE.Vector3(),
      petSide: new THREE.Vector3(),
      petBack: new THREE.Vector3(),
      petTarget: new THREE.Vector3(),
    },
  };
}

function rebuildAvatar({ preserveTransform = false } = {}) {
  const avatarPosition =
    preserveTransform && game.avatar ? game.avatar.position.clone() : new THREE.Vector3(0, 0, 0);
  const avatarRotationY = preserveTransform && game.avatar ? game.avatar.rotation.y : 0;
  if (game.avatar) {
    game.scene.remove(game.avatar);
    disposeAvatar(game.avatar);
  }
  game.avatar = createAvatar();
  if (expeditionStamps.size === TRAIL_STOPS.length) addExplorerStar(game.avatar);
  game.avatar.position.copy(avatarPosition);
  game.avatar.position.y = getTerrainHeight(game.avatar.position.x, game.avatar.position.z);
  game.avatar.rotation.y = avatarRotationY;
  game.scene.add(game.avatar);
}

function updateGame() {
  if (!game.running) return;

  if (gameUI.gamePaused) {
    game.renderer.render(game.scene, game.camera);
    return;
  }

  const delta = Math.min(game.clock.getDelta(), 0.05);
  const move = game.velocity.set(0, 0, 0);
  const speed = 5.2;

  if (mobileInput.active && !canUseMobileMovement()) {
    resetMobileInput();
  }

  if (canUseMobileMovement()) {
    const forward = game.scratch.forward.set(Math.sin(game.cameraYaw), 0, Math.cos(game.cameraYaw));
    const right = game.scratch.right.set(-forward.z, 0, forward.x);
    if (mobileInput.active) {
      move.addScaledVector(forward, mobileInput.z);
      move.addScaledVector(right, mobileInput.x);
    } else {
      if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(forward);
      if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(forward);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);
      if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);
    }
  }

  const inputStrength = clamp(move.length(), 0, 1);
  const hadInput = inputStrength > 0;

  if (hadInput) {
    move.normalize().multiplyScalar(speed * inputStrength * delta);
    const newPos = game.scratch.newPos.set(
      game.avatar.position.x + move.x,
      game.avatar.position.y,
      game.avatar.position.z + move.z,
    );

    const blockedByTree = collidesWithTrees(newPos, game.trees);
    const blockedByStore = collidesWithStore(newPos);
    const blockedByLab = collidesWithLab(newPos);

    if (!blockedByTree && !blockedByStore && !blockedByLab) {
      game.avatar.position.copy(newPos);
    } else {
      const xOnly = game.scratch.xOnly.set(newPos.x, game.avatar.position.y, game.avatar.position.z);
      const zOnly = game.scratch.zOnly.set(game.avatar.position.x, game.avatar.position.y, newPos.z);
      if (!collidesWithTrees(xOnly, game.trees) && !collidesWithStore(xOnly) && !collidesWithLab(xOnly)) {
        game.avatar.position.x = newPos.x;
      }
      if (!collidesWithTrees(zOnly, game.trees) && !collidesWithStore(zOnly) && !collidesWithLab(zOnly)) {
        game.avatar.position.z = newPos.z;
      }
    }

    game.avatar.position.x = clamp(game.avatar.position.x, -WORLD_LIMIT, WORLD_LIMIT);
    game.avatar.position.z = clamp(game.avatar.position.z, -WORLD_LIMIT, WORLD_LIMIT);
    game.avatar.position.y = walkingHeight(game.avatar.position);
    const facing = Math.atan2(move.x, move.z);
    const turn = facing - game.avatar.rotation.y;
    game.avatar.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, delta * 16);
  }

  if (!hadInput && game.avatar) {
    game.avatar.position.y = walkingHeight(game.avatar.position);
  }

  animateAvatar(hadInput, delta);

  animateExpedition(delta);
  animateStalls(delta, game.clock.elapsedTime);
  checkForCollectibleChallenge();

  const position = game.avatar.position;
  gameUI.nearStore = atCounter(position, storePosition, storeRadius);
  gameUI.nearLab = atCounter(position, labPosition, labRadius);
  updatePixelPet(delta);

  const useTouchControls = canUseTouchControls();
  const free = canUseMobileMovement();
  const target = gameUI.target;
  const showGem = free && target && !gameUI.nearLab && !gameUI.nearStore;
  gemAction.hidden = !showGem || useTouchControls;
  if (showGem) {
    const action = gemLabel(target);
    gemAction.textContent = action + ' · E';
  }
  hudPause.hidden = !free || useTouchControls;
  updateGoal();
  updateTrail();
  storePrompt.hidden =
    useTouchControls ||
    !gameUI.nearStore ||
    gameUI.shopOpen ||
    gameUI.labOpen ||
    !mathPanel.hidden ||
    gameUI.inventoryOpen ||
    gameUI.nearLab;
  labPrompt.hidden =
    useTouchControls ||
    !gameUI.nearLab ||
    gameUI.shopOpen ||
    gameUI.labOpen ||
    !mathPanel.hidden ||
    gameUI.inventoryOpen;
  updateMobileAction();

  const cameraTarget = game.scratch.cameraTarget.set(
    game.avatar.position.x,
    game.avatar.position.y + 1.95,
    game.avatar.position.z,
  );
  const angle = game.cameraYaw;
  const cameraOffset = game.scratch.cameraOffset.set(
    -6.3 * Math.sin(angle),
    1.7,
    -6.3 * Math.cos(angle),
  );
  game.camera.position.lerp(game.scratch.cameraPosition.copy(cameraTarget).add(cameraOffset), 1 - Math.exp(-7 * delta));
  game.camera.lookAt(cameraTarget);
  clearCameraView(game);
  game.renderer.render(game.scene, game.camera);
}

// Hide trees intersecting the camera-to-player segment, including the canopy.
function clearCameraView(world) {
  const pos = world.avatar.position;
  const dx = world.camera.position.x - pos.x;
  const dz = world.camera.position.z - pos.z;
  const lengthSquared = Math.max(dx * dx + dz * dz, 0.001);
  for (const tree of world.trees) {
    if (!tree.trunk) continue;
    const x = tree.x - pos.x;
    const z = tree.z - pos.z;
    const t = clamp((x * dx + z * dz) / lengthSquared, 0, 1);
    const gap = (x - t * dx) ** 2 + (z - t * dz) ** 2;
    tree.foliage.visible = gap > (tree.width + 0.5) ** 2;
    tree.trunk.visible = gap > (tree.radius + 0.45) ** 2;
  }
}

function resizeGame() {
  if (!game) return;
  const width = gameScreen.clientWidth;
  const height = gameScreen.clientHeight;
  game.renderer.setSize(width, height, false);
  game.camera.aspect = width / height;
  game.camera.updateProjectionMatrix();
}

function pauseGame() {
  if (gameUI.gamePaused) return;
  gameUI.gamePaused = true;
  trailButton.hidden = true;
  storePrompt.hidden = true;
  labPrompt.hidden = true;
  controlsHelp.textContent = canUseTouchControls()
    ? 'Gå med vänster tumme. Dra med höger tumme för att vända kameran. Tryck på knappen vid kristallen för att börja.'
    : 'Gå med WASD eller pilarna. Dra för att vända kameran. E väljer, I öppnar ryggsäcken och Esc pausar. M öppnar Kristalljakten.';
  hudPause.hidden = true;
  goalTracker.hidden = true;
  gemAction.hidden = true;
  pauseOverlay.hidden = false;
  keys.clear();
  resetMobileInput();
  updateMobileAction();
}

function resumeGame() {
  if (!gameUI.gamePaused) return;
  gameUI.gamePaused = false;
  pauseOverlay.hidden = true;
  if (!game || !game.running) {
    showTitle();
    return;
  }
  gameCanvas.focus();
  updateMobileAction();
}

function interactWithWorld() {
  if (!canUseMobileMovement()) return;
  if (gameUI.nearLab) openLabBench();
  else if (gameUI.nearStore) openShop();
  else if (gameUI.target && gameUI.target.userData.available) openMathPanel(gameUI.target);
  resetMobileInput();
  updateMobileAction();
}

function canUseTouchControls() {
  if (window.matchMedia) {
    return (
      window.matchMedia("(pointer: coarse)").matches ||
      window.matchMedia("(any-pointer: coarse)").matches ||
      window.matchMedia("(max-width: 52rem)").matches
    );
  }
  return window.innerWidth <= 832;
}

function canUseMobileMovement() {
  return (
    !gameScreen.hidden &&
    !gameUI.gamePaused &&
    mathPanel.hidden &&
    !gameUI.shopOpen &&
    !gameUI.labOpen &&
    !gameUI.inventoryOpen
  );
}

function resetMobileInput() {
  mobileInput.active = false;
  mobileInput.pointerId = null;
  mobileInput.x = 0;
  mobileInput.z = 0;
  mobileInput.force = 0;
  if (mobileJoystickThumb) {
    mobileJoystickThumb.style.transform = "translate(-50%, -50%)";
  }
}

function updateMobileJoystick(pointerEvent) {
  if (!mobileJoystick || !canUseMobileMovement()) {
    resetMobileInput();
    return;
  }

  const rect = mobileJoystick.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const maxRadius = Math.max(1, Math.min(rect.width, rect.height) * 0.36);
  const rawX = pointerEvent.clientX - centerX;
  const rawY = pointerEvent.clientY - centerY;
  const distance = Math.min(Math.sqrt(rawX * rawX + rawY * rawY), maxRadius);
  const angle = Math.atan2(rawY, rawX);
  const thumbX = Math.cos(angle) * distance;
  const thumbY = Math.sin(angle) * distance;
  const deadZone = maxRadius * 0.16;

  if (distance < deadZone) {
    mobileInput.x = 0;
    mobileInput.z = 0;
    mobileInput.force = 0;
  } else {
    mobileInput.x = thumbX / maxRadius;
    mobileInput.z = -thumbY / maxRadius;
    mobileInput.force = distance / maxRadius;
  }

  mobileInput.active = mobileInput.force > 0;
  if (mobileJoystickThumb) {
    mobileJoystickThumb.style.transform = `translate(calc(-50% + ${thumbX}px), calc(-50% + ${thumbY}px))`;
  }
}

function updateMobileAction() {
  if (mobileControls) {
    mobileControls.hidden =
      gameScreen.hidden ||
      gameUI.gamePaused ||
      !mathPanel.hidden ||
      gameUI.shopOpen ||
      gameUI.labOpen ||
      gameUI.inventoryOpen;
  }

  if (!mobileAction) return;

  const blocked = gameScreen.hidden || gameUI.gamePaused || !mathPanel.hidden || gameUI.inventoryOpen;
  const canOpenLab = !blocked && gameUI.nearLab && !gameUI.shopOpen;
  const canOpenShop = !blocked && gameUI.nearStore && !gameUI.labOpen && !gameUI.nearLab;

  if (canOpenLab) {
    mobileAction.hidden = false;
    mobileAction.textContent = "Pixelbänk";
    labPrompt.textContent = "Tryck på Pixelbänk";
  } else if (canOpenShop) {
    mobileAction.hidden = false;
    mobileAction.textContent = "Handla";
    storePrompt.textContent = "Tryck på Handla";
  } else if (!blocked && gameUI.target) {
    mobileAction.hidden = false;
    mobileAction.textContent = gemLabel(gameUI.target);
  } else {
    mobileAction.hidden = true;
  }

  if (!canUseTouchControls()) {
    storePrompt.textContent = "E · Prata med Mira";
    labPrompt.textContent = "E · Prata med Professor Pixel";
  }
}

window.addEventListener("keydown", (event) => {
  if (difficultyDialog.open || trailDialog.open || gameScreen.hidden) return;
  if (event.code === 'KeyM' && !event.repeat && canUseMobileMovement()) {
    event.preventDefault();
    openTrail();
    return;
  }
  if (event.repeat && !event.code.startsWith('Arrow')) return;
  if (
    !gameScreen.hidden &&
    !gameUI.gamePaused &&
    mathPanel.hidden &&
    !gameUI.shopOpen &&
    !gameUI.labOpen &&
    !gameUI.inventoryOpen &&
    ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)
  ) {
    keys.add(event.code);
    event.preventDefault();
  }

  if (event.code === "KeyE" && !gameScreen.hidden && !gameUI.gamePaused && mathPanel.hidden && !gameUI.inventoryOpen) {
    if (gameUI.shopOpen) {
      closeShop();
    } else if (gameUI.labOpen) {
      closeLabBench();
    } else {
      interactWithWorld();
    }
    event.preventDefault();
  }

  if (event.code === "KeyI" && !gameScreen.hidden && !gameUI.gamePaused && mathPanel.hidden && !gameUI.shopOpen && !gameUI.labOpen) {
    if (gameUI.inventoryOpen) {
      closeInventory();
    } else {
      openInventory();
    }
    event.preventDefault();
  }

  if (event.code === "Escape" && !gameScreen.hidden) {
    if (gameUI.shopOpen) {
      closeShop();
      event.preventDefault();
    } else if (gameUI.labOpen) {
      closeLabBench();
      event.preventDefault();
    } else if (gameUI.inventoryOpen) {
      closeInventory();
      event.preventDefault();
    } else if (!mathPanel.hidden) {
      closeMathPanel({ restoreCluster: true });
      event.preventDefault();
    } else if (gameUI.gamePaused) {
      resumeGame();
      event.preventDefault();
    } else {
      pauseGame();
      event.preventDefault();
    }
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

window.addEventListener("resize", resizeGame);

var cameraDrag = null;

gameCanvas.addEventListener('pointerdown', (event) => {
  if (!game || !game.running || !canUseMobileMovement() || cameraDrag || event.button !== 0) return;
  cameraDrag = { id: event.pointerId, x: event.clientX };
  gameCanvas.setPointerCapture(event.pointerId);
});

gameCanvas.addEventListener('pointermove', (event) => {
  if (!cameraDrag || cameraDrag.id !== event.pointerId || !canUseMobileMovement()) return;
  game.cameraYaw -= (event.clientX - cameraDrag.x) * MOUSE_SENSITIVITY;
  game.cameraYaw = Math.atan2(Math.sin(game.cameraYaw), Math.cos(game.cameraYaw));
  cameraDrag.x = event.clientX;
});

gameCanvas.addEventListener('lostpointercapture', (event) => {
  if (cameraDrag && cameraDrag.id === event.pointerId) cameraDrag = null;
});

if (mobileJoystick) {
  mobileJoystick.addEventListener("pointerdown", (event) => {
    if (!canUseMobileMovement()) return;
    mobileInput.pointerId = event.pointerId;
    mobileJoystick.setPointerCapture(event.pointerId);
    updateMobileJoystick(event);
    event.preventDefault();
  });

  mobileJoystick.addEventListener("pointermove", (event) => {
    if (mobileInput.pointerId !== event.pointerId) return;
    updateMobileJoystick(event);
    event.preventDefault();
  });

  mobileJoystick.addEventListener("pointerup", (event) => {
    if (mobileInput.pointerId !== event.pointerId) return;
    resetMobileInput();
    event.preventDefault();
  });

  mobileJoystick.addEventListener("pointercancel", (event) => {
    if (mobileInput.pointerId !== event.pointerId) return;
    resetMobileInput();
    event.preventDefault();
  });

  mobileJoystick.addEventListener("lostpointercapture", () => {
    resetMobileInput();
  });
}

function clearMovement() {
  keys.clear();
  cameraDrag = null;
  resetMobileInput();
}

window.addEventListener('blur', clearMovement);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearMovement();
});

mobileAction.addEventListener('click', interactWithWorld);

if (mobileInventory) {
  mobileInventory.addEventListener("click", () => {
    if (gameScreen.hidden || gameUI.gamePaused || !mathPanel.hidden || gameUI.shopOpen || gameUI.labOpen) return;
    if (gameUI.inventoryOpen) {
      closeInventory();
    } else {
      openInventory();
    }
    resetMobileInput();
    updateMobileAction();
  });
}

if (mobilePause) {
  mobilePause.addEventListener("click", () => {
    if (gameScreen.hidden || gameUI.gamePaused) return;
    pauseGame();
  });
}

var pauseBackpack = document.querySelector("#pause-backpack");
var pauseCustomize = document.querySelector("#pause-customize");
var pauseQuit = document.querySelector("#pause-quit");

pauseContinue.addEventListener("click", resumeGame);

pauseBackpack.addEventListener("click", () => {
  if (!gameUI.gamePaused) return;
  gameUI.gamePaused = false;
  pauseOverlay.hidden = true;
  openInventory();
});

pauseCustomize.addEventListener("click", () => {
  stopGame();
  showCreator();
});

pauseQuit.addEventListener("click", () => {
  stopGame();
  showTitle();
});
