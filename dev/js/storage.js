function getTodayKey() {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("");
}

function formatDateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("");
}

// デイリータスク用の日付キー
// 18:00〜翌17:59 を同じ日として扱う
function getDailyTaskDayKey(date = new Date()) {
  const targetDate = new Date(date);

  if (targetDate.getHours() < DAILY_TASK_DAY_SWITCH_HOUR) {
    targetDate.setDate(targetDate.getDate() - 1);
  }

  return formatDateKey(targetDate);
}

function loadDailyTaskDoneMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.dailyTaskDoneMap);

    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw);

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    return parsed;
  } catch (error) {
    console.error("dailyTaskDoneMap読込失敗", error);
    return {};
  }
}

function saveDailyTaskDoneMap(doneMap) {
  localStorage.setItem(STORAGE_KEYS.dailyTaskDoneMap, JSON.stringify(doneMap));
}

function getDailyTaskStorageKey(item) {
  if (!item) {
    return "";
  }

  if (item.id) {
    return String(item.id);
  }

  const name =
    typeof getDailyTaskItemName === "function"
      ? getDailyTaskItemName(item)
      : item.name || item.title || item.listName || "";

  const url =
    typeof getDailyTaskItemUrl === "function"
      ? getDailyTaskItemUrl(item)
      : item.url || "";

  return `${name}_${url}`;
}

function isDailyTaskDone(item) {
  const taskKey = getDailyTaskStorageKey(item);

  if (!taskKey) {
    return false;
  }

  const dayKey = getDailyTaskDayKey();
  const doneMap = loadDailyTaskDoneMap();

  return Boolean(doneMap?.[dayKey]?.[taskKey]);
}

function getDailyLastRunMap() {
  try { return JSON.parse(localStorage.getItem("dailyLastRunMapV1") || "{}") || {}; }
  catch (error) { return {}; }
}
function getDailyLastRunKey(item) {
  return (item._localTask === true ? "local:" : "daily:") + getDailyTaskStorageKey(item);
}
function saveDailyLastRun(item, dayKey = getDailyTaskDayKey()) {
  try {
    const map = getDailyLastRunMap();
    map[getDailyLastRunKey(item)] = { dayKey, doneAt: new Date().toISOString() };
    localStorage.setItem("dailyLastRunMapV1", JSON.stringify(map));
  } catch (error) { console.error("最終実行日保存失敗", error); }
}
function getDailyLastRunLabel(item) {
  const stored = getDailyLastRunMap()[getDailyLastRunKey(item)];
  const doneMap = loadDailyTaskDoneMap();
  const taskKey = getDailyTaskStorageKey(item);
  const candidates = Object.keys(doneMap).filter(day => doneMap[day]?.[taskKey]).map(day => ({ dayKey: day, doneAt: doneMap[day][taskKey]?.doneAt }));
  if (stored) candidates.push(typeof stored === "string" ? { dayKey: stored } : stored);
  const last = candidates.filter(v => /^\d{8}$/.test(v.dayKey)).sort((a,b) => a.dayKey.localeCompare(b.dayKey) || String(a.doneAt || "").localeCompare(String(b.doneAt || ""))).pop();
  if (!last) return "実行履歴なし";
  const date = last.doneAt ? new Date(last.doneAt) : null;
  const valid = date && !Number.isNaN(date.getTime());
  const day = last.dayKey;
  const pad = value => String(value).padStart(2, "0");
  const fallback = new Date(Number(day.slice(0,4)), Number(day.slice(4,6))-1, Number(day.slice(6,8)));
  const display = valid ? date : fallback;
  const toDate = value => Date.UTC(Number(value.slice(0,4)), Number(value.slice(4,6))-1, Number(value.slice(6,8)));
  const diff = Math.round((toDate(getDailyTaskDayKey()) - toDate(day)) / 86400000);
  const relative = diff === 0 ? "今日" : diff === 1 ? "昨日" : diff + "日前";
  return "最終実行日：" + pad(display.getMonth()+1) + "/" + pad(display.getDate()) + "(" + "日月火水木金土"[display.getDay()] + ") " + (valid ? pad(date.getHours()) + ":" + pad(date.getMinutes()) : "--:--") + " (" + relative + ")";
}
function createDailyLastRunLabel(item) {
  const label = document.createElement("div");
  label.className = "daily-last-run-label";
  label.style.fontSize = "0.8em";
  label.style.opacity = "0.75";
  label.textContent = getDailyLastRunLabel(item);
  return label;
}

function markDailyTaskDone(item, source = "") {
  const taskKey = getDailyTaskStorageKey(item);

  if (!taskKey) {
    return;
  }

  const dayKey = getDailyTaskDayKey();
  const doneMap = loadDailyTaskDoneMap();

  if (!doneMap[dayKey]) {
    doneMap[dayKey] = {};
  }

  doneMap[dayKey][taskKey] = {
    doneAt: new Date().toISOString(),
    source,
  };

  saveDailyTaskDoneMap(doneMap);
  if (source === "mainFlow" || source === "home") saveDailyLastRun(item, dayKey);
}

// 古いdaily完了データを軽く掃除する
// 7日分保持
function cleanupDailyTaskDoneMap(keepDays = 7) {
  const doneMap = loadDailyTaskDoneMap();
  const todayKey = getDailyTaskDayKey();
  const keepKeys = new Set();

  for (let i = 0; i < keepDays; i += 1) {
    const date = new Date();
    date.setDate(date.getDate() - i);

    // getDailyTaskDayKey() に渡す時点の日付が朝だとズレるので、
    // 18時以降の時刻に固定してキーを作る
    date.setHours(DAILY_TASK_DAY_SWITCH_HOUR, 0, 0, 0);

    keepKeys.add(getDailyTaskDayKey(date));
  }

  let hasChanged = false;

  Object.keys(doneMap).forEach((key) => {
    if (!keepKeys.has(key) && key !== todayKey) {
      // Preserve historical dates before the existing seven-day cleanup.
      try {
        const history = getDailyLastRunMap();
        Object.keys(doneMap[key] || {}).forEach(id => {
          const entry = doneMap[key][id];
          if (entry?.source !== "mainFlow" && entry?.source !== "home") return;
          const historyKey = "daily:" + id;
          const old = history[historyKey];
          const oldDay = typeof old === "string" ? old : old?.dayKey;
          if (!oldDay || oldDay < key || (oldDay === key && entry.doneAt && String(old?.doneAt || "") < entry.doneAt)) history[historyKey] = { dayKey: key, doneAt: entry.doneAt };
        });
        localStorage.setItem("dailyLastRunMapV1", JSON.stringify(history));
      } catch (error) { console.error(error); }
      delete doneMap[key];
      hasChanged = true;
    }
  });

  if (hasChanged) {
    saveDailyTaskDoneMap(doneMap);
  }
}

function isDailyGroupDone(group) {
  const items =
    typeof getDailyGroupItems === "function"
      ? getDailyGroupItems(group)
      : group?.items || [];

  if (!Array.isArray(items) || items.length === 0) {
    return false;
  }

  return items.every((item) => isDailyTaskDone(item));
}

function isAnyDailyGroupDoneToday(groups) {
  if (!Array.isArray(groups) || groups.length === 0) {
    return false;
  }

  return groups.some((group) => isDailyGroupDone(group));
}

function saveFlowState(openedAction = state.openedAction || "", stepElement = state.currentStepElement) {
  if (state.isFlowStateSaveDisabled) {
    return;
  }  
  if (!stepElement || stepElement === homeStepElement) {
    return;
  }
  const flowState = {
    dateKey: getTodayKey(),
    currentStepId: stepElement.id,
    myCustomFlow: state.myCustomFlow || null,
    routineMode: state.routineMode,
    routineLocalGroupCodes: state.routineLocalGroupCodes,
    remainingRoutineMode: state.remainingRoutineMode,
    remainingRoutineDailyTaskKeys: state.remainingRoutineDailyTaskKeys,
    requestSongMode: state.requestSongMode,
    selectModeDailyTaskIds: Array.isArray(state.selectModeDailyTaskIds)
      ? state.selectModeDailyTaskIds
      : [],
    selectedSong: state.selectedSong,
    selectedOnceTasks: state.selectedOnceTasks,
    currentOnceTaskIndex: state.currentOnceTaskIndex,
    selectedRequestSong: state.selectedRequestSong,
    selectedRadioRequestSong: state.selectedRadioRequestSong,
    currentDailyGroupIndex: state.currentDailyGroupIndex,
    completedDailyGroupIndexes: state.completedDailyGroupIndexes,
    dailyGroupHistory: state.dailyGroupHistory,
    currentDailyTaskIndex: state.currentDailyTaskIndex,
    completedDailyItems: state.completedDailyItems,
    openedAction
  };

  localStorage.setItem(STORAGE_KEYS.flowState, JSON.stringify(flowState));
}

function loadFlowState() {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.flowState) ||
      localStorage.getItem("tamugotoDailyFlowState");

    if (!raw) {
      return null;
    }

    const flowState = JSON.parse(raw);

    if (!flowState || flowState.dateKey !== getTodayKey()) {
      clearFlowState();
      return null;
    }

    return flowState;
  } catch (error) {
    console.error(error);
    clearFlowState();
    return null;
  }
}

function clearFlowState() {
  localStorage.removeItem(STORAGE_KEYS.flowState);
  localStorage.removeItem("tamugotoDailyFlowState");
  state.openedAction = "";
}

function loadOnceTaskDoneMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.onceTaskDoneMap);

    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw);

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    return parsed;
  } catch (error) {
    console.error("onceTaskDoneMap読込失敗", error);
    return {};
  }
}

function saveOnceTaskDoneMap(doneMap) {
  localStorage.setItem(STORAGE_KEYS.onceTaskDoneMap, JSON.stringify(doneMap));
}

function getTaskRepeatType(task) {
  return task?.repeatType || "daily";
}

function isOnceTask(task) {
  return getTaskRepeatType(task) === "once";
}

function getTaskStorageId(task) {
  return task?.id || "";
}

function getOnceTaskExpiresAt(task) {
  const toDate = parseDateTime(task?.to);

  if (!toDate) {
    return null;
  }

  return toDate.toISOString();
}

function isOnceTaskDone(task) {
  if (!isOnceTask(task)) {
    return false;
  }

  const taskId = getTaskStorageId(task);

  if (!taskId) {
    return false;
  }

  const doneMap = loadOnceTaskDoneMap();

  return Boolean(doneMap[taskId]);
}

function markOnceTaskDone(task) {
  if (!isOnceTask(task)) {
    return;
  }

  const taskId = getTaskStorageId(task);

  if (!taskId) {
    console.warn("repeatType: once のタスクに id がありません", task);
    return;
  }

  const doneMap = loadOnceTaskDoneMap();

  doneMap[taskId] = {
    doneAt: new Date().toISOString(),
    expiresAt: getOnceTaskExpiresAt(task),
  };

  saveOnceTaskDoneMap(doneMap);
}

function cleanupOnceTaskDoneMap(tasks) {
    if (!Array.isArray(tasks)) {
    return;
  }
  const doneMap = loadOnceTaskDoneMap();
  const validTaskIds = new Set(
    tasks
      .map((task) => getTaskStorageId(task))
      .filter(Boolean)
  );

  const now = Date.now();
  let hasChanged = false;

  Object.keys(doneMap).forEach((taskId) => {
    const record = doneMap[taskId];

    const isMissingFromJson = !validTaskIds.has(taskId);
    const expiresAtTime = record?.expiresAt
      ? new Date(record.expiresAt).getTime()
      : null;
    const isExpired =
      typeof expiresAtTime === "number" &&
      !Number.isNaN(expiresAtTime) &&
      expiresAtTime < now;

    if (isMissingFromJson || isExpired) {
      delete doneMap[taskId];
      hasChanged = true;
    }
  });

  if (hasChanged) {
    saveOnceTaskDoneMap(doneMap);
  }
}

// ==================================================
// TVerチェック状態
// ==================================================

function loadTverCheckedEpisodeMap() {
  try {
    const raw = localStorage.getItem(
      STORAGE_KEYS.tverCheckedEpisodeMap
    );

    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw);

    if (
      !parsed ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {
      return {};
    }

    return parsed;

  } catch (error) {
    console.error(
      "TVerチェック状態の読込に失敗しました",
      error
    );

    return {};
  }
}

function saveTverCheckedEpisodeMap(checkedMap) {
  try {
    localStorage.setItem(
      STORAGE_KEYS.tverCheckedEpisodeMap,
      JSON.stringify(checkedMap)
    );

  } catch (error) {
    console.error(
      "TVerチェック状態の保存に失敗しました",
      error
    );
  }
}

function isTverEpisodeChecked(episodeId) {
  const normalizedEpisodeId =
    String(episodeId || "").trim();

  if (!normalizedEpisodeId) {
    return false;
  }

  const checkedMap = loadTverCheckedEpisodeMap();

  return Boolean(checkedMap[normalizedEpisodeId]);
}

function markTverEpisodeChecked(episodeId) {
  const normalizedEpisodeId =
    String(episodeId || "").trim();

  if (!normalizedEpisodeId) {
    return;
  }

  const checkedMap = loadTverCheckedEpisodeMap();

  checkedMap[normalizedEpisodeId] = {
    checkedAt: new Date().toISOString(),
  };

  saveTverCheckedEpisodeMap(checkedMap);
}

// 90日を過ぎたTVerチェック状態を削除
function cleanupTverCheckedEpisodeMap(keepDays = 90) {
  const checkedMap = loadTverCheckedEpisodeMap();
  const expireTime =
    Date.now() - keepDays * 24 * 60 * 60 * 1000;

  let hasChanged = false;

  Object.keys(checkedMap).forEach((episodeId) => {
    const checkedAtTime =
      new Date(checkedMap[episodeId]?.checkedAt).getTime();

    if (
      Number.isNaN(checkedAtTime) ||
      checkedAtTime < expireTime
    ) {
      delete checkedMap[episodeId];
      hasChanged = true;
    }
  });

  if (hasChanged) {
    saveTverCheckedEpisodeMap(checkedMap);
  }
}

