"use strict";

/**
 * ACTION MAP 90
 *
 * GitHub Pages無料公開向け方針:
 * - 開発者のAPIキーはコード内に一切入れない
 * - ユーザー自身がAPIキーを入力する
 * - APIキーは sessionStorage または localStorage に保存
 * - ユーザーがいつでもAPIキーを削除できる
 * - 本格公開・販売する場合はCloudflare Workers等のバックエンド経由へ移行推奨
 */

const STORAGE_KEY_DATA = "mandala_data";

const STORAGE_KEY_PROVIDER = "mandala_provider";
const STORAGE_KEY_MODEL = "mandala_model";
const STORAGE_KEY_API_KEY = "mandala_api_key";
const STORAGE_KEY_API_STORAGE_MODE = "mandala_api_storage_mode";

const BLOCK_COUNT = 9;
const CELL_COUNT = 9;
const CENTER_BLOCK_INDEX = 4;
const CENTER_CELL_INDEX = 4;

const GOAL_CELL_INDICES = [0, 1, 2, 3, 5, 6, 7, 8];
const OUTER_BLOCK_INDICES = [0, 1, 2, 3, 5, 6, 7, 8];
const ACTION_CELL_INDICES = [0, 1, 2, 3, 5, 6, 7, 8];

const defaultModels = {
  openai: "gpt-5.5",
  gemini: "gemini-3.5-flash"
};

const elements = {
  mandalaChart: document.getElementById("mandalaChart"),

  expandActionsBtn: document.getElementById("expandActionsBtn"),
  generatePlanBtn: document.getElementById("generatePlanBtn"),
  clearDataBtn: document.getElementById("clearDataBtn"),
  saveStatus: document.getElementById("saveStatus"),

  quickDeleteApiKeyBtn: document.getElementById("quickDeleteApiKeyBtn"),

  aiPanel: document.getElementById("aiPanel"),
  closeAiPanelBtn: document.getElementById("closeAiPanelBtn"),
  loadingArea: document.getElementById("loadingArea"),
  loadingText: document.getElementById("loadingText"),
  aiResult: document.getElementById("aiResult"),

  settingsModal: document.getElementById("settingsModal"),
  openSettingsBtn: document.getElementById("openSettingsBtn"),
  closeSettingsBtn: document.getElementById("closeSettingsBtn"),
  saveSettingsBtn: document.getElementById("saveSettingsBtn"),
  deleteApiKeyBtn: document.getElementById("deleteApiKeyBtn"),

  providerSelect: document.getElementById("providerSelect"),
  apiKeyInput: document.getElementById("apiKeyInput"),
  modelInput: document.getElementById("modelInput")
};

let mandalaData = createEmptyData();
let saveTimer = null;

document.addEventListener("DOMContentLoaded", initializeApp);

function initializeApp() {
  mandalaData = loadMandalaData();
  loadSettingsToForm();
  renderMandalaChart();
  syncMiddleGoalsToOuterBlocks();
  bindEvents();
  updateSaveStatus("保存済み");
}

function bindEvents() {
  elements.expandActionsBtn.addEventListener("click", handleExpandActions);
  elements.generatePlanBtn.addEventListener("click", handleGeneratePlan);
  elements.clearDataBtn.addEventListener("click", handleClearData);

  elements.openSettingsBtn.addEventListener("click", openSettingsModal);
  elements.closeSettingsBtn.addEventListener("click", closeSettingsModal);
  elements.saveSettingsBtn.addEventListener("click", saveSettings);
  elements.deleteApiKeyBtn.addEventListener("click", deleteApiKey);
  elements.quickDeleteApiKeyBtn.addEventListener("click", deleteApiKey);

  elements.closeAiPanelBtn.addEventListener("click", () => {
    elements.aiPanel.classList.add("hidden");
  });

  elements.providerSelect.addEventListener("change", () => {
    const provider = elements.providerSelect.value;
    const currentModel = elements.modelInput.value.trim();

    if (!currentModel || Object.values(defaultModels).includes(currentModel)) {
      elements.modelInput.value = defaultModels[provider];
    }
  });

  elements.settingsModal.addEventListener("click", (event) => {
    if (event.target === elements.settingsModal) {
      closeSettingsModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeSettingsModal();
    }
  });
}

/**
 * データ保存
 */
function createEmptyData() {
  const data = {};

  for (let blockIndex = 0; blockIndex < BLOCK_COUNT; blockIndex++) {
    data[blockIndex] = {};

    for (let cellIndex = 0; cellIndex < CELL_COUNT; cellIndex++) {
      data[blockIndex][cellIndex] = "";
    }
  }

  return data;
}

function loadMandalaData() {
  const rawData = localStorage.getItem(STORAGE_KEY_DATA);

  if (!rawData) {
    return createEmptyData();
  }

  try {
    const parsed = JSON.parse(rawData);
    return normalizeMandalaData(parsed);
  } catch (error) {
    console.warn("保存データの読み込みに失敗しました。初期データを使用します。", error);
    return createEmptyData();
  }
}

function normalizeMandalaData(data) {
  const normalized = createEmptyData();

  for (let blockIndex = 0; blockIndex < BLOCK_COUNT; blockIndex++) {
    for (let cellIndex = 0; cellIndex < CELL_COUNT; cellIndex++) {
      const value = data?.[blockIndex]?.[cellIndex];
      normalized[blockIndex][cellIndex] = typeof value === "string" ? value : "";
    }
  }

  return normalized;
}

function saveMandalaData() {
  localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(mandalaData));
  updateSaveStatus("保存済み");
}

function scheduleSave() {
  updateSaveStatus("保存中...");

  if (saveTimer) {
    clearTimeout(saveTimer);
  }

  saveTimer = setTimeout(() => {
    saveMandalaData();
  }, 250);
}

function updateSaveStatus(message) {
  elements.saveStatus.textContent = message;
}

/**
 * マンダラチャート描画
 */
function renderMandalaChart() {
  elements.mandalaChart.innerHTML = "";

  for (let blockIndex = 0; blockIndex < BLOCK_COUNT; blockIndex++) {
    const block = document.createElement("div");
    block.className = "big-block";
    block.dataset.blockIndex = String(blockIndex);
    block.dataset.label = blockIndex === CENTER_BLOCK_INDEX
      ? "Block 4 / Main"
      : `Block ${blockIndex}`;

    if (blockIndex === CENTER_BLOCK_INDEX) {
      block.classList.add("center-block");
    }

    for (let cellIndex = 0; cellIndex < CELL_COUNT; cellIndex++) {
      const textarea = createCellTextarea(blockIndex, cellIndex);
      block.appendChild(textarea);
    }

    elements.mandalaChart.appendChild(block);
  }
}

function createCellTextarea(blockIndex, cellIndex) {
  const textarea = document.createElement("textarea");

  textarea.className = "cell";
  textarea.dataset.blockIndex = String(blockIndex);
  textarea.dataset.cellIndex = String(cellIndex);
  textarea.value = mandalaData[blockIndex][cellIndex];

  textarea.placeholder = getPlaceholder(blockIndex, cellIndex);
  textarea.setAttribute("aria-label", `Block ${blockIndex} Cell ${cellIndex}`);

  if (isMainGoalCell(blockIndex, cellIndex)) {
    textarea.classList.add("main-goal");
  }

  if (isCenterMiddleGoalCell(blockIndex, cellIndex)) {
    textarea.classList.add("middle-goal");
  }

  if (isOuterSyncedCenterCell(blockIndex, cellIndex)) {
    textarea.classList.add("synced-goal");
    textarea.readOnly = true;
    textarea.title = "中央ブロックの中目標と自動同期されます";
  }

  if (isOuterActionCell(blockIndex, cellIndex)) {
    textarea.classList.add("action-cell");
  }

  textarea.addEventListener("input", handleCellInput);
  textarea.addEventListener("blur", saveMandalaData);

  return textarea;
}

function getPlaceholder(blockIndex, cellIndex) {
  if (isMainGoalCell(blockIndex, cellIndex)) {
    return "大目標";
  }

  if (isCenterMiddleGoalCell(blockIndex, cellIndex)) {
    const goalNumber = GOAL_CELL_INDICES.indexOf(cellIndex) + 1;
    return `中目標${goalNumber}`;
  }

  if (isOuterSyncedCenterCell(blockIndex, cellIndex)) {
    return "中目標と同期";
  }

  if (isOuterActionCell(blockIndex, cellIndex)) {
    return "AIがアクション案を展開";
  }

  return "";
}

function isMainGoalCell(blockIndex, cellIndex) {
  return blockIndex === CENTER_BLOCK_INDEX && cellIndex === CENTER_CELL_INDEX;
}

function isCenterMiddleGoalCell(blockIndex, cellIndex) {
  return blockIndex === CENTER_BLOCK_INDEX && GOAL_CELL_INDICES.includes(cellIndex);
}

function isOuterSyncedCenterCell(blockIndex, cellIndex) {
  return blockIndex !== CENTER_BLOCK_INDEX && cellIndex === CENTER_CELL_INDEX;
}

function isOuterActionCell(blockIndex, cellIndex) {
  return blockIndex !== CENTER_BLOCK_INDEX && ACTION_CELL_INDICES.includes(cellIndex);
}

function handleCellInput(event) {
  const textarea = event.target;
  const blockIndex = Number(textarea.dataset.blockIndex);
  const cellIndex = Number(textarea.dataset.cellIndex);

  mandalaData[blockIndex][cellIndex] = textarea.value;

  if (blockIndex === CENTER_BLOCK_INDEX) {
    syncMiddleGoalsToOuterBlocks();
  }

  scheduleSave();
}

function syncMiddleGoalsToOuterBlocks() {
  GOAL_CELL_INDICES.forEach((centerCellIndex, orderIndex) => {
    const outerBlockIndex = OUTER_BLOCK_INDICES[orderIndex];
    const value = mandalaData[CENTER_BLOCK_INDEX][centerCellIndex] || "";

    mandalaData[outerBlockIndex][CENTER_CELL_INDEX] = value;

    const syncedTextarea = document.querySelector(
      `.cell[data-block-index="${outerBlockIndex}"][data-cell-index="${CENTER_CELL_INDEX}"]`
    );

    if (syncedTextarea) {
      syncedTextarea.value = value;
    }
  });
}

function handleClearData() {
  const confirmed = window.confirm(
    "マンダラチャートの入力データをすべて削除します。APIキー設定は削除されません。よろしいですか？"
  );

  if (!confirmed) {
    return;
  }

  mandalaData = createEmptyData();
  localStorage.removeItem(STORAGE_KEY_DATA);
  renderMandalaChart();
  updateSaveStatus("データをクリアしました");

  elements.aiResult.innerHTML = `
    <p class="empty-message">
      データをクリアしました。中央ブロックに大目標と中目標を入力してください。
    </p>
  `;
}

/**
 * APIキー設定
 */
function openSettingsModal() {
  loadSettingsToForm();
  elements.settingsModal.classList.remove("hidden");
  elements.apiKeyInput.focus();
}

function closeSettingsModal() {
  elements.settingsModal.classList.add("hidden");
}

function getStorageMode() {
  return localStorage.getItem(STORAGE_KEY_API_STORAGE_MODE) || "session";
}

function setStorageMode(mode) {
  localStorage.setItem(STORAGE_KEY_API_STORAGE_MODE, mode);
}

function getApiKeyFromStorage() {
  const sessionKey = sessionStorage.getItem(STORAGE_KEY_API_KEY);
  const localKey = localStorage.getItem(STORAGE_KEY_API_KEY);

  return sessionKey || localKey || "";
}

function loadSettingsToForm() {
  const provider = localStorage.getItem(STORAGE_KEY_PROVIDER) || "openai";
  const model = localStorage.getItem(STORAGE_KEY_MODEL) || defaultModels[provider];
  const apiKey = getApiKeyFromStorage();
  const storageMode = getStorageMode();

  elements.providerSelect.value = provider;
  elements.apiKeyInput.value = apiKey;
  elements.modelInput.value = model;

  const storageRadio = document.querySelector(
    `input[name="apiKeyStorage"][value="${storageMode}"]`
  );

  if (storageRadio) {
    storageRadio.checked = true;
  }
}

function saveSettings() {
  const provider = elements.providerSelect.value;
  const apiKey = elements.apiKeyInput.value.trim();
  const model = elements.modelInput.value.trim() || defaultModels[provider];

  const selectedStorage = document.querySelector("input[name='apiKeyStorage']:checked");
  const storageMode = selectedStorage ? selectedStorage.value : "session";

  localStorage.setItem(STORAGE_KEY_PROVIDER, provider);
  localStorage.setItem(STORAGE_KEY_MODEL, model);
  setStorageMode(storageMode);

  // 保存先の切り替え時に古い保存先のAPIキーを消す
  sessionStorage.removeItem(STORAGE_KEY_API_KEY);
  localStorage.removeItem(STORAGE_KEY_API_KEY);

  if (apiKey) {
    if (storageMode === "local") {
      localStorage.setItem(STORAGE_KEY_API_KEY, apiKey);
    } else {
      sessionStorage.setItem(STORAGE_KEY_API_KEY, apiKey);
    }
  }

  closeSettingsModal();

  const message = storageMode === "local"
    ? "API設定を保存しました"
    : "API設定を今回のタブ用に保存しました";

  updateSaveStatus(message);
}

function deleteApiKey() {
  const hasApiKey = Boolean(getApiKeyFromStorage());

  if (!hasApiKey) {
    alert("保存されているAPIキーはありません。");
    return;
  }

  const confirmed = window.confirm(
    "保存されているAPIキーを削除します。マンダラチャートの入力データは残ります。よろしいですか？"
  );

  if (!confirmed) {
    return;
  }

  sessionStorage.removeItem(STORAGE_KEY_API_KEY);
  localStorage.removeItem(STORAGE_KEY_API_KEY);
  elements.apiKeyInput.value = "";

  updateSaveStatus("APIキーを削除しました");
  alert("APIキーを削除しました。");
}

function getApiSettings() {
  const provider = localStorage.getItem(STORAGE_KEY_PROVIDER) || "openai";

  return {
    provider,
    apiKey: getApiKeyFromStorage(),
    model: localStorage.getItem(STORAGE_KEY_MODEL) || defaultModels[provider]
  };
}

function validateApiKey() {
  const { apiKey } = getApiSettings();

  if (!apiKey) {
    alert(
      "AI機能を使うには、ユーザー自身のAPIキーが必要です。\n\nこのGitHub Pages版には、開発者のAPIキーは含まれていません。"
    );
    openSettingsModal();
    return false;
  }

  return true;
}

/**
 * 入力検証
 */
function validateCenterGoals() {
  const mainGoal = mandalaData[CENTER_BLOCK_INDEX][CENTER_CELL_INDEX].trim();
  const middleGoals = getMiddleGoals();

  if (!mainGoal) {
    alert("中央ブロックの中心に、大目標を入力してください。");
    return false;
  }

  const filledMiddleGoals = middleGoals.filter((goal) => goal.title).length;

  if (filledMiddleGoals < 8) {
    const confirmed = window.confirm(
      `中目標が${filledMiddleGoals}個しか入力されていません。8個入力すると精度が上がります。このまま続けますか？`
    );

    if (!confirmed) {
      return false;
    }
  }

  return true;
}

function getMiddleGoals() {
  return GOAL_CELL_INDICES.map((cellIndex, index) => {
    return {
      goalNumber: index + 1,
      centerCellIndex: cellIndex,
      blockIndex: OUTER_BLOCK_INDICES[index],
      title: mandalaData[CENTER_BLOCK_INDEX][cellIndex].trim()
    };
  });
}

/**
 * アクション展開
 */
async function handleExpandActions() {
  if (!validateApiKey()) {
    return;
  }

  syncMiddleGoalsToOuterBlocks();

  if (!validateCenterGoals()) {
    return;
  }

  if (!confirmOverwriteExistingActions()) {
    return;
  }

  const { provider, apiKey, model } = getApiSettings();
  const prompt = buildActionExpansionPrompt();

  setLoadingState({
    isLoading: true,
    mode: "expand"
  });

  try {
    const rawText = await requestAI({
      provider,
      apiKey,
      model,
      prompt
    });

    const actionMap = parseActionExpansionResponse(rawText);

    applyGeneratedActions(actionMap);
    saveMandalaData();

    elements.aiPanel.classList.remove("hidden");
    elements.aiResult.innerHTML = markdownToHtml(`
# アクション展開が完了しました

AIが各中目標に対して、周辺ブロックのアクション欄へ具体アクション案を入力しました。

次のステップ:
- 各アクションを確認してください
- 不自然な表現や自分に合わない内容を修正してください
- 修正後、「30/60/90 days アクションプランを生成」を押してください
    `.trim());
  } catch (error) {
    console.error(error);

    elements.aiPanel.classList.remove("hidden");
    elements.aiResult.innerHTML = `
      <div class="notice">
        <strong>アクション展開に失敗しました。</strong><br>
        ${escapeHtml(error.message || "APIキー、モデル名、通信状態を確認してください。")}
      </div>
    `;
  } finally {
    setLoadingState({
      isLoading: false,
      mode: "expand"
    });
  }
}

function confirmOverwriteExistingActions() {
  const hasExistingActions = OUTER_BLOCK_INDICES.some((blockIndex) => {
    return ACTION_CELL_INDICES.some((cellIndex) => {
      return mandalaData[blockIndex][cellIndex].trim() !== "";
    });
  });

  if (!hasExistingActions) {
    return true;
  }

  return window.confirm(
    "すでに入力済みのアクションがあります。AI生成内容で上書きしますか？"
  );
}

function buildActionExpansionPrompt() {
  const mainGoal = mandalaData[CENTER_BLOCK_INDEX][CENTER_CELL_INDEX].trim();
  const middleGoals = getMiddleGoals();

  const middleGoalText = middleGoals.map((goal) => {
    return `${goal.goalNumber}. ${goal.title || "未入力"}`;
  }).join("\n");

  return `
あなたは優秀な戦略コンサルタントです。
以下の大目標と8つの中目標をもとに、各中目標を達成するための具体アクションを8個ずつ作成してください。

# 大目標
${mainGoal}

# 中目標
${middleGoalText}

# 重要ルール
- 各中目標につき、具体アクションを必ず8個作成してください。
- アクションは短く、マンダラチャートの1マスに入る長さにしてください。
- 抽象的な精神論ではなく、実際に行動できる内容にしてください。
- 日本語で出力してください。
- 出力は説明文なしで、以下のJSON形式のみで返してください。
- Markdownのコードブロックは使わないでください。

# JSON形式
{
  "0": ["アクション1", "アクション2", "アクション3", "アクション4", "アクション5", "アクション6", "アクション7", "アクション8"],
  "1": ["アクション1", "アクション2", "アクション3", "アクション4", "アクション5", "アクション6", "アクション7", "アクション8"],
  "2": ["アクション1", "アクション2", "アクション3", "アクション4", "アクション5", "アクション6", "アクション7", "アクション8"],
  "3": ["アクション1", "アクション2", "アクション3", "アクション4", "アクション5", "アクション6", "アクション7", "アクション8"],
  "5": ["アクション1", "アクション2", "アクション3", "アクション4", "アクション5", "アクション6", "アクション7", "アクション8"],
  "6": ["アクション1", "アクション2", "アクション3", "アクション4", "アクション5", "アクション6", "アクション7", "アクション8"],
  "7": ["アクション1", "アクション2", "アクション3", "アクション4", "アクション5", "アクション6", "アクション7", "アクション8"],
  "8": ["アクション1", "アクション2", "アクション3", "アクション4", "アクション5", "アクション6", "アクション7", "アクション8"]
}
`.trim();
}

function parseActionExpansionResponse(rawText) {
  const cleaned = cleanJsonText(rawText);

  let parsed;

  try {
    parsed = JSON.parse(cleaned);
  } catch (error) {
    console.error("JSON解析に失敗しました。AIレスポンス:", rawText);
    throw new Error("AIの出力をJSONとして解析できませんでした。もう一度アクション展開を実行してください。");
  }

  const actionMap = {};

  OUTER_BLOCK_INDICES.forEach((blockIndex) => {
    const actions = parsed[String(blockIndex)];

    if (!Array.isArray(actions)) {
      actionMap[blockIndex] = createFallbackActions(blockIndex);
      return;
    }

    actionMap[blockIndex] = actions
      .slice(0, 8)
      .map((action) => String(action || "").trim());

    while (actionMap[blockIndex].length < 8) {
      actionMap[blockIndex].push("");
    }
  });

  return actionMap;
}

function cleanJsonText(text) {
  return String(text || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
}

function createFallbackActions(blockIndex) {
  const goal = mandalaData[blockIndex][CENTER_CELL_INDEX] || "中目標";

  return [
    `${goal}の現状を整理する`,
    `${goal}の達成基準を決める`,
    `${goal}の課題を洗い出す`,
    `${goal}の優先順位を決める`,
    `${goal}の実行手順を作る`,
    `${goal}の必要リソースを確認する`,
    `${goal}の進捗を毎週確認する`,
    `${goal}の改善点を記録する`
  ];
}

function applyGeneratedActions(actionMap) {
  OUTER_BLOCK_INDICES.forEach((blockIndex) => {
    const actions = actionMap[blockIndex] || [];

    ACTION_CELL_INDICES.forEach((cellIndex, actionIndex) => {
      const value = actions[actionIndex] || "";
      mandalaData[blockIndex][cellIndex] = value;

      const textarea = document.querySelector(
        `.cell[data-block-index="${blockIndex}"][data-cell-index="${cellIndex}"]`
      );

      if (textarea) {
        textarea.value = value;
        textarea.classList.remove("generated");
        void textarea.offsetWidth;
        textarea.classList.add("generated");
      }
    });
  });
}

/**
 * 30/60/90日計画生成
 */
async function handleGeneratePlan() {
  if (!validateApiKey()) {
    return;
  }

  syncMiddleGoalsToOuterBlocks();

  if (!validateCenterGoals()) {
    return;
  }

  const actionCount = countFilledActions();

  if (actionCount === 0) {
    const confirmed = window.confirm(
      "アクション欄がまだ入力されていません。先に「アクション展開」を実行することをおすすめします。このまま計画生成しますか？"
    );

    if (!confirmed) {
      return;
    }
  }

  saveMandalaData();

  const { provider, apiKey, model } = getApiSettings();
  const prompt = buildPlanPrompt();

  setLoadingState({
    isLoading: true,
    mode: "plan"
  });

  elements.aiPanel.classList.remove("hidden");
  elements.aiResult.innerHTML = "";

  try {
    const markdown = await requestAI({
      provider,
      apiKey,
      model,
      prompt
    });

    elements.aiResult.innerHTML = markdownToHtml(markdown);
  } catch (error) {
    console.error(error);
    elements.aiResult.innerHTML = `
      <div class="notice">
        <strong>アクションプラン生成に失敗しました。</strong><br>
        ${escapeHtml(error.message || "APIキー、モデル名、通信状態を確認してください。")}
      </div>
    `;
  } finally {
    setLoadingState({
      isLoading: false,
      mode: "plan"
    });
  }
}

function countFilledActions() {
  let count = 0;

  OUTER_BLOCK_INDICES.forEach((blockIndex) => {
    ACTION_CELL_INDICES.forEach((cellIndex) => {
      if (mandalaData[blockIndex][cellIndex].trim()) {
        count += 1;
      }
    });
  });

  return count;
}

function buildPlanPrompt() {
  const mainGoal = mandalaData[CENTER_BLOCK_INDEX][CENTER_CELL_INDEX].trim();
  const middleGoals = getMiddleGoals();

  const chartText = middleGoals.map((goal) => {
    const actionsText = getOuterBlockActions(goal.blockIndex)
      .map((action, actionIndex) => {
        return `    ${actionIndex + 1}. ${action || "未入力"}`;
      })
      .join("\n");

    return [
      `中目標${goal.goalNumber}: ${goal.title || "未入力"}`,
      `対応ブロック: Block ${goal.blockIndex}`,
      `具体アクション:`,
      actionsText
    ].join("\n");
  }).join("\n\n");

  return `
あなたは優秀な戦略コンサルタント兼プロジェクトマネージャーです。
以下のマンダラチャートを分析し、実行可能な「30/60/90 days アクションプラン」を日本語で作成してください。

# 大目標
${mainGoal || "未入力"}

# マンダラチャート内容
${chartText}

# 出力条件
- Markdown形式で出力してください。
- 冒頭に「戦略サマリー」を書いてください。
- 次に「最重要KPI」を3〜5個に整理してください。
- 「30 days」「60 days」「90 days」の3段階で計画を作成してください。
- 各期間について、以下を含めてください。
  - 目的
  - 優先アクション
  - 具体タスク
  - 成果物
  - KPI
  - リスクと対策
- 最後に「今週すぐやること」を5個提示してください。
- 抽象論ではなく、今日から動ける実務的な計画にしてください。
`.trim();
}

function getOuterBlockActions(blockIndex) {
  return ACTION_CELL_INDICES.map((cellIndex) => {
    return mandalaData[blockIndex][cellIndex].trim();
  });
}

/**
 * AI API呼び出し
 *
 * 注意:
 * GitHub Pages版では、ユーザー自身のAPIキーをブラウザから直接AI APIへ送信します。
 * 開発者のAPIキーは一切使用しません。
 * 本格公開・販売する場合は、Cloudflare Workers等のバックエンド経由に移行してください。
 */
async function requestAI({ provider, apiKey, model, prompt }) {
  if (provider === "openai") {
    return requestOpenAI({
      apiKey,
      model,
      prompt
    });
  }

  if (provider === "gemini") {
    return requestGemini({
      apiKey,
      model,
      prompt
    });
  }

  throw new Error("未対応のAIプロバイダーです。");
}

async function requestOpenAI({ apiKey, model, prompt }) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      input: prompt
    })
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data?.error?.message ||
      `OpenAI APIエラー: HTTP ${response.status}`;
    throw new Error(message);
  }

  return extractOpenAIText(data);
}

function extractOpenAIText(data) {
  if (typeof data?.output_text === "string") {
    return data.output_text;
  }

  const output = data?.output;

  if (Array.isArray(output)) {
    const texts = [];

    output.forEach((item) => {
      if (Array.isArray(item.content)) {
        item.content.forEach((content) => {
          if (typeof content.text === "string") {
            texts.push(content.text);
          }
        });
      }
    });

    if (texts.length > 0) {
      return texts.join("\n");
    }
  }

  throw new Error("OpenAIのレスポンスからテキストを取得できませんでした。");
}

async function requestGemini({ apiKey, model, prompt }) {
  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: prompt
            }
          ]
        }
      ]
    })
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data?.error?.message ||
      `Gemini APIエラー: HTTP ${response.status}`;
    throw new Error(message);
  }

  return extractGeminiText(data);
}

function extractGeminiText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;

  if (Array.isArray(parts)) {
    const texts = parts
      .map((part) => part.text)
      .filter((text) => typeof text === "string");

    if (texts.length > 0) {
      return texts.join("\n");
    }
  }

  throw new Error("Geminiのレスポンスからテキストを取得できませんでした。");
}

/**
 * ローディング状態
 */
function setLoadingState({ isLoading, mode }) {
  elements.expandActionsBtn.disabled = isLoading;
  elements.generatePlanBtn.disabled = isLoading;

  elements.loadingArea.classList.toggle("hidden", !isLoading);

  if (isLoading && mode === "expand") {
    elements.loadingText.textContent = "AIが中目標から具体アクションを展開しています...";
    elements.expandActionsBtn.innerHTML = `<span class="btn-icon">⏳</span>展開中...`;
  }

  if (isLoading && mode === "plan") {
    elements.loadingText.textContent = "AIが30/60/90 days アクションプランを作成しています...";
    elements.generatePlanBtn.innerHTML = `<span class="btn-icon">⏳</span>生成中...`;
  }

  if (!isLoading) {
    elements.expandActionsBtn.innerHTML = `<span class="btn-icon">🚀</span>アクション展開`;
    elements.generatePlanBtn.innerHTML = `<span class="btn-icon">✨</span>30/60/90 days アクションプランを生成`;
  }
}

/**
 * 簡易Markdownパーサー
 */
function markdownToHtml(markdown) {
  const escaped = escapeHtml(markdown || "");
  const lines = escaped.split(/\r?\n/);

  let html = "";
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      html += "</ul>";
      inUl = false;
    }

    if (inOl) {
      html += "</ol>";
      inOl = false;
    }
  };

  lines.forEach((line) => {
    const trimmed = line.trim();

    if (!trimmed) {
      closeLists();
      return;
    }

    if (trimmed.startsWith("### ")) {
      closeLists();
      html += `<h3>${formatInlineMarkdown(trimmed.slice(4))}</h3>`;
      return;
    }

    if (trimmed.startsWith("## ")) {
      closeLists();
      html += `<h2>${formatInlineMarkdown(trimmed.slice(3))}</h2>`;
      return;
    }

    if (trimmed.startsWith("# ")) {
      closeLists();
      html += `<h1>${formatInlineMarkdown(trimmed.slice(2))}</h1>`;
      return;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      if (inOl) {
        html += "</ol>";
        inOl = false;
      }

      if (!inUl) {
        html += "<ul>";
        inUl = true;
      }

      html += `<li>${formatInlineMarkdown(trimmed.replace(/^[-*]\s+/, ""))}</li>`;
      return;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      if (inUl) {
        html += "</ul>";
        inUl = false;
      }

      if (!inOl) {
        html += "<ol>";
        inOl = true;
      }

      html += `<li>${formatInlineMarkdown(trimmed.replace(/^\d+\.\s+/, ""))}</li>`;
      return;
    }

    closeLists();
    html += `<p>${formatInlineMarkdown(trimmed)}</p>`;
  });

  closeLists();

  return html || `<p class="empty-message">AIから空のレスポンスが返されました。</p>`;
}

function formatInlineMarkdown(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}