const itemsContainer = document.getElementById("itemsContainer");
const wheel = document.getElementById("wheel");
const resultValue = document.getElementById("resultValue");
const addItemButton = document.getElementById("addItemButton");
const startButton = document.getElementById("startButton");
const stopButton = document.getElementById("stopButton");
const settingsToggle = document.getElementById("settingsToggle");
const settingsPanel = document.getElementById("settingsPanel");

const state = {
  entries: [],
  rotation: 0,
  isSpinning: false,
  spinFrame: null,
  lastFrameTime: 0,
  spinSpeed: 240,
  stopping: false,
  stopFriction: 0.988,
  stopThreshold: 10,
};

function createColor() {
  const hue = Math.floor(Math.random() * 360);
  const saturation = 72 + Math.floor(Math.random() * 18);
  const lightness = 42 + Math.floor(Math.random() * 12);
  return `hsl(${hue} ${saturation}% ${lightness}%)`;
}

function createEntry(value = "") {
  return {
    id: crypto.randomUUID(),
    value,
    color: createColor(),
  };
}

function ensureMinimumItems() {
  if (state.entries.length === 0) {
    state.entries.push(createEntry(""));
    state.entries.push(createEntry(""));
  }
}

function getCleanEntries() {
  return state.entries.filter((entry) => entry.value.trim() !== "");
}

function setResult(text) {
  resultValue.textContent = text || "-";
}

function updateActionButtons(hasUsableEntries) {
  startButton.disabled = state.isSpinning || !hasUsableEntries;
  stopButton.disabled = !state.isSpinning;
}

function setSettingsOpen(isOpen) {
  settingsPanel.classList.toggle("is-open", isOpen);
  settingsToggle.setAttribute("aria-expanded", String(isOpen));
}

function renderItems() {
  itemsContainer.innerHTML = "";

  state.entries.forEach((entry, index) => {
    const row = document.createElement("div");
    row.className = "item-row";

    const swatch = document.createElement("div");
    swatch.className = "item-swatch";
    swatch.style.background = entry.color;

    const input = document.createElement("input");
    input.className = "item-input";
    input.type = "text";
    input.placeholder = `候補 ${index + 1}`;
    input.value = entry.value;
    input.addEventListener("input", (event) => {
      entry.value = event.target.value;
      renderWheel();
    });

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "remove-button";
    removeButton.textContent = "削除";
    removeButton.disabled = state.entries.length <= 2;
    removeButton.addEventListener("click", () => {
      state.entries = state.entries.filter((item) => item.id !== entry.id);
      ensureMinimumItems();
      renderAll();
    });

    row.append(swatch, input, removeButton);
    itemsContainer.append(row);
  });
}

function buildWheelGradient(entries) {
  if (entries.length === 0) {
    return "conic-gradient(#20263f 0deg 360deg)";
  }

  const step = 360 / entries.length;
  const slices = entries.map((entry, index) => {
    const start = index * step;
    const end = start + step;
    return `${entry.color} ${start}deg ${end}deg`;
  });

  return `conic-gradient(${slices.join(", ")})`;
}

function renderWheel() {
  const entries = getCleanEntries();
  wheel.innerHTML = "";

  if (entries.length === 0) {
    wheel.style.background = "conic-gradient(#20263f 0deg 360deg)";
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "候補を入力すると、ここにルーレットが表示されます。";
    wheel.append(empty);
    setResult("-");
    return;
  }

  wheel.style.background = buildWheelGradient(entries);

  const step = 360 / entries.length;
  const labelRadius = Math.max(80, Math.min(wheel.clientWidth * 0.28, 180));
  const midAngle = step / 2;

  entries.forEach((entry, index) => {
    const segment = document.createElement("div");
    segment.className = "wheel-segment";
    segment.style.transform = `rotate(${index * step}deg)`;

    const label = document.createElement("div");
    label.className = "wheel-segment__label";
    label.textContent = entry.value;
    label.style.transform = `translate(-50%, -50%) rotate(${midAngle}deg) translateY(-${labelRadius}px) rotate(${-midAngle}deg)`;

    segment.append(label);
    wheel.append(segment);
  });

  if (!state.isSpinning) {
    const current = findValueAtPointer(entries, state.rotation);
    setResult(current ? current.value : "-");
  }

  updateActionButtons(entries.length > 0);
}

function renderAll() {
  renderItems();
  renderWheel();
}

function normalizeAngle(angle) {
  return ((angle % 360) + 360) % 360;
}

function getCurrentWheelRotation() {
  return state.rotation;
}

function findValueAtPointer(entries, rotation) {
  if (entries.length === 0) {
    return null;
  }

  const step = 360 / entries.length;
  const normalized = normalizeAngle(rotation);
  const pointerAngle = normalizeAngle(360 - normalized);
  const index = Math.floor(pointerAngle / step) % entries.length;
  return entries[index];
}

function applyWheelRotation(rotation) {
  wheel.style.transitionDuration = "0ms";
  wheel.style.transform = `rotate(${rotation}deg)`;
}

function stopSpinLoop() {
  if (state.spinFrame !== null) {
    window.cancelAnimationFrame(state.spinFrame);
    state.spinFrame = null;
  }
  state.lastFrameTime = 0;
}

function tickSpin(timestamp) {
  if (!state.isSpinning) {
    return;
  }

  if (state.lastFrameTime === 0) {
    state.lastFrameTime = timestamp;
  }

  const elapsed = timestamp - state.lastFrameTime;
  state.lastFrameTime = timestamp;
  state.rotation += (state.spinSpeed * elapsed) / 1000;

  if (state.stopping) {
    const normalizedElapsed = elapsed / 16.6667;
    state.spinSpeed *= Math.pow(state.stopFriction, normalizedElapsed);
  }

  applyWheelRotation(state.rotation);

  if (state.stopping && state.spinSpeed <= state.stopThreshold) {
    finishSpin();
    return;
  }

  state.spinFrame = window.requestAnimationFrame(tickSpin);
}

function finishSpin() {
  stopSpinLoop();
  state.isSpinning = false;
  state.stopping = false;

  const entries = getCleanEntries();
  const selected = findValueAtPointer(entries, state.rotation);
  setResult(selected ? selected.value : "-");
  updateActionButtons(entries.length > 0);
}

function startSpin() {
  const entries = getCleanEntries();
  if (entries.length === 0 || state.isSpinning) {
    return;
  }

  state.isSpinning = true;
  state.stopping = false;
  updateActionButtons(true);
  stopSpinLoop();
  state.spinSpeed = 1100 + Math.random() * 500;
  applyWheelRotation(state.rotation);
  state.spinFrame = window.requestAnimationFrame(tickSpin);
  setResult("回転中...");
}

function stopSpin() {
  const entries = getCleanEntries();
  if (entries.length === 0 || !state.isSpinning) {
    return;
  }

  stopButton.disabled = true;
  state.stopping = true;
  setResult("減速中...");
}

function addItem() {
  state.entries.push(createEntry(""));
  renderAll();
  const inputs = itemsContainer.querySelectorAll(".item-input");
  const lastInput = inputs[inputs.length - 1];
  lastInput?.focus();
}

addItemButton.addEventListener("click", addItem);
startButton.addEventListener("click", startSpin);
stopButton.addEventListener("click", stopSpin);
settingsToggle.addEventListener("click", () => {
  const isOpen = settingsPanel.classList.contains("is-open");
  setSettingsOpen(!isOpen);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setSettingsOpen(false);
  }
});

ensureMinimumItems();
renderAll();
setSettingsOpen(false);
