// ラジオオンエア実績：既存の共通チェックモードと同じホーム内切替
let radioModeItems = [];
let radioModeRequest = 0;
let radioModeLoaded = false;

function initializeRadioMode() {
  document.getElementById("radioModeDefaultCheckbox")?.addEventListener("change", event => setHomeDefaultMode(event.target.checked ? "radio" : "normal", "radio"));
  document.getElementById("radioModeSongFilter")?.addEventListener("change", renderRadioMode);
  document.getElementById("radioModeSortOrder")?.addEventListener("change", renderRadioMode);
  syncHomeDefaultModeCheckboxes();
  if (getHomeDefaultMode() === "radio") setRadioModeEnabled(true);
}

function hideRadioModeContent() {
  document.getElementById("radioModeContent")?.classList.add("hidden");
  homeStepElement.classList.remove("radio-mode-active");
}

function setRadioModeEnabled(enabled) {
  const content = document.getElementById("radioModeContent");
  if (!content) return;
  if (!enabled) { showNormalHomeMode(); return; }
  const wasHidden = content.classList.contains("hidden");
  if (state.currentStepElement !== homeStepElement) showOnlyStep(homeStepElement, {recordHistory:false, saveFlow:false});
  ["normalHomeContent", "tverModeContent", "dreamPassModeContent", "usenModeContent"].forEach(id => document.getElementById(id)?.classList.add("hidden"));
  homeStepElement.classList.remove("tver-mode-active", "dream-pass-mode-active", "usen-mode-active");
  content.classList.remove("hidden");
  homeStepElement.classList.add("radio-mode-active");
  syncHomeModeButtons();
  if (wasHidden) {
    if (typeof sendCheckModeLog === "function") void sendCheckModeLog("radio", "open");
    void loadRadioMode();
  }
}

async function loadRadioMode() {
  const request = ++radioModeRequest;
  const list = document.getElementById("radioModeList");
  if (!list) return;
  if (!radioModeLoaded) list.textContent = "読み込み中...";
  try {
    const data = await loadJsonFile("../data/radioOnairJson.json", "radioOnairJson.json");
    if (request !== radioModeRequest) return;
    if (!Array.isArray(data)) throw new Error("Invalid radio on-air data");
    radioModeItems = data.filter(item => item && item.songName && item.stationName && Number.isFinite(Date.parse(item.onairAt)) && Date.parse(item.onairAt) <= Date.now());
    radioModeLoaded = true;
    const filter = document.getElementById("radioModeSongFilter");
    const selected = filter.value;
    const songs = [...new Set(radioModeItems.map(item => item.songName))];
    filter.replaceChildren(new Option("すべての曲", ""), ...songs.map(song => new Option(song, song)));
    if (songs.includes(selected)) filter.value = selected;
    renderRadioMode();
  } catch (error) {
    if (request !== radioModeRequest) return;
    console.warn("ラジオオンエア情報取得失敗", error);
    if (radioModeLoaded) renderRadioMode();
    else list.textContent = "オンエア情報を取得できませんでした。";
  }
}

function renderRadioMode() {
  const list = document.getElementById("radioModeList");
  if (!list || !radioModeLoaded) return;
  const song = document.getElementById("radioModeSongFilter")?.value || "";
  const oldest = document.getElementById("radioModeSortOrder")?.value === "oldest";
  const items = radioModeItems.filter(item => !song || item.songName === song).sort((a,b) => (Date.parse(b.onairAt) - Date.parse(a.onairAt)) * (oldest ? -1 : 1));
  const count = document.getElementById("radioModeCount");
  if (count) count.textContent = "確認済みのオンエア：" + items.length + "件";
  list.replaceChildren();
  if (!items.length) { list.textContent = "確認済みのオンエア情報がありません。"; return; }
  const dayFormat = new Intl.DateTimeFormat("ja-JP", {timeZone:"Asia/Tokyo", year:"numeric", month:"2-digit", day:"2-digit", weekday:"short"});
  const timeFormat = new Intl.DateTimeFormat("ja-JP", {timeZone:"Asia/Tokyo", hour:"2-digit", minute:"2-digit", hourCycle:"h23"});
  let lastDay = "";
  let group;
  for (const item of items) {
    const date = new Date(item.onairAt);
    const day = dayFormat.format(date);
    if (day !== lastDay) {
      group = document.createElement("section");
      group.className = "radio-mode-day";
      const heading = document.createElement("h3");
      heading.textContent = day;
      group.append(heading);
      list.append(group);
      lastDay = day;
    }
    const card = document.createElement("article");
    card.className = "radio-mode-card";
    const body = document.createElement("div");
    body.className = "radio-mode-card-body";
    const meta = document.createElement("p");
    meta.className = "radio-mode-meta";
    meta.textContent = timeFormat.format(date) + "頃 / " + item.stationName;
    const title = document.createElement("h4");
    title.textContent = item.programName || "番組名不明";
    const program = document.createElement("p");
    program.className = "radio-mode-program";
    program.textContent = item.songName;
    body.append(meta, title, program);
    card.append(body);
    if (/^https:\/\/radiko\.jp\//.test(item.radikoUrl || "")) {
      const link = document.createElement("a");
      link.className = "radio-mode-listen";
      link.href = item.radikoUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "radiko";
      link.setAttribute("aria-label", item.songName + "をradikoで聴く");
      link.addEventListener("click", () => { if (typeof sendCheckModeLog === "function") void sendCheckModeLog("radio", "link", {title:item.songName, programId:item.stationName + "_" + item.onairAt, url:link.href}); });
      card.append(link);
    }
    group.append(card);
  }
}
