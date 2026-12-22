// PWA初回ルーティン完了後のかんたんカスタマイズ案内。
// 案内の進捗だけを専用キーに保存し、設定は既存の保存先を利用する。
(() => {
  const key = "tamugotoCustomizationGuide:" + location.pathname;
  const deferMs = 3 * 24 * 60 * 60 * 1000;
  const serviceQuestions = {
    unext: {
      name: "U-NEXT",
      text: "U-NEXTにログインすると、USEN推し活リクエストの投票がもう一度できます。毎日のタスクに追加しますか？"
    },
    more: {
      name: "more…",
      text: "フォトコレクションのリマインドを毎日しますか？"
    }
  };
  const musicServices = { spotifyPremium: "Spotify Premium", appleMusic: "Apple Music" };
  const modal = document.getElementById("customizationGuideModal");
  const body = document.getElementById("customizationGuideBody");
  const progress = document.getElementById("customizationGuideProgress");
  const heading = document.getElementById("customizationGuideTitle");
  const entry = document.getElementById("openCustomizationGuideButton");
  const taskGuideEntry = document.getElementById("openTaskModeGuideButton");
  if (!modal || !body || !progress || !heading || !entry) return;

  let ready = false;
  let pushReady = false;
  let busy = false;
  let hiddenAfterFinish = false;
  let pendingForeground = false;
  let openedThisForeground = false;
  let previousFocus = null;
  let draft = null;
  const phases = ["intro", "push", "pushTime", "services", "unext", "more", "stationhead", "stationheadIntro", "bgm", "local", "taskGuide", "done"];

  function readGuide() {
    try {
      const data = JSON.parse(localStorage.getItem(key) || "{}");
      return data && typeof data === "object" ? data : {};
    } catch { return {}; }
  }

  function saveGuide(patch) {
    try {
      localStorage.setItem(key, JSON.stringify({ ...readGuide(), ...patch }));
      return true;
    } catch { return false; }
  }

  function markComplete() {
    if (!isStandaloneMode() || readGuide().firstFinished) return;
    saveGuide({ firstFinished: true });
  }

  function getServiceIds() {
    return Object.keys(serviceQuestions).filter(id => myCustomOptions.some(option => option.id === id));
  }

  function getMembershipIds() {
    return [...getServiceIds(), ...Object.keys(musicServices)];
  }

  function hasPaidMusic() {
    return Object.keys(musicServices).some(id => draft.members.includes(id));
  }

  function canChooseStationhead() {
    return hasPaidMusic() && draft.answers.stationhead === true;
  }

  function newDraft() {
    const existing = loadMyCustomIds();
    return {
      phase: "intro",
      members: getServiceIds().filter(id => existing.includes(id)),
      answers: {},
      bgm: "keep",
      localCodes: readEnabledLocalGroupCodes(),
      applyLocal: false,
      pushTime: getSavedPushSetting() === "18" ? "18" : "08"
    };
  }

  function restoreDraft(saved) {
    if (!saved || !phases.includes(saved.phase) || saved.phase === "done") return newDraft();
    const base = newDraft();
    const services = getMembershipIds();
    return {
      ...base, ...saved,
      members: Array.isArray(saved.members) ? saved.members.filter(id => services.includes(id)) : base.members,
      answers: saved.answers && typeof saved.answers === "object" ? saved.answers : {},
      bgm: ["keep", "recommended", "stationhead"].includes(saved.bgm) ? saved.bgm : "keep",
      localCodes: Array.isArray(saved.localCodes) ? saved.localCodes.map(String) : base.localCodes,
      pushTime: saved.pushTime === "18" ? "18" : "08"
    };
  }

  function persistDraft() {
    saveGuide({ draft });
  }

  function go(phase) {
    draft.phase = phase;
    persistDraft();
    render();
  }

  function openGuide(manual = false) {
    if (busy || !ready || !isStandaloneMode() || !modal.classList.contains("hidden")) return;
    const saved = readGuide();
    if (!manual && (!saved.firstFinished || saved.finished || Date.now() < (saved.deferUntil || 0))) return;
    draft = restoreDraft(saved.draft);
    if (["unext", "more"].includes(draft.phase) && !draft.members.includes(draft.phase)) draft.phase = "services";
    if (["stationhead", "stationheadIntro"].includes(draft.phase) && !hasPaidMusic()) draft.phase = "services";
    // 旧バージョンでBGM以降まで進んだ下書きも、新しい加入確認を一度通す。
    if (!draft.membershipConfirmed && ["unext", "more", "stationhead", "stationheadIntro", "bgm", "local", "taskGuide"].includes(draft.phase)) draft.phase = "services";
    if (!canChooseStationhead() && draft.bgm === "stationhead") draft.bgm = "keep";
    previousFocus = document.activeElement;
    modal.classList.remove("hidden");
    openedThisForeground = true;
    render();
  }

  function maybeOpen() {
    if (!ready || !isStandaloneMode() || openedThisForeground || document.hidden || state.currentStepElement !== homeStepElement) return;
    if (document.querySelector(".modal-overlay:not(.hidden)")) return;
    openGuide();
  }

  function onHome() {
    if (!pendingForeground) return;
    pendingForeground = false;
    maybeOpen();
  }

  function initialize() {
    ready = true;
    entry.classList.toggle("hidden", !isStandaloneMode());
    taskGuideEntry?.classList.toggle("hidden", !isStandaloneMode());
    if (!isStandaloneMode()) return;
    runWithOneSignal(() => { pushReady = true; }).catch(() => {});
    maybeOpen();
  }

  function closeGuide() {
    modal.classList.add("hidden");
    if (previousFocus instanceof HTMLElement && previousFocus.isConnected &&
        !previousFocus.closest(".hidden")) previousFocus.focus();
    else document.getElementById("startRoutineButton")?.focus();
  }

  function later() {
    if (busy) return;
    saveGuide({ draft, deferUntil: Date.now() + deferMs });
    closeGuide();
  }

  function addText(tag, value, parent = body, className = "") {
    const el = document.createElement(tag);
    el.textContent = value;
    if (className) el.className = className;
    parent.append(el);
    return el;
  }

  function button(label, handler, parent = body, primary = false) {
    const el = addText("button", label, parent, primary ? "primary-button" : "secondary-button");
    el.type = "button";
    el.addEventListener("click", () => { if (!busy) handler(); });
    return el;
  }

  function radioList(options, name, value) {
    const list = document.createElement("div");
    list.className = "select-mode-feature-list";
    options.forEach(([id, label]) => {
      const wrap = document.createElement("label");
      wrap.className = "select-mode-check-card";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = name;
      input.value = id;
      input.checked = id === value;
      wrap.append(input);
      addText("strong", label, wrap, "select-mode-check-main");
      list.append(wrap);
    });
    body.append(list);
    return list;
  }

  function actions() {
    const row = document.createElement("div");
    row.className = "button-row";
    body.append(row);
    return row;
  }

  function message(text) {
    addText("p", text, body, "customization-guide-copy");
  }

  function error(text) {
    body.querySelector(".customization-guide-error")?.remove();
    const el = addText("p", text, body, "customization-guide-error");
    el.setAttribute("role", "alert");
  }

  async function applyPush(value) {
    const existing = getSavedPushSetting();
    if (value === "off" && existing === "off") return go("services");
    if (!pushReady) {
      error("通知設定を読み込み中、または利用できません。再度お試しいただくか、通知を設定せずに進んでください。");
      return;
    }
    busy = true;
    modal.querySelectorAll("button, input").forEach(el => { el.disabled = true; });
    const status = addText("p", "通知を設定しています…", body, "customization-guide-copy");
    status.setAttribute("role", "status");
    let success = false;
    try {
      success = value === "off" ? await stopDailyPush() : await setDailyPushTime(value);
    } catch (e) { console.warn("かんたんカスタマイズ：通知設定失敗", e); }
    finally { busy = false; }
    if (success) go("services");
    else {
      render();
      error("通知を設定できませんでした。再度お試しいただくか、通知を設定せずに進んでください。");
    }
  }

  function nextService(current = "") {
    const order = getServiceIds().filter(id => draft.members.includes(id));
    return order[order.indexOf(current) + 1] || (hasPaidMusic() ? "stationhead" : "bgm");
  }

  function back() {
    switch (draft.phase) {
      case "pushTime": return go("push");
      case "services": return go("push");
      case "unext":
      case "more": {
        const selected = getServiceIds().filter(id => draft.members.includes(id));
        return go(selected[selected.indexOf(draft.phase) - 1] || "services");
      }
      case "stationhead": return go(getServiceIds().filter(id => draft.members.includes(id)).at(-1) || "services");
      case "stationheadIntro": return go("stationhead");
      case "bgm": return go(hasPaidMusic() ? (draft.answers.stationhead === false ? "stationheadIntro" : "stationhead") :
        getServiceIds().filter(id => draft.members.includes(id)).at(-1) || "services");
      case "local": return go("bgm");
      case "taskGuide": return go("local");
    }
  }

  function renderLocal() {
    message("Billboard Japanには反映されないラジオ局を県ごとにまとめています。チャートには直接影響はありませんが、地元にtimeleszの曲を流したい人はぜひ追加してみてください。");
    if (!state.localDailyGroupsLoaded || !state.localDailyGroups.length) {
      message("現在選択できる都道府県がありません。あとから設定画面で追加できます。");
      button("次へ", () => { draft.applyLocal = false; go("taskGuide"); }, body, true);
      return;
    }
    const groups = state.localDailyGroups;
    const byCode = new Map(groups.map(group => [String(group.prefectureCode), group]));
    const picker = document.createElement("select");
    picker.className = "customization-guide-select";
    picker.setAttribute("aria-label", "都道府県を選択");
    const chips = document.createElement("div");
    chips.className = "customization-guide-chips";
    const count = addText("p", "", body, "customization-guide-copy");
    count.setAttribute("aria-live", "polite");
    body.append(picker, chips);
    const add = button("追加する", () => { draft.applyLocal = true; go("taskGuide"); }, body, true);
    button("追加しない", () => { draft.applyLocal = false; go("taskGuide"); });
    function refresh() {
      picker.replaceChildren(new Option("都道府県を選択 ▼", ""));
      groups.forEach(group => {
        const code = String(group.prefectureCode);
        if (!draft.localCodes.includes(code)) picker.append(new Option(group.listName, code));
      });
      chips.replaceChildren();
      draft.localCodes.filter(code => byCode.has(code)).forEach(code => {
        const chip = addText("button", byCode.get(code).listName + " ×", chips, "customization-guide-chip");
        chip.type = "button";
        chip.setAttribute("aria-label", byCode.get(code).listName + "を選択から外す");
        chip.addEventListener("click", () => {
          draft.localCodes = draft.localCodes.filter(id => id !== code);
          persistDraft();
          refresh();
        });
      });
      const selected = draft.localCodes.filter(code => byCode.has(code));
      count.textContent = selected.length + "都道府県を選択中";
      add.disabled = selected.length === 0;
    }
    picker.addEventListener("change", () => {
      if (byCode.has(picker.value) && !draft.localCodes.includes(picker.value)) {
        draft.localCodes.push(picker.value);
        persistDraft();
      }
      refresh();
    });
    refresh();
  }

  function finish(showTaskGuide = false) {
    try {
      // 未対応・未取得のサービスの設定はそのままにする。
      const known = getServiceIds();
      const selected = new Set(loadMyCustomIds());
      known.forEach(id => {
        if (draft.members.includes(id) && draft.answers[id] === true) selected.add(id);
        else selected.delete(id);
      });
      if (known.length) {
        localStorage.setItem(MY_CUSTOM_STORAGE_KEY, JSON.stringify([...selected]));
        myCustomOptions.forEach((option, index) => {
          const input = document.querySelectorAll("#myCustomSettingList input[type=checkbox]")[index];
          if (input) input.checked = selected.has(option.id);
        });
      }
      if (draft.bgm !== "keep") {
        const music = getRoutineMusicSettings();
        music.bgm = draft.bgm;
        saveRoutineMusicSettings(music);
        if (getRoutineMusicSettings().bgm !== draft.bgm) throw new Error("BGM保存失敗");
      }
      if (draft.applyLocal && state.localDailyGroupsLoaded) {
        const available = new Set(state.localDailyGroups.map(group => String(group.prefectureCode)));
        const codes = [...new Set([
          ...readEnabledLocalGroupCodes().filter(code => !available.has(code)),
          ...draft.localCodes.filter(code => available.has(code))
        ])];
        localStorage.setItem(LOCAL_GROUP_STORAGE_KEY, JSON.stringify(codes));
        state.dailyGroups = composeDailyGroups();
        renderHomeDailyExtraList(state.dailyGroups);
        refreshSelectModeSettingsUi();
      }
      refreshRoutineMusicSettingsUi();
      refreshSettingModalIndexStatus();
      if (!saveGuide({ finished: true, draft: null, deferUntil: 0 })) throw new Error("案内状態保存失敗");
      draft.phase = "done";
      if (showTaskGuide) {
        closeGuide();
        if (!openTaskModeGuide()) {
          modal.classList.remove("hidden");
          render();
        }
      } else render();
    } catch (e) {
      console.warn("かんたんカスタマイズ：保存失敗", e);
      error("設定を保存できませんでした。もう一度お試しください。");
    }
  }

  function render() {
    const phase = draft.phase;
    const stage = { push: 1, pushTime: 1, services: 2, unext: 2, more: 2, stationhead: 2, stationheadIntro: 2, bgm: 3, local: 4, taskGuide: 5 }[phase];
    progress.textContent = stage ? "STEP " + stage + " / 5" : "";
    heading.textContent = phase === "intro" ? "もっと自分に合ったタムごとDailyに！" :
      phase === "done" ? "カスタマイズ完了！" : "かんたんカスタマイズ";
    body.replaceChildren();
    body.scrollTop = 0;
    switch (phase) {
      case "intro":
        message("あなたの応援スタイルに合わせて、便利な設定をしてみませんか？");
        button("カスタマイズする", () => go("push"), body, true);
        button("あとで設定する", later);
        button("今のままで使う", () => {
          saveGuide({ finished: true, draft: null, deferUntil: 0 });
          closeGuide();
        });
        break;
      case "push": {
        addText("h3", "プッシュ通知を希望しますか？");
        message("毎日決まった時間に応援のリマインドをお届けします。");
        const row = actions();
        button("はい", () => go("pushTime"), row, true);
        button("いいえ", () => applyPush("off"), row);
        if (getSavedPushSetting() !== "off") {
          message(getPushStatusLabel(getSavedPushSetting()));
          button("通知設定を変更せず次へ", () => go("services"));
        }
        break;
      }
      case "pushTime": {
        addText("h3", "通知を受け取る時間を選んでください。");
        const list = radioList([["08", "朝8時"], ["18", "夜18時"]], "customizationPushTime", draft.pushTime);
        list.addEventListener("change", event => { draft.pushTime = event.target.value; persistDraft(); });
        button("通知を設定して次へ", () => applyPush(draft.pushTime), body, true);
        button("通知を設定せず次へ", () => go("services"));
        break;
      }
      case "services": {
        addText("h3", "加入しているサービスはありますか？");
        const ids = getMembershipIds();
        const list = document.createElement("div");
        list.className = "select-mode-feature-list";
        ids.forEach(id => {
          const label = document.createElement("label");
          label.className = "select-mode-check-card";
          const input = document.createElement("input");
          input.type = "checkbox";
          input.checked = draft.members.includes(id);
          label.append(input);
          addText("strong", serviceQuestions[id]?.name || musicServices[id], label, "select-mode-check-main");
          input.addEventListener("change", () => {
            draft.members = draft.members.filter(member => member !== id);
            if (input.checked) draft.members.push(id);
            if (!serviceQuestions[id]) {
              delete draft.answers.stationhead;
              if (draft.bgm === "stationhead") draft.bgm = "keep";
            }
            persistDraft();
          });
          list.append(label);
        });
        body.append(list);
        button("次へ", () => {
          draft.membershipConfirmed = true;
          if (!canChooseStationhead() && draft.bgm === "stationhead") draft.bgm = "keep";
          go(nextService());
        }, body, true);
        break;
      }
      case "unext":
      case "more": {
        addText("h3", serviceQuestions[phase].name);
        message(serviceQuestions[phase].text);
        const row = actions();
        button("はい", () => { draft.answers[phase] = true; go(nextService(phase)); }, row, true);
        button("いいえ", () => { draft.answers[phase] = false; go(nextService(phase)); }, row);
        break;
      }
      case "stationhead": {
        addText("h3", "Stationhead（ステへ）を使用していますか？");
        const row = actions();
        button("はい", () => { draft.answers.stationhead = true; go("bgm"); }, row, true);
        button("いいえ", () => {
          draft.answers.stationhead = false;
          if (draft.bgm === "stationhead") draft.bgm = "keep";
          go("stationheadIntro");
        }, row);
        break;
      }
      case "stationheadIntro": {
        addText("h3", "Stationhead（ステへ）について");
        message("Stationhead（ステへ）はSpotify PremiumまたはApple Music会員なら追加料金なしで使えます！");
        message("再生回数が反映されやすいプレイリスト作り（毎日変更必須）の必要もなし！");
        message("ラジオ感覚で繋ぐだけで超簡単！");
        message("良かったら導入してみてください！");
        const link = addText("a", "詳しくはこちら", body, "secondary-button");
        link.href = "https://www.universal-music.co.jp/other/umjstationhead/";
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        button("次へ", () => go("bgm"), body, true);
        break;
      }
      case "bgm": {
        addText("h3", "今日のBGMについて");
        const options = [
          ["keep", "今のままでいい"],
          ["recommended", "おすすめ曲からランダム再生"]
        ];
        if (canChooseStationhead()) options.push(["stationhead", "Stationheadへの接続確認のみ表示"]);
        else if (draft.bgm === "stationhead") draft.bgm = "keep";
        const list = radioList(options, "customizationBgm", draft.bgm);
        list.addEventListener("change", event => { draft.bgm = event.target.value; persistDraft(); });
        button("次へ", () => go("local"), body, true);
        break;
      }
      case "local":
        addText("h3", "毎日のタスクにローカルタスクを追加しますか？");
        renderLocal();
        break;
      case "taskGuide": {
        addText("h3", "タスクモードの説明を見ますか？");
        const row = actions();
        button("はい", () => finish(true), row, true);
        button("いいえ", () => finish(false), row);
        break;
      }
      case "done":
        message("設定はいつでも設定画面から変更できます。");
        button("閉じる", closeGuide, body, true);
        break;
    }
    if (stage) {
      const navigation = document.createElement("div");
      navigation.className = "customization-guide-nav";
      if (phase !== "push") button("戻る", back, navigation);
      button("あとで設定する", later, navigation);
      body.append(navigation);
    }
    heading.focus({ preventScroll: true });
  }

  // 実際の開始ボタンやselectにはイベントを送らない。メニューはガイド専用の見本。
  const tutorial = document.getElementById("taskModeGuide");
  const tutorialPanel = document.getElementById("taskModeGuidePanel");
  const spotlight = document.getElementById("taskModeGuideSpotlight");
  const tutorialTitle = document.getElementById("taskModeGuideTitle");
  const tutorialCopy = document.getElementById("taskModeGuideCopy");
  const tutorialProgress = document.getElementById("taskModeGuideProgress");
  const tutorialChoices = document.getElementById("taskModeGuideChoices");
  const tutorialBack = document.getElementById("taskModeGuideBack");
  const tutorialNext = document.getElementById("taskModeGuideNext");
  const tutorialSkip = document.getElementById("taskModeGuideSkip");
  const modeExamples = [
    ["応援を始める／最初から", "いつもの応援タスクを最初から進めます。完了したタスクにももう一度取り組めます。"],
    ["もう少しやる？", "応援を始めたあとに表示されます。まだ終わっていないUSEN推し活リクエストやデイリータスクに取り組めます。"],
    ["セレクトモードで始める", "設定画面で自分が取り組みたいタスクを選んでおくと、そのタスクを中心に進められます。"],
    ["簡単ラジリクだけで始める", "メッセージの入力が不要な、まだ終わっていない簡単なリクエストタスクに取り組めます。"],
    ["放送に合わせてリクエスト", "番組の放送スケジュールに合わせて、まだリクエストしていない番組を自動でピックアップします。"]
  ];
  const lastTutorialStep = modeExamples.length + 1;
  let tutorialStep = 0;
  let tutorialState = null;
  let layoutFrame = 0;

  function tutorialTarget() {
    if (tutorialStep === 0) return document.querySelector(".routine-start-choice");
    if (tutorialStep === lastTutorialStep) return document.querySelector(".routine-start-controls");
    return null;
  }

  function layoutTutorial() {
    layoutFrame = 0;
    if (!tutorialState) return;
    const target = tutorialTarget();
    const width = tutorial.clientWidth;
    const height = tutorial.clientHeight;
    const panelHeight = tutorialPanel.offsetHeight;
    const rect = target?.getBoundingClientRect();
    const visible = rect && rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < height;
    tutorial.classList.toggle("task-mode-guide-spotlight-active", !!visible);
    if (visible) {
      const left = Math.max(4, rect.left - 4);
      const top = Math.max(4, rect.top - 4);
      const right = Math.min(width - 4, rect.right + 4);
      const bottom = Math.min(height - 4, rect.bottom + 4);
      Object.assign(spotlight.style, { left: left + "px", top: top + "px", width: (right - left) + "px", height: (bottom - top) + "px" });
      const below = bottom + 12;
      const above = top - panelHeight - 12;
      const panelTop = below + panelHeight <= height - 12 ? below :
        above >= 12 ? above : Math.max(12, height - panelHeight - 12);
      tutorialPanel.style.top = panelTop + "px";
    } else {
      tutorialPanel.style.top = Math.max(12, (height - panelHeight) / 2) + "px";
    }
  }

  function queueTutorialLayout() {
    if (tutorialState && !layoutFrame) layoutFrame = requestAnimationFrame(layoutTutorial);
  }

  function renderTutorial() {
    const example = modeExamples[tutorialStep - 1];
    tutorialProgress.textContent = (tutorialStep + 1) + " / " + (lastTutorialStep + 1);
    tutorialTitle.textContent = example ? example[0] : "タスクモードの使い方";
    tutorialCopy.textContent = example ? example[1] : tutorialStep === 0
      ? "開始ボタンの右側の「⌄」から、応援方法を選べます。次へを押して、それぞれの使い方を見てみましょう。"
      : "応援方法を選んだら、開始ボタンを押すだけ！表示される選択肢は、その日のタスクの進み具合によって変わります。";
    tutorialChoices.replaceChildren();
    tutorialChoices.classList.toggle("hidden", !example);
    if (example) {
      modeExamples.forEach(([label], index) => {
        const row = addText("div", label, tutorialChoices, "task-mode-guide-choice");
        if (index === tutorialStep - 1) {
          row.classList.add("is-highlighted");
          row.setAttribute("aria-current", "true");
        }
      });
    }
    tutorialBack.disabled = tutorialStep === 0;
    tutorialNext.textContent = tutorialStep === lastTutorialStep ? "完了" : "次へ";
    tutorialSkip.classList.toggle("hidden", tutorialStep === lastTutorialStep);
    tutorialPanel.scrollTop = 0;
    tutorialTarget()?.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    layoutTutorial();
    queueTutorialLayout();
    tutorialTitle.focus({ preventScroll: true });
  }

  function openTaskModeGuide() {
    if (!ready || !isStandaloneMode() || tutorialState || !tutorial || state.currentStepElement !== homeStepElement) return false;
    const normal = document.getElementById("normalHomeContent");
    const views = ["normalHomeContent", "tverModeContent", "dreamPassModeContent", "usenModeContent", "radioModeContent"]
      .map(id => document.getElementById(id)).filter(Boolean);
    const modeClasses = ["tver-mode-active", "dream-pass-mode-active", "usen-mode-active", "radio-mode-active"];
    tutorialState = {
      focus: document.activeElement,
      scrollTop: homeStepElement.scrollTop,
      windowX: window.scrollX, windowY: window.scrollY,
      views: views.map(el => [el, el.classList.contains("hidden")]),
      modeClasses: modeClasses.map(name => [name, homeStepElement.classList.contains(name)]),
      inert: []
    };
    if (normal?.classList.contains("hidden")) showNormalHomeMode();
    // 背景のタップ・キーボード操作を無効化。開始ボタンの選択値は変更しない。
    [...tutorial.parentElement.children].forEach(el => {
      if (el === tutorial || el.inert || ["SCRIPT", "STYLE", "LINK"].includes(el.tagName)) return;
      el.inert = true;
      tutorialState.inert.push(el);
    });
    tutorial.classList.remove("hidden");
    tutorialStep = 0;
    window.addEventListener("resize", queueTutorialLayout);
    window.addEventListener("scroll", queueTutorialLayout, true);
    window.visualViewport?.addEventListener("resize", queueTutorialLayout);
    renderTutorial();
    return true;
  }

  function closeTaskModeGuide() {
    if (!tutorialState) return;
    const saved = tutorialState;
    tutorialState = null;
    cancelAnimationFrame(layoutFrame);
    layoutFrame = 0;
    window.removeEventListener("resize", queueTutorialLayout);
    window.removeEventListener("scroll", queueTutorialLayout, true);
    window.visualViewport?.removeEventListener("resize", queueTutorialLayout);
    tutorial.classList.add("hidden");
    saved.inert.forEach(el => { el.inert = false; });
    saved.views.forEach(([el, hidden]) => el.classList.toggle("hidden", hidden));
    saved.modeClasses.forEach(([name, enabled]) => homeStepElement.classList.toggle(name, enabled));
    if (typeof syncHomeModeButtons === "function") syncHomeModeButtons();
    homeStepElement.scrollTo({ top: saved.scrollTop, behavior: "instant" });
    window.scrollTo({ left: saved.windowX, top: saved.windowY, behavior: "instant" });
    if (saved.focus instanceof HTMLElement && saved.focus.isConnected && !saved.focus.closest(".hidden")) saved.focus.focus({ preventScroll: true });
    else document.getElementById("settingButton")?.focus({ preventScroll: true });
  }

  tutorialBack?.addEventListener("click", () => {
    if (tutorialStep > 0) { tutorialStep--; renderTutorial(); }
  });
  tutorialNext?.addEventListener("click", () => {
    if (tutorialStep === lastTutorialStep) closeTaskModeGuide();
    else { tutorialStep++; renderTutorial(); }
  });
  tutorialSkip?.addEventListener("click", closeTaskModeGuide);
  tutorial?.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); closeTaskModeGuide(); }
    if (event.key !== "Tab") return;
    const focusable = [tutorialBack, tutorialNext, tutorialSkip].filter(el => !el.disabled && !el.classList.contains("hidden"));
    const first = focusable[0], last = focusable.at(-1);
    if (event.shiftKey && (document.activeElement === first || document.activeElement === tutorialTitle)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  });
  taskGuideEntry?.addEventListener("click", () => {
    if (!isStandaloneMode() || state.currentStepElement !== homeStepElement || closeSettingModal() === false) return;
    openTaskModeGuide();
  });

  entry.addEventListener("click", () => {
    if (!isStandaloneMode() || closeSettingModal() === false) return;
    openGuide(true);
  });
  modal.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (draft?.phase === "done") closeGuide();
      else later();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...modal.querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]")];
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first) return;
    if (event.shiftKey && (document.activeElement === first || document.activeElement === heading)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenAfterFinish = ready && (state.currentStepElement === homeStepElement ||
        state.currentStepElement === placeholderNextStepElement) && modal.classList.contains("hidden");
    } else if (hiddenAfterFinish) {
      hiddenAfterFinish = false;
      openedThisForeground = false;
      pendingForeground = true;
      if (state.currentStepElement === homeStepElement) onHome();
    }
  });
  window.tamugotoCustomization = { initialize, markComplete, onHome };
})();
