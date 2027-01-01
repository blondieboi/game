function getSaveData() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || { characters: {} }; }
  catch { return { characters: {} }; }
}

function writeSaveData(data) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
}

function cloneLearningProgress(progress) {
  const source = progress || DEFAULT_LEARNING_PROGRESS;
  const result = {};
  for (const skill of Object.keys(DEFAULT_LEARNING_PROGRESS)) {
    const saved = source[skill] || {};
    const maxLevel = skill === 'math' ? 5 : 4;
    result[skill] = {
      level: Math.max(1, Math.min(maxLevel, Math.trunc(Number(saved.level)) || 1)),
      fixed: saved.fixed === true,
      recent: Array.isArray(saved.recent) ? saved.recent.slice(-5).map(Boolean) : [],
      answered: Array.isArray(saved.answered) ? saved.answered.map(String) : [],
    };
  }
  return result;
}

function setLearningProgress(progress) {
  Object.assign(learningProgress, cloneLearningProgress(progress));
}

function saveGame() {
  if (!currentCharacter) return;
  try {
    const data = getSaveData();
    data.lastPlayed = currentCharacter;
    data.characters[currentCharacter] = {
      goal: rewardGoal,
      stamps: [...expeditionStamps],
      state: { ...characterState },
      emeralds: resources.emeralds,
      diamonds: resources.diamonds,
      rubies: resources.rubies,
      ownedBrainrots: [...ownedBrainrots],
      ownedPixelPets: [...ownedPixelPets],
      activePixelPet,
      learningProgress: cloneLearningProgress(learningProgress),
    };
    writeSaveData(data);
  } catch (e) {}
}

function loadGame() {
  const data = getSaveData();
  rewardGoal = null;
  expeditionStamps.clear();
  resources.emeralds = 0;
  resources.diamonds = 0;
  resources.rubies = 0;
  ownedBrainrots.clear();
  ownedPixelPets.clear();
  activePixelPet = null;
  setLearningProgress(DEFAULT_LEARNING_PROGRESS);
  return data;
}
