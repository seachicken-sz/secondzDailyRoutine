// PWA初回ルーティン完了後のかんたんカスタマイズ案内。
// 案内の進捗だけを専用キーに保存し、設定は既存の保存先を利用する。
(() => {
  const key = "tamugotoCustomizationGuide:" + location.pathname;
  const guideVersion = 2;
  const deferMs = 3 * 24 * 60 * 60 * 1000;
  const serviceQuestions = {
    unext: {
      name: "U-NEXT",
      text: "U-NEXTにログインすると、USEN推し活リクエストの投票がもう一度できます。毎日のタスクに追加しますか？"
    },
    more: {
      name: "more…",
      text: "フォトコレクションのリマインドを毎日のタスクに追加しますか？"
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
  let openedThisForeground = false;
  let previousFocus = null;
  let draft = null;
  let requestSectionHome = null;
  let customizationTutorialPending = false;
  const phases = ["intro", "push", "pushTime", "services", "unext", "more", "stationhead", "stationheadIntro", "bgm", "local", "requestText", "requestEditor", "settingsInfo", "taskGuide", "tutorialInfo", "done"];
  const postSettingsPhases = ["settingsInfo", "taskGuide", "tutorialInfo", "done"];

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
    if (!saved || !phases.includes(saved.phase) || postSettingsPhases.includes(saved.phase)) return newDraft();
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
    saveGuide({ draft, draftVersion: guideVersion });
  }

  function go(phase) {
    draft.phase = phase;
    persistDraft();
    render();
  }

  function openGuide(manual = false) {
    if (busy || !ready || !isStandaloneMode() || !modal.classList.contains("hidden")) return;
    const saved = readGuide();
    if (!manual && (!hasTaskHistory(saved) || saved.completedVersion >= guideVersion ||
        saved.dismissedVersion >= guideVersion ||
        (saved.draftVersion === guideVersion && Date.now() < (saved.deferUntil || 0)))) return;
    draft = restoreDraft(saved.draftVersion === guideVersion ? saved.draft : null);
    if (["unext", "more"].includes(draft.phase) && !draft.members.includes(draft.phase)) draft.phase = "services";
    if (["stationhead", "stationheadIntro"].includes(draft.phase) && !hasPaidMusic()) draft.phase = "services";
    // 旧バージョンでBGM以降まで進んだ下書きも、新しい加入確認を一度通す。
    if (!draft.membershipConfirmed && ["unext", "more", "stationhead", "stationheadIntro", "bgm", "local", "requestText", "requestEditor"].includes(draft.phase)) draft.phase = "services";
    if (!canChooseStationhead() && draft.bgm === "stationhead") draft.bgm = "keep";
    previousFocus = document.activeElement;
    modal.classList.remove("hidden");
    openedThisForeground = true;
    render();
  }

  function hasTaskHistory(saved) {
    return saved.firstFinished === true || Object.values(getDailyLastRunMap() || {}).some(Boolean) ||
      Object.values(loadDailyTaskDoneMap()).some(day => Object.values(day || {}).some(Boolean)) ||
      Object.values(loadOnceTaskDoneMap()).some(Boolean);
  }

  function maybeOpen() {
    // チェックモードの共有URLで開いた場合、自動案内だけ抑制する。
    if (typeof isDirectCheckModeLaunch === "function" && isDirectCheckModeLaunch()) return;
    if (!ready || !isStandaloneMode() || openedThisForeground || document.hidden || state.currentStepElement !== homeStepElement) return;
    if (document.querySelector(".modal-overlay:not(.hidden)")) return;
    openGuide();
  }

  function onHome() {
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
    restoreRequestSection();
    modal.classList.add("hidden");
    if (previousFocus instanceof HTMLElement && previousFocus.isConnected &&
        !previousFocus.closest(".hidden")) previousFocus.focus();
    else document.getElementById("startRoutineButton")?.focus();
  }

  function later() {
    if (busy) return;
    if (!saveGuide({ draft, draftVersion: guideVersion, deferUntil: Date.now() + deferMs })) {
      error("案内状態を保存できませんでした。もう一度お試しください。");
      return;
    }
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

  function emphasized(parent, copy) {
    parent.replaceChildren();
    copy.split(/(【[^】]+】)/g).filter(Boolean).forEach(part => {
      const bold = part.startsWith("【") && part.endsWith("】");
      addText(bold ? "strong" : "span", bold ? part.slice(1, -1) : part, parent,
        bold ? "customization-guide-emphasis" : "");
    });
  }
  function emphasisMessage(copy) {
    emphasized(addText("p", "", body, "customization-guide-copy"), copy);
  }
  function subtextButton(label, subtext, handler) {
    const el = button(label, handler);
    el.classList.add("customization-guide-subtext-button");
    addText("small", subtext, el, "customization-guide-button-subtext");
    return el;
  }
  function settingsMessage(before, after) {
    const line = addText("p", before, body, "customization-guide-copy");
    addText("i", "", line, "bi bi-gear").setAttribute("aria-label", "設定");
    addText("span", after, line);
  }

  function restoreRequestSection() {
    if (!requestSectionHome) return;
    const section = document.getElementById("requestTextSettingSection");
    section.querySelector("[data-setting-save-close]").classList.remove("hidden");
    section.classList.add("hidden");
    requestSectionHome.parent.insertBefore(section, requestSectionHome.next);
    requestSectionHome = null;
  }

  async function renderRequestEditor() {
    addText("h3", "リクエスト文章をカスタマイズしよう！");
    emphasisMessage("番組ごとに、【使用したいリクエスト文章】を設定できます。");
    message("複数選択するとランダムに、1つだけ選択すると毎回同じ文章が使用されます。");
    emphasisMessage("【「オリジナル文章を使う」にチェックすると、自分で作った文章も使用できます。】");
    emphasisMessage("オリジナル文章の編集中に【曲名を挿入】ボタンを押すと、カーソルの位置にリクエストする曲の名前が自動で入るよう設定できます。");
    const section = document.getElementById("requestTextSettingSection");
    const status = document.getElementById("requestTextSettingStatus");
    const originalButton = section.querySelector("[data-setting-save-close]");
    requestSectionHome = { parent: section.parentElement, next: section.nextSibling };
    body.append(section);
    section.classList.remove("hidden");
    originalButton.classList.add("hidden");
    const next = button("保存して次へ", () => {
      if (originalButton.disabled || status.textContent.includes("保存できません")) {
        error("文章を保存できませんでした。もう一度お試しください。");
        return;
      }
      finish();
    }, body, true);
    next.disabled = true;
    busy = true;
    try {
      await openRequestTextSettings(draft.applyLocal ? draft.localCodes : undefined);
    } catch {
      status.textContent = "番組を読み込めませんでした。設定を開き直してください。";
    } finally {
      busy = false;
      next.disabled = false;
    }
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
    row.className = "customization-guide-actions";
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
      case "requestText": return go("local");
      case "requestEditor": return go("requestText");
    }
  }

  function renderLocal() {
    message("Billboard Japanには反映されないラジオ局を県ごとにまとめています。チャートには直接影響はありませんが、地元にtimeleszの曲を流したい人はぜひ追加してみてください。");
    if (!state.localDailyGroupsLoaded || !state.localDailyGroups.length) {
      message("現在選択できる都道府県がありません。あとから設定画面で追加できます。");
      button("次へ", () => { draft.applyLocal = false; go("requestText"); }, body, true);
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
    const add = button("追加する", () => { draft.applyLocal = true; go("requestText"); }, body, true);
    button("追加しない", () => { draft.applyLocal = false; go("requestText"); });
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

  function finish() {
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
      if (!saveGuide({ completedVersion: guideVersion, draft: null, draftVersion: guideVersion, deferUntil: 0 })) throw new Error("案内状態保存失敗");
      draft.phase = "settingsInfo";
      render();
    } catch (e) {
      console.warn("かんたんカスタマイズ：保存失敗", e);
      error("設定を保存できませんでした。もう一度お試しください。");
    }
  }

  function render() {
    const phase = draft.phase;
    const stage = { push: 1, pushTime: 1, services: 2, unext: 2, more: 2, stationhead: 2, stationheadIntro: 2, bgm: 3, local: 4, requestText: 5, requestEditor: 5, taskGuide: 6 }[phase];
    progress.textContent = stage ? "STEP " + stage + " / 6" : "";
    heading.textContent = phase === "done" ? "カスタマイズ完了！" : "かんたんカスタマイズ";
    if (phase === "intro") emphasized(heading, "タムごとDailyは【便利なカスタム機能】つき！");
    restoreRequestSection();
    body.replaceChildren();
    body.scrollTop = 0;
    switch (phase) {
      case "intro":
        emphasisMessage("・【簡単な質問】に答えるだけであなたにぴったりのカスタマイズを提案します！");
        emphasisMessage("・カスタマイズで【より便利に、楽に応援！】");
        button("簡単カスタムを始める", () => go("push"), body, true);
        subtextButton("あとで設定する", "3日後に再通知", later);
        subtextButton("設定しない", "もうこの案内を表示しない", () => {
          if (!saveGuide({ dismissedVersion: guideVersion, draft: null, draftVersion: guideVersion, deferUntil: 0 })) {
            error("案内状態を保存できませんでした。もう一度お試しください。");
            return;
          }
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
      case "requestText":
        addText("h3", "リクエスト文章をオリジナルのものに変更しますか？");
        message("リクエスト先ごとにオリジナルの文章を設定できます。");
        message("設定した文章は端末に保存されます。");
        button("設定する", () => go("requestEditor"), body, true);
        button("今は設定しない", finish);
        break;
      case "requestEditor":
        void renderRequestEditor();
        break;
      case "settingsInfo":
        settingsMessage("設定した内容は画面左上の「", "」からいつでも変更できます。");
        button("次へ", () => { draft.phase = "taskGuide"; render(); }, body, true);
        break;
      case "taskGuide": {
        addText("h3", "タスクモードの説明を見ますか？");
        const row = actions();
        button("はい", () => {
          closeGuide();
          customizationTutorialPending = openTaskModeGuide();
          if (!customizationTutorialPending) showCustomizationDone();
        }, row, true);
        button("いいえ", () => { draft.phase = "tutorialInfo"; render(); }, row);
        break;
      }
      case "tutorialInfo":
        settingsMessage("タスクモードの説明は画面左上の「", "」からいつでも確認できます。");
        button("次へ", showCustomizationDone, body, true);
        break;
      case "done":
        message("お疲れ様でした！");
        button("閉じる", closeGuide, body, true);
        break;
    }
    if (stage && !postSettingsPhases.includes(phase)) {
      const navigation = document.createElement("div");
      navigation.className = "customization-guide-nav";
      if (phase !== "push") button("戻る", back, navigation);
      button("あとで設定する", later, navigation);
      body.append(navigation);
    }
    heading.focus({ preventScroll: true });
  }

  function showCustomizationDone() {
    customizationTutorialPending = false;
    draft.phase = "done";
    modal.classList.remove("hidden");
    render();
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
    ["応援を始める／最初から", "毎日の応援を順番に進める【基本のモード】です。\n「最初から」を選ぶと、実行済みのタスクももう一度行えます。"],
    ["もう少しやる？", "その日、まだ実行していないタスクを進められます。\n【空いた時間に少しずつ応援】したいときに便利！"],
    ["セレクトモードで始める", "【やりたいタスクが決まってる人向け！】\n\nタムごとのタスクの中から好きなタスクを組み合わせて、【オリジナルのルーチン】を作ろう！"],
    ["簡単ラジリクだけで始める", "メッセージ入力不要、【手軽にリクエストできるタスク】をピックアップ！\n気軽にリクエストを送りたいときにおすすめです。"],
    ["放送に合わせてリクエスト", "放送に合わせて【1放送1リクエスト】になるよう自動設定！\n空いた時間にちょこちょこ応援しよう！\n※タムごとDailyを使用しないリクエストについては感知しません。\n※タスクの種別によって出現頻度が変わります。"]
  ];
  const startTutorialStep = modeExamples.length + 1;
  const lastTutorialStep = startTutorialStep + 1;
  // 背景は引き続きinertとし、テーマ選択だけをガイド上の操作ボタンで許可する。
  const themeControls = document.createElement("div");
  themeControls.className = "task-mode-guide-theme-controls hidden";
  themeControls.setAttribute("role", "group");
  themeControls.setAttribute("aria-label", "テーマカラー選択");
  tutorial?.append(themeControls);
  const themeProxies = new Map();
  let tutorialStep = 0;
  let tutorialState = null;
  let tutorialFollowup = false;
  let layoutFrame = 0;

  function tutorialTarget() {
    if (tutorialFollowup) return null;
    if (tutorialStep === 0) return document.querySelector(".routine-start-choice");
    if (tutorialStep === startTutorialStep) return document.getElementById("startRoutineButton");
    if (tutorialStep === lastTutorialStep) return document.querySelector(".theme-heart-grid");
    return null;
  }

  function clearThemeControls() {
    themeControls.classList.add("hidden");
    themeControls.replaceChildren();
    themeProxies.clear();
  }

  function layoutThemeControls(target, width, height) {
    const active = !tutorialFollowup && tutorialStep === lastTutorialStep && !!target;
    if (!active) {
      if (themeProxies.size) clearThemeControls();
      return;
    }
    themeControls.classList.remove("hidden");
    const buttons = [...target.querySelectorAll("[data-theme-button]")];
    for (const [source, proxy] of themeProxies) {
      if (!buttons.includes(source)) { proxy.remove(); themeProxies.delete(source); }
    }
    buttons.forEach(source => {
      let proxy = themeProxies.get(source);
      if (!proxy) {
        proxy = document.createElement("button");
        proxy.type = "button";
        proxy.className = "task-mode-guide-theme-button";
        proxy.setAttribute("aria-label", source.getAttribute("aria-label") || source.dataset.themeButton);
        proxy.addEventListener("click", () => {
          if (!tutorialState || tutorialFollowup || tutorialStep !== lastTutorialStep) return;
          applyTheme(source.dataset.themeButton);
          layoutTutorial();
        });
        themeControls.append(proxy);
        themeProxies.set(source, proxy);
      }
      const r = source.getBoundingClientRect();
      const left = Math.max(0,r.left), top = Math.max(0,r.top);
      const right = Math.min(width,r.right), bottom = Math.min(height,r.bottom);
      proxy.classList.toggle("hidden",right<=left || bottom<=top);
      proxy.setAttribute("aria-pressed",String(source.classList.contains("active")));
      Object.assign(proxy.style,{left:left+"px",top:top+"px",width:(right-left)+"px",height:(bottom-top)+"px"});
    });
  }

  function layoutTutorial() {
    layoutFrame = 0;
    if (!tutorialState) return;
    const target = tutorialTarget();
    const width = tutorial.clientWidth;
    const height = tutorial.clientHeight;
    tutorialPanel.style.maxHeight = "";
    let panelHeight = tutorialPanel.offsetHeight;
    const rect = target?.getBoundingClientRect();
    const visible = rect && rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < height;
    tutorial.classList.toggle("task-mode-guide-spotlight-active", !!visible);
    layoutThemeControls(target, width, height);
    if (visible) {
      const isStart = tutorialStep === startTutorialStep;
      const choiceRect = isStart ? document.querySelector(".routine-start-choice")?.getBoundingClientRect() : null;
      // 開始ボタンは右側のプルダウンと重なっているため、境界で切る。
      const left = Math.max(0, rect.left);
      const top = Math.max(4, rect.top - 4);
      const right = Math.min(width, isStart && choiceRect?.width > 0 ? choiceRect.left : rect.right);
      const bottom = Math.min(height - 4, rect.bottom + 4);
      Object.assign(spotlight.style, { left: left + "px", top: top + "px", width: (right - left) + "px", height: (bottom - top) + "px" });
      if (tutorialStep === lastTutorialStep) {
        // 色ボタンが案内パネルで隠れないよう、広い側へパネルを置く。
        const available = Math.max(top-24,height-bottom-24);
        if (available > 0) tutorialPanel.style.maxHeight = available+"px";
        panelHeight = tutorialPanel.offsetHeight;
      }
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

  function addTutorialCopy(parent, copy) {
    copy.split("\n").forEach(line => {
      const lineElement = addText("span", "", parent, "task-mode-guide-line");
      if (line.startsWith("※")) lineElement.classList.add("task-mode-guide-note");
      // 指定の強調表記だけを安全にテキストノードとして描画する。
      line.split(/(【[^】]+】)/g).filter(Boolean).forEach(part => {
        const emphasis = part.startsWith("【") && part.endsWith("】");
        addText(emphasis ? "strong" : "span", emphasis ? part.slice(1, -1) : part, lineElement);
      });
    });
  }

  function renderTutorial(focusChoice = false) {
    tutorialBack.textContent = "戻る";
    if (tutorialFollowup) {
      tutorialProgress.textContent = "";
      tutorialTitle.textContent = "続けて便利なチェックモードの使い方を確認しますか？";
      tutorialCopy.textContent = "みんなの応援の成果や、TVer・ドリパスのランキングなどを手軽にチェックできる機能をご紹介します。";
      tutorialChoices.classList.add("hidden");
      tutorialPanel.classList.remove("is-mode-example");
      tutorialBack.disabled = false;
      tutorialBack.textContent = "あとで確認する";
      tutorialNext.textContent = "確認する";
      tutorialSkip.classList.add("hidden");
      tutorialPanel.scrollTop = 0;
      layoutTutorial();
      tutorialTitle.focus({ preventScroll: true });
      return;
    }
    const example = modeExamples[tutorialStep - 1];
    tutorialProgress.textContent = (tutorialStep + 1) + " / " + (lastTutorialStep + 1);
    tutorialTitle.replaceChildren();
    tutorialCopy.replaceChildren();
    tutorialChoices.replaceChildren();
    tutorialChoices.classList.toggle("hidden", !example);
    tutorialPanel.classList.toggle("is-mode-example", !!example);
    if (example) {
      modeExamples.forEach(([label, description], index) => {
        const active = index === tutorialStep - 1;
        // 非表示の説明も同じグリッドセルで高さ計算に参加させ、
        // 最長の説明（注意書きを含む）に合わせて一覧・操作位置を一定にする。
        const title = addText("span", label, tutorialTitle, "task-mode-guide-variant");
        const copy = addText("div", "", tutorialCopy, "task-mode-guide-variant");
        addTutorialCopy(copy, description);
        [title, copy].forEach(el => {
          el.classList.toggle("is-inactive", !active);
          el.setAttribute("aria-hidden", String(!active));
        });
        const row = addText("button", label, tutorialChoices, "task-mode-guide-choice");
        row.type = "button";
        row.setAttribute("aria-pressed", String(active));
        if (active) row.classList.add("is-highlighted");
        row.addEventListener("click", () => {
          if (!tutorialState || active) return;
          tutorialStep = index + 1;
          renderTutorial(true);
        });
      });
    } else if (tutorialStep === lastTutorialStep) {
      tutorialTitle.textContent = "テーマカラーの変更";
      addTutorialCopy(tutorialCopy, "タップでテーマカラーを好きな色に設定できます。\n好きな色で楽しく応援しましょう！");
    } else {
      tutorialTitle.textContent = tutorialStep === 0 ? "タスクモードの切り替え方" : "タスクモードの使い方";
      addTutorialCopy(tutorialCopy, tutorialStep === 0
        ? "開始ボタンの右側の「⌄」から、応援方法を切り替えられます。それぞれの特徴を見てみましょう！"
        : "モードを選んだらボタンを押して始めるだけ！\nご自身のスタイルに合わせて無理なく応援！");
    }
    tutorialBack.disabled = tutorialStep === 0;
    tutorialNext.textContent = "次へ";
    tutorialNext.disabled = false;
    tutorialSkip.classList.toggle("hidden", tutorialStep === lastTutorialStep);
    if (!focusChoice) tutorialPanel.scrollTop = 0;
    const target = tutorialTarget();
    if (target) {
      const rect = target.getBoundingClientRect();
      const home = homeStepElement.getBoundingClientRect();
      let top = Math.max(0, home.top);
      const bottom = Math.min(tutorial.clientHeight, home.bottom);
      if (tutorialStep === lastTutorialStep) {
        const menu = document.getElementById("homeMenuButton")?.getBoundingClientRect();
        if (menu?.height > 0) top = Math.max(top, menu.bottom+8);
      }
      let delta = 0;
      if (rect.height > bottom-top) {
        if (rect.top >= bottom || rect.bottom <= top) delta = rect.top-top;
      } else if (rect.top < top) delta = rect.top-top;
      else if (rect.bottom > bottom) delta = rect.bottom-bottom;
      if (Math.abs(delta)>1) homeStepElement.scrollTo({top:homeStepElement.scrollTop+delta,behavior:"smooth"});
    }
    layoutTutorial();
    queueTutorialLayout();
    if (focusChoice) tutorialChoices.querySelector(".is-highlighted")?.focus({ preventScroll: true });
    else tutorialTitle.focus({ preventScroll: true });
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
    tutorialFollowup = false;
    window.addEventListener("resize", queueTutorialLayout);
    window.addEventListener("scroll", queueTutorialLayout, true);
    window.visualViewport?.addEventListener("resize", queueTutorialLayout);
    renderTutorial();
    return true;
  }

  function closeTaskModeGuide(deferCompletion = false) {
    if (!tutorialState) return;
    const saved = tutorialState;
    tutorialState = null;
    tutorialFollowup = false;
    cancelAnimationFrame(layoutFrame);
    layoutFrame = 0;
    window.removeEventListener("resize", queueTutorialLayout);
    window.removeEventListener("scroll", queueTutorialLayout, true);
    window.visualViewport?.removeEventListener("resize", queueTutorialLayout);
    tutorial.classList.add("hidden");
    clearThemeControls();
    saved.inert.forEach(el => { el.inert = false; });
    saved.views.forEach(([el, hidden]) => el.classList.toggle("hidden", hidden));
    saved.modeClasses.forEach(([name, enabled]) => homeStepElement.classList.toggle(name, enabled));
    if (typeof syncHomeModeButtons === "function") syncHomeModeButtons();
    homeStepElement.scrollTo({ top: saved.scrollTop, behavior: "instant" });
    window.scrollTo({ left: saved.windowX, top: saved.windowY, behavior: "instant" });
    if (saved.focus instanceof HTMLElement && saved.focus.isConnected && !saved.focus.closest(".hidden")) saved.focus.focus({ preventScroll: true });
    else document.getElementById("settingButton")?.focus({ preventScroll: true });
    if (customizationTutorialPending && deferCompletion !== true) showCustomizationDone();
  }

  function finishTaskGuideFollowup(openCheck) {
    closeTaskModeGuide(true);
    showNormalHomeMode();
    homeStepElement.scrollTo({top:0,behavior:"instant"});
    if (openCheck) {
      const opened = window.tamugotoCheckModeGuide?.open(customizationTutorialPending ? showCustomizationDone : undefined);
      if (!opened && customizationTutorialPending) showCustomizationDone();
    } else if (customizationTutorialPending) showCustomizationDone();
  }
  tutorialBack?.addEventListener("click", () => {
    if (!tutorialState) return;
    if (tutorialFollowup) finishTaskGuideFollowup(false);
    else if (tutorialStep > 0) { tutorialStep--; renderTutorial(); }
  });
  tutorialNext?.addEventListener("click", () => {
    if (!tutorialState) return;
    if (tutorialFollowup) finishTaskGuideFollowup(true);
    else if (tutorialStep === lastTutorialStep) {
      const checkGuide = window.tamugotoCheckModeGuide;
      if (checkGuide?.open) {
        tutorialFollowup = true;
        renderTutorial();
      } else closeTaskModeGuide();
    } else { tutorialStep++; renderTutorial(); }
  });
  tutorialSkip?.addEventListener("click", closeTaskModeGuide);
  tutorial?.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (tutorialFollowup) finishTaskGuideFollowup(false);
      else closeTaskModeGuide();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...tutorial.querySelectorAll("button:not(:disabled)")].filter(el => !el.closest(".hidden"));
    const first = focusable[0], last = focusable.at(-1);
    if (event.shiftKey && (document.activeElement === first || document.activeElement === tutorialTitle)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  });
  // チュートリアル選択画面：追加する場合はこの一覧へ登録する。
  const tutorialPicker = document.getElementById("tutorialPickerModal");
  const tutorialPickerTitle = document.getElementById("tutorialPickerTitle");
  const tutorialPickerList = document.getElementById("tutorialPickerList");
  const tutorialPickerBack = document.getElementById("tutorialPickerBack");
  const tutorialCatalog = [
    { id: "taskMode", title: "タスクモードの使い方", subtitle: "応援方法の切り替え方と各モードの特徴", icon: "bi-ui-checks-grid", open: openTaskModeGuide },
    { id: "checkMode", title: "便利なチェックモードの使い方", subtitle: "みんなの応援の成果を手軽にチェック！", icon: "bi-broadcast", open: () => window.tamugotoCheckModeGuide?.open() ?? false }
  ];

  function openTutorialPicker() {
    if (!tutorialPicker || !tutorialPickerList || !tutorialPickerTitle) return openTaskModeGuide();
    tutorialPickerList.replaceChildren();
    tutorialCatalog.forEach(item => {
      const row = addText("button", "", tutorialPickerList, "setting-modal-index-item");
      row.type = "button";
      row.dataset.tutorialId = item.id;
      const icon = addText("span", "", row, "setting-modal-index-icon");
      addText("i", "", icon, "bi " + item.icon).setAttribute("aria-hidden", "true");
      const label = addText("span", "", row, "setting-modal-index-text");
      addText("strong", item.title, label);
      addText("small", item.subtitle, label);
      addText("i", "", row, "bi bi-chevron-right").setAttribute("aria-hidden", "true");
      row.addEventListener("click", () => {
        tutorialPicker.classList.add("hidden");
        if (item.open() === false) {
          tutorialPicker.classList.remove("hidden");
          row.focus();
        }
      });
    });
    tutorialPicker.classList.remove("hidden");
    tutorialPickerTitle.focus({ preventScroll: true });
  }

  function backFromTutorialPicker() {
    tutorialPicker?.classList.add("hidden");
    openSettingModal();
    taskGuideEntry?.focus({ preventScroll: true });
  }

  tutorialPickerBack?.addEventListener("click", backFromTutorialPicker);
  tutorialPicker?.addEventListener("click", event => {
    if (event.target === tutorialPicker) backFromTutorialPicker();
  });
  tutorialPicker?.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault(); backFromTutorialPicker(); return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...tutorialPicker.querySelectorAll("button:not(:disabled)")];
    const first = focusable[0], last = focusable.at(-1);
    if (!first) return;
    if (event.shiftKey && (document.activeElement === first || document.activeElement === tutorialPickerTitle)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  });
  taskGuideEntry?.addEventListener("click", () => {
    if (!isStandaloneMode() || state.currentStepElement !== homeStepElement || closeSettingModal() === false) return;
    openTutorialPicker();
  });

  entry.addEventListener("click", () => {
    if (!isStandaloneMode() || closeSettingModal() === false) return;
    openGuide(true);
  });
  modal.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (postSettingsPhases.includes(draft?.phase)) closeGuide();
      else later();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...modal.querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [contenteditable=true], a[href]")].filter(el => !el.closest(".hidden"));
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
      hiddenAfterFinish = ready && modal.classList.contains("hidden");
    } else if (hiddenAfterFinish) {
      hiddenAfterFinish = false;
      openedThisForeground = false;
      if (state.currentStepElement === homeStepElement) onHome();
    }
  });
  window.tamugotoCustomization = { initialize, markComplete, onHome };
})();
