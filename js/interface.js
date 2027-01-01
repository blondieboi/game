var difficultyDialog = document.querySelector('#difficulty');
var difficultyForm = document.querySelector('#difficulty-form');
var difficultyHeading = document.querySelector('#difficulty-heading');
var subjects = document.querySelector('#subjects');
var profileDelete = document.querySelector('#profile-delete');
var profileName = null;
var playPanels = [mathPanel, labPanel, shopPanel, inventoryPanel, pauseOverlay];

function openDifficulty(name) {
  profileName = name;
  const saved = getSaveData().characters[name];
  if (!saved && creatorScreen.hidden) return;
  const inGame = titleScreen.hidden;
  const progress = inGame ? learningProgress : cloneLearningProgress(saved.learningProgress);
  profileDelete.hidden = inGame;
  difficultyHeading.textContent = name ? 'Svårighetsgrad · ' + name : 'Svårighetsgrad';
  subjects.replaceChildren();
  for (const [skill, title] of Object.entries(skillNames)) {
    const field = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = title;
    const mode = document.createElement('select');
    mode.name = skill + '-mode';
    mode.setAttribute('aria-label', title + ', anpassning');
    mode.add(new Option('Auto', 'auto'));
    mode.add(new Option('Fast nivå', 'fixed'));
    mode.value = progress[skill].fixed ? 'fixed' : 'auto';
    const level = document.createElement('select');
    level.name = skill;
    level.setAttribute('aria-label', title + ', nivå');
    levelSamples[skill].forEach((sample, index) => {
      level.add(new Option('Nivå ' + (index + 1) + ' · ' + sample.split(' · ')[0], String(index + 1)));
    });
    level.value = String(progress[skill].level);
    const example = document.createElement('p');
    const tryButton = document.createElement('button');
    tryButton.className = 'text-action';
    tryButton.type = 'button';
    tryButton.textContent = 'Prova';
    tryButton.setAttribute('aria-label', 'Prova ' + title);
    const practice = document.createElement('div');
    practice.className = 'sample-question';
    practice.hidden = true;
    const preview = () => {
      example.textContent = levelSamples[skill][level.selectedIndex].split(' · ')[1];
      practice.hidden = true;
      tryButton.textContent = 'Prova';
    };
    level.addEventListener('change', preview);
    tryButton.addEventListener('click', () => {
      tryButton.textContent = 'Ny fråga';
      showSample(practice, skill, Number(level.value));
    });
    preview();
    field.append(legend, level, mode, example, tryButton, practice);
    subjects.appendChild(field);
  }
  difficultyDialog.showModal();
}

function showSample(container, skill, level) {
  // A preview never consumes a question or changes a profile's history.
  const original = learningProgress[skill];
  const generator = { math: makeMathProblem, reading: makeReadingProblem, logic: makeLogicProblem };
  let problem;
  try {
    learningProgress[skill] = { ...original, answered: [] };
    problem = generator[skill](level);
  } finally {
    learningProgress[skill] = original;
  }
  if (!problem) return;
  const question = document.createElement('p');
  const response = document.createElement('span');
  response.setAttribute('role', 'status');
  container.replaceChildren(question);
  container.hidden = false;
  const check = (answer) => {
    response.textContent = answer === problem.answer ? 'Rätt!' : 'Försök igen.';
  };
  if (skill === 'math') {
    question.textContent = [problem.left, problem.operator, problem.right, problem.second, problem.extra, '=', problem.target || '?'].filter((part) => part !== undefined).join(' ');
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Ditt provsvar');
    const submit = document.createElement('button');
    submit.type = 'button';
    submit.className = 'text-action';
    submit.textContent = 'Svara';
    submit.addEventListener('click', () => {
      if (/^[0-9]+$/.test(input.value.trim())) check(Number(input.value));
      else response.textContent = 'Skriv ett tal.';
    });
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      submit.click();
    });
    container.append(input, submit);
    input.focus();
  } else {
    if (skill === 'reading') {
      question.textContent = problem.passage + ' ' + problem.question;
    } else if (problem.kind === 'rule') {
      question.textContent = problem.prompt + ' Ja: ' + problem.accepted.join(', ') + '. Nej: ' + problem.rejected.join(', ') + '.';
    } else {
      question.textContent = problem.prompt + ' ' + problem.items.join(' · ');
    }
    problem.options.forEach((option, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'text-action';
      button.textContent = option;
      button.addEventListener('click', () => check(skill === 'reading' ? index : option));
      container.appendChild(button);
    });
  }
  container.appendChild(response);
}

difficultyForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = getSaveData();
  const profile = data.characters[profileName];
  if (!profile && creatorScreen.hidden) return;
  const progress = cloneLearningProgress(titleScreen.hidden ? learningProgress : profile.learningProgress);
  for (const skill of Object.keys(skillNames)) {
    const level = Number(difficultyForm.elements[skill].value);
    const fixed = difficultyForm.elements[skill + '-mode'].value === 'fixed';
    const topic = progress[skill];
    if (level !== topic.level || fixed !== topic.fixed) topic.recent = [];
    topic.fixed = fixed;
    topic.level = level;
  }
  if (!titleScreen.hidden) {
    profile.learningProgress = progress;
    writeSaveData(data);
  } else {
    setLearningProgress(progress);
    saveGame();
  }
  difficultyDialog.close();
});

document.querySelector('#difficulty-close').addEventListener('click', () => difficultyDialog.close());
document.querySelector('#pause-difficulty').addEventListener('click', () => openDifficulty(currentCharacter));
profileDelete.addEventListener('click', () => {
  difficultyDialog.close();
  deleteCharacter(profileName);
});
document.querySelector('#creator-levels').addEventListener('click', () => openDifficulty(currentCharacter));
document.querySelector('#creator-home').addEventListener('click', showTitle);
hudPause.addEventListener('click', pauseGame);
gemAction.addEventListener('click', interactWithWorld);

function describeGoal(id, balance, position) {
  if (!id) return '';
  const item = pixelPetItems.find((pet) => pet.id === id) || brainrotShopItems.find((card) => card.id === id);
  if (!item) return '';
  const missing = [];
  if (item.rubyCost > balance.rubies) missing.push((item.rubyCost - balance.rubies) + ' rubiner');
  if (item.diamondCost > balance.diamonds) missing.push((item.diamondCost - balance.diamonds) + ' diamanter');
  if (item.emeraldCost > balance.emeralds) missing.push((item.emeraldCost - balance.emeralds) + ' smaragder');
  const progress = missing.length ? missing.join(' + ') + ' kvar' : 'Du har råd!';
  let text = item.name + ' · ' + progress;
  if (position) {
    const destination = item.rubyCost ? labPosition : storePosition;
    const heading = Math.atan2(destination.x - position.x, destination.z - position.z);
    const relative = game.cameraYaw - heading;
    const turn = Math.round(relative * 4 / Math.PI);
    const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
    const distance = Math.round(distance2D(position, destination));
    text += ' · ' + (item.rubyCost ? 'Pixelbänken' : 'Kortbutiken') + ' ' + arrows[((turn % 8) + 8) % 8] + ' ' + distance + ' m';
  }
  return text;
}

function goalButton(item) {
  const button = document.createElement('button');
  button.className = 'goal-button';
  button.type = 'button';
  button.textContent = rewardGoal === item.id ? 'Sluta spara' : 'Spara till';
  button.setAttribute('aria-label', button.textContent + ' ' + item.name);
  button.addEventListener('click', () => {
    rewardGoal = rewardGoal === item.id ? null : item.id;
    saveGame();
    if (gameUI.labOpen) renderLabBench();
    if (gameUI.shopOpen) renderShop();
    updateGoal();
  });
  return button;
}

function updateGoal() {
  const label = describeGoal(rewardGoal, resources, game && game.avatar && game.avatar.position);
  if (label !== goalTracker.textContent) goalTracker.textContent = label;
  goalTracker.hidden = !label || !canUseMobileMovement();
}

function focusPanel(panel) {
  if (panel.hidden) {
    if (canUseMobileMovement() && !gameScreen.hidden) gameCanvas.focus();
    return;
  }
  keys.clear();
  resetMobileInput();
  const first = panel.querySelector('input:not([hidden]), .choice-btn, .pause-continue, .panel-close');
  if (panel === mathPanel && mathForm.hidden) {
    const choice = (readingForm.hidden ? logicChoices : readingChoices).querySelector('button');
    if (choice) choice.focus();
  } else if (first) {
    first.focus();
  }
}

var panelObserver = new MutationObserver((changes) => {
  for (const change of changes) focusPanel(change.target);
});
playPanels.forEach((panel) => panelObserver.observe(panel, { attributes: true, attributeFilter: ['hidden'] }));

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab' || difficultyDialog.open || trailDialog.open || gameScreen.hidden) return;
  const panel = playPanels.find((candidate) => !candidate.hidden);
  if (!panel) return;
  const controls = Array.from(panel.querySelectorAll('button:enabled, input:enabled')).filter((el) => el.getClientRects().length);
  if (!controls.length) return;
  const index = controls.indexOf(document.activeElement);
  if (index === -1 || (event.shiftKey && index === 0) || (!event.shiftKey && index === controls.length - 1)) {
    event.preventDefault();
    controls[event.shiftKey ? controls.length - 1 : 0].focus();
  }
});
