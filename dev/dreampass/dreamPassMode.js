// ドリパスチェックモード：memberWorksJsonを唯一のデータソースにする
const DREAM_PASS_WORKS_URL = "../data/memberWorksJson.json";
let dreamPassRecords = [];
let dreamPassLoadVersion = 0;
let dreamPassSelectedMembers = new Set(["all"]);
let dreamPassSortOrder = "asc";
const DREAM_PASS_PINS_KEY = "secondzDailyRoutineDreamPassPinnedWorks";
let dreamPassPinnedIds = new Set();
function dreamPassPinKey(item) {
  // イベントURLは変化するので、可能な限り作品ID（m数字）に紐づける。
  const url = String(item.workUrl || item.platformUrl || "");
  const match = url.match(/\/m(\d+)(?:[/?#]|$)/);
  return match ? "m" + match[1] : url.split(/[?#]/)[0].replace(/\/+$/, "");
}
function loadDreamPassPins() {
  try {
    const saved = JSON.parse(localStorage.getItem(DREAM_PASS_PINS_KEY) || "[]");
    dreamPassPinnedIds = new Set(Array.isArray(saved) ? saved.filter(id => typeof id === "string") : []);
  } catch (error) { dreamPassPinnedIds = new Set(); }
}
function toggleDreamPassPin(key) {
  if (!key) return;
  if (dreamPassPinnedIds.has(key)) dreamPassPinnedIds.delete(key);
  else dreamPassPinnedIds.add(key);
  try { localStorage.setItem(DREAM_PASS_PINS_KEY, JSON.stringify([...dreamPassPinnedIds])); }
  catch (error) { console.warn("ドリパスピン留めを保存できませんでした", error); }
  renderDreamPassMode();
}
function dreamPassPinButtonHtml(item) {
  const key = dreamPassPinKey(item);
  const pinned = dreamPassPinnedIds.has(key);
  return `<button type="button" class="check-mode-pin-button${pinned ? " is-pinned" : ""}" data-dreampass-pin="${dreamPassSafeHtml(key)}" aria-pressed="${pinned}" aria-label="${pinned ? "ピン留め解除" : "ピン留め"}" title="${pinned ? "ピン留め解除" : "先頭にピン留め"}"><i class="bi bi-pin-angle${pinned ? "-fill" : ""}" aria-hidden="true"></i></button>`;
}

function initializeDreamPassMode({ applyDefault = true } = {}) {
  const toggle = document.getElementById("dreamPassModeToggleButton");
  if (!toggle) return;
  loadDreamPassPins();
  dreamPassSelectedMembers = createCheckModeMemberFilter("dreamPassMemberFilter", renderDreamPassMode);
  const list = document.getElementById("dreamPassModeList");
  if (list) {
    list.addEventListener("click", event => {
      const pin = event.target.closest("[data-dreampass-pin]");
      if (pin) { toggleDreamPassPin(pin.dataset.dreampassPin); return; }
      const ticketButton = event.target.closest("button[data-dreampass-ticket-open]");
      if (ticketButton && list.contains(ticketButton)) {
        const item = dreamPassRecords.find(record => record.workType === "dreampass_hanbai" &&
          dreamPassPinKey(record) === ticketButton.dataset.dreampassTicketOpen);
        if (item) openDreamPassTicketModal(item, "dreampass", ticketButton);
        return;
      }
      const link = event.target.closest("a[data-dreampass-mode-link]");
      if (!link || !list.contains(link)) return;
      if (typeof sendCheckModeLog === "function") void sendCheckModeLog("dreampass", "link", {
        title: link.dataset.dreampassTitle || "",
        programId: link.dataset.dreampassWorkId || "",
        workType: link.dataset.dreampassType || "",
        url: link.href
      });
    });
    list.addEventListener("change", event => {
      if (event.target.id !== "dreamPassSortOrder") return;
      dreamPassSortOrder = event.target.value === "desc" ? "desc" : "asc";
      renderDreamPassMode();
    });
  }
  const defaultCheckbox = document.getElementById("dreamPassModeDefaultCheckbox");
  if (defaultCheckbox) {
    defaultCheckbox.addEventListener("change", () =>
      setHomeDefaultMode(defaultCheckbox.checked ? "dreampass" : "normal", "dreampass")
    );
  }
  syncHomeDefaultModeCheckboxes();
  if (applyDefault && getHomeDefaultMode() === "dreampass") setDreamPassModeEnabled(true);
}

function setDreamPassModeEnabled(enabled) {
  const toggle = document.getElementById("dreamPassModeToggleButton");
  const content = document.getElementById("dreamPassModeContent");
  const normal = document.getElementById("normalHomeContent");
  const tver = document.getElementById("tverModeContent");
  const tverToggle = document.getElementById("tverModeToggleButton");
  if (!toggle || !content || !normal || !tver) return;
  const wasHidden = content.classList.contains("hidden");
  if (enabled && state.currentStepElement !== homeStepElement) {
    showOnlyStep(homeStepElement, { recordHistory: false, saveFlow: false });
  }

  if (enabled) {
    hideRadioModeContent();
    tver.classList.add("hidden");
    if (tverToggle) {
      tverToggle.setAttribute("aria-pressed", "false");
      tverToggle.setAttribute("aria-label", "TVerモードに切り替え");
      tverToggle.title = "TVerモードに切り替え";
    }
  }
  if (enabled) {
    document.getElementById("usenModeContent")?.classList.add("hidden");
    homeStepElement.classList.remove("usen-mode-active");
  }
  content.classList.toggle("hidden", !enabled);
  normal.classList.toggle("hidden", enabled);
  homeStepElement.classList.toggle("dream-pass-mode-active", enabled);
  homeStepElement.classList.toggle("tver-mode-active", false);
  toggle.setAttribute("aria-pressed", String(enabled));
  toggle.setAttribute("aria-label", enabled ? "通常モードに戻る" : "ドリパスチェックモードに切り替え");
  toggle.title = enabled ? "通常モードに戻る" : "ドリパスチェックモードに切り替え";
  syncHomeModeButtons();
  if (enabled) {
    if (wasHidden) homeStepElement.scrollTo({ top: 0, behavior: "instant" });
    if (wasHidden && typeof sendCheckModeLog === "function")
      void sendCheckModeLog("dreampass", "open");
    void loadDreamPassMode();
  }
}

async function loadDreamPassMode() {
  const list = document.getElementById("dreamPassModeList");
  if (!list) return;
  const version = ++dreamPassLoadVersion;
  list.textContent = "データ読み込み中…";
  try {
    const works = await loadJsonFile(DREAM_PASS_WORKS_URL, "memberWorksJson.json");
    if (!Array.isArray(works)) throw new Error("memberWorksのデータ形式が不正です");
    if (version !== dreamPassLoadVersion) return;
    dreamPassRecords = works.filter(item =>
      (item.workType === "dreampass" ||
        item.workType === "dreampass_kouho" ||
        item.workType === "dreampass_hanbai") && item.platformUrl
    );
    migrateDreamPassTicketPins();
    renderDreamPassMode();
  } catch (error) {
    if (version !== dreamPassLoadVersion) return;
    console.error("ドリパスモード読込失敗", error);
    list.textContent = "ドリパス情報を読み込めませんでした。再度切り替えて更新してください。";
  }
}

function dreamPassSafeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

function dreamPassCanonicalEventUrl(value) {
  const match = String(value || "").trim().match(/^https:\/\/www\.dreampass\.jp\/e(\d+)\/?(?:[?#].*)?$/);
  return match ? "https://www.dreampass.jp/e" + match[1] : "";
}

function dreamPassTicketStart(value) {
  const text = String(value || "").trim();
  const parts = text.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})(?:\([^)]*\)|（[^）]*）)?\s+(\d{1,2}):(\d{2})/);
  if (parts) {
    const [, y, m, d, h, min] = parts;
    return Date.parse(`${y}-${m.padStart(2,"0")}-${d.padStart(2,"0")}T${h.padStart(2,"0")}:${min}:00+09:00`);
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/.test(text)) return Date.parse(text);
  return NaN;
}

function dreamPassTicketEntries(item, now = Date.now()) {
  if (!Array.isArray(item?.ticketEvents)) return [];
  const records = new Map();
  for (const event of item.ticketEvents) {
    if (!event || typeof event !== "object") continue;
    const url = dreamPassCanonicalEventUrl(event.url);
    if (!url || records.has(url)) continue;
    const eventId = url.split("/").pop();
    if (event.eventId && "e" + String(event.eventId).replace(/^e/, "") !== eventId) continue;
    const eventTitle = String(event.eventTitle || "").trim();
    const theater = String(event.theater || "").trim() || "会場未取得";
    const startAt = String(event.startAt || "").trim();
    const saleStatus = String(event.saleStatus || "").trim() || "要確認";
    const screeningStatus = String(event.screeningStatus || "").trim();
    const label = String(event.ticketType || event.seatType || "").trim() ||
      (/プレミアボックス/.test(eventTitle) ? "プレミアボックスシート" :
       /プレミア/.test(eventTitle) ? "プレミア席" : "チケット詳細");
    const startMs = dreamPassTicketStart(startAt);
    const past = Number.isFinite(startMs) && startMs <= now;
    const selectable = !past && ["販売中","販売前","要確認"].includes(saleStatus);
    records.set(url,{url,eventId,eventTitle,theater,startAt,startMs,past,label,saleStatus,screeningStatus,selectable});
  }
  return [...records.values()].sort((a,b) =>
    (Number.isFinite(a.startMs) ? a.startMs : Infinity) - (Number.isFinite(b.startMs) ? b.startMs : Infinity) ||
    a.theater.localeCompare(b.theater,"ja") || a.label.localeCompare(b.label,"ja"));
}

function dreamPassTicketPresentation(item, now = Date.now()) {
  const events = dreamPassTicketEntries(item,now);
  if (!events.length) return {kind:"direct",url:item.platformUrl || "",events};
  const available = events.filter(event => event.selectable);
  return available.length === 1 ? {kind:"direct",url:available[0].url,events} : {kind:"modal",events};
}

function dreamPassTicketIsConfirmed(item) {
  const events = dreamPassTicketEntries(item);
  return events.length ? events.some(event => event.selectable && event.saleStatus === "販売中" && event.screeningStatus === "成立") : item.status === "成立";
}

function dreamPassTicketModalHtml(events) {
  const groups = new Map();
  for (const event of events) {
    const key = JSON.stringify([event.theater,event.startAt]);
    if (!groups.has(key)) groups.set(key,{theater:event.theater,startAt:event.startAt,events:[]});
    groups.get(key).events.push(event);
  }
  return [...groups.values()].map(group => {
    const entries = group.events.map(event => {
      const status = event.past ? "上映開始時刻経過" : [event.saleStatus,event.screeningStatus].filter(Boolean).join("・");
      const same = group.events.filter(other => other.label === event.label).length > 1;
      const label = same && event.eventTitle ? event.eventTitle : event.label;
      const body = `<span>${dreamPassSafeHtml(label)}</span><small>${dreamPassSafeHtml(status)}</small>`;
      return event.selectable
        ? `<a class="dream-pass-ticket-option" href="${dreamPassSafeHtml(event.url)}" target="_blank" rel="noopener noreferrer" data-dreampass-ticket-choice="${dreamPassSafeHtml(event.eventId)}">${body}<i class="bi bi-box-arrow-up-right" aria-hidden="true"></i></a>`
        : `<div class="dream-pass-ticket-option is-unavailable" aria-disabled="true">${body}</div>`;
    }).join("");
    return `<section class="dream-pass-ticket-group"><h3>${dreamPassSafeHtml(group.theater)}</h3><p>${dreamPassSafeHtml(group.startAt || "上映日時未取得")}</p><div class="dream-pass-ticket-options">${entries}</div></section>`;
  }).join("");
}

function openDreamPassTicketModal(item, source, trigger, groupKey = "") {
  const events = dreamPassTicketPresentation(item).events;
  if (!events.length) return;
  const existing = document.getElementById("dreamPassTicketDialog");
  if (existing) {
    if (typeof existing.close === "function" && existing.open) existing.close();
    else existing.remove();
  }
  const dialog = document.createElement("dialog");
  dialog.id = "dreamPassTicketDialog";
  dialog.className = "dream-pass-ticket-dialog";
  dialog.setAttribute("aria-labelledby","dreamPassTicketDialogTitle");
  dialog.setAttribute("aria-modal","true");
  dialog.setAttribute("role","dialog");
  dialog.innerHTML = `<div class="dream-pass-ticket-dialog-header"><h2 id="dreamPassTicketDialogTitle">チケット情報</h2><button type="button" data-dreampass-dialog-close aria-label="閉じる"><i class="bi bi-x-lg" aria-hidden="true"></i></button></div><p class="dream-pass-ticket-title">${dreamPassSafeHtml(item.title)}</p><div class="dream-pass-ticket-list">${dreamPassTicketModalHtml(events)}</div><p class="dream-pass-ticket-note">販売状況はドリパスのチケットページでご確認ください。</p>`;
  const release = () => {
    dialog.remove();
    if (trigger?.isConnected) trigger.focus({preventScroll:true});
  };
  const close = () => {
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else release();
  };
  dialog.addEventListener("close",release,{once:true});
  dialog.addEventListener("keydown",event => {
    if (event.key === "Escape") {event.preventDefault(); close();}
  });
  dialog.addEventListener("click",event => {
    if (event.target === dialog || event.target.closest("[data-dreampass-dialog-close]")) {close(); return;}
    const link = event.target.closest("a[data-dreampass-ticket-choice]");
    if (!link || !dialog.contains(link)) return;
    const selected = events.find(record => record.selectable && record.eventId === link.dataset.dreampassTicketChoice);
    if (!selected) return;
    if (source === "memberWorks" && typeof sendMemberWorkLinkLog === "function") {
      void sendMemberWorkLinkLog({groupKey,title:item.programName || item.program || item.title || "",
        url:selected.url,workType:item.workType,programId:selected.eventId,episodeId:"",
        members:Array.isArray(item.members) ? item.members.join(",") : ""});
    } else if (source === "dreampass" && typeof sendCheckModeLog === "function") {
      void sendCheckModeLog("dreampass","link",{title:item.title || "",programId:selected.eventId,workType:item.workType,url:selected.url});
    }
  });
  document.body.appendChild(dialog);
  if (typeof dialog.showModal === "function") dialog.showModal();
  else {dialog.setAttribute("open",""); dialog.classList.add("is-fallback"); dialog.querySelector("[data-dreampass-dialog-close]")?.focus();}
}

function migrateDreamPassTicketPins() {
  // 作品URLを持つ場合のみ、同一作品の過去のイベントURLでのピンを移行する。
  const aliases = new Map();
  for (const item of dreamPassRecords) {
    if (item.workType !== "dreampass_hanbai" || !item.workUrl) continue;
    const key = dreamPassPinKey(item);
    if (!/^m\d+$/.test(key)) continue;
    const saved = Array.isArray(item.eventUrls) ? item.eventUrls : String(item.eventUrls || "").split(/\s+/);
    for (const value of [item.platformUrl,...dreamPassTicketEntries(item).map(event => event.url),...saved]) {
      const url = dreamPassCanonicalEventUrl(value);
      if (!url) continue;
      if (!aliases.has(url)) aliases.set(url,new Set());
      aliases.get(url).add(key);
    }
  }
  const updated = new Set([...dreamPassPinnedIds].map(id => {
    const candidates = aliases.get(dreamPassCanonicalEventUrl(id));
    return candidates?.size === 1 ? [...candidates][0] : id;
  }));
  if (JSON.stringify([...updated]) === JSON.stringify([...dreamPassPinnedIds])) return;
  try {localStorage.setItem(DREAM_PASS_PINS_KEY,JSON.stringify([...updated])); dreamPassPinnedIds = updated;}
  catch(error) {console.warn("ドリパスピン留めの移行に失敗しました",error);}
}

function dreamPassRank(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function dreamPassCastHtml(members) {
  // TVerの出演メンバーハートと同じ描画を使用
  return typeof tverModeCastHtml === "function" ? tverModeCastHtml(members) : "";
}

function dreamPassCardHtml(item, isVoting) {
  const rank = dreamPassRank(item.rank);
  const cast = dreamPassCastHtml(item.members);
  const isTicket = item.workType === "dreampass_hanbai";
  const label = isTicket ? "チケット情報を見る" : isVoting ? "投票する" : "作品を見る";
  const ticketPresentation = isTicket ? dreamPassTicketPresentation(item) : null;
  const linkUrl = ticketPresentation?.url || item.platformUrl;
  const action = ticketPresentation?.kind === "modal"
    ? `<button type="button" class="dream-pass-vote-button dream-pass-ticket-modal-button" data-dreampass-type="dreampass_hanbai" data-dreampass-ticket-open="${dreamPassSafeHtml(dreamPassPinKey(item))}">${label}<i class="bi bi-chevron-right" aria-hidden="true"></i></button>`
    : `<a class="dream-pass-vote-button" href="${dreamPassSafeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer" data-dreampass-mode-link="true" data-dreampass-title="${dreamPassSafeHtml(item.title)}" data-dreampass-type="${dreamPassSafeHtml(item.workType)}" data-dreampass-work-id="${dreamPassSafeHtml(linkUrl.split(/[?#]/)[0].split("/").pop())}">${label}<i class="bi bi-box-arrow-up-right" aria-hidden="true"></i></a>`;
  return `<article class="dream-pass-card">
    <div class="check-mode-card-top-row">
      ${cast || '<div class="tver-mode-cast" aria-hidden="true"></div>'}
      ${dreamPassPinButtonHtml(item)}
    </div>
    <h3 title="${dreamPassSafeHtml(item.title)}">${dreamPassSafeHtml(item.title)}</h3>
    ${isVoting ? `<div class="dream-pass-card-rank"><span>現在順位</span><strong>${rank === null ? "順位未取得" : rank.toLocaleString("ja-JP") + "位"}</strong></div>` : ""}
    ${isTicket && (ticketPresentation?.events.length
      ? ticketPresentation.events.some(event => event.selectable && event.screeningStatus === "未成立") && !dreamPassTicketIsConfirmed(item)
      : item.status === "未成立") ? '<p class="dream-pass-section-description">上映未成立</p>' : ""}
    ${action}
  </article>`;
}

function renderDreamPassMode() {
  const list = document.getElementById("dreamPassModeList");
  if (!list) return;
  // お気に入りもメンバー絞り込みの対象。登録情報は維持する。
  const pinned = dreamPassRecords.filter(item =>
    dreamPassPinnedIds.has(dreamPassPinKey(item)) &&
    isCheckModeMemberVisible(item, dreamPassSelectedMembers));
  // 非表示のお気に入りが通常一覧に紛れないよう、登録済みIDをすべて除外。
  const pinnedKeys = new Set(dreamPassPinnedIds);
  const pinnedUnique = pinned.filter((item, index) =>
    pinned.findIndex(record => dreamPassPinKey(record) === dreamPassPinKey(item)) === index)
    // Setの挿入順＝お気に入り登録順。通常一覧の順位sortとは独立させる。
    .sort((a, b) => [...dreamPassPinnedIds].indexOf(dreamPassPinKey(a)) -
      [...dreamPassPinnedIds].indexOf(dreamPassPinKey(b)));
  const visibleRecords = dreamPassRecords.filter(item =>
    !pinnedKeys.has(dreamPassPinKey(item)) &&
    isCheckModeMemberVisible(item, dreamPassSelectedMembers));
  const voting = visibleRecords.filter(item => item.workType === "dreampass")
    .sort((a, b) => {
      const rankA = dreamPassRank(a.rank), rankB = dreamPassRank(b.rank);
      // 未取得の順位は昇順・降順のどちらでも最後。
      if (rankA === null) return rankB === null ? 0 : 1;
      if (rankB === null) return -1;
      return dreamPassSortOrder === "desc" ? rankB - rankA : rankA - rankB;
    });
  const candidates = visibleRecords.filter(item => item.workType === "dreampass_kouho");
  const tickets = visibleRecords.filter(item => item.workType === "dreampass_hanbai");
  const confirmed = tickets.filter(dreamPassTicketIsConfirmed);
  const pending = tickets.filter(item => !dreamPassTicketIsConfirmed(item));
  const section = (heading, description, items, isVoting, icon = isVoting ? "🗳️" : "✅") => items.length
    ? `<section class="dream-pass-section">
      <div class="dream-pass-section-heading">
        <h3 class="dream-pass-section-title">${icon}${heading}</h3>
        ${isVoting ? `<label class="check-mode-sort-label">並び順
          <select id="dreamPassSortOrder" class="check-mode-sort-select" aria-label="投票中の作品の並び順">
            <option value="asc" ${dreamPassSortOrder === "asc" ? "selected" : ""}>順位昇順</option>
            <option value="desc" ${dreamPassSortOrder === "desc" ? "selected" : ""}>順位降順</option>
          </select></label>` : ""}
      </div>
      <p class="dream-pass-section-description">${description}</p>
      <div class="dream-pass-grid">${items.map(item => dreamPassCardHtml(item, isVoting)).join("")}</div>
    </section>` : "";
  const pinnedHtml = pinnedUnique.length
    ? `<section class="dream-pass-section"><div class="dream-pass-section-heading"><h3 class="dream-pass-section-title"><i class="bi bi-pin-angle-fill" aria-hidden="true"></i>お気に入り</h3></div><div class="dream-pass-grid">${pinnedUnique.map(item => dreamPassCardHtml(item, item.workType === "dreampass")).join("")}</div></section>`
    : "";
  list.innerHTML = pinnedHtml + section("投票中", "再上映のチャンス！見たい作品に投票しよ！", voting, true) +
    section("上映候補入り", "上映候補入りした作品はこちら！見たい作品にはファン登録しておこ！", candidates, false) +
    section("チケット販売中", "チケット販売が決まったよ！詳細はドリパスのページで！", confirmed, false, "🎬") +
    section("チケット情報", "上映の成立状況やチケット情報はイベントページで確認してね！", pending, false, "🎟️");
  if (!list.innerHTML) list.textContent = "選択したメンバーの作品はありません。";
}
