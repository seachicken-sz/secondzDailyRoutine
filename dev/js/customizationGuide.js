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
  const modal = document.getElementById("customizationGuideModal");
  const body = document.getElementById("customizationGuideBody");
  const progress = document.getElementById("customizationGuideProgress");
  const heading = document.getElementById("customizationGuideTitle");
  const entry = document.getElementById("openCustomizationGuideButton");
  if (!modal || !body || !progress || !heading || !entry) return;

  let ready = false;
  let pushReady = false;
  let busy = false;
  let hiddenAfterFinish = false;
  let pendingForeground = false;
  let openedThisForeground = false;
  let previousFocus = null;
  let draft = null;
  const phases = ["intro", "push", "pushTime", "services", "unext", "more", "bgm", "local", "done"];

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
    const services = getServiceIds();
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
    return order[order.indexOf(current) + 1] || "bgm";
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
      case "bgm": return go(getServiceIds().filter(id => draft.members.includes(id)).at(-1) || "services");
      case "local": return go("bgm");
    }
  }

  function renderLocal() {
    message("Billboard Japanには反映されないラジオ局を県ごとにまとめています。チャートには直接影響はありませんが、地元にtimeleszの曲を流したい人はぜひ追加してみてください。");
    if (!state.localDailyGroupsLoaded || !state.localDailyGroups.length) {
      message("現在選択できる都道府県がありません。あとから設定画面で追加できます。");
      button("次へ", () => { draft.applyLocal = false; finish(); }, body, true);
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
    const add = button("追加する", () => { draft.applyLocal = true; finish(); }, body, true);
    button("追加しない", () => { draft.applyLocal = false; finish(); });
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
      if (!saveGuide({ finished: true, draft: null, deferUntil: 0 })) throw new Error("案内状態保存失敗");
      draft.phase = "done";
      render();
    } catch (e) {
      console.warn("かんたんカスタマイズ：保存失敗", e);
      error("設定を保存できませんでした。もう一度お試しください。");
    }
  }

  function render() {
    const phase = draft.phase;
    const stage = { push: 1, pushTime: 1, services: 2, unext: 2, more: 2, bgm: 3, local: 4 }[phase];
    progress.textContent = stage ? "STEP " + stage + " / 4" : "";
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
        const ids = getServiceIds();
        const list = document.createElement("div");
        list.className = "select-mode-feature-list";
        ids.forEach(id => {
          const label = document.createElement("label");
          label.className = "select-mode-check-card";
          const input = document.createElement("input");
          input.type = "checkbox";
          input.checked = draft.members.includes(id);
          label.append(input);
          addText("strong", serviceQuestions[id].name, label, "select-mode-check-main");
          input.addEventListener("change", () => {
            draft.members = draft.members.filter(member => member !== id);
            if (input.checked) draft.members.push(id);
            persistDraft();
          });
          list.append(label);
        });
        body.append(list);
        if (!ids.length) message("現在設定できるサービスがありません。");
        button("次へ", () => go(nextService()), body, true);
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
      case "bgm": {
        addText("h3", "今日のBGMについて");
        const list = radioList([
          ["keep", "今のままでいい"],
          ["recommended", "おすすめ曲からランダム再生"],
          ["stationhead", "Stationheadへの接続確認のみ表示"]
        ], "customizationBgm", draft.bgm);
        list.addEventListener("change", event => { draft.bgm = event.target.value; persistDraft(); });
        button("次へ", () => go("local"), body, true);
        break;
      }
      case "local":
        addText("h3", "毎日のタスクにローカルタスクを追加しますか？");
        renderLocal();
        break;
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
    const focusable = [...modal.querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled)")];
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
