// ==================================================
// home.js
// ホーム画面のイベント・ホームからの共有処理を管理するファイル
// ==================================================

// ==================================================
// ホーム画面イベント登録
// ==================================================
// app.js から呼び出して、ホーム画面で使うクリックイベントをまとめて登録する
function bindHomeEvents() {
  // ==================================================
  // 開始ボタン
  // ==================================================

  window.addEventListener("resize", fitRoutineStartButtonLabel);
  if (typeof ResizeObserver === "function" && startRoutineButtonElement) {
    const observer = new ResizeObserver(fitRoutineStartButtonLabel);
    observer.observe(startRoutineButtonElement);
  }
  document.fonts?.ready.then(fitRoutineStartButtonLabel);
  document.getElementById("routineStartChoice")?.addEventListener("change", (event) => {
    saveRoutineStartPreference(event.target.value);
    refreshRoutineModeChoice();
  });
  addClickEvent(document.getElementById("routineSelectSettingsLink"), () => {
    openSettingModal();
    showSettingModalPage("select");
  });
  addClickEvent(startRoutineButtonElement, async () => {
    const choice = document.getElementById("routineStartChoice");
    const startChoice = choice && !choice.parentElement.classList.contains("hidden") ? choice.value : "auto";
    const availability = getRoutineModeAvailability(startChoice);
    if (availability.needsSetup) {
      openSettingModal();
      showSettingModalPage("select");
      return;
    }
    if (!availability.enabled) {
      refreshRoutineModeChoice();
      return;
    }
    // 全クリア後は、当日のカードを表示。未獲得ならFinish画面で獲得する。
    if (startChoice === "reward" && typeof getReward01Eligibility === "function" && getReward01Eligibility().eligible) {
      const dayKey = getDailyTaskDayKey();
      const earned = loadReward01Cards().some((card) => card.dayKey === dayKey);
      if (earned) {
        openReward01Card(dayKey);
      } else {
        showPlaceholderNextStep(MESSAGES.finish);
      }
      return;
    }

    // アプリ開始ログを送信する
    // ログ送信に失敗してもユーザー操作は止めない
    sendStartLog().catch((error) => {
      console.error("startError", error);
    });

    // 通常／セレクトモードに応じた最初の画面へ進む
    await startRoutineByCurrentMode(startChoice);
  });
    // ==================================================
  // ホーム画面のお知らせボタン
  // ==================================================
  initHomeUpdateNotice();
  // ==================================================
  // ホーム画面のSNS共有ボタン
  // ==================================================

  // ホーム上部の共有ボタン押下時
  addClickEvent(homeTopShareButtonElement, shareAppFromHome);

  // ホーム下部の「このツールを共有」ボタン押下時
  addClickEvent(homeBottomShareButtonElement, shareAppFromHome);
  

  // ==================================================
  //ホームメニュー
  // ==================================================
  addClickEvent(homeMenuButtonElement, openHomeMenu);
  addClickEvent(closeHomeMenuButtonElement, closeHomeMenu);
  addClickEvent(homeMenuOverlayElement, closeHomeMenu);

  bindHomeMenuAccordionEvents();
  bindHomeMenuAnchorEvents();

  addClickEvent(homeMenuSetupButtonElement, () => {
    closeHomeMenu();
    openFirstSetupModal();
  });

  document.getElementById("homeInstallGuideHideCheckbox")?.addEventListener("change", (event) => {
    if (!event.target.checked) return;
    localStorage.setItem(HOME_INSTALL_GUIDE_HIDDEN_KEY, "true");
    updateHomeInstallGuideVisibility();
  });

  addClickEvent(document.getElementById("homeMenuShowInstallGuideButton"), () => {
    localStorage.removeItem(HOME_INSTALL_GUIDE_HIDDEN_KEY);
    updateHomeInstallGuideVisibility();
    closeHomeMenu();
    homeInstallGuideCardElement?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  addClickEvent(homeMenuUsageButtonElement, () => {
    closeHomeMenu();
    openUsageModal();
  });

  addClickEvent(homeMenuShareButtonElement, () => {
    closeHomeMenu();
    shareAppFromHome();
  });

  // ==================================================
  // おかわりDaily直行リンク
  // ==================================================
  bindHomeDailyJumpEvents();
  document.querySelectorAll("[data-home-scroll-target]").forEach(button => {
    button.addEventListener("click", () => {
      const id = button.dataset.homeScrollTarget;
      scrollHomeToElement(id === "homeDailyExtraCard" && !isVisibleHomeSection(id) ? "homeSubscriptionCard" : id);
    });
  });

  // ==================================================
  // ホーム限定：上に戻るボタン
  // ==================================================
  bindHomeBackToTopButton();

  // ==================================================
  // ホームのおかわりタスク操作
  // ==================================================
  bindHomeExtraTaskEvents();

  // ==================================================
  // ホーム用リクエスト曲選択
  // ==================================================
  bindHomeRequestSongSelectEvents();
    // ==================================================
  // ホーム：サブスク再生
  // ==================================================
  bindHomeSubscriptionEvents();
  
}

// ==================================================
// ホーム画面からアプリを共有
// ==================================================
// Web Share API が使える環境では共有シートを開く
// 使えない環境ではクリップボードへURLをコピーする
async function shareAppFromHome() {
  // 共有する内容
  const shareData = {
    title: "タムごとDaily",
    text: "3分でラジリク全部終わらせちゃおう！",
    url: "https://seachicken-sz.github.io/secondzDailyRoutine/app/",
  };

  try {
    // Web Share API が使える場合
    // iPhone/Android/PWAなどでは共有シートが開く
    if (navigator.share) {
      await navigator.share(shareData);
      return;
    }

    // Web Share API が使えない場合
    // 共有文 + URL をクリップボードへコピーする
    await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`);

    // コピーできたことをユーザーに伝える
    alert("共有が使えない環境のため、URLをコピーしました。");
  } catch (error) {
    // ユーザーが共有シートを閉じた場合はエラー扱いにしない
    if (error.name === "AbortError") {
      return;
    }

    // それ以外の共有失敗・コピー失敗はログに出して通知する
    console.error(error);
    alert("共有に失敗しました。");
  }
}

// おかわりDaily直行リンククリックイベント
function bindHomeDailyJumpEvents() {
  if (!homeDailyJumpButtonElement) {
    return;
  }

  homeDailyJumpButtonElement.addEventListener("click", () => {
    scrollHomeToElement("homeDailyExtraCard");
  });
}

// ホーム画面内で指定要素までスクロール
function scrollHomeToElement(targetId) {
  const target = document.getElementById(targetId);

  if (!homeStepElement || !target) {
    return;
  }

  const homeRect = homeStepElement.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const currentScrollTop = homeStepElement.scrollTop;
  const targetScrollTop = currentScrollTop + targetRect.top - homeRect.top - 12;

  homeStepElement.scrollTo({
    top: targetScrollTop,
    behavior: "smooth",
  });
}

// ==================================================
// ホーム限定：上に戻るボタン
// ==================================================

function bindHomeBackToTopButton() {
  if (!homeStepElement || !homeBackToTopButtonElement) {
    return;
  }

  homeStepElement.addEventListener("scroll", () => {
    const shouldShow =
      !homeStepElement.classList.contains("hidden") &&
      homeStepElement.scrollTop > 260;

    homeBackToTopButtonElement.classList.toggle("hidden", !shouldShow);
  });

  homeBackToTopButtonElement.addEventListener("click", () => {
    homeStepElement.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  });
}

// ==================================================
// ホーム：おかわりタスク共通
// ==================================================

let HOME_EXTRA_DAILY_TASKS = [];
const FAVORITE_DAILY_KEY = "favoriteDailyTaskIds";
function getFavoriteDailyKey(task) {
  return (task._localTask === true || isEnabledLocalItem(task) ? "local:" : "daily:") + getDailyTaskStorageKey(task);
}
function readFavoriteDailyKeys() {
  try { const keys = JSON.parse(localStorage.getItem(FAVORITE_DAILY_KEY) || "[]"); return Array.isArray(keys) ? keys : []; }
  catch { return []; }
}
function updateFavoriteDailyButton(button, task) {
  const active = readFavoriteDailyKeys().includes(getFavoriteDailyKey(task));
  button.textContent = active ? "お気に入り解除" : "お気に入り登録";
  button.setAttribute("aria-pressed", String(active));
}
function toggleFavoriteDailyTask(task) {
  const key = getFavoriteDailyKey(task);
  const keys = readFavoriteDailyKeys();
  const active = keys.includes(key);
  if (active && !confirm("お気に入りから解除しますか？")) return false;
  try { localStorage.setItem(FAVORITE_DAILY_KEY, JSON.stringify(active ? keys.filter(k => k !== key) : [...keys, key])); }
  catch { alert("お気に入りを保存できませんでした。"); return false; }
  return true;
}
const OSHIREQ_MAP_FAVORITE_KEY = "oshireqMapFavorite";
function isOshireqMapFavorite() { return localStorage.getItem(OSHIREQ_MAP_FAVORITE_KEY) === "true"; }
function syncOshireqMapFavoriteButtons() {
  document.querySelectorAll("[data-oshireq-map-favorite]").forEach(button => {
    const active = isOshireqMapFavorite();
    button.textContent = (button.dataset.oshireqMapFavorite === "full" ? "推しリクMAPを" : "") + (active ? "お気に入り解除" : "お気に入り登録");
    button.setAttribute("aria-pressed", String(active));
    button.onclick = toggleOshireqMapFavorite;
  });
}
function toggleOshireqMapFavorite() {
  const active = isOshireqMapFavorite();
  if (active && !confirm("お気に入りから解除しますか？")) return;
  try { localStorage.setItem(OSHIREQ_MAP_FAVORITE_KEY, String(!active)); }
  catch { alert("お気に入りを保存できませんでした。"); return; }
  renderHomeDailyExtraList(state.dailyGroups || []);
  syncOshireqMapFavoriteButtons();
}
function renderFavoriteDailyTasks(groups) {
  const list = document.getElementById("homeFavoriteDailyList");
  const card = document.getElementById("homeFavoriteDailyCard");
  if (!list || !card) return;
  list.querySelectorAll(".daily-task-copy-preview").forEach(disposeHomeDailyRequestEditor);
  list.replaceChildren();
  HOME_EXTRA_FAVORITE_USEN_TASKS = [];
  const tasks = new Map();
  (groups || []).forEach(group => getDailyGroupItems(group).forEach(task => tasks.set(getFavoriteDailyKey(task), task)));
  readFavoriteDailyKeys().forEach(key => {
    const original = tasks.get(key);
    if (!original) return;
    const task = { ...original };
    const index = HOME_EXTRA_DAILY_TASKS.length;
    HOME_EXTRA_DAILY_TASKS.push(task);
    list.appendChild(createHomeExtraTaskDetail({ task, source: "daily", index, favorite: true }));
  });
  const songs = state.requestSongs || [];
  readUsenFavoriteKeys().forEach(key => {
    const song = songs.find(s => usenModeSongId(s) === key);
    if (!song || !usenModeSafeSongUrl(song)) return;
    const task = buildHomeUsenTaskFromSelectedSong(song);
    const index = HOME_EXTRA_FAVORITE_USEN_TASKS.length;
    HOME_EXTRA_FAVORITE_USEN_TASKS.push(task);
    list.appendChild(createHomeExtraTaskDetail({ task, source: "usen", index, favorite: true }));
  });
  if (isOshireqMapFavorite()) {
    const details = document.createElement("details");
    details.className = "home-extra-task-detail";
    details.open = Boolean(HOME_DAILY_EXTRA_TASK_OPEN_MAP.favorite_oshireq_map);
    details.addEventListener("toggle", () => { HOME_DAILY_EXTRA_TASK_OPEN_MAP.favorite_oshireq_map = details.open; });
    details.innerHTML = '<summary class="home-extra-task-summary"><span class="home-extra-task-summary-label">推しリクMAP</span></summary><div class="home-extra-task-body"><div class="notice-box home-extra-task-comment">このMAPから「推せる店」を選んでリクエストを受け取り投票♪</div><div class="home-extra-task-actions"><button type="button" class="primary-button compact-button">推しリクMAPを開く</button><button type="button" class="secondary-button compact-button" data-oshireq-map-favorite="">お気に入り解除</button></div></div>';
    details.querySelector(".primary-button").onclick = () => openExternalTaskUrl("https://map.usenspot.com/oshireq");
    list.appendChild(details);
  }
  syncOshireqMapFavoriteButtons();
  card.classList.toggle("hidden", !list.childElementCount);
}
let HOME_EXTRA_ONCE_TASKS = [];
let HOME_EXTRA_USEN_TASKS = [];
let HOME_EXTRA_FAVORITE_USEN_TASKS = [];
function createHomeExtraIconRow(x, threads, favorite) {
  const row = document.createElement("div");
  row.className = "home-extra-icon-row";
  const buttons = [[x, "twitter-x"], [threads, "threads"]];
  if (favorite) buttons.push([favorite, favorite.getAttribute("aria-pressed") === "true" ? "heart-fill" : "heart"]);
  else row.classList.add("home-extra-icon-row-two");
  buttons.forEach(([button, icon]) => {
    const label = button.textContent;
    button.setAttribute("aria-label", label);
    button.title = label;
    button.innerHTML = '<i class="bi bi-' + icon + '" aria-hidden="true"></i>';
    if (button === favorite) button.classList.add("home-extra-favorite-icon");
    row.appendChild(button);
  });
  return row;
}
function createUsenFavoriteButton(task) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "secondary-button compact-button";
  const key = usenModeSongId(task.song);
  const active = readUsenFavoriteKeys().includes(key);
  button.textContent = active ? "お気に入り解除" : "お気に入り登録";
  button.setAttribute("aria-pressed", String(active));
  button.onclick = () => { if (toggleUsenFavoriteKey(key)) { renderHomeUsenExtraList(); renderHomeDailyExtraList(state.dailyGroups || []); } };
  return button;
}

// USEN疑似タスクGroupの開閉状態
// プルダウン変更で再描画しても、開いていたら開いたままにする
let HOME_USEN_EXTRA_GROUP_OPEN = false;
// おかわりDailyのグループ開閉状態
// 再描画しても開いていたグループを開いたままにする
const HOME_DAILY_EXTRA_GROUP_OPEN_MAP = {};

// おかわりDailyのタスク詳細開閉状態
// 再描画しても開いていたタスクを開いたままにする
const HOME_DAILY_EXTRA_TASK_OPEN_MAP = {};

// sectionを表示/非表示にする
function toggleHomeExtraSection(cardElement, shouldShow) {
  if (!cardElement) {
    return;
  }

  cardElement.classList.toggle("hidden", !shouldShow);
}

// タスク名取得
function getHomeExtraTaskName(task, source) {
  if (source === "daily") {
    return getDailyTaskItemName(task);
  }

  if (source === "usen") {
    return task?.name || "USEN推し活リクエスト";
  }

  return task?.name || "名称未設定";
}

// タスクURL取得
function getHomeExtraTaskUrl(task, source) {
  if (source === "daily") {
    return getDailyTaskItemUrl(task);
  }

  if (source === "usen") {
    return task?.url || "";
  }

  return task?.url || "";
}

// タスク説明文取得
function getHomeExtraTaskComment(task, source) {
  if (source === "daily") {
    return task?.comment || "ページを開いてタスクを完了してください。";
  }

  if (source === "usen") {
    if (task?.url) {
      return `${task.songName}をUSEN推し活リクエストできます。\nページを開いてリクエストしてください。`;
    }

    return `${task.songName}はUSEN推し活リクエスト非対応です。`;
  }

  return buildOnceTaskMessage(task);
}

// once/daily判定
// 既存JSONの repeatType と、今後の type の両方に対応する
function getHomeTaskRepeatType(task) {
  return task?.type || task?.repeatType || "daily";
}

// ホーム用：一度きりタスクが完了済みか判定
function isHomeOnceTaskDone(task) {
  if (getHomeTaskRepeatType(task) !== "once") {
    return false;
  }

  const taskId = getTaskStorageId(task);

  if (!taskId) {
    return false;
  }

  const doneMap = loadOnceTaskDoneMap();

  return Boolean(doneMap[taskId]);
}

// ホーム用：一度きりタスクを完了済みにする
function markHomeOnceTaskDone(task) {
  if (getHomeTaskRepeatType(task) !== "once") {
    return;
  }

  const taskId = getTaskStorageId(task);

  if (!taskId) {
    console.warn("type/repeatType: once のタスクに id がありません", task);
    return;
  }

  const doneMap = loadOnceTaskDoneMap();

  doneMap[taskId] = {
    doneAt: new Date().toISOString(),
    expiresAt: getOnceTaskExpiresAt(task),
  };

  saveOnceTaskDoneMap(doneMap);
}

// source/index からタスク取得
function getHomeExtraTaskBySource(source, index) {
  const taskIndex = Number(index);

  if (Number.isNaN(taskIndex)) {
    return null;
  }

  if (source === "daily") {
    return HOME_EXTRA_DAILY_TASKS[taskIndex] || null;
  }

  if (source === "once") {
    return HOME_EXTRA_ONCE_TASKS[taskIndex] || null;
  }

  if (source === "usen") {
    return HOME_EXTRA_USEN_TASKS[taskIndex] || null;
  }

  return null;
}

// おかわりDaily用：グループ開閉状態キー
function getHomeDailyExtraGroupOpenKey(group, groupIndex) {
  return group?.id || group?.listName || `group_${groupIndex}`;
}

// おかわりDaily用：タスク詳細開閉状態キー
function getHomeDailyExtraTaskOpenKey(task, source, index) {
  const taskId =
    task?.id ||
    task?.itemId ||
    task?.["short-name"] ||
    task?.shortName ||
    task?.name ||
    "";

  return `${source}_${taskId || index}`;
}

// タスク詳細DOMを作る
// 通常Daily/期間限定用。USEN疑似タスクは1段表示にしたいため専用描画で作る。
// タスク詳細DOMを作る
// 通常Daily/期間限定用。USEN疑似タスクは1段表示にしたいため専用描画で作る。
function createHomeExtraTaskDetail({ task, source, index, favorite = false }) {
  const details = document.createElement("details");
  details.className = "home-extra-task-detail";

  const taskOpenKey = favorite && source === "usen" ? "favorite_usen_" + usenModeSongId(task.song) : (favorite ? "favorite_" : "") + getHomeDailyExtraTaskOpenKey(task, source, index);

  if (source === "daily" || favorite) {
    details.open = Boolean(HOME_DAILY_EXTRA_TASK_OPEN_MAP[taskOpenKey]);
  }

  const isDone =
    (source === "daily" || (favorite && source === "usen")) &&
    typeof isDailyTaskDone === "function" &&
    isDailyTaskDone(task);

  details.classList.toggle("is-daily-done", isDone);

  details.addEventListener("toggle", () => {
    if (source !== "daily" && !favorite) {
      return;
    }

    HOME_DAILY_EXTRA_TASK_OPEN_MAP[taskOpenKey] = details.open;
  });

  const summary = document.createElement("summary");
  summary.className = "home-extra-task-summary";

  const summaryLabel = document.createElement("span");
  summaryLabel.className = "home-extra-task-summary-label";
  summaryLabel.textContent = getHomeExtraTaskName(task, source);

  const doneMark = document.createElement("span");
  doneMark.className = "home-extra-task-done-mark show-when-daily-done";
  doneMark.textContent = "✅";
  doneMark.setAttribute("aria-label", "本日実行済み");

  summary.appendChild(summaryLabel);
  summary.appendChild(doneMark);

  const body = document.createElement("div");
  body.className = "home-extra-task-body";

  const comment = document.createElement("div");
  comment.className = "notice-box home-extra-task-comment";
  comment.textContent = normalizeDisplayNewlines(getHomeExtraTaskComment(task, source));

  if (source === "daily" && task["input-flag"] === true) {
    task._preparedHomeCopyText = buildHomeDailyTaskCopyText(task);
  } else {
    task._preparedHomeCopyText = "";
  }

  const copyPreview = createHomeDailyTaskCopyPreview(task, source);

  const actionArea = document.createElement("div");
  actionArea.className = "home-extra-task-actions";

  const openButton = document.createElement("button");
  openButton.type = "button";
  openButton.className = "primary-button compact-button";
  openButton.textContent = "ページを開く";
  openButton.dataset.homeExtraAction = "open";
  openButton.dataset.source = source;
  openButton.dataset.index = String(index);

  const shareXButton = document.createElement("button");
  shareXButton.type = "button";
  shareXButton.className = "secondary-button compact-button";
  shareXButton.textContent = "このタスクをXでシェア";
  shareXButton.dataset.homeExtraAction = "share-x";
  shareXButton.dataset.source = source;
  shareXButton.dataset.index = String(index);

  const shareThreadsButton = document.createElement("button");
  shareThreadsButton.type = "button";
  shareThreadsButton.className = "secondary-button compact-button";
  shareThreadsButton.textContent = "コピーしてThreadsを開く";
  shareThreadsButton.dataset.homeExtraAction = "share-threads";
  shareThreadsButton.dataset.source = source;
  shareThreadsButton.dataset.index = String(index);

  if (favorite && source === "usen") {
    [openButton, shareXButton, shareThreadsButton].forEach(button => { button.dataset.favoriteUsen = "true"; });
    actionArea.appendChild(openButton);
    actionArea.appendChild(createUsenFavoriteButton(task));
    body.appendChild(actionArea);
    details.append(summary, body);
    return details;
  }
  const taskUrl = getHomeExtraTaskUrl(task, source);

  if (!taskUrl) {
    openButton.classList.add("hidden");
  }

  actionArea.appendChild(openButton);
  if (!favorite && source !== "daily") {
    actionArea.appendChild(shareXButton);
    actionArea.appendChild(shareThreadsButton);
  }

  if (source === "daily") {
    const favoriteButton = document.createElement("button");
    favoriteButton.type = "button";
    favoriteButton.className = "secondary-button compact-button";
    updateFavoriteDailyButton(favoriteButton, task);
    favoriteButton.addEventListener("click", () => {
      if (toggleFavoriteDailyTask(task)) renderHomeDailyExtraList(state.dailyGroups || []);
    });
    if (favorite) actionArea.appendChild(favoriteButton);
    else actionArea.appendChild(createHomeExtraIconRow(shareXButton, shareThreadsButton, favoriteButton));
    details.classList.add("home-extra-task-has-last-run");
    const lastRun = createDailyLastRunLabel(task);
    lastRun.style.marginBottom = "6.5px";
    body.appendChild(lastRun);
  }
  body.appendChild(comment);

  if (copyPreview) {
    body.appendChild(copyPreview);
  }

  body.appendChild(actionArea);

  details.appendChild(summary);
  details.appendChild(body);

  return details;
}

// おかわりDaily用：コピー内容プレビューDOMを作る
function createHomeDailyTaskCopyPreview(task, source) {
  if (source !== "daily") {
    return null;
  }

  if (task?.["input-flag"] !== true) {
    return null;
  }

  const copyText = task._preparedHomeCopyText || "";

  if (!copyText && !canEditDailyRequest(task)) {
    return null;
  }

  const previewArea = document.createElement("div");
  previewArea.className = "daily-task-copy-preview";

  const beforeNote = document.createElement("p");
  beforeNote.className = "daily-task-copy-preview-note";
  beforeNote.textContent = "「ページを開く」を押すと以下がコピーされます。";

  const previewText = document.createElement("div");
  previewText.className = "daily-task-copy-preview-text";
  previewText.textContent = copyText;

  previewArea.appendChild(beforeNote);
  previewArea.appendChild(previewText);
  if (canEditDailyRequest(task)) bindHomeDailyRequestEditor(previewArea, beforeNote, previewText, task);

  return previewArea;
}

// 今日、daily系グループが1つ以上完了しているかをbodyクラスへ反映する
function updateDailyStartedTodayClass() {
  const hasDoneDailyGroup =
    typeof isAnyDailyGroupDoneToday === "function" &&
    isAnyDailyGroupDoneToday(state.dailyGroups || []);

  const hasDoneUsenGroup =
    HOME_EXTRA_USEN_TASKS.some((task) => {
      return typeof isDailyTaskDone === "function" && isDailyTaskDone(task);
    });

  const isStarted = hasDoneDailyGroup || hasDoneUsenGroup;

  document.body.classList.toggle("daily-started-today", isStarted);
  updateStartRoutineButtonLabel();
}

// ==================================================
// ホーム：おかわりDaily シェア画像
// ==================================================

// おかわりDaily用：完了済みタスクだけをシェア画像用に集める
function buildCompletedHomeDailyShareImageItems() {
  const items = [];

  (state.dailyGroups || []).forEach((group) => {
    const groupItems = getDailyGroupItems(group);

    groupItems.forEach((task) => {
      const isDone =
        typeof isDailyTaskDone === "function" &&
        isDailyTaskDone(task);

      if (!isDone) {
        return;
      }

      const name =
        task?.imageText ||
        task?.["short-name"] ||
        task?.shortName ||
        getHomeExtraTaskName(task, "daily");

      if (!name) {
        return;
      }

      items.push({
        label: name,
        name,
        group: group?.listName || "",
        done: true,
        type: "homeDaily",
      });
    });
  });

  HOME_EXTRA_USEN_TASKS.forEach((task) => {
    const isDone =
      typeof isDailyTaskDone === "function" &&
      isDailyTaskDone(task);

    if (!isDone) {
      return;
    }

    const name =
      task?.imageText ||
      task?.shortName ||
      task?.name ||
      "USEN推し活リクエスト";

    items.push({
      label: name,
      name,
      group: "USEN推し活リクエスト",
      done: true,
      type: "homeUsen",
    });
  });

  return items;
}

// おかわりDaily用：シェア画像ボタンを作る
function createHomeDailyShareImageButton() {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "primary-button";
  button.textContent = "画像で共有する";

  button.addEventListener("click", () => {
    const completedItems = buildCompletedHomeDailyShareImageItems();

    if (completedItems.length === 0) {
      alert("完了済みのタスクがまだありません。");
      return;
    }

    if (typeof window.openShareImageModal !== "function") {
      alert("画像作成機能の読み込みに失敗しました。ページを再読み込みしてください。");
      return;
    }

    window.openShareImageModal({
      source: "homeDaily",
      titleText: "タスク完了！",
      items: completedItems,
    });
  });

  return button;
}

// おかわりDaily用：シェア画像ボタンをリスト末尾に追加
function appendHomeDailyShareImageButton() {
  if (!homeDailyExtraListElement) {
    return;
  }

  const completedItems = buildCompletedHomeDailyShareImageItems();

  if (completedItems.length === 0) {
    return;
  }

  const buttonArea = document.createElement("div");
  buttonArea.className = "home-extra-task-actions";

  buttonArea.appendChild(createHomeDailyShareImageButton());
  homeDailyExtraListElement.appendChild(buttonArea);
}

// ==================================================
// ホーム：おかわりDaily
// ==================================================

function renderHomeDailyExtraList(groups) {
  if (!homeDailyExtraListElement) {
    return;
  }

  homeDailyExtraListElement.querySelectorAll(".daily-task-copy-preview").forEach(disposeHomeDailyRequestEditor);
  HOME_EXTRA_DAILY_TASKS = [];
  homeDailyExtraListElement.innerHTML = "";

  if (!Array.isArray(groups) || groups.length === 0) {
    renderFavoriteDailyTasks([]);
    const hasUsenTasks = HOME_EXTRA_USEN_TASKS.length > 0;
    toggleHomeExtraSection(homeDailyExtraCardElement, hasUsenTasks);
    appendHomeDailyShareImageButton();
    updateDailyStartedTodayClass();
    updateHomeDailyJumpVisibility();
    return;
  }

  groups.forEach((group, groupIndex) => {
    const items = getDailyGroupItems(group);

    if (items.length === 0) {
      return;
    }

    const isGroupDone =
      typeof isDailyGroupDone === "function" && isDailyGroupDone(group);

    const groupDetails = document.createElement("details");
    groupDetails.className = "home-extra-group";
    groupDetails.classList.toggle("is-daily-done", isGroupDone);

    const groupOpenKey = getHomeDailyExtraGroupOpenKey(group, groupIndex);

    groupDetails.open = Boolean(HOME_DAILY_EXTRA_GROUP_OPEN_MAP[groupOpenKey]);
    
    groupDetails.addEventListener("toggle", () => {
      HOME_DAILY_EXTRA_GROUP_OPEN_MAP[groupOpenKey] = groupDetails.open;
    });

    const summary = document.createElement("summary");
    summary.className = "home-extra-group-summary";

    const summaryLabel = document.createElement("span");
    summaryLabel.className = "home-extra-group-summary-label";
    summaryLabel.textContent = group.listName || "グループ未設定";

    const doneMark = document.createElement("span");
    doneMark.className = "home-extra-group-done-mark show-when-daily-done";
    doneMark.textContent = "✅";
    doneMark.setAttribute("aria-label", "本日実行済み");

    summary.appendChild(summaryLabel);
    summary.appendChild(doneMark);

    const taskList = document.createElement("div");
    taskList.className = "home-extra-group-body";

    items.forEach((item) => {
      const index = HOME_EXTRA_DAILY_TASKS.length;
      HOME_EXTRA_DAILY_TASKS.push(item);

      taskList.appendChild(
        createHomeExtraTaskDetail({
          task: item,
          source: "daily",
          index,
        })
      );
    });

    groupDetails.appendChild(summary);
    groupDetails.appendChild(taskList);
    homeDailyExtraListElement.appendChild(groupDetails);
  });

  renderFavoriteDailyTasks(groups);
  appendHomeDailyShareImageButton();

  const hasDailyTasks = HOME_EXTRA_DAILY_TASKS.length > 0;
  const hasUsenTasks = HOME_EXTRA_USEN_TASKS.length > 0;

  toggleHomeExtraSection(homeDailyExtraCardElement, hasDailyTasks || hasUsenTasks);
  updateDailyStartedTodayClass();
  updateHomeDailyJumpVisibility();
}

// ==================================================
// ホーム：USEN推し活リクエスト疑似タスク
// ==================================================

function buildHomeUsenTaskFromSelectedSong(song = getHomeSelectedRequestSong()) {

  if (!song || !song.name) {
    return null;
  }

  const rawUrl = String(song.url || "").trim();
  const hasUrl = rawUrl !== "";

  return {
    // USENは曲ごとではなく、18時切替の1日単位で「1回でもやったら完了」にする
    id: "home_usen_request",
    name: `USEN推し活リクエスト：${song.name}`,
    shortName: "USEN推し活リクエスト",
    songName: song.name,
    song,
    url: hasUrl ? buildRequestSongUrl(rawUrl) : "",
    repeatType: "daily",
    inputFlag: false,
    isUsenTask: true,
  };
}

function renderHomeUsenExtraList() {
  if (!homeUsenExtraListElement) {
    return;
  }

  HOME_EXTRA_USEN_TASKS = [];
  homeUsenExtraListElement.innerHTML = "";

  const task = buildHomeUsenTaskFromSelectedSong();

  if (!task) {
    const hasDailyTasks = HOME_EXTRA_DAILY_TASKS.length > 0;
    toggleHomeExtraSection(homeDailyExtraCardElement, hasDailyTasks);
    updateDailyStartedTodayClass();
    updateHomeDailyJumpVisibility();
    return;
  }

  const isGroupDone =
    typeof isDailyTaskDone === "function" && isDailyTaskDone(task);

  const groupDetails = document.createElement("details");
  groupDetails.className = "home-extra-group home-usen-extra-group";
  groupDetails.classList.toggle("is-daily-done", isGroupDone);
  groupDetails.open = HOME_USEN_EXTRA_GROUP_OPEN;

  groupDetails.addEventListener("toggle", () => {
    HOME_USEN_EXTRA_GROUP_OPEN = groupDetails.open;
  });

  const summary = document.createElement("summary");
  summary.className = "home-extra-group-summary";

  const summaryLabel = document.createElement("span");
  summaryLabel.className = "home-extra-group-summary-label";
  summaryLabel.textContent = "USEN推し活リクエスト";

  const doneMark = document.createElement("span");
  doneMark.className = "home-extra-group-done-mark show-when-daily-done";
  doneMark.textContent = "✅";
  doneMark.setAttribute("aria-label", "本日実行済み");

  summary.appendChild(summaryLabel);
  summary.appendChild(doneMark);

  const taskBody = document.createElement("div");
  taskBody.className = "home-extra-group-body home-usen-extra-body";

  const taskTitle = document.createElement("p");
  taskTitle.className = "home-usen-task-title";
  taskTitle.textContent = task.name;

  const comment = document.createElement("div");
  comment.className = "notice-box home-extra-task-comment";
  comment.textContent = normalizeDisplayNewlines(getHomeExtraTaskComment(task, "usen"));

  const actionArea = document.createElement("div");
  actionArea.className = "home-extra-task-actions";

  const index = HOME_EXTRA_USEN_TASKS.length;
  HOME_EXTRA_USEN_TASKS.push(task);

  const openButton = document.createElement("button");
  openButton.type = "button";
  openButton.className = "primary-button compact-button";
  openButton.textContent = task.url ? "ページを開く" : "USEN非対応";
  openButton.dataset.homeExtraAction = "open";
  openButton.dataset.source = "usen";
  openButton.dataset.index = String(index);

  if (!task.url) {
    openButton.disabled = true;
    openButton.classList.add("is-disabled");
  }

  const shareXButton = document.createElement("button");
  shareXButton.type = "button";
  shareXButton.className = "secondary-button compact-button";
  shareXButton.textContent = "このタスクをXでシェア";
  shareXButton.dataset.homeExtraAction = "share-x";
  shareXButton.dataset.source = "usen";
  shareXButton.dataset.index = String(index);

  const shareThreadsButton = document.createElement("button");
  shareThreadsButton.type = "button";
  shareThreadsButton.className = "secondary-button compact-button";
  shareThreadsButton.textContent = "コピーしてThreadsを開く";
  shareThreadsButton.dataset.homeExtraAction = "share-threads";
  shareThreadsButton.dataset.source = "usen";
  shareThreadsButton.dataset.index = String(index);

  actionArea.appendChild(openButton);
  actionArea.appendChild(createHomeExtraIconRow(shareXButton, shareThreadsButton, task.url ? createUsenFavoriteButton(task) : null));
  taskBody.appendChild(taskTitle);
  taskBody.appendChild(comment);
  taskBody.appendChild(actionArea);

  groupDetails.appendChild(summary);
  groupDetails.appendChild(taskBody);
  homeUsenExtraListElement.appendChild(groupDetails);

  const hasDailyTasks = HOME_EXTRA_DAILY_TASKS.length > 0;
  const hasUsenTasks = HOME_EXTRA_USEN_TASKS.length > 0;

  toggleHomeExtraSection(homeDailyExtraCardElement, hasDailyTasks || hasUsenTasks);
  updateDailyStartedTodayClass();
  updateHomeDailyJumpVisibility();
}

// ==================================================
// ホーム：期間限定
// ==================================================

function renderHomeOnceMoreList(tasks) {
  if (!homeOnceMoreListElement) {
    return;
  }

  HOME_EXTRA_ONCE_TASKS = [];
  homeOnceMoreListElement.innerHTML = "";

  const executableTasks = getExecutableHomeOnceMoreTasks(tasks);

  if (executableTasks.length === 0) {
    toggleHomeExtraSection(homeOnceMoreCardElement, false);
    return;
  }

  executableTasks.forEach((task) => {
    const index = HOME_EXTRA_ONCE_TASKS.length;
    HOME_EXTRA_ONCE_TASKS.push(task);

    homeOnceMoreListElement.appendChild(
      createHomeExtraTaskDetail({
        task,
        source: "once",
        index,
      })
    );
  });

  toggleHomeExtraSection(homeOnceMoreCardElement, true);
}

function getExecutableHomeOnceMoreTasks(tasks) {
  if (!Array.isArray(tasks)) {
    return [];
  }

  return tasks.filter((task) => {
    if (!task || !task.name) {
      return false;
    }

    // loadOnceTasks() でも期間内に絞っているが、念のためここでも判定
    if (!isWithinPeriod(task.from, task.to)) {
      return false;
    }

    const repeatType = getHomeTaskRepeatType(task);

    // onceは一度も実行していないものだけ
    if (repeatType === "once") {
      return !isHomeOnceTaskDone(task);
    }

    // dailyは期間内なら表示
    return repeatType === "daily";
  });
}

// ==================================================
// ホーム：おかわりタスク操作
// ==================================================

function bindHomeExtraTaskEvents() {
  bindHomeExtraListEvents(homeUsenExtraListElement);
  bindHomeExtraListEvents(homeDailyExtraListElement);
  bindHomeExtraListEvents(document.getElementById("homeFavoriteDailyList"));
  bindHomeExtraListEvents(homeOnceMoreListElement);
}

function bindHomeExtraListEvents(container) {
  if (!container) {
    return;
  }

  container.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-home-extra-action]");

    if (!button) {
      return;
    }

    const task = button.dataset.favoriteUsen === "true" ? HOME_EXTRA_FAVORITE_USEN_TASKS[Number(button.dataset.index)] : getHomeExtraTaskBySource(
      button.dataset.source,
      button.dataset.index
    );

    if (!task) {
      return;
    }

    const action = button.dataset.homeExtraAction;

    if (
      button.disabled ||
      (button.dataset.source === "usen" &&
        (action === "share-x" || action === "share-threads") &&
        !getHomeExtraTaskUrl(task, "usen"))
    ) {
      return;
    }

    if (action === "open") {
      await openHomeExtraTaskPage(task, button.dataset.source);
      return;
    }

    if (action === "share-x") {
      openHomeExtraTaskXPost(task, button.dataset.source);
      return;
    }

    if (action === "share-threads") {
      await openHomeExtraTaskThreads(task, button.dataset.source);
    }
  });
}

async function openHomeExtraTaskPage(task, source) {
  const taskUrl = getHomeExtraTaskUrl(task, source);

  if (source === "usen" && !taskUrl) {
    alert(`${task.songName || "この曲"}はUSEN推し活リクエスト非対応です。`);
    return;
  }

  if (!taskUrl) {
    return;
  }

  // デイリーで入力補助が必要な場合は、表示時点で確定済みのコピー文を使う
  if (source === "daily" && task["input-flag"] === true) {
    const copyText = task._preparedHomeCopyText || "";

    if (copyText) {
      try {
        await navigator.clipboard.writeText(copyText);
      } catch (error) {
        console.error(error);
        alert("コピーに失敗しました。ページを開く前にもう一度試してください。");
        return;
      }
    }
  }

  try {
    const logPromises = [];

    if (typeof sendHomeTaskLog === "function") {
      logPromises.push(
        sendHomeTaskLog(task, {
          source,
          url: taskUrl,
        })
      );
    }

    if (
      source === "daily" &&
      task["input-flag"] === true &&
      typeof sendRequestSongLog === "function"
    ) {
      const selectedSong = getHomeSelectedRequestSong();

      if (selectedSong) {
        logPromises.push(sendRequestSongLog(selectedSong));
      }
    }

    if (
      source === "usen" &&
      task.song &&
      typeof sendRequestSongLog === "function"
    ) {
      logPromises.push(sendRequestSongLog(task.song));
    }

    if (logPromises.length > 0) {
      await Promise.allSettled(logPromises);
    }
  } catch (error) {
    console.error("homeTask/requestSongログ送信失敗", error);
  }

  // ホームのおかわりDaily/USENから開いたタスクも、18時切替の本日実行済みにする
  if (
    (source === "daily" || source === "usen") &&
    typeof markDailyTaskDone === "function"
  ) {
    markDailyTaskDone(task, source === "usen" ? "homeUsen" : "home");
    updateStartRoutineButtonLabel();
    renderHomeUsenExtraList();
    renderHomeDailyExtraList(state.dailyGroups || []);
  }

  // 期間限定 once は、ホームから開いた時点で実行済みにする
  if (source === "once" && getHomeTaskRepeatType(task) === "once") {
    markHomeOnceTaskDone(task);
    renderHomeOnceMoreList(state.onceTasks || []);
  }

  openExternalTaskUrl(taskUrl);
}

function openHomeExtraTaskXPost(task, source) {
  const postText = buildHomeExtraTaskShareText(task, source, "x");

  if (!postText) {
    return;
  }

  const taskUrl = getHomeExtraTaskUrl(task, source);

  // ホームタスクのSNSシェアログを送信する
  // シェア対象タスクURLも snsShareLog に入れる
  if (typeof sendSnsShareLog === "function") {
    sendSnsShareLog("x", {
      source: `homeTask:${source}`,
      title: getHomeExtraTaskName(task, source),
      url: taskUrl,
    }).catch((error) => {
      console.error("snsShareLog送信失敗", error);
    });
  }

  location.href = X_POST_URL + encodeURIComponent(postText);
}

async function openHomeExtraTaskThreads(task, source) {
  const postText = buildHomeExtraTaskShareText(task, source, "threads");

  if (!postText) {
    return;
  }

  const taskUrl = getHomeExtraTaskUrl(task, source);

  try {
    await navigator.clipboard.writeText(postText);

    if (typeof sendSnsShareLog === "function") {
      sendSnsShareLog("threads", {
        source: `homeTask:${source}`,
        title: getHomeExtraTaskName(task, source),
        url: taskUrl,
      }).catch((error) => {
        console.error("snsShareLog送信失敗", error);
      });
    }

    location.href = THREADS_URL;
  } catch (error) {
    console.error(error);
    alert("コピーに失敗しました。もう一度試してください。");
  }
}

function buildHomeExtraTaskShareText(task, source, platform = "x") {
  if (source === "usen") {
    const taskUrl = getHomeExtraTaskUrl(task, source);
    const lines = [`✅${task.songName}をUSEN推し活リクエスト`];

    if (taskUrl) {
      lines.push(taskUrl);
    }

    lines.push("");
    lines.push("タムごとDailyから応援中👍");
    lines.push(getAppShareUrlByPlatform(platform));

    return lines.join("\n");
  }

  const taskName =
    task?.["short-name"] ||
    task?.shortName ||
    getHomeExtraTaskName(task, source);

  const taskUrl = getHomeExtraTaskUrl(task, source);

  const lines = [`✅${taskName}`];

  if (taskUrl) {
    lines.push(taskUrl);
  }

  lines.push("");
  lines.push("タムごとDailyから応援中👍");
  lines.push(getAppShareUrlByPlatform(platform));

  return lines.join("\n");
}

// ==================================================
// ホーム：コピー用リクエスト曲選択
// ==================================================

let homeRequestSongs = [];
let homeOverrideSongs = [];
let homeRequestSongDayKey = null;
let homeManualRequestSong = null;
let homeRequestSongRefreshPending = false;
const HOME_REQUEST_SONG_STORAGE_KEY = "secondzDailyRoutineHomeRequestSong";

function loadHomeManualRequestSong(dayKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(HOME_REQUEST_SONG_STORAGE_KEY) || "null");
    if (saved?.dayKey === dayKey && saved.song?.name) return saved.song;
  } catch (error) {
    console.warn("おかわりDailyの選曲読み込み失敗", error);
  }
  return null;
}

function saveHomeManualRequestSong(song) {
  homeManualRequestSong = song;
  try {
    if (song) {
      localStorage.setItem(HOME_REQUEST_SONG_STORAGE_KEY, JSON.stringify({
        dayKey: homeRequestSongDayKey,
        song: { name: song.name, url: song.url }
      }));
    } else {
      localStorage.removeItem(HOME_REQUEST_SONG_STORAGE_KEY);
    }
  } catch (error) {
    console.warn("おかわりDailyの選曲保存失敗", error);
  }
}

function syncHomeRequestSongDay() {
  const dayKey = getDailyTaskDayKey();
  if (homeRequestSongDayKey === dayKey) return false;
  homeRequestSongDayKey = dayKey;
  homeManualRequestSong = loadHomeManualRequestSong(dayKey);
  if (!homeManualRequestSong) saveHomeManualRequestSong(null);
  state.homeSelectedRequestSong = homeRequestSongs.find((song) =>
    song.name === homeManualRequestSong?.name && song.url === homeManualRequestSong?.url
  ) || getDefaultHomeRequestSong();
  return true;
}

async function refreshHomeRequestSongDay() {
  if (homeRequestSongDayKey === null || homeRequestSongRefreshPending ||
      homeRequestSongDayKey === getDailyTaskDayKey()) return;
  homeRequestSongRefreshPending = true;
  try {
    state.requestSongs = await loadRequestSongs();
    await initializeHomeRequestSongSelect();
  } catch (error) {
    console.warn("おかわりDailyの選曲更新失敗", error);
  } finally {
    homeRequestSongRefreshPending = false;
  }
}

async function initializeHomeRequestSongSelect() {
  if (!homeRequestSongSelectElement || !homeRequestSongSelectAreaElement) {
    renderHomeDailyExtraList(state.dailyGroups || []);
    return;
  }

  const { overrideSongs, regularSongs } = await loadDailyRequestSongOptions(state.requestSongs);
  homeOverrideSongs = overrideSongs;
  homeRequestSongs = [...overrideSongs, ...regularSongs];
  syncHomeRequestSongDay();
  homeRequestSongSelectElement.innerHTML = "";

  if (homeRequestSongs.length === 0) {
    state.homeSelectedRequestSong = null;
    homeRequestSongSelectAreaElement.classList.add("hidden");
    renderHomeUsenExtraList();
    renderHomeDailyExtraList(state.dailyGroups || []);
    return;
  }

  const previousSong = homeManualRequestSong;
  const manualSong = homeRequestSongs.find((song) =>
    song.name === previousSong?.name && song.url === previousSong?.url
  );
  if (previousSong && !manualSong) saveHomeManualRequestSong(null);
  state.homeSelectedRequestSong = manualSong || getDefaultHomeRequestSong();

  homeRequestSongs.forEach((song, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = song.name;
    option.selected = song === state.homeSelectedRequestSong;
    homeRequestSongSelectElement.appendChild(option);
  });

  homeRequestSongSelectAreaElement.classList.remove("hidden");
  renderHomeUsenExtraList();
  renderHomeDailyExtraList(state.dailyGroups || []);
}

function bindHomeRequestSongSelectEvents() {
  if (!homeRequestSongSelectElement) {
    return;
  }

  homeRequestSongSelectElement.addEventListener("change", () => {
    const selectedIndex = Number(homeRequestSongSelectElement.value);
    syncHomeRequestSongDay();
    state.homeSelectedRequestSong = homeRequestSongs[selectedIndex] || null;
    saveHomeManualRequestSong(state.homeSelectedRequestSong);

    renderHomeUsenExtraList();
    renderHomeDailyExtraList(state.dailyGroups || []);
  });

  setInterval(refreshHomeRequestSongDay, 30000);
  window.addEventListener("pageshow", refreshHomeRequestSongDay);
  window.addEventListener("focus", refreshHomeRequestSongDay);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshHomeRequestSongDay();
  });
}

function getDefaultHomeRequestSong() {
  return (
    homeOverrideSongs[0] ||
    homeRequestSongs.find((song) => song.flag === true) ||
    homeRequestSongs.find((song) => song.name === state.requestSongs[0]?.name) ||
    homeRequestSongs[0] ||
    null
  );
}

function getHomeSelectedRequestSong() {
  return state.homeSelectedRequestSong || getDefaultHomeRequestSong();
}

function getHomeSelectedRequestSongName() {
  const song = getHomeSelectedRequestSong();

  return song?.name || "";
}

function buildHomeDailyTaskCopyText(item) {
  const musicName = getHomeSelectedRequestSongName();
  const template = selectDailyRequestTextTemplate(item, "home_");
  item._preparedHomeCopyTemplate = template;
  if (!musicName && /musicname|［曲名］/.test(template)) return "";
  return normalizeDisplayNewlines(formatRadioRequestText(template, musicName));
}

function refreshHomeDailyTaskCopyTexts(settingKey, exceptTask = null) {
  if (!homeDailyExtraListElement) return;

  HOME_EXTRA_DAILY_TASKS.forEach((task, index) => {
    if (task === exceptTask || getRadioRequestTextSettingKey(task) !== settingKey) return;

    const openButton = homeStepElement.querySelector(
      `[data-home-extra-action="open"][data-source="daily"][data-index="${index}"]`
    );
    const actions = openButton?.closest(".home-extra-task-actions");
    if (!actions) return;

    task._preparedHomeCopyText = buildHomeDailyTaskCopyText(task);
    const oldPreview = actions.parentElement.querySelector(".daily-task-copy-preview");
    if (oldPreview) { disposeHomeDailyRequestEditor(oldPreview); oldPreview.remove(); }
    const preview = createHomeDailyTaskCopyPreview(task, "daily");
    if (preview) actions.before(preview);
  });
}

function openHomeMenu() {
  homeMenuOverlayElement?.classList.remove("hidden");
  homeSlideMenuElement?.classList.remove("hidden");
}

function closeHomeMenu() {
  homeMenuOverlayElement?.classList.add("hidden");
  homeSlideMenuElement?.classList.add("hidden");
}

function bindHomeMenuAccordionEvents() {
  const accordionButtons = document.querySelectorAll("[data-home-menu-accordion]");

  accordionButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.homeMenuAccordion;
      const detail = document.querySelector(`[data-home-menu-detail="${key}"]`);
      const arrow = button.querySelector(".home-menu-arrow");

      if (!detail) {
        return;
      }

      const isOpen = !detail.classList.contains("hidden");

      detail.classList.toggle("hidden", isOpen);

      if (arrow) {
        arrow.textContent = isOpen ? "＋" : "−";
      }
    });
  });
}

function bindHomeMenuAnchorEvents() {
  const menu = document.getElementById("homeSlideMenu");
  if (!menu) return;

  menu.querySelectorAll("[data-home-menu-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.homeMenuMode;
      closeHomeMenu();
      if (mode === "home") {
        showNormalHomeMode();
        homeStepElement.scrollTo({ top: 0, behavior: "smooth" });
      } else if (mode === "tver") {
        setTverModeEnabled(true);
        homeStepElement.scrollTo({ top: 0, behavior: "smooth" });
      } else if (mode === "dreampass") {
        setDreamPassModeEnabled(true);
        homeStepElement.scrollTo({ top: 0, behavior: "smooth" });
      } else if (mode === "usen") {
        setUsenModeEnabled(true);
        homeStepElement.scrollTo({ top: 0, behavior: "smooth" });
      } else if (mode === "radio") {
        setRadioModeEnabled(true);
        homeStepElement.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  });

  menu.querySelectorAll("[data-home-menu-scroll-target]").forEach((button) => {
    button.addEventListener("click", () => {
      const targetId = button.dataset.homeMenuScrollTarget;
      closeHomeMenu();
      // 他のモードでは通常HOMEを表示してから座標を計算する。
      showNormalHomeMode();
      requestAnimationFrame(() => {
        scrollHomeToElement(targetId);
      });
    });
  });
}

function updateHomeDailyJumpVisibility() {
  if (!homeDailyJumpAreaElement) {
    return;
  }

  const shouldShow = isVisibleHomeSection("homeDailyExtraCard");

  homeDailyJumpAreaElement.classList.toggle("hidden", !shouldShow);
}

// ホーム内セクション表示判定
function isVisibleHomeSection(id) {
  const element = document.getElementById(id);

  return Boolean(element && !element.classList.contains("hidden"));
}

// 通常ルートでUSENを実行したときも、ホームのおかわりDaily側USENを完了扱いにする
function markHomeUsenTaskDoneFromRoutine() {
  if (typeof markDailyTaskDone !== "function") {
    return;
  }

  const task = buildHomeUsenTaskFromSelectedSong();

  if (!task) {
    return;
  }

  markDailyTaskDone(task, "homeUsen");
  updateStartRoutineButtonLabel();

  if (typeof renderHomeUsenExtraList === "function") {
    renderHomeUsenExtraList();
  }

  if (typeof updateDailyStartedTodayClass === "function") {
    updateDailyStartedTodayClass();
  }
}

// ==================================================
// ホーム：新規更新のお知らせ
// ==================================================

const HOME_UPDATE_NOTICE_JSON_PATH = "../data/updateNoticeJson.json";
const HOME_UPDATE_NOTICE_READ_STORAGE_KEY = "homeUpdateNoticeReadIds";
const HOME_UPDATE_NOTICE_KEEP_DAYS = 7;
let HOME_UPDATE_NOTICE_LIST = [];

async function initHomeUpdateNotice() {
  if (!updateNoticeButtonElement || !updateNoticeModalElement || !updateNoticeListElement) {
    return;
  }

  addClickEvent(updateNoticeButtonElement, openHomeUpdateNoticeModal);
  addClickEvent(updateNoticeCloseButtonElement, closeHomeUpdateNoticeModal);
  addClickEvent(updateNoticeModalElement, (event) => {
    if (event.target === updateNoticeModalElement) {
      closeHomeUpdateNoticeModal();
    }
  });

  try {
    const notices = await fetchHomeUpdateNoticeList();
    HOME_UPDATE_NOTICE_LIST = filterRecentHomeUpdateNotices(notices);
    cleanupHomeUpdateNoticeReadIds();
    updateHomeUpdateNoticeBellState();
  } catch (error) {
    console.error("updateNotice取得失敗", error);
    updateNoticeButtonElement.classList.add("hidden");
  }
}

async function fetchHomeUpdateNoticeList() {
  const response = await fetch(HOME_UPDATE_NOTICE_JSON_PATH, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`updateNoticeJson取得失敗: ${response.status}`);
  }

  const notices = await response.json();

  if (!Array.isArray(notices)) {
    return [];
  }

  return notices;
}

function filterRecentHomeUpdateNotices(notices) {
  const today = getHomeUpdateNoticeDateOnly(new Date());

  return notices.filter((notice) => {
    if (!notice || !notice.id || !notice.date || !notice.title) {
      return false;
    }

    const noticeDate = parseHomeUpdateNoticeDate(notice.date);

    if (!noticeDate) {
      return false;
    }

    const diffDays = Math.floor((today.getTime() - noticeDate.getTime()) / 86400000);

    return diffDays >= 0 && diffDays <= HOME_UPDATE_NOTICE_KEEP_DAYS;
  });
}

function getHomeUpdateNoticeReadIds() {
  try {
    const value = localStorage.getItem(HOME_UPDATE_NOTICE_READ_STORAGE_KEY);
    const ids = JSON.parse(value || "[]");

    if (!Array.isArray(ids)) {
      return [];
    }

    return ids.filter((id) => typeof id === "string" && id);
  } catch (error) {
    console.error("updateNotice既読ID取得失敗", error);
    return [];
  }
}

function saveHomeUpdateNoticeReadIds(ids) {
  localStorage.setItem(
    HOME_UPDATE_NOTICE_READ_STORAGE_KEY,
    JSON.stringify(Array.from(new Set(ids)))
  );
}

function cleanupHomeUpdateNoticeReadIds() {
  const recentIds = HOME_UPDATE_NOTICE_LIST.map((notice) => notice.id);
  const readIds = getHomeUpdateNoticeReadIds();
  const cleanedIds = readIds.filter((id) => recentIds.includes(id));

  saveHomeUpdateNoticeReadIds(cleanedIds);
}

function hasUnreadHomeUpdateNotice() {
  const readIds = getHomeUpdateNoticeReadIds();

  return HOME_UPDATE_NOTICE_LIST.some((notice) => !readIds.includes(notice.id));
}

function updateHomeUpdateNoticeBellState() {
  if (!updateNoticeButtonElement) {
    return;
  }

  updateNoticeButtonElement.classList.toggle("has-unread", hasUnreadHomeUpdateNotice());
}

function openHomeUpdateNoticeModal() {
  if (!updateNoticeModalElement || !updateNoticeListElement) {
    return;
  }

  renderHomeUpdateNoticeList();
  markHomeUpdateNoticeAsRead();
  updateHomeUpdateNoticeBellState();
  updateNoticeModalElement.classList.remove("hidden");
}

function closeHomeUpdateNoticeModal() {
  updateNoticeModalElement?.classList.add("hidden");
}

function renderHomeUpdateNoticeList() {
  if (!updateNoticeListElement) {
    return;
  }

  updateNoticeListElement.innerHTML = "";

  if (HOME_UPDATE_NOTICE_LIST.length === 0) {
    const emptyText = document.createElement("p");
    emptyText.className = "update-notice-empty";
    emptyText.textContent = "現在、新しいお知らせはありません。";
    updateNoticeListElement.appendChild(emptyText);
    return;
  }

  const readIds = getHomeUpdateNoticeReadIds();

  HOME_UPDATE_NOTICE_LIST.forEach((notice) => {
    const item = document.createElement("article");
    item.className = "update-notice-item";

    if (!readIds.includes(notice.id)) {
      item.classList.add("is-unread");
    }

    const date = document.createElement("p");
    date.className = "update-notice-date";
    date.textContent = formatHomeUpdateNoticeDate(notice.date);

    const title = document.createElement("h3");
    title.className = "update-notice-title";
    title.textContent = notice.title;

    const body = document.createElement("p");
    body.className = "update-notice-body";
    body.textContent = notice.body || "";

    item.appendChild(date);
    item.appendChild(title);

    if (notice.body) {
      item.appendChild(body);
    }

    updateNoticeListElement.appendChild(item);
  });
}

function markHomeUpdateNoticeAsRead() {
  const readIds = getHomeUpdateNoticeReadIds();
  const visibleIds = HOME_UPDATE_NOTICE_LIST.map((notice) => notice.id);

  saveHomeUpdateNoticeReadIds(readIds.concat(visibleIds));
}

function parseHomeUpdateNoticeDate(value) {
  const parts = String(value || "").split("-");

  if (parts.length !== 3) {
    return null;
  }

  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  if (!year || !month || !day) {
    return null;
  }

  return new Date(year, month - 1, day);
}

function getHomeUpdateNoticeDateOnly(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatHomeUpdateNoticeDate(value) {
  const date = parseHomeUpdateNoticeDate(value);

  if (!date) {
    return value || "";
  }

  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${date.getFullYear()}/${month}/${day}`;
}

// ==================================================
// ホーム：サブスク再生
// ==================================================

let HOME_SUBSCRIPTION_SONGS = [];

const HOME_SUBSCRIPTION_SERVICES = {
  spotify: {
    label: "Spotify",
    source: "Spotify",
  },
  amazonMusic: {
    label: "Amazon Music",
    source: "Amazon Music",
  },
  appleMusic: {
    label: "Apple Music",
    source: "Apple Music",
  },
  youtubeMusic: {
    label: "YouTube Music",
    source: "YouTube Music",
  },
  lineMusic: {
    label: "LINE MUSIC",
    source: "LINE MUSIC",
  },
};


/**
 * サブスク再生欄を初期化する
 */
function initializeHomeSubscription(songs) {
  if (
    !homeSubscriptionServiceSelectElement ||
    !homeSubscriptionSongSelectElement ||
    !homeSubscriptionPlayButtonElement
  ) {
    return;
  }

  HOME_SUBSCRIPTION_SONGS = sortHomeSubscriptionSongs(songs);

  renderHomeSubscriptionSongSelect();
}


/**
 * Spotify画面と同じ優先順位に並べる
 *
 * 1. flag === true
 * 2. その他
 *
 * 各グループ内の順序はJSONの順番を維持する。
 */
function sortHomeSubscriptionSongs(songs) {
  if (!Array.isArray(songs)) {
    return [];
  }

  const recommendedSongs = songs.filter(
    (song) => song && song.flag === true
  );

  const otherSongs = songs.filter(
    (song) => song && song.flag !== true
  );

  return [
    ...recommendedSongs,
    ...otherSongs,
  ];
}


/**
 * 選択中サービスを取得
 */
function getHomeSubscriptionService() {
  return homeSubscriptionServiceSelectElement?.value || "spotify";
}


/**
 * 曲・サービスから再生URLを取得
 */
function getHomeSubscriptionUrl(song, service) {
  if (!song) {
    return "";
  }

  const subscriptionUrl =
    song.subscription?.[service] || "";

  if (subscriptionUrl) {
    return subscriptionUrl;
  }

  // 旧Spotifyデータとの互換用
  if (service === "spotify") {
    return buildSpotifyUrl(song);
  }

  return "";
}


/**
 * 曲名プルダウン生成
 *
 * 選択中サービスのURLが存在する曲だけ表示する。
 */
function renderHomeSubscriptionSongSelect() {
  if (!homeSubscriptionSongSelectElement) {
    return;
  }

  const service = getHomeSubscriptionService();

  homeSubscriptionSongSelectElement.innerHTML = "";

  HOME_SUBSCRIPTION_SONGS.forEach((song, index) => {
    if (!song?.name) {
      return;
    }

    const url = getHomeSubscriptionUrl(song, service);

    if (!url) {
      return;
    }

    const option = document.createElement("option");

    option.value = String(index);
    option.textContent = song.name;

    homeSubscriptionSongSelectElement.appendChild(option);
  });

  const hasSongs =
    homeSubscriptionSongSelectElement.options.length > 0;

  if (hasSongs) {
    homeSubscriptionSongSelectElement.selectedIndex = 0;
  }

  if (homeSubscriptionPlayButtonElement) {
    homeSubscriptionPlayButtonElement.disabled = !hasSongs;
  }
}


/**
 * サブスク再生イベント
 */
function bindHomeSubscriptionEvents() {
  if (
    !homeSubscriptionServiceSelectElement ||
    !homeSubscriptionPlayButtonElement
  ) {
    return;
  }

  // サービス変更時に、そのサービスで再生できる曲だけ再描画
  homeSubscriptionServiceSelectElement.addEventListener(
    "change",
    renderHomeSubscriptionSongSelect
  );

  homeSubscriptionPlayButtonElement.addEventListener(
    "click",
    openHomeSubscription
  );
}


/**
 * 選択中サブスク・曲を開く
 */
function openHomeSubscription() {
  const service = getHomeSubscriptionService();

  const songIndex = Number(
    homeSubscriptionSongSelectElement?.value
  );

  if (Number.isNaN(songIndex)) {
    return;
  }

  const song = HOME_SUBSCRIPTION_SONGS[songIndex];

  if (!song) {
    return;
  }

  const subscriptionUrl =
    getHomeSubscriptionUrl(song, service);

  if (!subscriptionUrl) {
    return;
  }

  const serviceConfig =
    HOME_SUBSCRIPTION_SERVICES[service];

  if (!serviceConfig) {
    return;
  }

  const logPromises = [];

  // Spotifyは既存のmusicLogにも送信
  if (
    service === "spotify" &&
    typeof sendSpotifyLog === "function"
  ) {
    logPromises.push(
      sendSpotifyLog(song)
    );
  }

  // ホームからのサブスク再生は全サービスhomeTaskLogへ送信
  if (typeof sendHomeTaskLog === "function") {
    logPromises.push(
      sendHomeTaskLog(song, {
        source: serviceConfig.source,
        url: subscriptionUrl,
      })
    );
  }

  Promise.allSettled(logPromises).catch((error) => {
    console.error("サブスク再生ログ送信失敗", error);
  });

  location.href = subscriptionUrl;
}

// おかわりDailyの各タスクで、通常Dailyと同じ文章編集を行う。
const homeDailyRequestEditorCleanup = new WeakMap();
function disposeHomeDailyRequestEditor(preview) {
  homeDailyRequestEditorCleanup.get(preview)?.();
  homeDailyRequestEditorCleanup.delete(preview);
}
function bindHomeDailyRequestEditor(preview, note, text, task) {
  const actions = document.createElement("div");
  actions.className = "daily-request-edit-actions";
  const edit = document.createElement("button");
  edit.type = "button";
  edit.className = "daily-request-small-button";
  edit.textContent = "文章を編集";
  actions.append(edit);
  preview.append(actions);
  edit.addEventListener("click", () => {
    if (homeDailyRequestEditorCleanup.has(preview)) return;
    const panel = document.createElement("div");
    panel.innerHTML = '<div class="daily-request-inline-editor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="リクエスト文章"></div><div class="daily-request-edit-options"><label class="daily-request-save"><input type="checkbox"><span>この文章を次回以降も使う</span></label><button type="button" class="daily-request-small-button">曲名を挿入</button></div><p class="daily-task-copy-preview-note" role="status"></p><div class="daily-request-edit-buttons"><button type="button" class="secondary-button">キャンセル</button><button type="button" class="primary-button">編集完了</button></div>';
    preview.append(panel);
    const editor = panel.querySelector("[contenteditable]");
    const save = panel.querySelector("input");
    const status = panel.querySelector("[role=status]");
    const [insert, cancel, apply] = panel.querySelectorAll("button");
    const ui = bindRadioRequestTokenEditor(editor, () => {});
    ui.setText(task._preparedHomeCopyTemplate || "");
    const openButton = preview.parentElement.querySelector('[data-home-extra-action="open"]');
    const wasHidden = openButton?.classList.contains("hidden");
    openButton?.classList.add("hidden");
    note.textContent = "コピーされる文章を編集できます。";
    text.classList.add("hidden");
    actions.classList.add("hidden");
    function close() {
      ui.dispose();
      panel.remove();
      note.textContent = "「ページを開く」を押すと以下がコピーされます。";
      text.classList.remove("hidden");
      actions.classList.remove("hidden");
      if (!wasHidden) openButton?.classList.remove("hidden");
      homeDailyRequestEditorCleanup.delete(preview);
    }
    homeDailyRequestEditorCleanup.set(preview, close);
    insert.addEventListener("click", () => ui.insertSong());
    cancel.addEventListener("click", close);
    apply.addEventListener("click", () => {
      const template = ui.getText();
      if (!template) { status.textContent = "文章を入力してください。"; return; }
      const song = getHomeSelectedRequestSongName();
      if (!song && /musicname|［曲名］/.test(template)) { status.textContent = "リクエスト曲を選択してください。"; return; }
      let key = "";
      if (save.checked) {
        try { key = saveEditedRadioRequestText(task, template); }
        catch { status.textContent = "設定を保存できませんでした。"; return; }
      }
      task._preparedHomeCopyTemplate = template;
      task._preparedHomeCopyText = normalizeDisplayNewlines(formatRadioRequestText(template, song));
      text.textContent = task._preparedHomeCopyText;
      close();
      if (key) {
        const current = getCurrentDailyTaskItem();
        if (current && getRadioRequestTextSettingKey(current) === key) {
          current._preparedCopyText = buildDailyTaskCopyText(current);
          updateDailyTaskCopyPreview(current);
        }
        refreshHomeDailyTaskCopyTexts(key, task);
      }
    });
  });
}
