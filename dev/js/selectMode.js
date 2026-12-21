// ==================================================
// selectMode.js
// セレクトモードの設定・保存・実行フローを管理する
// ==================================================

let selectModeSettingsCache = null;
let selectModeDraft = null;

// ==================================================
// 設定データ
// ==================================================

function createDefaultSelectModeSettings() {
  return {
    version: 1,
    enabled: false,
    features: {
      spotify: false,
      onceTask: false,
      usen: false,
    },
    dailyTaskIds: [],
    musicMode: "manual",
    continueEvery: 0,
  };
}

function clampSelectModeContinueEvery(value, taskCount) {
  const maximum = Math.min(10, taskCount);
  if (!Number.isInteger(value) || value < 3 || maximum < 3) return 0;
  return Math.min(value, maximum);
}

function normalizeSelectModeSettings(value) {
  const defaults = createDefaultSelectModeSettings();

  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};

  const sourceFeatures =
    source.features && typeof source.features === "object"
      ? source.features
      : {};

  const dailyTaskIds = Array.isArray(source.dailyTaskIds)
    ? [...new Set(source.dailyTaskIds.map(String).filter(Boolean))]
    : defaults.dailyTaskIds;

  return {
    version: 1,
    enabled: source.enabled === true,
    features: {
      spotify: sourceFeatures.spotify === true,
      onceTask: sourceFeatures.onceTask === true,
      usen: sourceFeatures.usen === true,
    },
    musicMode: source.musicMode === "stationhead" || (!source.musicMode && typeof getRoutineMusicSettings === "function" && getRoutineMusicSettings().bgm === "stationhead") ? "stationhead" : "manual",
    continueEvery: clampSelectModeContinueEvery(source.continueEvery, dailyTaskIds.length),
    dailyTaskIds,
  };
}

function loadSelectModeSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.selectModeSettings);

    selectModeSettingsCache = normalizeSelectModeSettings(
      raw ? JSON.parse(raw) : null
    );
  } catch (error) {
    console.error("セレクトモード設定の読込に失敗しました", error);
    selectModeSettingsCache = createDefaultSelectModeSettings();
  }

  return selectModeSettingsCache;
}

function getSelectModeSettings() {
  return selectModeSettingsCache || loadSelectModeSettings();
}

function saveSelectModeSettings(settings) {
  selectModeSettingsCache = normalizeSelectModeSettings(settings);

  try {
    localStorage.setItem(
      STORAGE_KEYS.selectModeSettings,
      JSON.stringify(selectModeSettingsCache)
    );
  } catch (error) {
    console.error("セレクトモード設定の保存に失敗しました", error);
  }

  return selectModeSettingsCache;
}

// ==================================================
// 有効なデイリータスクID
// ==================================================

function getSelectableDailyTaskIds() {
  if (!Array.isArray(state.dailyGroups)) {
    return [];
  }

  return state.dailyGroups.filter(group => !group.localFlag).flatMap((group) => {
    const items = Array.isArray(group?.items) ? group.items : [];

    return items
      .map((item) => String(item?.id || "").trim())
      .filter(Boolean);
  });
}

function getValidSelectedDailyTaskIds(
  settings = getSelectModeSettings()
) {
  const validIdSet = new Set(getSelectableDailyTaskIds());

  return settings.dailyTaskIds.filter((taskId) => {
    return validIdSet.has(taskId);
  });
}

function cleanupMissingSelectModeDailyTaskIds() {
  const validIds = getSelectableDailyTaskIds();

  // JSON読込失敗時に保存内容を消さないよう、
  // デイリータスクを正常に取得できた場合だけ整理する
  if (validIds.length === 0) {
    return;
  }

  const validIdSet = new Set(validIds);
  const settings = getSelectModeSettings();

  const cleanedIds = settings.dailyTaskIds.filter((taskId) => {
    return validIdSet.has(taskId);
  });

  if (cleanedIds.length === settings.dailyTaskIds.length) {
    return;
  }

  settings.dailyTaskIds = cleanedIds;
  saveSelectModeSettings(settings);
}

function hasRunnableSelectModeSelection(
  settings = getSelectModeSettings()
) {
  return (
    Object.values(settings.features).some(Boolean) ||
    getValidSelectedDailyTaskIds(settings).length > 0
  );
}

// ==================================================
// 設定画面イベント
// ==================================================

function beginSelectModeEditing() {
  if (!selectModeDraft) {
    selectModeDraft = normalizeSelectModeSettings(getSelectModeSettings());
    document.getElementById("selectModeDailyTaskList")?.classList.add("hidden");
  }
  refreshSelectModeSettingsUi();
}

function applySelectModeMusic(settings) {
  if (!settings.enabled || !settings.features.spotify) return;
  const music = getRoutineMusicSettings();
  music.bgm = settings.musicMode;
  saveRoutineMusicSettings(music);
  refreshRoutineMusicSettingsUi();
}

function commitSelectModeEditing() {
  if (!selectModeDraft) return true;
  if (selectModeDraft.enabled && !hasRunnableSelectModeSelection(selectModeDraft)) {
    alert("タスクが選択されていません。セレクトモードを利用するには、タスクを1つ以上選択してください。");
    return false;
  }
  const saved = saveSelectModeSettings(selectModeDraft);
  selectModeDraft = null;
  applySelectModeMusic(saved);
  refreshSelectModeSettingsUi();
  return true;
}

function bindSelectModeEvents() {
  const section = document.getElementById("selectModeSettingSection");
  section?.addEventListener("change", event => {
    if (!selectModeDraft) return;
    const input = event.target;
    const settings = selectModeDraft;
    if (input === selectModeToggleElement) settings.enabled = input.checked;
    else if (!settings.enabled) return;
    else if (input === selectModeSpotifyCheckboxElement) settings.features.spotify = input.checked;
    else if (input === selectModeOnceTaskCheckboxElement) settings.features.onceTask = input.checked;
    else if (input === selectModeUsenCheckboxElement) settings.features.usen = input.checked;
    else if (input.name === "selectModeMusic") settings.musicMode = input.value;
    else if (input.id === "selectModeContinueEvery") settings.continueEvery = Number(input.value);
    else if (input.dataset.selectModeDailyId) {
      const ids = new Set(settings.dailyTaskIds);
      if (input.checked) ids.add(input.dataset.selectModeDailyId);
      else ids.delete(input.dataset.selectModeDailyId);
      settings.dailyTaskIds = [...ids];
    } else return;
    refreshSelectModeSettingsUi();
  });
  document.getElementById("selectModeSelectionSummary")?.addEventListener("click", () => {
    if (!selectModeDraft?.enabled) return;
    document.getElementById("selectModeDailyTaskList")?.classList.toggle("hidden");
    updateSelectModeSelectionSummary();
  });
}

// ==================================================
// 設定画面初期化・描画
// ==================================================

function initializeSelectMode() {
  loadSelectModeSettings();
  cleanupMissingSelectModeDailyTaskIds();

  refreshSelectModeSettingsUi();
}

function refreshSelectModeSettingsUi(options = {}) {
  const settings = selectModeDraft || getSelectModeSettings();
  const editable = document.getElementById("selectModeEditableArea");
  if (editable) { editable.disabled = !settings.enabled; editable.style.opacity = settings.enabled ? "" : ".55"; }
  document.querySelectorAll('input[name="selectModeMusic"]').forEach(input => { input.checked = input.value === settings.musicMode; input.disabled = !settings.features.spotify; });
  const taskCount = getValidSelectedDailyTaskIds(settings).length;
  const every = clampSelectModeContinueEvery(settings.continueEvery, taskCount);
  if (selectModeDraft && (getSelectableDailyTaskIds().length > 0 || settings.dailyTaskIds.length === 0)) {
    settings.continueEvery = every;
  }
  const interval = document.getElementById("selectModeContinueEvery");
  if (interval) {
    const options = [new Option("なし", "0")];
    for (let i = 3; i <= Math.min(10, taskCount); i++) {
      options.push(new Option(i + "タスクごと", String(i)));
    }
    interval.replaceChildren(...options);
    interval.value = String(every);
  }
  const desc = document.getElementById("selectModeContinueDescription");
  if (desc) desc.textContent = every > 0 && every < taskCount ? `デイリータスクを${every}件進めるごとに「もうちょっと頑張る？」を表示します。` : "デイリータスクの途中で「もうちょっと頑張る？」を表示しません。";

  if (selectModeToggleElement) {
    selectModeToggleElement.checked = settings.enabled;
  }

  if (selectModeSpotifyCheckboxElement) {
    selectModeSpotifyCheckboxElement.checked =
      settings.features.spotify;
  }

  if (selectModeOnceTaskCheckboxElement) {
    selectModeOnceTaskCheckboxElement.checked =
      settings.features.onceTask;
  }

  if (selectModeUsenCheckboxElement) {
    selectModeUsenCheckboxElement.checked =
      settings.features.usen;
  }

  renderSelectModeDailyTaskList();
  updateSelectModeSelectionSummary();
  if (!selectModeDraft) updateStartRoutineButtonLabel();

  if (selectModeStatusTextElement) {
    selectModeStatusTextElement.textContent =
      options.statusMessage ||
      `現在：${settings.enabled ? "ON" : "OFF"}`;
  }
}

function renderSelectModeDailyTaskList() {
  if (!selectModeDailyTaskListElement) {
    return;
  }

  const openGroups = new Set([...selectModeDailyTaskListElement.querySelectorAll("details[open]")].map(el => el.dataset.groupName));
  const hadGroups = selectModeDailyTaskListElement.childElementCount > 0;
  selectModeDailyTaskListElement.innerHTML = "";

  const groups = Array.isArray(state.dailyGroups)
    ? state.dailyGroups.filter(group => !group.localFlag)
    : [];

  const settings = selectModeDraft || getSelectModeSettings();
  const selectedIdSet = new Set(settings.dailyTaskIds);

  let renderedTaskCount = 0;

  groups.forEach((group) => {
    const items = Array.isArray(group?.items)
      ? group.items.filter((item) => {
          return String(item?.id || "").trim() !== "";
        })
      : [];

    if (items.length === 0) {
      return;
    }

    renderedTaskCount += items.length;

    const selectedCount = items.filter((item) => {
      return selectedIdSet.has(String(item.id));
    }).length;

    const details = document.createElement("details");
    details.className = "select-mode-daily-group";
    details.dataset.groupName = group.listName || "";
    details.open = hadGroups ? openGroups.has(details.dataset.groupName) : selectedCount > 0;
    if (!settings.enabled) details.addEventListener("click", event => event.preventDefault());

    const summary = document.createElement("summary");
    summary.className = "select-mode-daily-group-summary";

    const groupName = document.createElement("span");
    groupName.textContent =
      group.listName || "デイリータスク";

    const count = document.createElement("span");
    count.className = "select-mode-daily-group-count";
    count.textContent = `${selectedCount} / ${items.length}`;

    summary.appendChild(groupName);
    summary.appendChild(count);

    const itemList = document.createElement("div");
    itemList.className = "select-mode-daily-item-list";

    items.forEach((item) => {
      const taskId = String(item.id);

      const label = document.createElement("label");
      label.className = "select-mode-daily-item";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = selectedIdSet.has(taskId);
      checkbox.dataset.selectModeDailyId = taskId;

      const text = document.createElement("span");

      text.textContent =
        typeof getDailyTaskItemName === "function"
          ? getDailyTaskItemName(item)
          : item.name || item.title || "名称未設定";

      label.appendChild(checkbox);
      label.appendChild(text);

      itemList.appendChild(label);
    });

    details.appendChild(summary);
    details.appendChild(itemList);

    selectModeDailyTaskListElement.appendChild(details);
  });

  selectModeDailyTaskEmptyTextElement?.classList.toggle(
    "hidden",
    renderedTaskCount > 0
  );
}

function updateSelectModeSelectionSummary() {
  const settings = selectModeDraft || getSelectModeSettings();
  const count = getValidSelectedDailyTaskIds(settings).length;
  const summary = document.getElementById("selectModeSelectionSummary");
  const expanded = !document.getElementById("selectModeDailyTaskList")?.classList.contains("hidden");
  if (summary) {
    const countLabel = document.getElementById("selectModeSelectionCount");
    if (countLabel) countLabel.textContent = count + "タスクを選択中";
    summary.setAttribute("aria-expanded", String(expanded));
  }
  const bottom = document.getElementById("selectModeContinueCount");
  if (bottom) bottom.textContent = "現在" + count + "タスクを選択中";
}

function getRemainingRoutineStatus() {
  const groups = Array.isArray(state.dailyGroups) ? state.dailyGroups.filter(group => !group.localFlag) : [];
  const items = groups.flatMap((group) => getDailyGroupItems(group));
  const usenDone = isDailyTaskDone({ id: "home_usen_request" });
  const completedCount = items.filter((item) => isDailyTaskDone(item)).length;
  const remainingItems = items.filter((item) => !isDailyTaskDone(item));
  const hasProgress = usenDone || completedCount > 0;

  return {
    enabled: hasProgress && (!usenDone || remainingItems.length > 0),
    usenDone,
    remainingTaskKeys: remainingItems.map((item) => getDailyTaskStorageKey(item)),
  };
}

// Spotify・期間限定は画面通過を18時切替の完了履歴に記録する
function getSelectModeFeatureDoneItem(featureName) {
  return { id: `__select_mode_step_${featureName}` };
}

function getRoutineStartStatus(settings = getSelectModeSettings()) {
  const remaining = getRemainingRoutineStatus();

  if (!settings.enabled) {
    return { remaining, resume: remaining.enabled, showSpotify: true };
  }

  const selectedIds = getValidSelectedDailyTaskIds(settings);
  const features = settings.features;
  const selectedDone = hasRunnableSelectModeSelection(settings) &&
    selectedIds.length === settings.dailyTaskIds.length &&
    selectedIds.every((id) => isDailyTaskDone({ id })) &&
    (!features.usen || remaining.usenDone) &&
    (!features.spotify || isDailyTaskDone(getSelectModeFeatureDoneItem("spotify"))) &&
    (!features.onceTask || isDailyTaskDone(getSelectModeFeatureDoneItem("onceTask")));

  return {
    remaining,
    resume: selectedDone && (!remaining.usenDone || remaining.remainingTaskKeys.length > 0),
    showSpotify: features.spotify === true,
  };
}

let routineStartPreference = null;
let routineStartPreferenceLoaded = false;

function getRoutineStartPreference() {
  if (!routineStartPreferenceLoaded) {
    routineStartPreferenceLoaded = true;
    try { routineStartPreference = localStorage.getItem(STORAGE_KEYS.routineStartPreference); } catch (error) { console.warn("開始モードの読み込み失敗", error); }
  }
  return routineStartPreference;
}

function saveRoutineStartPreference(mode) {
  routineStartPreference = ["auto", "restart"].includes(mode) ? "normal" : mode;
  routineStartPreferenceLoaded = true;
  try { localStorage.setItem(STORAGE_KEYS.routineStartPreference, routineStartPreference); } catch (error) { console.warn("開始モードの保存失敗", error); }
}

function updateStartRoutineButtonLabel() {
  if (!startRoutineButtonElement) return;
  const choice = document.getElementById("routineStartChoice");
  if (!choice) return;
  const previous = choice.value;
  const remaining = getRemainingRoutineStatus();
  const done = (state.dailyGroups || []).some(group => !group.localFlag && group.items?.some(isDailyTaskDone)) || remaining.usenDone;
  const allClear = typeof getReward01Eligibility === "function" && getReward01Eligibility().eligible;
  const options = allClear ? [["reward","ALL CLEAR！"],["restart","最初から"],["select","セレクトモードで始める"]] : done ? [["restart","最初から"],["resume","もう少しやる？"]] : [["auto","応援を始める"]];
  if (!allClear) options.push(["select","セレクトモードで始める"],["easyRequest","簡単ラジリクだけで始める"],["broadcastRequest","放送に合わせてリクエスト"]);
  choice.replaceChildren(...options.map(([value,label]) => new Option(label,value)));
  const fallback = allClear || done ? "restart" : "auto";
  const saved = getRoutineStartPreference();
  const preferred = saved === "normal" ? fallback : saved;
  const newlyAllClear = allClear && choice.dataset.allClear !== "true";
  const keepReward = allClear && previous === "reward" && choice.dataset.initialized === "true";
  choice.value = newlyAllClear || keepReward ? "reward" :
    preferred && options.some(x => x[0] === preferred) && getRoutineModeAvailability(preferred).enabled ? preferred : fallback;
  choice.dataset.initialized = "true";
  choice.dataset.allClear = String(allClear);
  choice.parentElement.classList.remove("hidden");
  startRoutineButtonElement.classList.add("routine-start-split");
  refreshRoutineModeChoice();
}

function getRoutineModeAvailability(mode) {
  if (mode === "select") {
    const settings = getSelectModeSettings();
    const configured = hasRunnableSelectModeSelection(settings);
    const enabled = settings.enabled && configured;
    return { enabled, count: null, needsSetup: !enabled, setupStatus: configured && !settings.enabled ? "OFF" : "未設定" };
  }
  if (mode === "resume") {
    const remaining = getRemainingRoutineStatus();
    const count = remaining.remainingTaskKeys.length + (remaining.usenDone ? 0 : 1);
    return { enabled: remaining.enabled, count };
  }
  if (["easyRequest", "broadcastRequest"].includes(mode)) {
    const count = getSpecialRoutineItems(mode).length;
    return { enabled: count > 0, count };
  }
  return { enabled: true, count: null };
}

// ボタン本体の高さ・標準文字サイズは維持し、ラベルだけ必要に応じて縮小する。
function fitRoutineStartButtonLabel() {
  fitRoutineModeInfo();
  const button = startRoutineButtonElement;
  const label = document.getElementById("startRoutineButtonLabel");
  if (!button || !label || !button.clientWidth) return;
  label.style.fontSize = "";
  const style = getComputedStyle(button);
  const available = button.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const standard = parseFloat(getComputedStyle(label).fontSize);
  if (available <= 0 || !standard) return;
  if (label.getBoundingClientRect().width <= available) return;
  let low = 1;
  let high = standard;
  for (let i = 0; i < 12; i++) {
    const size = (low + high) / 2;
    label.style.fontSize = size + "px";
    if (label.getBoundingClientRect().width <= available) low = size;
    else high = size;
  }
  label.style.fontSize = Math.floor(low * 100) / 100 + "px";
}

function refreshRoutineModeChoice() {
  const choice = document.getElementById("routineStartChoice");
  if (!choice || !startRoutineButtonElement) return;
  const mode = choice.value;
  const availability = getRoutineModeAvailability(mode);
  const label = availability.needsSetup ? "セレクトモードを設定" : (choice.selectedOptions[0]?.textContent || "応援を始める");
  const buttonLabel = document.getElementById("startRoutineButtonLabel");
  if (buttonLabel) {
    buttonLabel.textContent = label;
    if (availability.needsSetup) {
      const icon = document.createElement("i");
      icon.className = "bi bi-gear routine-start-setup-icon";
      icon.setAttribute("aria-hidden", "true");
      buttonLabel.prepend(icon);
    }
  } else startRoutineButtonElement.textContent = label;
  const disabled = !availability.enabled && !availability.needsSetup;
  startRoutineButtonElement.disabled = disabled;
  startRoutineButtonElement.parentElement?.classList.toggle("is-start-disabled", disabled);
  fitRoutineStartButtonLabel();
  const info = document.getElementById("routineModeInfo");
  const count = document.getElementById("routineModeCount");
  const link = document.getElementById("routineSelectSettingsLink");
  const configured = mode === "select" && availability.enabled;
  if (count) {
    if (configured) {
      const settings = getSelectModeSettings();
      const mainCount = Object.values(settings.features).filter(Boolean).length;
      const dailyCount = getValidSelectedDailyTaskIds(settings).length;
      count.textContent = "メインタスク:" + mainCount + "件 デイリータスク:" + dailyCount + "件 →";
    } else {
      count.textContent = availability.needsSetup ? "セレクトモード：" + availability.setupStatus : availability.count === null ? "" : availability.count === 0 ? "実行できるタスクがありません" : "残りタスク：" + availability.count + "件";
    }
  }
  info?.classList.toggle("is-select-summary", configured);
  if (link) {
    link.textContent = "設定する";
    link.classList.toggle("is-configured", configured);
    link.classList.toggle("hidden", !configured);
  }
  if (info) info.style.visibility = mode === "select" || availability.count !== null ? "visible" : "hidden";
  fitRoutineModeInfo();
}

function fitRoutineModeInfo() {
  const info = document.getElementById("routineModeInfo");
  if (!info) return;
  const count = document.getElementById("routineModeCount");
  const link = document.getElementById("routineSelectSettingsLink");
  if (!count || !link) return;
  count.style.fontSize = "";
  link.style.fontSize = "";
  if (!info.classList.contains("is-select-summary") || !info.clientWidth) return;
  const width = count.getBoundingClientRect().width + link.getBoundingClientRect().width;
  if (width <= info.clientWidth) return;
  const size = parseFloat(getComputedStyle(info).fontSize) * info.clientWidth / width;
  count.style.fontSize = Math.floor(size * 100) / 100 + "px";
  link.style.fontSize = count.style.fontSize;
}

function getTaskLastExecution(item) {
  const saved = getDailyLastRunMap()[getDailyLastRunKey(item)];
  let last = Date.parse(saved?.doneAt || "");
  const map = loadDailyTaskDoneMap();
  for (const day of Object.values(map)) {
    const time = Date.parse(day?.[getDailyTaskStorageKey(item)]?.doneAt || "");
    if (Number.isFinite(time) && (!Number.isFinite(last) || time > last)) last = time;
  }
  return Number.isFinite(last) ? last : -Infinity;
}

function isBroadcastRequestAvailable(item, now = Date.now()) {
  const last = getTaskLastExecution(item);
  if (item.resetType === "daily") return !isDailyTaskDone(item);
  if (item.resetType === "interval") return Number.isInteger(item.intervalDays) && item.intervalDays > 0 && now - last >= item.intervalDays * 86400000;
  const windowMode = item.resetType === "requestWindow";
  if (!windowMode && item.resetType !== "broadcast") return false;
  const schedules = windowMode ? item.requestWindow : item.broadcast;
  if (!Array.isArray(schedules)) return false;
  const jst = new Date(now + 9 * 3600000);
  const midnight = Date.UTC(jst.getUTCFullYear(),jst.getUTCMonth(),jst.getUTCDate()) - 9 * 3600000;
  const minutes = t => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? Number(t.slice(0,2))*60+Number(t.slice(3)) : NaN;
  let latest = -Infinity;
  for (let offset=0; offset<7; offset++) {
    const day = (jst.getUTCDay()-offset+7)%7;
    for (const schedule of schedules) {
      if (!Array.isArray(schedule.days) || !schedule.days.includes(day)) continue;
      const start = midnight - offset*86400000 + minutes(schedule.start)*60000;
      if (!Number.isFinite(start) || start > now) continue;
      if (windowMode) {
        const days = schedule.endDayOffset ?? 0;
        if (!Number.isInteger(days) || days < 0) continue;
        const end = midnight-offset*86400000+days*86400000+minutes(schedule.end)*60000;
        if (!Number.isFinite(end) || now >= end) continue;
      }
      latest = Math.max(latest,start);
    }
  }
  return Number.isFinite(latest) && last < latest;
}

function getSpecialRoutineItems(mode, codes = readEnabledLocalGroupCodes()) {
  const daily = (state.dailyGroups || []).filter(g=>!g.localFlag).flatMap(g=>g.items || []);
  if (mode === "easyRequest") return daily.filter(item => item["message-flag"] === false && !isDailyTaskDone(item));
  if (mode !== "broadcastRequest") return [];
  const local = getEnabledLocalDailyGroups(codes).flatMap(g=>(g.items || []).map(item=>({...item,_localTask:true,_localGroupName:g.listName})));
  return [...daily,...local].filter(item=>isBroadcastRequestAvailable(item));
}

function isSpecialRoutine() {
  return ["easyRequest","broadcastRequest"].includes(state.routineMode);
}

function getRoutineContinueEvery() {
  return isSpecialRoutine() ? 5 : isSelectRoutine() ? (state.selectContinueEvery || 0) : 0;
}

// ==================================================
// 開始時の状態初期化
// ==================================================

function resetRoutineProgressState() {
  // 前回SNS共有画面へ到達した際に無効化された
  // 途中再開保存を、今回の開始時に再有効化する
  state.isFlowStateSaveDisabled = false;
  
  state.myCustomFlow = null;
  state.selectedSong = null;

  state.selectedOnceTasks = [];
  state.currentOnceTaskIndex = 0;
  state.remainingRoutineMode = false;
  state.remainingRoutineDailyTaskKeys = [];

  state.selectedRequestSong = null;
  state.selectedRadioRequestSong = null;

  state.currentDailyGroupIndex = 0;
  state.completedDailyGroupIndexes = [];
  state.dailyGroupHistory = [];
  state.currentDailyTaskIndex = 0;
  state.completedDailyItems = [];

  state.stepHistory = [];
  state.openedAction = "";

  // 新規開始時は前回のSpotify・Stationheadの押下済み表示をリセットする。
  spotifyNextButtonElement?.classList.add("hidden");
  stationheadNextButtonElement?.classList.add("hidden");
  setButtonStyle(openSpotifyButtonElement, "primary");
  setButtonStyle(spotifyNextButtonElement, "secondary");
  refreshSpotifyActionButtons();

  state.isSheetLogSentInCurrentFlow = false;

  clearFlowState();
}

async function startRoutineByCurrentMode(choice = "auto") {
  if (!getRoutineModeAvailability(choice).enabled) return;
  const settings = getSelectModeSettings();
  resetRoutineProgressState();
  state.routineLocalGroupCodes = readEnabledLocalGroupCodes();
  state.routineMode = ROUTINE_MODES.normal;
  state.requestSongMode = REQUEST_SONG_MODES.usen;
  state.selectModeDailyTaskIds = [];
  state.specialRoutineTaskKeys = [];
  state.selectContinueEvery = 0;
  if (choice === "select" && settings.enabled && hasRunnableSelectModeSelection(settings)) {
    state.routineMode = ROUTINE_MODES.select;
    state.selectModeDailyTaskIds = getValidSelectedDailyTaskIds(settings);
    state.selectContinueEvery = clampSelectModeContinueEvery(settings.continueEvery, state.selectModeDailyTaskIds.length);
    applySelectModeMusic(settings);
    await showFirstSelectModeStep();
    return;
  }
  if (["easyRequest","broadcastRequest"].includes(choice)) {
    state.routineMode = choice;
    state.specialRoutineTaskKeys = getSpecialRoutineItems(choice,state.routineLocalGroupCodes).map(getDailyLastRunKey);
  } else if (choice === "resume") {
    state.remainingRoutineMode = true;
    state.remainingRoutineDailyTaskKeys = getRemainingRoutineStatus().remainingTaskKeys;
  }
  showOnlyStep(spotifyStepElement);
}

function isSelectRoutine() {
  return state.routineMode === ROUTINE_MODES.select;
}

function isSelectModeFeatureSelected(featureName) {
  if (!isSelectRoutine()) {
    return false;
  }

  return (
    getSelectModeSettings().features[featureName] === true
  );
}

// ==================================================
// 今回実行するデイリータスク
// ==================================================
function getExecutionDailyGroups() {
  const groups = Array.isArray(state.dailyGroups)
    ? state.dailyGroups.filter(group => !group.localFlag)
    : [];

  if (isSpecialRoutine()) {
    const keys = new Set(state.specialRoutineTaskKeys || []);
    const daily = groups.flatMap(g=>g.items || []);
    const local = state.routineMode === "broadcastRequest" ? getEnabledLocalDailyGroups(state.routineLocalGroupCodes).flatMap(g=>(g.items || []).map(item=>({...item,_localTask:true,_localGroupName:g.listName}))) : [];
    const items = [...daily,...local].filter(item=>keys.has(getDailyLastRunKey(item)));
    return items.length ? [{listName: state.routineMode === "easyRequest" ? "簡単ラジリク" : "放送に合わせてリクエスト",lastFlag:true,items}] : [];
  }
  // 通常モードの残りルーチンは、開始時に確定した未実行タスクだけを元のグループ順で回る
  if (!isSelectRoutine()) {
    if (!state.remainingRoutineMode) {
      return groups;
    }

    const remainingKeys = new Set(state.remainingRoutineDailyTaskKeys);
    return groups.map((group) => ({
      ...group,
      items: getDailyGroupItems(group).filter((item) => remainingKeys.has(getDailyTaskStorageKey(item))),
    })).filter((group) => group.items.length > 0);
  }

  const selectedIdSet = new Set(
    Array.isArray(state.selectModeDailyTaskIds)
      ? state.selectModeDailyTaskIds.map(String)
      : []
  );

  // 元のJSONに並んでいる順番を維持したまま、
  // 選択されたタスクだけを1つの配列にまとめる
  const selectedItems = groups.flatMap((group) => {
    const items = Array.isArray(group?.items)
      ? group.items
      : [];

    return items.filter((item) => {
      const taskId = String(item?.id || "");

      return selectedIdSet.has(taskId);
    });
  });

  if (selectedItems.length === 0) {
    return [];
  }

  // セレクトモードでは、元のグループに関係なく
  // 選んだデイリータスク全体を1グループとして扱う
  return [
    {
      listName: "マイセレクト",
      lastFlag: true,
      items: selectedItems,
    },
  ];
}

function getExecutionDailyItems() {
  return getExecutionDailyGroups().flatMap((group) => {
    return group.items || [];
  });
}

function hasExecutionDailyTasks() {
  return getExecutionDailyItems().length > 0;
}

// 選択したデイリータスクで、任意の曲名選択が必要か判定
// 固定文面の新曲用テンプレートなどは musicname を含まないため対象外
function doesExecutionDailyNeedRequestSong() {
  return getExecutionDailyItems().some((item) => {
    const requestType = item?.["request-type"];

    if (!requestType) {
      return false;
    }

    const settingKey = getRadioRequestTextSettingKey(item);
    const template = isLocalRequestText(item) ? getLocalRequestText(requestType) : settingKey
      ? getRequestTextCandidates(getRadioRequestTextSetting(settingKey), getRadioRequestTextExamples(state.requestTexts?.[requestType]))
      : getRequestTextValue(state.requestTexts?.[requestType]);

    if (Array.isArray(template)) {
      return template.some((text) => {
        return /musicname|［曲名］/.test(String(text || ""));
      });
    }

    return /musicname|［曲名］/.test(String(template || ""));
  });
}

// ==================================================
// セレクトモードの画面遷移
// ==================================================

async function showFirstSelectModeStep() {
  if (isSelectModeFeatureSelected("spotify")) {
    showOnlyStep(spotifyStepElement);
    return;
  }
  await runMyCustomTasks("afterSpotify","spotify");
}

// 通常モードの新規開始・最初からは、実行済みでも従来の全ルートを表示する。
function isFullNormalRoutine() {
  return state.routineMode === ROUTINE_MODES.normal && !state.remainingRoutineMode;
}

async function advanceRoutineFrom(completedStep, skipMyCustom = false) {
  if (!skipMyCustom && isSelectRoutine() && (completedStep === "spotify" || completedStep === "onceTask")) {
    markDailyTaskDone(getSelectModeFeatureDoneItem(completedStep),"selectMode");
  }
  if (!skipMyCustom && (completedStep === "spotify" || completedStep === "onceTask")) {
    return runMyCustomTasks(completedStep === "spotify" ? "afterSpotify" : "afterLimited", completedStep);
  }
  if (completedStep === "spotify") {
    if (!isSelectRoutine() || isSelectModeFeatureSelected("onceTask")) return showOnceTaskSelectStepOrSkip();
    return runMyCustomTasks("afterLimited","onceTask");
  }
  if (completedStep === "onceTask") {
    if ((!isSelectRoutine() || isSelectModeFeatureSelected("usen")) && (isFullNormalRoutine() || !isDailyTaskDone({id:"home_usen_request"}))) {
      state.requestSongMode = REQUEST_SONG_MODES.usen;
      return showRequestSongStep();
    }
    return runMyCustomTasks("afterUsen","afterUsen");
  }
  if (completedStep === "radioOverride" || completedStep === "dailySong") return showDailyTaskStep();
  if (completedStep === "daily") return finishRoutineAfterDaily();
}

async function advanceRemainingRoutineAfterSpotify() {
  return showOnceTaskSelectStepOrSkip();
}

// USENを実行せずデイリーへ進む
async function showSelectModeDailyPartWithoutUsen() {
  if (!hasExecutionDailyTasks()) {
    finishSelectModeRoutine();
    return;
  }

  if (doesExecutionDailyNeedRequestSong()) {
    state.requestSongMode =
      REQUEST_SONG_MODES.daily;

    await showRequestSongStep();
    return;
  }

  // 固定文面タスクなど、任意の曲選択が不要な場合
  state.selectedRequestSong = null;
  state.selectedRadioRequestSong = null;

  await showDailyTaskStep();
}

// ==================================================
// 新曲切り替え画面の表示条件
// ==================================================

function shouldShowRadioRequestSongOverride() {
  // 通常モードは従来どおり
  if (!isSelectRoutine()) {
    return true;
  }

  return (
    isSelectModeFeatureSelected("usen") &&
    hasExecutionDailyTasks() &&
    doesExecutionDailyNeedRequestSong()
  );
}

// ==================================================
// デイリー終了後
// ==================================================

function finishRoutineAfterDaily() {
  if (isSelectRoutine()) {
    finishSelectModeRoutine();
    return;
  }

  runMyCustomTasks("afterDaily", "afterDaily");
}

function finishSelectModeRoutine() {
  // セレクトモードでも、
  // 最後にSNS共有とYouTubeを必ず実行対象に含める
  runMyCustomTasks("afterDaily", "afterDaily");
}

// ==================================================
// リクエスト曲画面の表示モード
// ==================================================

function isDailyRequestSongMode() {
  return (
    state.requestSongMode ===
    REQUEST_SONG_MODES.daily
  );
}

function applyRequestSongStepMode() {
  const dailyMode = isDailyRequestSongMode();

  if (requestSongStepTitleElement) {
    requestSongStepTitleElement.textContent =
      dailyMode
        ? "デイリータスクで使う曲を選ぶ📻"
        : "USEN推し活リクエスト📻";
  }

  if (requestSongStepDescriptionElement) {
    requestSongStepDescriptionElement.innerHTML =
      dailyMode
        ? "ラジオリクエストで使う曲を選んでください。<br>USENにまだない曲も選べます。"
        : "曲を選んで<strong>「ページを開く」</strong>をタップ！<br>「USEN推し活リクエスト」でリクエストしよ！";
  }

  requestSongHelpButtonElement?.classList.toggle(
    "hidden",
    dailyMode
  );

  if (usenRankingInfoElement) {
    if (dailyMode) {
      usenRankingInfoElement.classList.add("hidden");
    } else if (
      usenRankingInfoElement.textContent.trim()
    ) {
      usenRankingInfoElement.classList.remove(
        "hidden"
      );
    }
  }

  if (selectedRequestSongLabelElement) {
    selectedRequestSongLabelElement.textContent =
      dailyMode
        ? "ラジオリクエスト曲"
        : "選択中";
  }

  openRequestSongButtonElement?.classList.toggle(
    "hidden",
    dailyMode
  );

  if (requestSongNextButtonElement) {
    requestSongNextButtonElement.textContent =
      dailyMode
        ? "選んで次へ"
        : "次へ";
  }
}

// ==================================================
// 途中再開後のデイリー先頭から戻る場合
// ==================================================

async function showFallbackPreviousStepForDaily() {
  if (!isSelectRoutine()) {
    if (state.remainingRoutineMode && state.requestSongMode === REQUEST_SONG_MODES.daily) {
      await showRequestSongStep();
      return;
    }
    if (state.remainingRoutineMode && !state.selectedRequestSong &&
        isDailyTaskDone({ id: "home_usen_request" })) {
      clearFlowState();
      showOnlyStep(homeStepElement, { recordHistory: false });
      return;
    }
    state.requestSongMode = REQUEST_SONG_MODES.usen;
    await showRequestSongStep();
    return;
  }

  if (
    state.requestSongMode ===
    REQUEST_SONG_MODES.daily
  ) {
    await showRequestSongStep();
    return;
  }

  if (isSelectModeFeatureSelected("usen")) {
    state.requestSongMode =
      REQUEST_SONG_MODES.usen;

    await showRequestSongStep();
    return;
  }

  if (isSelectModeFeatureSelected("onceTask")) {
    await showOnceListSelectStep();
    return;
  }

  if (isSelectModeFeatureSelected("spotify")) {
    showOnlyStep(spotifyStepElement, {
      recordHistory: false,
    });

    return;
  }

  clearFlowState();

  showOnlyStep(homeStepElement, {
    recordHistory: false,
  });
}

