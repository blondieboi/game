function landscapeTint(x, z, color) {
  const warmth = Math.max(0, 1 - Math.hypot(x, z + 20) / 20);
  const shore = Math.max(0, 1 - Math.hypot(x + 12, z - 8) / 16);
  const dusk = Math.max(0, 1 - Math.hypot(x - 23, z - 23) / 21);
  const noise = Math.sin(0.54 * x + z * 0.21) * Math.cos(0.49 * z - x * 0.15);
  color.setRGB(
    0.27 + warmth * 0.6 + dusk * 0.26 - shore * 0.14 + noise * 0.08,
    0.69 + warmth * 0.05 - dusk * 0.27 + noise * 0.09,
    0.31 + shore * 0.24 + dusk * 0.36 - warmth * 0.14 + noise * 0.05,
  );
}

// Follow the same heightfield as the player, including the edges of the path.
function layTrail(scene, points) {
  const path = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const count = Math.ceil(path.getLength() * 2);
  const vertices = [];
  const faces = [];
  const colors = [];
  for (let i = 0; i <= count; i += 1) {
    const center = path.getPointAt(i / count);
    const tangent = path.getTangentAt(i / count);
    const width = 1.15 + 0.13 * Math.sin(i * 0.6);
    for (const offset of [-1, -0.83, 0, 0.83, 1]) {
      const x = center.x + tangent.z * offset * width;
      const z = center.z - tangent.x * offset * width;
      vertices.push(x, getTerrainHeight(x, z) + 0.052, z);
      const shade = Math.abs(offset) === 1 ? 0.68 : 0.98 + Math.sin(i * 3.8) * 0.04;
      colors.push(shade, 0.76 * shade, 0.43 * shade);
      if (i && offset !== -1) {
        const k = vertices.length / 3 - 1;
        faces.push(k - 6, k - 1, k, k - 6, k, k - 5);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const trail = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  trail.receiveShadow = true;
  scene.add(trail);
}

function buildWindmill(scene, trees) {
  const mill = new THREE.Group();
  mill.position.set(0, getTerrainHeight(0, -21), -21);
  scene.add(mill);
  trees.push({ x: 0, z: -21, radius: 2.45 });
  const plaster = material(0xffe6ae);
  const wood = material(0x653c32);
  const roof = material(0xd94836);
  const sail = material(0xfff8d4);
  const frame = material(0x25445b);
  const brass = material(0xffb534);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 2.42, 8.2, 12), plaster);
  tower.position.y = 3.94;
  tower.castShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.26, 3.1, 12), roof);
  cap.position.y = 9.45;
  cap.castShadow = true;
  mill.add(tower, cap);
  for (const y of [0.26, 3.1, 7.92]) {
    const radius = 2.49 - y * 0.104;
    mill.add(limb(radius, 0.28, wood, 0, y, 0));
  }
  mill.add(box(1.38, 2.15, 0.32, frame, 0, 1, 2.31));
  mill.add(box(1.08, 1.99, 0.31, wood, 0, 0.95, 2.365));
  mill.add(sphere(0.105, brass, 0.34, 1, 2.52));
  for (const x of [-1.25, 1.25]) {
    mill.add(box(0.83, 0.96, 0.27, frame, x, 4.12, 1.49));
    mill.add(box(0.59, 0.69, 0.28, brass, x, 4.12, 1.52));
  }
  const sails = new THREE.Group();
  sails.position.set(0, 6.96, 2.52);
  mill.add(sails);
  for (let i = 0; i < 4; i += 1) {
    const blade = new THREE.Group();
    blade.rotation.z = i * Math.PI / 2;
    blade.add(box(0.18, 5.52, 0.18, wood, 0, 2.7, 0));
    blade.add(box(1.02, 3.66, 0.1, sail, 0.51, 3.55, -0.04));
    blade.add(box(1.06, 0.51, 0.12, roof, 0.51, 5.13, -0.03));
    blade.add(box(1.06, 0.1, 0.13, roof, 0.51, 4.64, -0.03));
    sails.add(blade);
  }
  sails.add(sphere(0.57, frame, 0, 0, 0), sphere(0.41, brass, 0, 0, 0.27));
  return sails;
}

function walkingHeight(position) {
  const { x, z } = position;
  const ground = getTerrainHeight(x, z);
  const along = Math.abs(x + 12);
  if (along > 4.45 || Math.abs(z - 8) > 0.98) return ground;
  const bridge = 0.33 - 0.0016 * (along / 0.41) ** 2;
  return ground + bridge * (1 - smoothStep(4, 4.45, along));
}

function dressPond(scene) {
  const timber = material(0x945132);
  const honey = material(0xe4a45f);
  for (let i = -10; i <= 10; i += 1) {
    const x = -12 + i * 0.41;
    const y = getTerrainHeight(x, 8) + 0.24 - 0.0016 * i * i;
    const plank = box(0.398, 0.18, 1.85, i % 3 === 0 ? honey : timber, x, y, 8);
    plank.rotation.z = -i * 0.008;
    scene.add(plank);
    if (i % 5 === 0) {
      for (const side of [-1, 1]) {
        scene.add(limb(0.105, 1.05, timber, x, y + 0.23, 8 + side * 0.96));
        scene.add(limb(0.118, 0.092, honey, x, y + 0.71, 8 + side * 0.96));
      }
    }
  }
  const padMat = material(0x359d78);
  const bloomMat = material(0xff95bc);
  for (let i = 0; i < 15; i += 1) {
    const angle = 0.41 + i * 2.4;
    const x = -12 + Math.cos(angle) * (1.7 + i % 4 * 0.48);
    const z = 8 + Math.sin(angle) * 3;
    if (Math.abs(z - 8) < 1.27) continue;
    const y = getTerrainHeight(-12, 8) + 0.096;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12, angle, 5.87), padMat);
    pad.position.set(x, y, z);
    pad.rotation.x = -Math.PI / 2;
    scene.add(pad);
    if (i % 2 === 0) scene.add(ellipsoid(0.16, bloomMat, x, y + 0.07, z, 1.1, 0.72, 1.1));
  }
}

function buildStarGate(scene, trees) {
  const gate = new THREE.Group();
  gate.position.set(23, getTerrainHeight(23, 23), 23);
  gate.rotation.y = -Math.PI * 0.75;
  scene.add(gate);
  const stone = material(0x45406b);
  const trim = material(0xffbc53);
  const magic = new THREE.MeshBasicMaterial({ color: 0xffe596 });
  for (const side of [-1, 1]) {
    const x = side * 3.55;
    gate.add(box(1.1, 7.8, 1.18, stone, x, 3.65, 0));
    for (const y of [0.64, 5.32, 6.83]) {
      gate.add(box(1.42, 0.28, 1.42, trim, x, y, 0));
    }
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.67), magic);
    shard.position.set(x, 8.4, 0);
    shard.scale.y = 1.67;
    gate.add(shard);
    trees.push({ x: 23 - side * 2.51, z: 23 + side * 2.51, radius: 0.86 });
  }
  gate.add(box(7.85, 0.88, 1.03, stone, 0, 6.25, 0));
  gate.add(box(8.44, 0.23, 1.27, trim, 0, 6.82, 0));
  const star = makeStar(1.65, 0xffce36);
  star.position.set(0, 5.82, 0.94);
  gate.add(star);
  const orbit = new THREE.Mesh(new THREE.TorusGeometry(2.01, 0.059, 6, 48), magic);
  orbit.position.set(0, 5.82, 0.92);
  gate.add(orbit);
  return star;
}

function addLandscape(scene) {
  // Instances keep the skyline and flower fields to a handful of draw calls.
  const transform = new THREE.Object3D();
  function batch(geometry, placements) {
    const mesh = new THREE.InstancedMesh(geometry, material(0xffffff), placements.length);
    placements.forEach(([x, y, z, width, height, depth, color, angle], index) => {
      transform.position.set(x, y, z);
      transform.scale.set(width, height, depth);
      transform.rotation.y = angle || 0;
      transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
      mesh.setColorAt(index, new THREE.Color(color));
    });
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const peaks = [];
  const clouds = [];
  for (let i = 0; i < 36; i += 1) {
    const angle = i * Math.PI / 18;
    const x = (WORLD_LIMIT + 20) * Math.cos(angle);
    const z = (WORLD_LIMIT + 20) * Math.sin(angle);
    const height = 13 + 5 * Math.sin(i * 4.1) + i % 4 * 2;
    const radius = 8 + i % 7;
    const base = getTerrainHeight(x, z) - 3;
    peaks.push([x, base + height / 2, z, radius, height, radius, i % 2 ? 0x638795 : 0x496986, angle]);
    peaks.push([x, base + height * 0.88, z, radius * 0.255, height * 0.25, radius * 0.255, 0xfff5e2, angle]);
    if (i % 3 === 0) {
      for (let j = -1; j <= 1; j += 1) {
        clouds.push([x * 0.52 + j * 2.65, 10 + i % 7 - Math.abs(j) * 0.72, z * 0.52, 4.1, 2.1, 2.35, 0xfff6e1]);
      }
    }
  }
  const flowers = [];
  const grass = [];
  for (let i = 0; i < 800; i += 1) {
    const angle = i * 2.4;
    const radius = 4 + Math.sqrt(i % 200) * 0.93;
    const x = Math.cos(angle) * radius + (i < 400 ? 0 : i < 600 ? -12 : 23);
    const z = Math.sin(angle) * radius + (i < 400 ? -20 : i < 600 ? 8 : 23);
    if (Math.abs(x) < 1.7 || distance2D({ x, z }, { x: -12, z: 8 }) < 4.3) continue;
    const y = getTerrainHeight(x, z);
    const bloom = i < 400 ? [0xffce32, 0xfff6bc, 0xff8932] : [0xfc91cf, 0xe7d2ff, 0x9ca5fc];
    grass.push([x, y + 0.17, z, 0.13, 0.48, 0.13, i < 400 ? 0x77ae42 : 0x387a67, angle]);
    flowers.push([x, y + 0.41, z, 0.14, 0.125, 0.14, bloom[i % 3], angle]);
  }
  batch(new THREE.ConeGeometry(1, 1, 7), peaks);
  batch(new THREE.DodecahedronGeometry(1), clouds);
  batch(new THREE.ConeGeometry(1, 1, 5), grass);
  batch(new THREE.IcosahedronGeometry(1), flowers);
}

function createExpedition(scene, trees) {
  const sails = buildWindmill(scene, trees);
  const star = buildStarGate(scene, trees);
  dressPond(scene);
  addLandscape(scene);
  layTrail(scene, [[0, 0], [0.4, -4], [-0.5, -9], [0, -14], [0, -18.4]]);
  layTrail(scene, [[-1.2, 0.5], [-3, 3.6], [-6, 8], [-7.75, 8]]);
  layTrail(scene, [[1.3, 0.6], [4, 4], [6.8, 8.5], [10, 10], [14, 14], [19, 19]]);
  layTrail(scene, [[0, 0], [5, -4], [10, -8], [15, -12], [20, -16], [storePosition.x, storePosition.z + 6], [storePosition.x, storePosition.z + 2.5]]);
  layTrail(scene, [[0, 0], [-4, -4], [-7, -7], [-13, -11], [-20, -13], [-25, -15], [labPosition.x, labPosition.z + 6], [labPosition.x, labPosition.z + 3]]);
  for (const stop of TRAIL_STOPS) {
    const cluster = createGemCluster(stop.kind);
    cluster.userData.stop = stop;
    cluster.position.set(stop.x, getTerrainHeight(stop.x, stop.z), stop.z);
    const marker = makeStar(0.61, 0xffd147);
    marker.position.set(stop.x, cluster.position.y + 1.52, stop.z);
    scene.add(cluster, marker);
    stop.cluster = cluster;
    stop.marker = marker;
  }
  return { sails, star };
}

function animateExpedition(delta) {
  const time = g.clock.elapsedTime;
  g.expedition.sails.rotation.z += delta * 0.48;
  g.expedition.star.rotation.y = Math.sin(time) * 0.36;
  for (const stop of TRAIL_STOPS) {
    stop.marker.rotation.y += delta * 1.15;
    stop.marker.position.y = stop.cluster.position.y + 1.5 + Math.sin(time * 2) * 0.11;
  }
  animateGems(delta);
}

function restoreStamps(ids) {
  expeditionStamps.clear();
  if (!Array.isArray(ids)) return;
  for (const stop of TRAIL_STOPS) {
    if (ids.includes(stop.id)) expeditionStamps.add(stop.id);
  }
}

function passportText(ids) {
  const count = TRAIL_STOPS.filter((stop) => Array.isArray(ids) && ids.includes(stop.id)).length;
  return count === TRAIL_STOPS.length ? 'Stjärnutforskare' : 'Kristalljakten · ' + count + '/' + TRAIL_STOPS.length;
}

function makeStar(radius, color) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 ? radius * 0.49 : radius;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: radius * 0.13, bevelThickness: radius * 0.05, bevelSize: radius * 0.045, bevelSegments: 1,
  });
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color, emissive: 0xa65700, emissiveIntensity: 0.48, roughness: 0.28,
  }));
}

function addExplorerStar(avatar) {
  const badge = makeStar(0.155, 0xffdf53);
  badge.position.set(0, 0.91, -0.472);
  badge.rotation.y = Math.PI;
  avatar.userData.visual.add(badge);
}

function gemLabel(cluster) {
  const kind = cluster.userData.kind;
  if (kind === 'logic') return 'Logik';
  return kind === 'diamond' ? 'Läsning' : 'Matte';
}

function updateTrail() {
  const visible = canUseMobileMovement() && !trailDialog.open;
  trailButton.hidden = !visible;
  if (!visible || !selectedStop) return;
  const pos = game.avatar.position;
  const bearing = Math.atan2(selectedStop.x - pos.x, selectedStop.z - pos.z);
  const distance = Math.round(distance2D(pos, selectedStop));
  const heading = Math.round((game.cameraYaw - bearing) * 180 / Math.PI);
  const rotation = 'rotate(' + heading + 'deg)';
  if (trailArrow.style.transform !== rotation) trailArrow.style.transform = rotation;
  const label = distance <= 3 ? selectedStop.task : distance + ' m';
  if (trailDistance.textContent !== label) trailDistance.textContent = label;
  if (trailName.textContent !== selectedStop.name) trailName.textContent = selectedStop.name;
}

function refreshTrail() {
  selectedStop = TRAIL_STOPS.find((stop) => !expeditionStamps.has(stop.id)) || null;
  trailProgress.textContent = 'Kristalljakten · ' + expeditionStamps.size + '/' + TRAIL_STOPS.length;
  trailArrow.hidden = !selectedStop;
  trailDistance.hidden = !selectedStop;
  trailName.textContent = selectedStop ? selectedStop.name : 'Res till en plats';
  for (const stop of TRAIL_STOPS) {
    const found = expeditionStamps.has(stop.id);
    stop.marker.visible = found;
    stop.cluster.visible = !found;
    stop.cluster.userData.available = !found;
  }
}

function stampStop(stop) {
  if (expeditionStamps.has(stop.id)) return '';
  expeditionStamps.add(stop.id);
  refreshTrail();
  if (!selectedStop) {
    addExplorerStar(g.avatar);
    return 'Alla tre klara! Du fick en guldstjärna på väskan. Öppna Kristalljakten för att resa.';
  }
  return stop.name + ' klar! ' + expeditionStamps.size + ' av 3 stämplar.';
}

function openTrail() {
  if (!game || !game.running) return;
  const resumeOnClose = !gameUI.gamePaused;
  if (resumeOnClose) pauseGame();
  trailDialog.addEventListener('close', () => {
    if (resumeOnClose && gameUI.gamePaused) resumeGame();
  }, { once: true });
  trailList.replaceChildren();
  const complete = expeditionStamps.size === TRAIL_STOPS.length;
  trailSummary.textContent = complete
    ? 'Du är stjärnutforskare! Välj en plats för att resa dit.'
    : 'Välj ett mål och följ pilen. Lös en uppgift vid varje plats för att få en guldstjärna och kunna resa mellan platserna.';
  const destinations = [
    { ...storePosition, name: 'Kortbutiken', task: 'Samla kort', clue: 'Handla hos Mira', kind: 'emerald', entrance: storeRadius - 0.25 },
    { ...labPosition, name: 'Pixelbänken', task: 'Bygg en kompis', clue: 'Hälsa på Professor Pixel', kind: 'logic', entrance: labRadius - 0.25 },
  ];
  for (const destination of destinations) {
    destination.landing = { x: destination.x + 0.55, z: destination.z + destination.entrance, yaw: Math.PI };
  }
  for (const stop of [...TRAIL_STOPS, ...destinations]) {
    const found = expeditionStamps.has(stop.id);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'trail-stop';
    button.disabled = found && !complete;
    const gem = document.createElement('span');
    gem.className = 'gem-icon ' + (stop.kind === 'logic' ? 'ruby' : stop.kind) + '-icon';
    const name = document.createElement('strong');
    name.textContent = stop.name;
    const hint = document.createElement('span');
    hint.textContent = complete ? 'Res hit' : !stop.id ? stop.clue : found ? 'Klar!' : stop.task + ' · ' + stop.clue;
    button.append(gem, name, hint);
    button.addEventListener('click', () => {
      selectedStop = complete ? null : stop;
      trailArrow.hidden = trailDistance.hidden = !selectedStop;
      trailDialog.close();
      if (complete) {
        travelTo(stop);
        refreshTrail();
      }
      resumeGame();
    });
    trailList.appendChild(button);
  }
  trailDialog.showModal();
}

function travelTo(stop) {
  const { x, z, yaw } = stop ? stop.landing : { x: 0, z: 0, yaw: Math.PI };
  const y = walkingHeight({ x, z });
  game.avatar.position.set(x, y, z);
  game.cameraYaw = yaw;
  game.avatar.rotation.y = yaw;
  game.camera.position.set(x - 6.3 * Math.sin(yaw), y + 3.65, z - 6.3 * Math.cos(yaw));
  game.camera.lookAt(x, y + 1.95, z);
  gameUI.target = null;
  gameUI.nearLab = false;
  gameUI.nearStore = false;
}

trailButton.addEventListener('click', openTrail);
document.querySelector('#pause-trail').addEventListener('click', openTrail);
document.querySelector('#trail-close').addEventListener('click', () => trailDialog.close());
document.querySelector('#trail-home').addEventListener('click', () => {
  trailDialog.close();
  travelTo(null);
  resumeGame();
});

// Planar facets carry alternating tones so the stones read clearly in shadow.
function cutGem(kind) {
  const diamond = kind === 'diamond';
  const ruby = kind === 'logic';
  let rings = [[-0.82, 0.36], [-0.62, 0.5], [0.54, 0.5], [0.71, 0.39], [0.83, 0.27]];
  let palette = [0x005742, 0x00916c, 0x00d897, 0x77ffd1, 0xd7fff0];
  if (diamond) {
    rings = [[-0.65, 0], [0.09, 0.78], [0.15, 0.78], [0.48, 0.43]];
    palette = [0x164aba, 0x259eff, 0x59deff, 0xaff6ff, 0xfaffff];
  } else if (ruby) {
    rings = [[-0.61, 0.3], [-0.29, 0.65], [0.28, 0.65], [0.62, 0.3]];
    palette = [0x950c46, 0xe11156, 0xff4770, 0xff98a0, 0xffead2];
  }
  const vertices = [];
  const colors = [];
  function face(a, b, c, shade) {
    vertices.push(...a, ...b, ...c);
    const tone = new THREE.Color(palette[shade]);
    for (let i = 0; i < 3; i += 1) colors.push(tone.r, tone.g, tone.b);
  }
  const point = (layer, i) => {
    const [y, radius] = rings[layer];
    const angle = i * Math.PI / 4 + Math.PI / 8;
    const stretch = kind === 'emerald' ? 1.24 : 1;
    return [Math.cos(angle) * radius * stretch, y, Math.sin(angle) * radius];
  };
  const last = rings.length - 1;
  for (let i = 0; i < 8; i += 1) {
    for (let layer = 0; layer < last; layer += 1) {
      const a = point(layer, i);
      const b = point(layer, i + 1);
      const c = point(layer + 1, i);
      const d = point(layer + 1, i + 1);
      if (rings[layer][1]) face(a, c, b, (i + layer) % 3);
      face(b, c, d, 1 + (i + layer * 2) % 4);
    }
    face([0, rings[last][0], 0], point(last, i + 1), point(last, i), 3 + i % 2);
    if (!diamond) face([0, rings[0][0], 0], point(0, i), point(0, i + 1), 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function gemParts(kind) {
  if (gemAssets[kind]) return gemAssets[kind];
  const color = { emerald: 0x28ffaf, diamond: 0x63e5ff, logic: 0xff5476 }[kind];
  const stone = new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.23, metalness: 0.12,
    emissive: color, emissiveIntensity: 0.12,
  });
  const result = {
    stone: new THREE.Mesh(cutGem(kind), stone),
    socket: new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.96, 0.31, 8), material(0x344354)),
    band: new THREE.Mesh(new THREE.CylinderGeometry(0.81, 0.86, 0.095, 8), material(0xf8b83f)),
    ring: new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.033, 5, 32), new THREE.MeshBasicMaterial({ color })),
    spark: new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshBasicMaterial({ color: 0xfffce7 })),
  };
  gemAssets[kind] = result;
  return result;
}

function createGemCluster(kind) {
  const parts = gemParts(kind);
  const cluster = new THREE.Group();
  const socket = parts.socket.clone();
  socket.position.y = 0.09;
  socket.receiveShadow = true;
  const band = parts.band.clone();
  band.position.y = 0.19;
  const ring = parts.ring.clone();
  ring.position.y = 0.28;
  ring.rotation.x = Math.PI / 2;
  const stone = parts.stone.clone();
  stone.castShadow = true;
  stone.position.y = 1.48;
  const sparkle = new THREE.Group();
  for (let i = 0; i < 3; i += 1) {
    const spark = parts.spark.clone();
    spark.position.set(Math.sin(i * 2.1) * 0.83, 0.14 + i * 0.32, Math.cos(i * 2.1) * 0.83);
    sparkle.add(spark);
  }
  cluster.add(socket, band, ring, stone, sparkle);
  cluster.userData = { kind, available: true, stone, ring, sparkle, phase: Math.random() * Math.PI * 2 };
  return cluster;
}

function animateGems(delta) {
  const time = g.clock.elapsedTime;
  for (const cluster of g.collectibleClusters) {
    if (!cluster.visible) continue;
    const { stone, ring, sparkle, phase, stop } = cluster.userData;
    const near = cluster === gameUI.target;
    stone.rotation.y += delta * (near ? 1.6 : 0.72);
    stone.position.y = 1.48 + Math.sin(time * 2.2 + phase) * 0.14;
    const scale = (near ? 1.17 : 1) * (stop ? 1.16 : 1);
    stone.scale.setScalar(scale);
    ring.scale.setScalar(near ? 1.45 : 1);
    sparkle.rotation.y -= delta * 0.8;
    sparkle.position.y = stone.position.y - 0.37;
    sparkle.children.forEach((spark, i) => {
      const size = (0.25 + 0.75 * Math.abs(Math.sin(time * 2.7 + phase + i))) * (stop ? 1.5 : 1);
      spark.scale.set(size * 0.64, size * 1.75, size * 0.64);
    });
  }
}
