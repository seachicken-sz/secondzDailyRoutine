// ==================================================
// init.js
// アプリ起動時の初期表示・初期データ読み込み・途中再開処理を管理するファイル
// ==================================================

// ==================================================
// ホーム画面：初回設定カード表示制御
// ==================================================
// PWAとして起動中、またはブラウザで非表示を選択済みなら案内カードを隠す
const HOME_INSTALL_GUIDE_HIDDEN_KEY = "hideHomeInstallGuide";

function updateHomeInstallGuideVisibility() {
  const firstVisitModalSnsElement = document.getElementById("firstVisitModalSns");

  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  const platform = getSheetPlatform();
  const browserType = getAccessBrowserType();
  rememberSnsInAppBrowserType(browserType);

  const isMobile =
    platform.startsWith("ios/") ||
    platform.startsWith("android/");

  const isSnsInAppBrowser = [
    "x_in_app",
    "threads_in_app",
    "line_in_app",
    "instagram_in_app",
    "facebook_in_app",
  ].includes(browserType);

  const isGuideHiddenByUser = localStorage.getItem(HOME_INSTALL_GUIDE_HIDDEN_KEY) === "true";
  const shouldShowInstallGuide = !isStandalone && !isGuideHiddenByUser;
  const shouldShowSnsGuide =
    !isStandalone &&
    isMobile &&
    isSnsInAppBrowser;

  if (shouldShowSnsGuide) {
    updateHomeInstallGuideContent(platform, browserType);
    updateFirstVisitModalSnsContent(
      firstVisitModalSnsElement,
      platform,
      browserType
    );
  }

  homeInstallGuideCardElement?.classList.toggle(
    "hidden",
    !shouldShowInstallGuide
  );

  // 初回設定メニューは、案内カードを閉じた後も利用できるように残す
  homeInstallGuideMenuElement?.classList.remove("hidden");
  const hideCheckbox = document.getElementById("homeInstallGuideHideCheckbox");
  if (hideCheckbox) hideCheckbox.checked = isGuideHiddenByUser;
  document.getElementById("homeMenuShowInstallGuideButton")?.classList.toggle(
    "hidden",
    isStandalone || !isGuideHiddenByUser
  );

  firstVisitModalSnsElement?.classList.toggle(
    "hidden",
    !shouldShowSnsGuide
  );
}
//プラットフォーム×ブラウザで分岐、SNS内ブラウザ時に案内を出す
function updateFirstVisitModalSnsContent(targetElement, platform, browserType) {
  if (!targetElement) {
    return;
  }

  targetElement.innerHTML = `
    <p class="home-install-title"></p>
    <p class="home-install-text"></p>
  `;

  const titleElement = targetElement.querySelector(".home-install-title");
  const textElement = targetElement.querySelector(".home-install-text");

  if (!titleElement || !textElement) {
    return;
  }

  const isIOS = platform.startsWith("ios/");
  const isAndroid = platform.startsWith("android/");

  if (isIOS) {
    const iosGuideMap = {
      x_in_app: {
        title: "<strong>🔰まずは標準ブラウザで開こう！</strong>",
        text: `
          画面の下の方にこんなの見えてませんか？<br>
          <img loading="lazy" decoding="async" src="../img/setting/setting_ios_x.jpeg">
          もし見えていたら一番最初に、
          <ol>
            <li>画面の下にある<strong>「github.io」</strong>をタップ<br>
            （画像の赤枠のところ）</li>
            <li><strong>ブラウザで開く</strong>をタップ</li>
          </ol>
          をやってみてください！<br>
          ページが開き直されて、<br>「<strong>🔰まずは初回設定をしよう！</strong>」<br>が表示されていたらOKです！
        `,
      },
      threads_in_app: {
        title: "<strong>🔰まずは標準ブラウザで開こう！</strong>",
        text: `
          画面の上の方にこんなの見えてませんか？<br>
          <img loading="lazy" decoding="async" src="../img/setting/setting_ios_threads.jpeg">
          もし見えていたら一番最初に、
          <ol>
            <li>画面の右上にある<strong>「<i class="bi bi-three-dots"></i>」</strong>をタップ<br>
            （画像の赤枠のところ）</li>
            <li><strong>外部ブラウザで開く</strong>をタップ</li>
          </ol>
          をやってみてください！<br>
          ページが開き直されて、<br>「<strong>🔰まずは初回設定をしよう！</strong>」<br>が表示されていたらOKです！
        `,
      },
      line_in_app: {
        title: "<strong>🔰まずは標準ブラウザで開こう！</strong>",
        text: `
          画面の下の方にこんなの見えてませんか？<br>
          <img loading="lazy" decoding="async" src="../img/setting/setting_ios_line.jpeg">
          もし見えていたら一番最初に、
          <ol>
            <li>画面の右下にある<strong>「<i class="bi bi-three-dots-vertical"></i>」</strong>をタップ<br>
            （画像の赤枠のところ）</li>
            <li><strong>ブラウザで開く</strong>をタップ</li>
          </ol>
          をやってみてください！<br>
          ページが開き直されて、<br>「<strong>🔰まずは初回設定をしよう！</strong>」<br>が表示されていたらOKです！
        `,
      },
    };

    const normalizedBrowserType =
    browserType === "instagram_in_app"
      ? "threads_in_app"
      : browserType;

    const guide = iosGuideMap[browserType];

    if (!guide) {
      return;
    }

    titleElement.innerHTML = guide.title;
    textElement.innerHTML = guide.text;
    return;
  }

  if (isAndroid) {
    titleElement.innerHTML = "<strong>🔰まずは標準ブラウザで開こう！</strong>";
    textElement.innerHTML = `
      SNS内ブラウザで開いているかもしれません。<br>
      一番最初に、下のボタンを押してみてください！<br>
      <button id="openChromeFromFirstVisitModalButton" class="primary-button home-install-link" type="button">
        このページをChromeで開く
      </button>
      ページが開き直されて、<br>「<strong>🔰まずは初回設定をしよう！</strong>」<br>が表示されていたらOKです！
    `;

    document
      .getElementById("openChromeFromFirstVisitModalButton")
      ?.addEventListener("click", openCurrentPageInAndroidChrome);
  }
}
function updateHomeInstallGuideContent(platform, browserType) {
  if (!homeInstallGuideCardElement) {
    return;
  }

  const titleElement = homeInstallGuideCardElement.querySelector(".home-install-title");
  const textElement = homeInstallGuideCardElement.querySelector(".home-install-text");
  const linkButtonElement = homeInstallGuideCardElement.querySelector("#openHowToFromHomeCardButton");

  if (!titleElement || !textElement) {
    return;
  }

  const isIOS = platform.startsWith("ios/");
  const isAndroid = platform.startsWith("android/");

  linkButtonElement?.classList.remove("hidden");

  if (isIOS) {
    const iosGuideMap = {
      x_in_app: {
        title: "<strong>🔰まずは標準ブラウザで開こう！</strong>",
        text: `
          画面の下の方にこんなの見えてませんか？<br>
          <img loading="lazy" decoding="async" src="../img/setting/setting_ios_x.jpeg"><br>
          もし見えていたら「開始」を押す前に、
          <ol>
            <li>画面の下の<strong>「github.io」</strong>をタップ<br>
            （画像の赤枠のところ）</li>
            <li><strong>ブラウザで開く</strong>をタップ</li>
          </ol>
          をやってみてください！<br>
          ページが開き直されて、<br>「<strong>🔰まずは初回設定をしよう！</strong>」<br>が表示されていたらOKです！
        `,
      },
      threads_in_app: {
        title: "<strong>🔰まずは標準ブラウザで開こう！</strong>",
        text: `
         もしかして画面の上の方に、こんなの見えてませんか？<br>
         <img loading="lazy" decoding="async" src="../img/setting/setting_ios_threads.jpeg"><br>
         もし見えていたら「開始」を押す前に、
          <ol>
            <li>画面の右上の<strong>「<i class="bi bi-three-dots"></i>」</strong>をタップ<br>
            （画像の赤枠のところ）</li>
            <li><strong>外部ブラウザで開く</strong>をタップ</li>
          </ol>
          をやってみてください！<br>
          ページが開き直されて、<br>「<strong>🔰まずは初回設定をしよう！</strong>」<br>が表示されていたらOKです！
        `,
      },
      line_in_app: {
        title: "<strong>🔰まずは標準ブラウザで開こう！</strong>",
        text: `
          もしかして画面の下の方に、こんなの見えてませんか？<br>
          <img loading="lazy" decoding="async" src="../img/setting/setting_ios_line.jpeg"><br>
          もし見えていたら「開始」を押す前に、
          <ol>
            <li>画面の右下の<strong>「<i class="bi bi-three-dots-vertical"></i>」</strong>をタップ<br>
            （画像の赤枠のところ）</li>
            <li><strong>ブラウザで開く</strong>をタップ</li>
          </ol>
          をやってみてください！<br>
          ページが開き直されて、<br>「<strong>🔰まずは初回設定をしよう！</strong>」<br>が表示されていたらOKです！
        `,
      },
    };

    const normalizedBrowserType =
    browserType === "instagram_in_app"
      ? "threads_in_app"
      : browserType;

    const guide = iosGuideMap[browserType];

    if (!guide) {
      return;
    }

    titleElement.innerHTML = guide.title;
    textElement.innerHTML = guide.text;
    return;
  }

  if (isAndroid) {
    const snsNameMap = {
      x_in_app: "X",
      threads_in_app: "Threads",
      line_in_app: "LINE",
      instagram_in_app: "Instagram",
      facebook_in_app: "Facebook",
    };

    const snsName = snsNameMap[browserType] || "SNS";

    titleElement.innerHTML = "<strong>🔰まずは標準ブラウザで開こう！</strong>";
    textElement.innerHTML = `
      SNS内ブラウザで開いているかもしれません。<br>
      「開始」を押す前に下のボタンを押してみてください！
    `;

    if (!document.getElementById("openChromeFromHomeInstallGuideButton")) {
      linkButtonElement?.insertAdjacentHTML(
        "beforebegin",
        `
          <button id="openChromeFromHomeInstallGuideButton" class="primary-button home-install-link" type="button">
            このページをChromeで開く
          </button>
          ページが開き直されて、<br>「<strong>🔰まずは初回設定をしよう！</strong>」<br>が表示されていたらOKです！
        `
      );
    }

    document
      .getElementById("openChromeFromHomeInstallGuideButton")
      ?.addEventListener("click", openCurrentPageInAndroidChrome);
  }
}

function openCurrentPageInAndroidChrome() {
  const urlWithoutScheme = location.href.replace(/^https?:\/\//, "");
  location.href = `intent://${urlWithoutScheme}#Intent;scheme=https;package=com.android.chrome;end`;
}

// ==================================================
// チェックモードへの直接リンクとモード共有
// ==================================================
function readCheckModeLink(search = location.search) {
  const params = new URLSearchParams(search);
  const mode = params.get("mode");
  if (!["onair", "tver", "dreampass"].includes(mode)) return null;
  const tab = params.get("tab");
  return { mode, tab: mode === "onair" && ["song", "radio"].includes(tab) ? tab : null };
}

// 起動時の指定は今回のページ表示だけに適用する。URL・初期表示設定は変更しない。
const initialCheckModeLink = readCheckModeLink();
function isDirectCheckModeLaunch() {
  return initialCheckModeLink !== null;
}

function initializeAllCheckModes(applyDefault = true) {
  initializeTverMode({ applyDefault });
  initializeDreamPassMode({ applyDefault });
  initializeUsenMode({ applyDefault });
  initializeRadioMode();
}

function logCheckModeAction(mode, action, data) {
  if (typeof sendCheckModeLog === "function") {
    void sendCheckModeLog(mode === "onair" ? "usen" : mode, action, data)
      .catch(error => console.warn("チェックモードログ送信失敗", error));
  }
}

function openDirectCheckMode(link) {
  if (link.mode === "tver") setTverModeEnabled(true);
  else if (link.mode === "dreampass") setDreamPassModeEnabled(true);
  else {
    // URL上の名前と既存の内部タブ名を対応させる。
    if (link.tab === "radio") usenModeSetTab("ranking");
    else if (link.tab === "song") usenModeSetTab("request");
    setUsenModeEnabled(true);
  }
  logCheckModeAction(link.mode, "direct_open", { url: location.href });
}

const CHECK_MODE_SHARE_TEXTS = {
  onair: "timeleszのラジオオンエア情報📻\n過去30日間のオンエア実績はこちら！\n#タムごとDaily",
  tver: "timeleszのTVer配信情報📺\nいいねとお気に入り登録をお忘れなく！\n#タムごとDaily",
  dreampass: "timeleszのドリパス情報🎬\n見たい作品には投票とお気に入り登録を！\n#タムごとDaily"
};

function buildCheckModeShare(mode) {
  if (!Object.hasOwn(CHECK_MODE_SHARE_TEXTS, mode)) return null;
  // 現在と同じ環境（dev/app）のURLを使い、他のパラメータは持ち越さない。
  const url = new URL("./", location.href);
  url.searchParams.set("mode", mode);
  if (mode === "onair") url.searchParams.set("tab", usenModeTab === "ranking" ? "radio" : "song");
  return { url: url.href, text: CHECK_MODE_SHARE_TEXTS[mode] + "\n" + url.href };
}

function openCheckModeShareFallback(text) {
  const modal = document.getElementById("checkModeShareModal");
  const field = document.getElementById("checkModeShareText");
  if (!modal || !field) return;
  field.value = text;
  modal.classList.remove("hidden");
  field.focus();
  field.select();
}

async function shareCheckMode(mode) {
  const share = buildCheckModeShare(mode);
  if (!share) return;

  // 投稿完了ではなく、共有ボタンを押した操作を記録する。
  logCheckModeAction(mode, "share", { url: share.url });
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ text: share.text });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(share.text);
    alert("共有する文章をコピーしました。");
  } catch {
    openCheckModeShareFallback(share.text);
  }
}

function bindCheckModeShareButtons() {
  document.querySelectorAll("[data-check-mode-share]").forEach(button => {
    button.addEventListener("click", () => void shareCheckMode(button.dataset.checkModeShare));
  });
  const modal = document.getElementById("checkModeShareModal");
  const close = () => modal?.classList.add("hidden");
  document.getElementById("closeCheckModeShareModal")?.addEventListener("click", close);
  modal?.addEventListener("click", event => { if (event.target === modal) close(); });
  modal?.addEventListener("keydown", event => { if (event.key === "Escape") close(); });
}

// ==================================================
// 初期表示
// ==================================================
// DOMContentLoaded時に呼ばれるメイン初期化処理
// JSON読み込み、ホーム表示、Spotify一覧表示、途中再開までまとめて行う
async function init() {
  try {
    // ホーム画面のPWA案内カード表示を更新
    updateHomeInstallGuideVisibility();
    sendAccessLog();
    // 初回設定モーダル/案内まわりの初期化
    // setting.js 側で定義されている想定
    initializeSetupGuide();
    bindCheckModeShareButtons();
    prefetchInitialJson();
    if (initialCheckModeLink) {
      // 初期HTMLはHOME表示。途中のDailyを復元・保存せず、必要なチェックデータを先に取得する。
      state.currentStepElement = homeStepElement;
      updateStepTopActionBar();
      initializeAllCheckModes(false);
      openDirectCheckMode(initialCheckModeLink);
    }
    // Spotify曲一覧JSONを読み込む
    const songs = await loadSpotifySongs();
    routineSpotifySongCatalog = songs;
    // flag === true の曲をおすすめ欄へ、それ以外を「その他」欄へ分ける
    const recommendedSongs = songs.filter((song) => song.flag === true);
    const otherSongs = songs.filter((song) => song.flag !== true);
    // Spotifyおすすめ曲リストを描画
    renderSpotifySongList(recommendedSongsElement, recommendedSongs);
    // Spotifyその他曲リストを描画
    renderSpotifySongList(otherSongsElement, otherSongs);
    // ホーム：サブスク再生
    initializeHomeSubscription(songs);
    // おすすめ曲が0件の場合の空表示
    if (recommendedSongs.length === 0 && recommendedSongsElement) {
      recommendedSongsElement.innerHTML = `<p>${MESSAGES.empty.recommendedSongs}</p>`;
    }
    // その他曲が0件の場合の空表示
    if (otherSongs.length === 0 && otherSongsElement) {
      otherSongsElement.innerHTML = `<p>${MESSAGES.empty.otherSongs}</p>`;
    }
    // Spotify「その他」アコーディオンの開閉状態を画面に反映
    updateOtherSongsAccordion();
    // 期間限定タスクJSONを読み込んで state に保持
    state.onceTasks = await loadOnceTasks();
    // ホームのおかわりDaily表示に使うため、デイリータスク系も初期読み込みする
    try {
      state.requestTexts = await loadRequestTexts();
      state.dailyGroups = await loadDailyGroups();
      state.requestSongs = await loadRequestSongs();
    } catch (dailyLoadError) {
      console.error("ホーム用デイリータスク読み込み失敗", dailyLoadError);
      state.requestTexts = {};
      state.dailyGroups = [];
    }
    // セレクトモード設定を読み込み、設定画面と開始ボタンへ反映
    initializeSelectMode();
    await initializeMyCustom();
    // 一人一回系タスクなど、保存済み完了データのうち不要なものを整理
    cleanupOnceTaskDoneMap(state.onceTasks);
    cleanupDailyTaskDoneMap();
    // ホーム画面のお知らせ/Information一覧を読み込み
    const homeInfoList = await loadHomeInfoList();
    // ホーム画面のお知らせ/Information一覧を描画
    renderHomeInfoList(homeInfoList);   
    // ホーム用リクエスト曲プルダウンと、おかわりDailyを描画
    await initializeHomeRequestSongSelect();
    // ホームの期間限定タスクを描画
    renderHomeOnceMoreList(state.onceTasks);
    // USENランキング表示処理が存在する場合だけ実行
    // musicTop.js 側などで loadRequestRanking が定義されている想定
    if (typeof loadRequestRanking === "function") {
      await loadRequestRanking();
    }
    // 保存済みの途中再開データがあれば復元
    // なければホーム画面を表示
    if (!initialCheckModeLink) {
      await restoreFlowStateOrHome();
      initializeAllCheckModes();
      // 通常起動時だけ初回案内を自動表示する。
      autoOpenFirstSetupModalIfNeeded();
      autoOpenPwaFirstVisitModalIfNeeded();
    } else {
      // 直接閲覧からHOMEに移動した場合も通常の操作を利用できるようにする。
      updateStartRoutineButtonLabel();
    }
    window.tamugotoCustomization?.initialize();
    } catch (error) {
      // 初期化中に何か失敗した場合は、最低限ホームが壊れないようにする
      console.error(error);
      // Spotify画面のエラー表示エリアに初期読み込み失敗を表示
      showError(spotifyErrorAreaElement, MESSAGES.errors.initialLoadFailed);
      // ホームのお知らせは空配列で描画して落ちないようにする
      renderHomeInfoList([]);
      // おかわりDailyは非表示にする
      if (typeof renderHomeDailyExtraList === "function") {
        renderHomeDailyExtraList([]);
      }
      // 期間限定も非表示にする
      if (typeof renderHomeOnceMoreList === "function") {
        renderHomeOnceMoreList([]);
      }
      // 現在画面をホーム扱いにする
      state.currentStepElement = homeStepElement;
      // 上部ナビゲーションバーの表示状態を更新
      updateStepTopActionBar();
    } finally {
      finishInitialJsonLoading();
      window.finishRefreshLoading?.();
    }
}

// ==================================================
// デイリータスク関連データの遅延読み込み
// ==================================================
// 途中再開などでデイリータスク画面へ直接戻る場合、
// requestTexts / dailyGroups が未読み込みの可能性があるため、必要な時だけ読み込む
async function ensureDailyDataLoaded() {
  // リクエスト文テンプレートが未読み込みなら読み込む
  if (!state.requestTexts || Object.keys(state.requestTexts).length === 0) {
    state.requestTexts = await loadRequestTexts();
  }

  // デイリータスクグループが未読み込みなら読み込む
  if (!Array.isArray(state.dailyGroups) || state.dailyGroups.length === 0) {
    state.dailyGroups = await loadDailyGroups();
  }
}

// ==================================================
// 途中再開処理
// ==================================================
// localStorage等に保存されたフロー状態を読み込み、
// 最後に表示していたステップへ復元する
async function restoreFlowStateOrHome() {
  // 保存済みの途中再開データを取得
  const flowState = loadFlowState();

  // 保存データがない、または現在ステップIDがない場合はホーム画面を表示
  if (!flowState || !flowState.currentStepId) {
    showOnlyStep(homeStepElement, { recordHistory: false });
    return;
  }

  // ==================================================
  // state復元
  // ==================================================
  // Spotifyで選択していた曲
  state.routineLocalGroupCodes = Array.isArray(flowState.routineLocalGroupCodes)
    ? flowState.routineLocalGroupCodes.map(String) : [];
  state.selectedSong = flowState.selectedSong || null;

  // 選択済みの期間限定タスク
  state.selectedOnceTasks = Array.isArray(flowState.selectedOnceTasks)
    ? flowState.selectedOnceTasks
    : [];

  // 期間限定タスクの現在位置
  state.currentOnceTaskIndex = Number(flowState.currentOnceTaskIndex) || 0;

  // USEN推しリクで選択していた曲
  state.selectedRequestSong = flowState.selectedRequestSong || null;
  
  // ラジオリクエストで実際に使う曲
  state.selectedRadioRequestSong = flowState.selectedRadioRequestSong || null;
  
  // デイリータスクの現在グループ位置
  state.currentDailyGroupIndex = Number(flowState.currentDailyGroupIndex) || 0;
  const legacyGroupIndexes = Array.from({ length: Math.max(0, state.currentDailyGroupIndex) }, (_, index) => index);
  state.completedDailyGroupIndexes = Array.isArray(flowState.completedDailyGroupIndexes) ? flowState.completedDailyGroupIndexes : legacyGroupIndexes;
  state.dailyGroupHistory = Array.isArray(flowState.dailyGroupHistory) ? flowState.dailyGroupHistory : legacyGroupIndexes;

  // デイリータスクの現在タスク位置
  state.currentDailyTaskIndex = Number(flowState.currentDailyTaskIndex) || 0;

  // 完了済みデイリータスク一覧
  state.completedDailyItems = Array.isArray(flowState.completedDailyItems)
    ? flowState.completedDailyItems
    : [];

  // 外部ページを開いた状態かどうか
  // 例: Spotifyを開いた後、戻ってきた時に「次へ」ボタンを出すため
  state.openedAction = flowState.openedAction || "";
  // 通常／セレクトモード
  state.routineMode = ["select","easyRequest","broadcastRequest"].includes(flowState.routineMode) ? flowState.routineMode : ROUTINE_MODES.normal;
  state.specialRoutineTaskKeys = Array.isArray(flowState.specialRoutineTaskKeys) ? flowState.specialRoutineTaskKeys : [];
  state.selectContinueEvery = Number(flowState.selectContinueEvery) || 0;
  state.remainingRoutineMode = state.routineMode === ROUTINE_MODES.normal && flowState.remainingRoutineMode === true;
  state.remainingRoutineDailyTaskKeys = state.remainingRoutineMode && Array.isArray(flowState.remainingRoutineDailyTaskKeys)
    ? flowState.remainingRoutineDailyTaskKeys.map(String)
    : [];

  // USEN用／デイリー用の曲選択画面
  state.requestSongMode =
    flowState.requestSongMode === REQUEST_SONG_MODES.daily
      ? REQUEST_SONG_MODES.daily
      : REQUEST_SONG_MODES.usen;

  // セレクトモード開始時に確定したデイリータスクID
  state.selectModeDailyTaskIds = Array.isArray(flowState.selectModeDailyTaskIds)
    ? flowState.selectModeDailyTaskIds.map(String)
    : [];

  // ==================================================
  // Spotify画面の復元
  // ==================================================
  state.myCustomFlow = flowState.myCustomFlow || null;
  if (flowState.currentStepId === "myCustomStep") {
    const flow = state.myCustomFlow;
    if (flow && Array.isArray(flow.tasks) && Number.isInteger(flow.index) &&
        flow.index >= 0 && flow.tasks[flow.index]?.name &&
        (/^https?:\/\//i.test(String(flow.tasks[flow.index]?.url || "")) ||
         (flow.tasks[flow.index]._localTask === true && /^mailto:/i.test(String(flow.tasks[flow.index].url || "")))) &&
        ["spotify", "onceTask", "afterUsen", "afterDaily"].includes(flow.continuation)) {
      if (skipCompletedMyCustomTasks(flow)) {
        renderMyCustomTask();
        showOnlyStep(myCustomStepElement, { recordHistory: false });
      } else {
        await continueAfterMyCustom(flow.continuation);
      }
    } else {
      clearFlowState();
      showOnlyStep(homeStepElement, { recordHistory: false });
    }
    return;
  }

  if (flowState.currentStepId === "spotifyStep") {
    // Spotify画面を表示
    showOnlyStep(spotifyStepElement, { recordHistory: false });

    // 選択済み曲があれば、選択状態を画面に反映
    if (state.selectedSong) {
      selectSong(state.selectedSong);
    }
    applyRoutineSpotifyDisplay();

    // Spotifyを開いた後の状態なら、次へボタンを表示してボタン色も復元
    if (state.openedAction === OPENED_ACTIONS.spotify) {
      spotifyNextButtonElement.classList.remove("hidden");
      setButtonStyle(openSpotifyButtonElement, "gray");
      setButtonStyle(spotifyNextButtonElement, "primary");
    } else if (state.openedAction === "stationhead") {
      stationheadNextButtonElement?.classList.remove("hidden");
    }
    refreshSpotifyActionButtons();

    return;
  }

  // ==================================================
  // 期間限定タスク選択画面の復元
  // ==================================================
  if (flowState.currentStepId === "onceListSelectStep") {
    // 期間限定タスク選択画面を再表示
    await showOnceListSelectStep();
    return;
  }

  // ==================================================
  // 期間限定タスク実行画面の復元
  // ==================================================
  if (flowState.currentStepId === "onceTaskRunStep") {
    // 期間限定タスク実行画面を表示
    showOnlyStep(onceTaskRunStepElement, { recordHistory: false });

    // 現在位置の期間限定タスクを再描画
    renderCurrentOnceTask();

    // 外部ページを開いた後の状態なら、次へボタンを表示してボタン色も復元
    if (state.openedAction === OPENED_ACTIONS.onceTask) {
      onceTaskNextButtonElement.classList.remove("hidden");
      setButtonStyle(openOnceTaskUrlButtonElement, "gray");
      setButtonStyle(onceTaskNextButtonElement, "primary");
    }

    return;
  }

  // ==================================================
  // USEN／デイリー用リクエスト曲画面の復元
  // ==================================================
  if (flowState.currentStepId === "requestSongStep") {
    const restoredRequestSong = state.selectedRequestSong;
    const restoredRadioRequestSong = state.selectedRadioRequestSong;

    await showRequestSongStep();

    if (
      state.requestSongMode === REQUEST_SONG_MODES.daily &&
      restoredRadioRequestSong?.name
    ) {
      const restoredDailySong = state.requestSongs.find((song) => {
        return String(song.name || "") === String(restoredRadioRequestSong.name);
      });

      if (restoredDailySong) {
        selectRequestSong(restoredDailySong);
      }
    } else if (restoredRequestSong) {
      selectRequestSong(restoredRequestSong);
    }

    if (
      state.requestSongMode === REQUEST_SONG_MODES.usen &&
      state.openedAction === OPENED_ACTIONS.requestSong
    ) {
      requestSongNextButtonElement.classList.remove("hidden");
      setButtonStyle(openRequestSongButtonElement, "gray");
      setButtonStyle(requestSongNextButtonElement, "primary");
      setSongListVisibility(recommendedRequestSongsElement, false);
      setSongListVisibility(otherRequestSongsWrapperElement, false);
      setSongListVisibility(toggleOtherRequestSongsButtonElement, false);
    }

    saveFlowState(state.openedAction, requestSongStepElement);
    return;
  }
  
  // ==================================================
  // ラジオリクエスト曲切替画面の復元
  // ==================================================
  if (flowState.currentStepId === "radioRequestSongOverrideStep") {
    await showRadioRequestSongOverrideStep();
    return;
  }
  
  // ==================================================
  // デイリータスク画面の復元
  // ==================================================
  if (flowState.currentStepId === "dailyTaskStep") {
    // 途中再開時はデイリータスク関連データが未読み込みの可能性があるため保証する
    await ensureDailyDataLoaded();

    // デイリータスク画面を表示
    showOnlyStep(dailyTaskStepElement, { recordHistory: false });

    // 現在位置のデイリータスクを再描画
    renderCurrentDailyTask();

    // デイリータスクの外部ページを開いた後の状態なら、次へボタンを表示してボタン色も復元
    if (state.openedAction === OPENED_ACTIONS.dailyTask) {
      dailyTaskNextButtonElement.classList.remove("hidden");
      setButtonStyle(openDailyTaskUrlButtonElement, "gray");
      setButtonStyle(dailyTaskNextButtonElement, "primary");
    }

    return;
  }

  // ==================================================
  // デイリーグループ終了画面の復元
  if (flowState.currentStepId === "dailyGroupEndStep") {
    await ensureDailyDataLoaded();
    showDailyGroupEndStep();
    return;
  }

  // その他の画面の復元
  // ==================================================
  // 上記で個別復元していない画面は、currentStepId と一致するDOMを探す
  const stepElement = document.getElementById(flowState.currentStepId);

  // 対象ステップがHTMLに存在すれば、その画面を表示
  if (stepElement) {
    showOnlyStep(stepElement, { recordHistory: false });
    return;
  }

  // 保存されていた currentStepId が現在のHTMLに存在しない場合は、
  // 古い保存データの可能性があるため破棄してホームへ戻す
  clearFlowState();
  showOnlyStep(homeStepElement, { recordHistory: false });
}

