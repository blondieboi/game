// The same host models appear at the counter and in the conversation portrait.
function makeHost(pixel) {
  const host = createAvatar({
    ...DEFAULT_CHARACTER_STATE,
    hair: pixel ? 'hair-short' : 'hair-curly',
    hairColor: pixel ? 'hair-indigo' : 'hair-brown',
    skin: pixel ? 'skin-light' : 'skin-medium',
    shirtColor: pixel ? 'shirt-blue' : 'shirt-red',
    badgeColor: pixel ? 'badge-violet' : 'badge-yellow',
    pantsColor: 'pants-indigo',
    eyes: pixel ? 'eyes-blue' : 'eyes-green',
  });
  const { head, visual, rightArm } = host.userData;
  const gold = toonMat(0xffbb33);
  const dark = toonMat(0x202242);
  const ivory = toonMat(0xfff6df);
  const fabric = toonMat(pixel ? 0x11bbb9 : 0x10776a);
  if (pixel) {
    // Brass spectacles, an unruly silver quiff, and a double-breasted coat.
    const frost = toonMat(0xe0f3ff);
    for (let i = -2; i <= 2; i++) {
      const curl = ellipsoid(0.15, frost, i * 0.14, 0.39 - 0.031 * i * i, 0.19, 0.91, 1.53, 1.06);
      curl.rotation.z = -i * 0.33 - 0.31;
      head.add(curl);
    }
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.019, 7, 24), dark);
      rim.position.set(side * 0.15, 0, 0.373);
      head.add(rim, sphere(0.027, gold, side * 0.279, 0, 0.368));
      visual.add(ellipsoid(1, ivory, side * 0.144, 0.935, 0.12, 0.178, 0.35, 0.148));
      for (const y of [0.83, 0.98]) visual.add(sphere(0.022, fabric, side * 0.089, y, 0.266));
    }
    head.add(box(0.068, 0.032, 0.034, dark, 0, 0, 0.371));
  } else {
    // Broad felt hat, gold star pin and a stitched apron.
    head.add(ellipsoid(1, fabric, 0, 0.35, 0, 0.558, 0.06, 0.495));
    head.add(ellipsoid(1, fabric, 0, 0.435, -0.035, 0.407, 0.231, 0.37));
    head.add(limb(0.412, 0.087, gold, 0, 0.431, -0.025));
    const pin = makeStar(0.105, 0xffdf54);
    pin.position.set(0.16, 0.45, 0.39);
    head.add(pin);
    visual.add(ellipsoid(1, fabric, 0, 0.905, 0.148, 0.32, 0.326, 0.119));
    visual.add(box(0.36, 0.055, 0.025, gold, 0, 0.9, 0.271));
  }
  rightArm.rotation.z = 2.45;
  rightArm.rotation.x = -0.4;
  return host;
}

function hostPortrait(canvas, pixel) {
  // Render once into the existing WebGL canvas and copy the square crop.
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(pixel ? 0x76ceee : 0xffdf87);
  const model = makeHost(pixel);
  model.position.set(0, -1.6, 0);
  model.scale.setScalar(1);
  model.rotation.y = 0.21;
  const sun = new THREE.DirectionalLight(0xfff6e8, 0.68);
  sun.position.set(-3, 5, 6);
  scene.add(model, new THREE.HemisphereLight(0xfffaff, 0xffe6da, 0.76), sun);
  const { width, height } = gameCanvas;
  const side = Math.min(width, height);
  const camera = new THREE.OrthographicCamera(-0.83 * width / side, 0.83 * width / side,
    0.83 * height / side, -0.83 * height / side, 0.1, 10);
  camera.position.z = 4;
  game.renderer.render(scene, camera);
  canvas.getContext('2d').drawImage(gameCanvas, (width - side) / 2, (height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  disposeAvatar(model);
}

function buildStall(scene, pixel) {
  const stall = new THREE.Group();
  const origin = pixel ? labPosition : storePosition;
  const width = pixel ? 3.25 : 2.87;
  const depth = pixel ? 2.78 : 2.34;
  const frame = material(pixel ? 0x292a5a : 0x633235);
  const panel = material(pixel ? 0x5553b6 : 0x117d72);
  const paint = material(pixel ? 0x28d7dc : 0xef5140);
  const trim = material(0xffb534);
  const cream = material(0xffefbf);
  const glow = new THREE.MeshBasicMaterial({ color: pixel ? 0x99ffff : 0xffed92 });
  const add = (mesh) => {
    stall.add(mesh);
    return mesh;
  };
  function block(x, y, z, w, h, d, mat) {
    return add(box(w, h, d, mat, x, y, z));
  }
  function tier(y, radius, height, mat) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 16), mat);
    mesh.position.y = y;
    return add(mesh);
  }

  block(0, 0.046, 0, width * 2, 0.34, depth * 2, frame);
  block(0, 0.22, 0, width * 2, 0.1, depth * 2, trim);
  block(0, 1.96, -depth + 0.23, width * 2, 3.45, 0.32, panel);
  for (const side of [-1, 1]) {
    const x = side * (width - 0.27);
    block(x, 1.94, -0.47, 0.29, 3.48, depth * 2 - 1.2, frame);
    block(x, 1.98, depth - 0.27, 0.32, 3.52, 0.34, frame);
    for (const y of [0.46, 3.38]) block(x, y, depth - 0.27, 0.44, 0.24, 0.45, trim);
    block(x, 2.77, depth, 0.09, 0.37, 0.12, frame);
    add(limb(0.17, 0.41, glow, x, 2.46, depth));
    for (const y of [2.22, 2.7]) add(limb(0.21, 0.09, trim, x, y, depth));
    // Backlit display shelves behind the counter.
    block(side * 1.52, 2.01, -depth + 0.48, 1.6, 2.48, 0.18, frame);
    for (let i = 0; i < 3; i++) {
      const y = 0.95 + i * 0.81;
      block(side * 1.52, y, -depth + 0.76, 1.64, 0.1, 0.62, trim);
      block(side * 1.52, y - 0.07, -depth + 1.06, 1.46, 0.04, 0.035, glow);
      for (const dx of [-0.38, 0.38]) {
        const x = side * 1.52 + dx;
        const kind = pixel ? 'logic' : dx * side > 0 ? 'diamond' : 'emerald';
        const jewel = gemParts(kind).stone.clone();
        jewel.scale.setScalar(0.36);
        jewel.position.set(x, y + 0.39, -depth + 0.79);
        add(jewel);
      }
    }
  }

  const front = depth - 0.56;
  block(0, 0.74, front, 2 * width - 0.8, 0.95, 0.81, panel);
  block(0, 1.25, front, 2 * width - 0.67, 0.16, 0.96, cream);
  block(0, 1.12, front + 0.44, 2 * width - 0.79, 0.085, 0.08, trim);
  for (let i = -3; i <= 3; i++) {
    block(i * 0.62, 0.72, front + 0.426, 0.52, 0.54, 0.08, frame).rotation.z = Math.PI / 4;
    block(i * 0.62, 0.72, front + 0.477, 0.33, 0.33, 0.052, i === 0 ? glow : paint).rotation.z = Math.PI / 4;
  }
  const host = makeHost(pixel);
  host.position.set(-0.38, 0.28, front - 0.89);
  host.scale.setScalar(1.28);
  add(host);
  block(0, 3.63, 0, width * 2 + 0.42, 0.31, depth * 2 + 0.38, frame);
  block(0, 3.79, 0, width * 2 + 0.53, 0.1, depth * 2 + 0.49, trim);

  let mascot;
  if (pixel) {
    // Observatory dome, brass ribs and a hovering pocket robot.
    const dome = add(new THREE.Mesh(new THREE.SphereGeometry(2.84, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), panel));
    dome.position.y = 3.84;
    dome.scale.y = 0.76;
    for (const angle of [0, Math.PI / 4, Math.PI / 2, -Math.PI / 4]) {
      const rib = add(new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.064, 6, 32, Math.PI), paint));
      rib.rotation.y = angle;
      rib.scale.y = 0.76;
      rib.position.y = 3.84;
    }
    tier(3.91, 2.97, 0.18, frame);
    tier(5.99, 0.54, 0.27, trim);
    tier(6.39, 0.077, 0.88, frame);
    add(sphere(0.27, glow, 0, 6.86, 0));
    mascot = new THREE.Group();
    mascot.add(ellipsoid(1, cream, 0, 0, 0, 0.435, 0.345, 0.31));
    mascot.add(ellipsoid(1, frame, 0, 0, 0.206, 0.354, 0.249, 0.15));
    for (const side of [-1, 1]) {
      mascot.add(sphere(0.065, glow, side * 0.128, 0, 0.351));
      mascot.add(sphere(0.125, paint, side * 0.429, 0, 0));
    }
    mascot.add(limb(0.029, 0.22, trim, 0, 0.4, 0), sphere(0.086, paint, 0, 0.53, 0));
    add(mascot);
  } else {
    // Striped pitched canopy with a scalloped edge.
    for (const side of [-1, 1]) {
      for (let i = -5; i <= 5; i++) {
        const stripe = i % 2 ? paint : cream;
        block(i * 0.59, 4.46, side * 1.36, 0.593, 0.17, 3.13, stripe).rotation.x = side * 0.49;
        add(ellipsoid(1, stripe, i * 0.59, 3.7, side * 2.735, 0.3, 0.29, 0.095));
      }
    }
    block(0, 5.19, 0, 6.62, 0.15, 0.19, trim);
    for (const side of [-1, 1]) {
      block(side * 2.53, 5.7, 0, 0.085, 1.09, 0.085, frame);
      block(side * 2.86, 5.98, 0, 0.65, 0.39, 0.08, panel);
      add(sphere(0.115, trim, side * 2.53, 6.28, 0));
    }
    mascot = gemParts('emerald').stone.clone();
    mascot.scale.setScalar(0.62);
    add(mascot);
  }
  mascot.position.set(1.32, 1.98, front);

  const plaque = document.createElement('canvas');
  plaque.width = 768;
  plaque.height = 144;
  const ctx = plaque.getContext('2d');
  ctx.fillStyle = pixel ? '#302360' : '#0c4944';
  ctx.fillRect(0, 0, 768, 144);
  ctx.fillStyle = '#fff6d8';
  ctx.font = '900 87px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(pixel ? 'PIXELBÄNKEN' : 'KORTBUTIKEN', 384, 104, 708);
  const sign = add(new THREE.Mesh(new THREE.PlaneGeometry(4.44, 0.83),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(plaque) })));
  sign.position.set(0, 4.08, depth + 0.64);
  block(0, 4.08, depth + 0.534, 4.63, 1.01, 0.2, trim);
  stall.position.set(origin.x, getTerrainHeight(origin.x, origin.z), origin.z);
  scene.add(stall);
  return { host, mascot, origin, pixel, nearby: false, wave: 0 };
}

// Keep the interaction zone on the customer side of the counter.
function atCounter(position, origin, radius) {
  return position.z > origin.z && Math.abs(position.x - origin.x) < 2.45
    && position.z - origin.z < radius + 0.6;
}

function animateStalls(delta, time) {
  for (const stall of game.stalls) {
    const { host, mascot, origin, pixel } = stall;
    const dx = game.avatar.position.x - origin.x;
    const dz = game.avatar.position.z - origin.z;
    if (dx * dx + dz * dz > 45 * 45) continue;
    const nearby = dz > 0 && Math.hypot(dx, dz) < 8;
    if (nearby && !stall.nearby) stall.wave = 2;
    stall.nearby = nearby;
    stall.wave = Math.max(0, stall.wave - delta);
    const { head, rightArm, pupils } = host.userData;
    head.rotation.y = nearby ? Math.max(-0.65, Math.min(0.65, Math.atan2(dx + 0.38, dz))) : 0;
    head.rotation.z = Math.sin(time * 1.8) * 0.045;
    pupils.scale.y = time % 4 < 0.13 ? 0.08 : 1;
    const lift = Math.min(1, stall.wave * 3, (2 - stall.wave) * 3);
    rightArm.rotation.z = 0.23 + lift * (2.2 + Math.sin(stall.wave * 10) * 0.4);
    mascot.position.y = 1.99 + Math.sin(time * 2.5) * 0.115;
    mascot.rotation.y = pixel ? 0.33 * Math.sin(time * 2) : time;
  }
}

function priceGem(kind, amount) {
  const part = document.createElement('span');
  part.className = 'stall-gem';
  const icon = document.createElement('span');
  icon.className = 'gem-icon ' + kind + '-icon';
  icon.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'sr-only';
  label.textContent = ' ' + { emerald: 'smaragder', diamond: 'diamanter', ruby: 'rubiner' }[kind];
  part.append(icon, String(amount), label);
  return part;
}

function renderCatalog(pixel) {
  const panel = pixel ? labPanel : shopPanel;
  const list = pixel ? labItems : shopItems;
  const items = pixel ? pixelPetItems : brainrotShopItems;
  const collection = pixel ? ownedPixelPets : ownedBrainrots;
  const canvas = panel.querySelector('canvas');
  if (!canvas.dataset.ready) {
    hostPortrait(canvas, pixel);
    canvas.dataset.ready = 'true';
  }
  const wallet = panel.querySelector('.stall-wallet');
  wallet.replaceChildren();
  if (pixel) wallet.append(priceGem('ruby', resources.rubies));
  else wallet.append(priceGem('emerald', resources.emeralds), priceGem('diamond', resources.diamonds));
  const count = items.filter(item => collection.has(item.id)).length;
  panel.querySelector('output').textContent = count + ' av ' + items.length + (pixel ? ' byggda' : ' kort');

  const goal = items.find(item => item.id === rewardGoal);
  const greeting = panel.querySelector('.stall-banner span');
  if (!greeting.dataset.initial) greeting.dataset.initial = greeting.textContent;
  greeting.textContent = goal ? describeGoal(goal.id, resources) : greeting.dataset.initial;

  const offset = list.scrollTop;
  const focused = document.activeElement;
  const focusId = focused.closest('[data-item]')?.dataset.item;
  list.replaceChildren();
  for (const item of items) {
    const owned = collection.has(item.id);
    const active = pixel && activePixelPet === item.id;
    const affordable = pixel ? resources.rubies >= item.rubyCost
      : resources.emeralds >= item.emeraldCost && resources.diamonds >= item.diamondCost;
    const card = document.createElement('article');
    card.className = 'merchandise ' + (pixel ? 'robot' : 'rarity-' + item.rarity);
    card.dataset.item = item.id;
    const art = pixel ? createPixelPetPreview(item.id) : createBrainrotCardArt(item);
    art.classList.add('merch-art');
    if (!pixel) {
      const rarity = document.createElement('span');
      rarity.className = 'merch-rarity';
      rarity.textContent = getBrainrotRarityLabel(item.rarity);
      art.appendChild(rarity);
    }
    const name = document.createElement('h3');
    name.textContent = item.name;
    const desc = document.createElement('p');
    desc.textContent = item.description;
    const price = document.createElement('div');
    price.className = 'merch-price';
    if (owned) price.textContent = pixel ? 'Byggd' : 'I ryggsäcken';
    else {
      if (item.emeraldCost) price.append(priceGem('emerald', item.emeraldCost));
      if (item.diamondCost) price.append(priceGem('diamond', item.diamondCost));
      if (item.rubyCost) price.append(priceGem('ruby', item.rubyCost));
    }
    const actions = document.createElement('div');
    actions.className = 'merch-actions';
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'trade-button';
    if (owned) {
      action.textContent = pixel ? (active ? 'Följer dig' : 'Ta med') : 'Ägd';
      action.disabled = !pixel || active;
      if (pixel) action.addEventListener('click', () => equipPixelPet(item.id));
    } else {
      action.textContent = pixel ? 'Bygg' : 'Köp';
      action.disabled = !affordable;
      action.addEventListener('click', () => {
        if (pixel) buyPixelPet(item.id);
        else buyBrainrot(item.id);
      });
      const goal = goalButton(item);
      goal.setAttribute('aria-pressed', String(rewardGoal === item.id));
      actions.append(goal);
    }
    action.setAttribute('aria-label', action.textContent + ' ' + item.name);
    actions.append(action);
    card.append(art, name, desc, price, actions);
    list.append(card);
    if (focusId === item.id) {
      const next = actions.querySelector(focused.classList.contains('goal-button') ? '.goal-button' : '.trade-button');
      (next && !next.disabled ? next : panel.querySelector('.panel-close')).focus({ preventScroll: true });
    }
  }
  list.scrollTop = offset;
}

function renderShop() {
  renderCatalog(false);
}

function renderLabBench() {
  renderCatalog(true);
}
