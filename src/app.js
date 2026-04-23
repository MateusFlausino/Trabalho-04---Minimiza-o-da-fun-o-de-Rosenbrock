import {
  DEFAULT_CONFIG,
  KNOWN_OPTIMUM,
  TomassiniGeneticArena,
  evaluateObjective,
} from "./ga-core.js";

// Reune todas as referencias da interface em um unico lugar.
const dom = {
  arenaPanel: document.querySelector(".arena-panel"),
  arenaCanvas: document.querySelector("#arenaCanvas"),
  autoButton: document.querySelector("#autoButton"),
  averageValue: document.querySelector("#averageValue"),
  bestFxValue: document.querySelector("#bestFxValue"),
  bestGlobalSummary: document.querySelector("#bestGlobalSummary"),
  bestXValue: document.querySelector("#bestXValue"),
  bestYValue: document.querySelector("#bestYValue"),
  configBitsInput: document.querySelector("#configBitsInput"),
  configCrossoverRateInput: document.querySelector("#configCrossoverRateInput"),
  configEliteCountInput: document.querySelector("#configEliteCountInput"),
  configElitismToggle: document.querySelector("#configElitismToggle"),
  configGenerationsInput: document.querySelector("#configGenerationsInput"),
  configLowerBoundXInput: document.querySelector("#configLowerBoundXInput"),
  configLowerBoundYInput: document.querySelector("#configLowerBoundYInput"),
  configMutationRateInput: document.querySelector("#configMutationRateInput"),
  configPopulationInput: document.querySelector("#configPopulationInput"),
  configPopulationSlider: document.querySelector("#configPopulationSlider"),
  configPopulationValue: document.querySelector("#configPopulationValue"),
  configSelectionMethodInput: document.querySelector("#configSelectionMethodInput"),
  configTournamentSizeInput: document.querySelector("#configTournamentSizeInput"),
  configUpperBoundXInput: document.querySelector("#configUpperBoundXInput"),
  configUpperBoundYInput: document.querySelector("#configUpperBoundYInput"),
  controlSidebar: document.querySelector(".control-sidebar"),
  defaultConfigForm: document.querySelector("#defaultConfigForm"),
  defaultConfigPanel: document.querySelector("#defaultConfigForm"),
  defaultConfigTab: document.querySelector("#defaultConfigTab"),
  diversityValue: document.querySelector("#diversityValue"),
  elitismToggle: document.querySelector("#elitismToggle"),
  fullscreenButton: document.querySelector("#fullscreenButton"),
  generationValue: document.querySelector("#generationValue"),
  objectiveValue: document.querySelector("#objectiveValue"),
  populationInput: document.querySelector("#populationInput"),
  populationValue: document.querySelector("#populationValue"),
  parameterScrollRail: document.querySelector("#parameterScrollRail"),
  parameterScrollSlider: document.querySelector("#parameterScrollSlider"),
  quickControlsPanel: document.querySelector("#quickControlsPanel"),
  quickControlsTab: document.querySelector("#quickControlsTab"),
  resetButton: document.querySelector("#resetButton"),
  resetDefaultConfigButton: document.querySelector("#resetDefaultConfigButton"),
  selectionMethodInput: document.querySelector("#selectionMethodInput"),
  sidebarToggleButton: document.querySelector("#sidebarToggleButton"),
  speedSlider: document.querySelector("#speedSlider"),
  speedValue: document.querySelector("#speedValue"),
  statsSidebar: document.querySelector(".stats-sidebar"),
  statsToggleButton: document.querySelector("#statsToggleButton"),
  statusBanner: document.querySelector("#statusBanner"),
  stepButton: document.querySelector("#stepButton"),
  studyFunctionValue: document.querySelector("#studyFunctionValue"),
};

const ctx = dom.arenaCanvas.getContext("2d");

const DEFAULT_VIEW = {
  zoom: 1.25,
  rotationYaw: 38,
  rotationPitch: 54,
};

// Estado da simulacao usado pelos controles e pelo renderer.
const state = {
  autoTimer: null,
  speed: Number(dom.speedSlider.value),
  zoom: DEFAULT_VIEW.zoom,
  rotationYaw: DEFAULT_VIEW.rotationYaw,
  rotationPitch: DEFAULT_VIEW.rotationPitch,
  pan: { x: 0, y: 0 },
  drag: {
    active: false,
    mode: "pan",
    pointerId: null,
    lastX: 0,
    lastY: 0,
  },
  arena: new TomassiniGeneticArena(),
};

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function formatDecimal(value, digits = 3) {
  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatPercent(value) {
  return `${Math.round(value * 100)}%`;
}

function mixColor(start, end, ratio) {
  return start.map((channel, index) =>
    Math.round(channel + (end[index] - channel) * ratio),
  );
}

function colorToRgba(color, alpha) {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
}

function surfaceColorAt(intensity) {
  const stops = [
    { offset: 0, color: [20, 44, 102] },
    { offset: 0.26, color: [31, 119, 214] },
    { offset: 0.52, color: [54, 214, 199] },
    { offset: 0.76, color: [157, 229, 87] },
    { offset: 1, color: [250, 204, 21] },
  ];
  const value = clamp(intensity, 0, 1);

  for (let index = 0; index < stops.length - 1; index += 1) {
    const current = stops[index];
    const next = stops[index + 1];

    if (value >= current.offset && value <= next.offset) {
      const ratio = (value - current.offset) / (next.offset - current.offset || 1);
      return mixColor(current.color, next.color, ratio);
    }
  }

  return stops[stops.length - 1].color;
}

function normalizeSelectionMethod(value) {
  return value === "tournament" ? "tournament" : "roulette";
}

function formatStrategyLabel(config) {
  const selectionLabel =
    normalizeSelectionMethod(config.selectionMethod) === "tournament"
      ? "torneio"
      : "roleta";
  const elitismLabel = config.useElitism ? "com elitismo" : "sem elitismo";
  return `${selectionLabel} ${elitismLabel}`;
}

function normalizePopulationSize(value, fallback = state.arena.config.populationSize) {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.max(2, Math.min(200, parsed));
}

function normalizeInteger(value, fallback, minimum, maximum) {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return clamp(parsed, minimum, maximum);
}

function normalizeFloat(value, fallback, minimum = -Infinity, maximum = Infinity) {
  const parsed = Number.parseFloat(value);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return clamp(parsed, minimum, maximum);
}

function normalizeZoomValue(value, fallback = state.zoom) {
  const parsed = Number.parseFloat(value);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return clamp(parsed, 0.7, 2);
}

function normalizeRotationYaw(value, fallback = state.rotationYaw) {
  const parsed = Number.parseFloat(value);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  const wrapped = ((parsed + 180) % 360 + 360) % 360 - 180;
  return wrapped === -180 ? 180 : wrapped;
}

function normalizeRotationPitch(value, fallback = state.rotationPitch) {
  const parsed = Number.parseFloat(value);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return clamp(parsed, 12, 80);
}

function syncInputValue(input, value) {
  if (document.activeElement !== input) {
    input.value = String(value);
  }
}

function syncPopulationUi(populationSize) {
  syncInputValue(dom.populationInput, populationSize);
  syncInputValue(dom.configPopulationInput, populationSize);
  syncInputValue(dom.configPopulationSlider, populationSize);
  dom.populationValue.textContent = String(populationSize);
  dom.configPopulationValue.textContent = String(populationSize);
}

function syncEvolutionUi(config) {
  const selectionMethod = normalizeSelectionMethod(config.selectionMethod);

  if (document.activeElement !== dom.selectionMethodInput) {
    dom.selectionMethodInput.value = selectionMethod;
  }

  if (document.activeElement !== dom.configSelectionMethodInput) {
    dom.configSelectionMethodInput.value = selectionMethod;
  }

  if (document.activeElement !== dom.elitismToggle) {
    dom.elitismToggle.checked = Boolean(config.useElitism);
  }

  if (document.activeElement !== dom.configElitismToggle) {
    dom.configElitismToggle.checked = Boolean(config.useElitism);
  }

  syncConfigControlAvailability(config);
}

function syncDefaultConfigUi(config) {
  syncInputValue(dom.configBitsInput, config.bitsPerVariable);
  syncInputValue(dom.configLowerBoundXInput, config.lowerBoundX);
  syncInputValue(dom.configUpperBoundXInput, config.upperBoundX);
  syncInputValue(dom.configLowerBoundYInput, config.lowerBoundY);
  syncInputValue(dom.configUpperBoundYInput, config.upperBoundY);
  syncInputValue(dom.configCrossoverRateInput, config.crossoverRate);
  syncInputValue(dom.configMutationRateInput, config.mutationRate);
  syncInputValue(dom.configGenerationsInput, config.maxGenerations);
  syncInputValue(dom.configEliteCountInput, config.eliteCount);
  syncInputValue(dom.configTournamentSizeInput, config.tournamentSize);
}

function syncConfigControlAvailability(config) {
  dom.configEliteCountInput.disabled = !config.useElitism;
  dom.configTournamentSizeInput.disabled =
    normalizeSelectionMethod(config.selectionMethod) !== "tournament";
}

function getActiveControlPanel() {
  return dom.quickControlsPanel.classList.contains("is-active")
    ? dom.quickControlsPanel
    : dom.defaultConfigPanel;
}

function syncParameterScrollSlider() {
  const activePanel = getActiveControlPanel();

  if (!activePanel) {
    return;
  }

  const maxScroll = Math.max(0, activePanel.scrollHeight - activePanel.clientHeight);
  const sliderMax = Math.max(1, maxScroll);

  dom.parameterScrollSlider.max = String(sliderMax);
  dom.parameterScrollSlider.value = String(
    clamp(activePanel.scrollTop, 0, sliderMax),
  );
  dom.parameterScrollSlider.disabled = maxScroll === 0;
  dom.parameterScrollRail.classList.toggle("is-disabled", maxScroll === 0);
}

function queueParameterScrollSync() {
  window.requestAnimationFrame(() => {
    syncParameterScrollSlider();
  });
}

function setControlTab(tab) {
  const isQuickTab = tab === "quick";

  dom.quickControlsTab.classList.toggle("is-active", isQuickTab);
  dom.quickControlsTab.setAttribute("aria-selected", isQuickTab ? "true" : "false");
  dom.quickControlsPanel.classList.toggle("is-active", isQuickTab);
  dom.quickControlsPanel.hidden = !isQuickTab;

  dom.defaultConfigTab.classList.toggle("is-active", !isQuickTab);
  dom.defaultConfigTab.setAttribute("aria-selected", !isQuickTab ? "true" : "false");
  dom.defaultConfigPanel.classList.toggle("is-active", !isQuickTab);
  dom.defaultConfigPanel.hidden = isQuickTab;

  queueParameterScrollSync();
}

function readDefaultConfigFromControls() {
  const currentConfig = state.arena.config;
  const populationSize = normalizePopulationSize(
    dom.configPopulationInput.value,
    currentConfig.populationSize,
  );
  const useElitism = dom.configElitismToggle.checked;
  const selectionMethod = normalizeSelectionMethod(dom.configSelectionMethodInput.value);

  return {
    bitsPerVariable: normalizeInteger(
      dom.configBitsInput.value,
      currentConfig.bitsPerVariable,
      2,
      24,
    ),
    lowerBoundX: normalizeFloat(dom.configLowerBoundXInput.value, currentConfig.lowerBoundX),
    upperBoundX: normalizeFloat(dom.configUpperBoundXInput.value, currentConfig.upperBoundX),
    lowerBoundY: normalizeFloat(dom.configLowerBoundYInput.value, currentConfig.lowerBoundY),
    upperBoundY: normalizeFloat(dom.configUpperBoundYInput.value, currentConfig.upperBoundY),
    populationSize,
    crossoverRate: normalizeFloat(
      dom.configCrossoverRateInput.value,
      currentConfig.crossoverRate,
      0,
      1,
    ),
    mutationRate: normalizeFloat(
      dom.configMutationRateInput.value,
      currentConfig.mutationRate,
      0,
      1,
    ),
    maxGenerations: normalizeInteger(
      dom.configGenerationsInput.value,
      currentConfig.maxGenerations,
      1,
      5000,
    ),
    selectionMethod,
    useElitism,
    eliteCount: normalizeInteger(
      dom.configEliteCountInput.value,
      currentConfig.eliteCount,
      1,
      Math.max(1, populationSize - 1),
    ),
    tournamentSize: normalizeInteger(
      dom.configTournamentSizeInput.value,
      currentConfig.tournamentSize,
      2,
      populationSize,
    ),
  };
}

function syncSidebarState(sidebar, button, isOpen, labels) {
  sidebar.classList.toggle("is-open", isOpen);
  sidebar.classList.toggle("is-collapsed", !isOpen);
  button.textContent = isOpen ? labels.open : labels.closed;
  button.setAttribute("aria-expanded", isOpen ? "true" : "false");
}

function toggleSidebar(sidebar, button, labels) {
  const isOpen = !sidebar.classList.contains("is-open");
  syncSidebarState(sidebar, button, isOpen, labels);
}

function resetView() {
  state.zoom = DEFAULT_VIEW.zoom;
  state.rotationYaw = DEFAULT_VIEW.rotationYaw;
  state.rotationPitch = DEFAULT_VIEW.rotationPitch;
  state.pan.x = 0;
  state.pan.y = 0;

  if (state.arena.lastSnapshot) {
    drawArena(state.arena.lastSnapshot);
  }
}

function isArenaFullscreen() {
  return document.fullscreenElement === dom.arenaPanel;
}

function syncFullscreenUi() {
  const fullscreen = isArenaFullscreen();
  dom.fullscreenButton.textContent = fullscreen ? "⤡" : "⤢";
  dom.fullscreenButton.title = fullscreen ? "Sair da tela cheia" : "Alternar tela cheia";
  dom.fullscreenButton.setAttribute(
    "aria-label",
    fullscreen ? "Sair da tela cheia" : "Alternar tela cheia",
  );
  dom.fullscreenButton.setAttribute("aria-pressed", fullscreen ? "true" : "false");
}

async function toggleFullscreen() {
  if (!document.fullscreenEnabled) {
    return;
  }

  if (isArenaFullscreen()) {
    await document.exitFullscreen();
    return;
  }

  await dom.arenaPanel.requestFullscreen();
}

function syncArenaConfigFromControls() {
  state.arena.config.populationSize = normalizePopulationSize(
    dom.populationInput.value,
    state.arena.config.populationSize,
  );
  state.arena.config.selectionMethod = normalizeSelectionMethod(
    dom.selectionMethodInput.value,
  );
  state.arena.config.useElitism = dom.elitismToggle.checked;
}

function applyDefaultConfigFromControls() {
  state.arena.config = {
    ...state.arena.config,
    ...readDefaultConfigFromControls(),
  };
}

function restoreHardcodedDefaultConfig() {
  state.arena.config = { ...DEFAULT_CONFIG };
}

// Ajusta o canvas para o tamanho visivel sem perder nitidez em telas HiDPI.
function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const bounds = dom.arenaCanvas.getBoundingClientRect();
  dom.arenaCanvas.width = Math.floor(bounds.width * dpr);
  dom.arenaCanvas.height = Math.floor(bounds.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Atualiza os indicadores de texto com o snapshot mais recente da arena.
function updateHud(snapshot) {
  dom.generationValue.textContent = String(snapshot.generation);
  dom.bestXValue.textContent = formatDecimal(snapshot.best.x, 4);
  dom.bestYValue.textContent = formatDecimal(snapshot.best.y, 4);
  dom.bestFxValue.textContent = formatDecimal(snapshot.best.fitness, 6);
  dom.bestGlobalSummary.textContent =
    `f = ${formatDecimal(snapshot.bestEver.fitness, 6)} | ` +
    `x = ${formatDecimal(snapshot.bestEver.x, 4)} | ` +
    `y = ${formatDecimal(snapshot.bestEver.y, 4)}`;
  dom.averageValue.textContent = formatDecimal(snapshot.averageFitness, 6);
  dom.diversityValue.textContent = formatPercent(snapshot.diversity);
  dom.objectiveValue.textContent = `Objetivo: minimizar ${snapshot.objectiveLabel}`;
  dom.statusBanner.textContent =
    `Melhor global: x = ${formatDecimal(snapshot.bestEver.x, 4)}, ` +
    `y = ${formatDecimal(snapshot.bestEver.y, 4)}, ` +
    `f = ${formatDecimal(snapshot.bestEver.fitness, 6)}. ` +
    `Estrategia atual: ${formatStrategyLabel(snapshot.config)}.`;
  dom.studyFunctionValue.textContent = `f(x, y) = ${snapshot.objectiveLabel}`;
  syncPopulationUi(snapshot.config.populationSize);
  syncEvolutionUi(snapshot.config);
  syncDefaultConfigUi(snapshot.config);
  queueParameterScrollSync();
}

function buildSurface(snapshot) {
  const columns = 28;
  const rows = 22;
  const grid = [];
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
    const y =
      snapshot.config.lowerBoundY +
      (rowIndex / (rows - 1)) * (snapshot.config.upperBoundY - snapshot.config.lowerBoundY);
    const row = [];

    for (let columnIndex = 0; columnIndex < columns; columnIndex += 1) {
      const x =
        snapshot.config.lowerBoundX +
        (columnIndex / (columns - 1)) *
          (snapshot.config.upperBoundX - snapshot.config.lowerBoundX);
      const z = evaluateObjective(x, y);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
      row.push({ x, y, z });
    }

    grid.push(row);
  }

  for (const entry of snapshot.evaluated) {
    minZ = Math.min(minZ, entry.fitness);
    maxZ = Math.max(maxZ, entry.fitness);
  }

  minZ = Math.min(minZ, KNOWN_OPTIMUM.value);
  maxZ = Math.max(maxZ, KNOWN_OPTIMUM.value);

  return { grid, columns, rows, minZ, maxZ };
}

function createProjector(snapshot, width, height, padding, minZ, maxZ) {
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const zoom = state.zoom;
  const yaw = (state.rotationYaw * Math.PI) / 180;
  const pitch = (state.rotationPitch * Math.PI) / 180;
  const centerX = padding.left + chartWidth * 0.52 + state.pan.x;
  const centerY = padding.top + chartHeight * 0.64 + state.pan.y;
  const horizontalScale = Math.min(chartWidth, chartHeight) * 0.42 * zoom;
  const verticalScale = Math.min(chartWidth, chartHeight) * (0.56 + (zoom - 1) * 0.12);
  const xRange = snapshot.config.upperBoundX - snapshot.config.lowerBoundX || 1;
  const yRange = snapshot.config.upperBoundY - snapshot.config.lowerBoundY || 1;
  const zRange = maxZ - minZ || 1;

  return (x, y, z) => {
    const nx = ((x - snapshot.config.lowerBoundX) / xRange - 0.5) * 2;
    const ny = ((y - snapshot.config.lowerBoundY) / yRange - 0.5) * 2;
    const nz = ((z - minZ) / zRange - 0.5) * 2;
    const px = nx * horizontalScale;
    const py = ny * horizontalScale * 0.82;
    const pz = nz * verticalScale;
    const yawX = px * Math.cos(yaw) - py * Math.sin(yaw);
    const yawY = px * Math.sin(yaw) + py * Math.cos(yaw);
    const pitchY = yawY * Math.cos(pitch) - pz * Math.sin(pitch);
    const pitchDepth = yawY * Math.sin(pitch) + pz * Math.cos(pitch);

    return {
      x: centerX + yawX,
      y: centerY + pitchY,
      depth: pitchDepth,
    };
  };
}

function tracePolygon(points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) {
    ctx.lineTo(points[index].x, points[index].y);
  }
  ctx.closePath();
}

function drawAxis(projectPoint, from, to, label, color) {
  const start = projectPoint(from.x, from.y, from.z);
  const end = projectPoint(to.x, to.y, to.z);

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(end.x, end.y, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 12px "Bahnschrift"';
  ctx.fillText(label, end.x + 8, end.y - 6);
}

// Desenha a superficie 3D da funcao, a populacao atual e o melhor individuo.
function drawArena(snapshot) {
  resizeCanvas();

  const width = dom.arenaCanvas.clientWidth;
  const height = dom.arenaCanvas.clientHeight;
  const padding = { top: 50, right: 42, bottom: 70, left: 44 };
  const { grid, columns, rows, minZ, maxZ } = buildSurface(snapshot);
  const projectPoint = createProjector(snapshot, width, height, padding, minZ, maxZ);
  const zRange = maxZ - minZ || 1;

  ctx.clearRect(0, 0, width, height);

  const background = ctx.createLinearGradient(0, 0, 0, height);
  background.addColorStop(0, "rgba(8, 43, 66, 0.98)");
  background.addColorStop(1, "rgba(4, 24, 39, 1)");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  const aura = ctx.createRadialGradient(
    width * 0.7,
    height * 0.18,
    30,
    width * 0.7,
    height * 0.18,
    260,
  );
  aura.addColorStop(0, "rgba(94, 206, 255, 0.22)");
  aura.addColorStop(1, "rgba(27, 152, 224, 0)");
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, width, height);

  const cells = [];

  for (let rowIndex = 0; rowIndex < rows - 1; rowIndex += 1) {
    for (let columnIndex = 0; columnIndex < columns - 1; columnIndex += 1) {
      const a = grid[rowIndex][columnIndex];
      const b = grid[rowIndex][columnIndex + 1];
      const c = grid[rowIndex + 1][columnIndex + 1];
      const d = grid[rowIndex + 1][columnIndex];
      const points = [
        projectPoint(a.x, a.y, a.z),
        projectPoint(b.x, b.y, b.z),
        projectPoint(c.x, c.y, c.z),
        projectPoint(d.x, d.y, d.z),
      ];

      cells.push({
        points,
        averageZ: (a.z + b.z + c.z + d.z) / 4,
        depth: points.reduce((sum, point) => sum + point.depth, 0) / points.length,
      });
    }
  }

  cells.sort((left, right) => left.depth - right.depth);

  for (const cell of cells) {
    const intensity = (cell.averageZ - minZ) / zRange;
    const surfaceColor = surfaceColorAt(intensity);
    const edgeColor = surfaceColorAt(Math.max(0, intensity - 0.08));
    tracePolygon(cell.points);
    ctx.fillStyle = colorToRgba(surfaceColor, 0.76);
    ctx.fill();
    ctx.strokeStyle = colorToRgba(edgeColor, 0.22);
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(154, 207, 230, 0.24)";
  ctx.lineWidth = 1;

  for (let rowIndex = 0; rowIndex < rows; rowIndex += 3) {
    ctx.beginPath();
    grid[rowIndex].forEach((point, columnIndex) => {
      const projected = projectPoint(point.x, point.y, point.z);
      if (columnIndex === 0) {
        ctx.moveTo(projected.x, projected.y);
      } else {
        ctx.lineTo(projected.x, projected.y);
      }
    });
    ctx.stroke();
  }

  for (let columnIndex = 0; columnIndex < columns; columnIndex += 3) {
    ctx.beginPath();
    for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
      const point = grid[rowIndex][columnIndex];
      const projected = projectPoint(point.x, point.y, point.z);
      if (rowIndex === 0) {
        ctx.moveTo(projected.x, projected.y);
      } else {
        ctx.lineTo(projected.x, projected.y);
      }
    }
    ctx.stroke();
  }

  drawAxis(
    projectPoint,
    { x: snapshot.config.lowerBoundX, y: snapshot.config.lowerBoundY, z: minZ },
    { x: snapshot.config.upperBoundX, y: snapshot.config.lowerBoundY, z: minZ },
    "x",
    "#d6eef8",
  );
  drawAxis(
    projectPoint,
    { x: snapshot.config.lowerBoundX, y: snapshot.config.lowerBoundY, z: minZ },
    { x: snapshot.config.lowerBoundX, y: snapshot.config.upperBoundY, z: minZ },
    "y",
    "#91e0f2",
  );
  drawAxis(
    projectPoint,
    { x: snapshot.config.lowerBoundX, y: snapshot.config.lowerBoundY, z: minZ },
    { x: snapshot.config.lowerBoundX, y: snapshot.config.lowerBoundY, z: maxZ },
    "f(x, y)",
    "#f6fbfd",
  );

  const population = [...snapshot.evaluated].sort(
    (left, right) => left.x + left.y - (right.x + right.y),
  );

  population.forEach((entry) => {
    const projected = projectPoint(entry.x, entry.y, entry.fitness);
    ctx.beginPath();
    ctx.fillStyle = "rgba(36, 123, 160, 0.84)";
    ctx.arc(projected.x, projected.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  });

  const optimumPoint = projectPoint(
    KNOWN_OPTIMUM.x,
    KNOWN_OPTIMUM.y,
    KNOWN_OPTIMUM.value,
  );
  ctx.strokeStyle = "rgba(27, 152, 224, 0.95)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(optimumPoint.x, optimumPoint.y, 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(239, 247, 250, 0.96)";
  ctx.font = '700 12px "Bahnschrift"';
  ctx.fillText("minimo global", optimumPoint.x + 12, optimumPoint.y - 10);

  const champion = projectPoint(snapshot.best.x, snapshot.best.y, snapshot.best.fitness);
  ctx.strokeStyle = "rgba(13, 95, 142, 0.28)";
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.arc(champion.x, champion.y, 18, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.fillStyle = "#0d5f8e";
  ctx.arc(champion.x, champion.y, 8.5, 0, Math.PI * 2);
  ctx.fill();
}

function render(snapshot) {
  updateHud(snapshot);
  drawArena(snapshot);
}

function runStep() {
  const snapshot = state.arena.step();
  render(snapshot);
}

// Interrompe o loop automatico e devolve o controle manual para a interface.
function stopAutoPlay() {
  if (state.autoTimer) {
    window.clearInterval(state.autoTimer);
    state.autoTimer = null;
    dom.autoButton.textContent = "Executar";
    dom.autoButton.title = "Executar simulacao";
  }
}

function resetArena() {
  stopAutoPlay();
  const snapshot = state.arena.reset();
  render(snapshot);
}

function resetArenaFromControls() {
  syncArenaConfigFromControls();
  resetArena();
}

function resetArenaFromDefaultConfigControls() {
  applyDefaultConfigFromControls();
  resetArena();
}

function resetArenaToHardcodedDefaults() {
  restoreHardcodedDefaultConfig();
  resetArena();
}

function applyPopulationSize(rawValue) {
  const populationSize = normalizePopulationSize(rawValue);
  dom.populationInput.value = String(populationSize);
  resetArenaFromControls();
}

// Reinicia o loop automatico sempre com a velocidade atual do slider.
function startAutoPlay() {
  stopAutoPlay();
  const delay = Math.max(70, Math.round(1000 / state.speed));
  state.autoTimer = window.setInterval(runStep, delay);
  dom.autoButton.textContent = "Pausar";
  dom.autoButton.title = "Pausar simulacao";
}

dom.stepButton.addEventListener("click", runStep);

dom.autoButton.addEventListener("click", () => {
  if (state.autoTimer) {
    stopAutoPlay();
  } else {
    startAutoPlay();
  }
});

dom.resetButton.addEventListener("click", () => {
  resetArenaFromControls();
});

dom.quickControlsTab.addEventListener("click", () => {
  setControlTab("quick");
});

dom.defaultConfigTab.addEventListener("click", () => {
  setControlTab("default");
});

dom.parameterScrollSlider.addEventListener("input", () => {
  const activePanel = getActiveControlPanel();

  if (!activePanel) {
    return;
  }

  activePanel.scrollTop = Number(dom.parameterScrollSlider.value);
});

dom.quickControlsPanel.addEventListener("scroll", () => {
  syncParameterScrollSlider();
});

dom.defaultConfigPanel.addEventListener("scroll", () => {
  syncParameterScrollSlider();
});

dom.defaultConfigForm.addEventListener("submit", (event) => {
  event.preventDefault();
  resetArenaFromDefaultConfigControls();
});

dom.resetDefaultConfigButton.addEventListener("click", () => {
  resetArenaToHardcodedDefaults();
});

dom.fullscreenButton.addEventListener("click", async () => {
  try {
    await toggleFullscreen();
  } catch (error) {
    console.error("Nao foi possivel alternar a tela cheia.", error);
  }
});

dom.speedSlider.addEventListener("input", () => {
  state.speed = Number(dom.speedSlider.value);
  dom.speedValue.textContent = `${state.speed}x`;
  if (state.autoTimer) {
    startAutoPlay();
  }
});

dom.populationInput.addEventListener("input", () => {
  syncPopulationUi(dom.populationInput.value);
});

dom.populationInput.addEventListener("change", () => {
  applyPopulationSize(dom.populationInput.value);
});

dom.configPopulationInput.addEventListener("input", () => {
  syncPopulationUi(
    normalizePopulationSize(
      dom.configPopulationInput.value,
      state.arena.config.populationSize,
    ),
  );
});

dom.configPopulationSlider.addEventListener("input", () => {
  syncPopulationUi(dom.configPopulationSlider.value);
});

dom.selectionMethodInput.addEventListener("change", () => {
  resetArenaFromControls();
});

dom.elitismToggle.addEventListener("change", () => {
  resetArenaFromControls();
});

dom.configSelectionMethodInput.addEventListener("change", () => {
  syncConfigControlAvailability({
    selectionMethod: dom.configSelectionMethodInput.value,
    useElitism: dom.configElitismToggle.checked,
  });
});

dom.configElitismToggle.addEventListener("change", () => {
  syncConfigControlAvailability({
    selectionMethod: dom.configSelectionMethodInput.value,
    useElitism: dom.configElitismToggle.checked,
  });
});

dom.arenaCanvas.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    const step = event.deltaY < 0 ? 0.08 : -0.08;
    state.zoom = normalizeZoomValue(state.zoom + step, state.zoom);
    if (state.arena.lastSnapshot) {
      drawArena(state.arena.lastSnapshot);
    }
  },
  { passive: false },
);

dom.arenaCanvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

dom.arenaCanvas.addEventListener("dblclick", () => {
  resetView();
});

dom.sidebarToggleButton.addEventListener("click", () => {
  toggleSidebar(dom.controlSidebar, dom.sidebarToggleButton, {
    open: "‹",
    closed: "›",
  });
});

dom.statsToggleButton.addEventListener("click", () => {
  toggleSidebar(dom.statsSidebar, dom.statsToggleButton, {
    open: "›",
    closed: "‹",
  });
});

dom.arenaCanvas.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" && ![0, 2].includes(event.button)) {
    return;
  }

  state.drag.active = true;
  state.drag.mode =
    event.pointerType === "mouse"
      ? event.button === 2
        ? "rotate"
        : "pan"
      : "rotate";
  state.drag.pointerId = event.pointerId;
  state.drag.lastX = event.clientX;
  state.drag.lastY = event.clientY;
  dom.arenaCanvas.classList.add(
    state.drag.mode === "rotate" ? "is-rotating" : "is-panning",
  );
  dom.arenaCanvas.setPointerCapture(event.pointerId);
});

dom.arenaCanvas.addEventListener("pointermove", (event) => {
  if (!state.drag.active || state.drag.pointerId !== event.pointerId) {
    return;
  }

  const deltaX = event.clientX - state.drag.lastX;
  const deltaY = event.clientY - state.drag.lastY;
  state.drag.lastX = event.clientX;
  state.drag.lastY = event.clientY;

  if (state.drag.mode === "rotate") {
    state.rotationYaw = normalizeRotationYaw(state.rotationYaw + deltaX * 0.45);
    state.rotationPitch = normalizeRotationPitch(state.rotationPitch - deltaY * 0.25);
  } else {
    state.pan.x += deltaX;
    state.pan.y += deltaY;
  }

  if (state.arena.lastSnapshot) {
    drawArena(state.arena.lastSnapshot);
  }
});

function stopPan(pointerId) {
  if (!state.drag.active || state.drag.pointerId !== pointerId) {
    return;
  }

  state.drag.active = false;
  state.drag.mode = "pan";
  state.drag.pointerId = null;
  dom.arenaCanvas.classList.remove("is-panning");
  dom.arenaCanvas.classList.remove("is-rotating");

  if (dom.arenaCanvas.hasPointerCapture(pointerId)) {
    dom.arenaCanvas.releasePointerCapture(pointerId);
  }
}

dom.arenaCanvas.addEventListener("pointerup", (event) => {
  stopPan(event.pointerId);
});

dom.arenaCanvas.addEventListener("pointercancel", (event) => {
  stopPan(event.pointerId);
});

window.addEventListener("resize", () => {
  queueParameterScrollSync();
  if (state.arena.lastSnapshot) {
    drawArena(state.arena.lastSnapshot);
  }
});

document.addEventListener("fullscreenchange", () => {
  syncFullscreenUi();
  queueParameterScrollSync();
  if (state.arena.lastSnapshot) {
    drawArena(state.arena.lastSnapshot);
  }
});

dom.speedValue.textContent = `${state.speed}x`;
syncPopulationUi(state.arena.config.populationSize);
syncEvolutionUi(state.arena.config);
syncDefaultConfigUi(state.arena.config);
syncFullscreenUi();
setControlTab("quick");
syncParameterScrollSlider();
syncSidebarState(dom.controlSidebar, dom.sidebarToggleButton, true, {
  open: "‹",
  closed: "›",
});
syncSidebarState(dom.statsSidebar, dom.statsToggleButton, true, {
  open: "›",
  closed: "‹",
});
render(state.arena.lastSnapshot);
