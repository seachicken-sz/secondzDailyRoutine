// musicTopJson.jsonは、データ更新後も最新内容を取得できるよう時間単位でキャッシュを切り替える。
const MUSIC_TOP_API_URL = `../data/musicTopJson.json?v=${getMusicTopCacheKey()}`;

function getMusicTopCacheKey() {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
    String(now.getHours()).padStart(2, "0"),
  ].join("");
}

// 音楽トップ用JSONを取得し、Spotify・USEN・人気リクエスト曲の表示をまとめて更新する。
async function loadRequestRanking() {
  const area = document.getElementById("requestRankingArea");

  if (!area) {
    return;
  }

  try {
    const response = await fetch(MUSIC_TOP_API_URL);

    if (!response.ok) {
      throw new Error(`Music top API error: ${response.status}`);
    }

    const data = await response.json();

    // JSONの項目欠損時でも後続の描画処理が止まらないよう、配列項目は空配列に寄せる。
    const recentItems = Array.isArray(data.recentMusicTop)
      ? data.recentMusicTop
      : [];

    const spotifyListener = data.spotifyListener || null;

    const usenRankingItems = Array.isArray(data.latestUsenRanking)
      ? data.latestUsenRanking
      : [];

    renderSpotifyListenerInfo(spotifyListener);
    renderUsenRankingInfo(usenRankingItems);

    // リクエスト曲だけを順位順で上位3件に絞り、メインランキングへ表示する。
    const recentRequestItems = getDefaultHomeRequestSong() ? [getDefaultHomeRequestSong()] : [];
    
    area.innerHTML = renderRequestRanking({
      recentRequestItems,
      usenRankingItems,
    });
    // innerHTML反映後に「応援の成果を見る」ボタンのイベントを設定する。
    setupRequestRankingToggle();
  } catch (error) {
    console.error("request ranking load error", error);

    // 一部の古い表示だけ残らないよう、取得失敗時は関連表示をまとめてリセットする。
    renderSpotifyListenerInfo(null);
    renderUsenRankingInfo([]);

    area.innerHTML =
      '<p class="request-ranking-empty">USEN順位の読み込みに失敗しました。</p>';
  }
  await loadHomeRadioOnair();
}

// Spotifyの月間リスナー数と、取得できている場合のみ前日比を表示する。
function renderSpotifyListenerInfo(spotifyListener) {
  const countElement = spotifyListenerCountElement;

  if (!countElement) {
    return;
  }

  if (!spotifyListener || spotifyListener.today == null) {
    countElement.classList.add("hidden");
    countElement.innerHTML = "";
    return;
  }

  const today = toDisplayNumber(spotifyListener.today);
  const diff = toDisplayNumber(spotifyListener.diff);

  if (today === null) {
    countElement.classList.add("hidden");
    countElement.innerHTML = "";
    return;
  }

  const todayText = today.toLocaleString("ja-JP");

  let diffText = "";

  if (diff !== null && diff > 0) {
    diffText = `（前日比 ＋${diff.toLocaleString("ja-JP")}）`;
  }

  countElement.innerHTML = `
    <span class="spotify-listener-label">
      Spotify本日の月間リスナー数
    </span>
    <br>
    <strong>
      ${escapeHtml(todayText)}人${escapeHtml(diffText)}
    </strong>
  `;

  countElement.classList.remove("hidden");
}

// USEN推し活リクエストの最新順位を、30位以内に入っている曲だけ表示する。
function renderUsenRankingInfo(items) {
  const element = usenRankingInfoElement;

  if (!element) {
    return;
  }

  const rankingItems = Array.isArray(items)
    ? items.filter((item) => {
        const rank = Number(item.rank);
        return rank >= 1 && rank <= 30;
      })
    : [];

  if (rankingItems.length === 0) {
    element.classList.add("hidden");
    element.innerHTML = "";
    return;
  }

  element.innerHTML = rankingItems
    .map((item) => {
      const hour = escapeHtml(
        formatUsenHour(item.hour || item.capturedHour)
      );

      const rankNumber = Number(item.rank);
      const rank = escapeHtml(rankNumber);
      const songTitle = escapeHtml(
        item.songTitle || "タイトル不明"
      );

      const rankStatus =
        rankNumber <= 20
          ? {
              className: "usen-ranking-top20",
              text: "水曜18時まで20位以内をキープするとDAISOや松屋で流れるよ！",
            }
          : {
              className: "usen-ranking-top30",
              text: "水曜18時まで20位以内にあがるとDAISOや松屋で流れるよ！あと少し！",
            };

      return `
        <div class="usen-ranking-item ${rankStatus.className}">
          <span class="usen-ranking-line">
            ${hour}現在
            <strong class="usen-ranking-song">
              ${songTitle}
            </strong>
            <strong class="usen-ranking-rank">
              ${rank}位！
            </strong>
          </span>

          <span class="usen-ranking-status">
            ${rankStatus.text}
          </span>
        </div>
      `;
    })
    .join("");

  element.classList.remove("hidden");
}

// 時刻文字列・日時文字列のどちらでも「H:mm」形式へ整形する。
function formatUsenHour(value) {
  if (!value) {
    return "";
  }

  const text = String(value).trim();

  const timeMatch = text.match(/(\d{1,2}):(\d{2})/);

  if (timeMatch) {
    return `${timeMatch[1]}:${timeMatch[2]}`;
  }

  const date = new Date(text);

  if (!Number.isNaN(date.getTime())) {
    return `${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`;
  }

  return text;
}

// 数値・カンマ付き文字列を安全に数値化し、扱えない値はnullにする。
function toDisplayNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(String(value).replace(/,/g, ""));

  if (Number.isNaN(number)) {
    return null;
  }

  return number;
}

// 直近データから、最も人気のあるリクエスト曲を1件取得する。
function getRequestRankingItems(items) {
  return items
    .filter((item) => item.taskType === "requestSong")
    .sort((a, b) => Number(a.rank || 999) - Number(b.rank || 999))
    .slice(0, 1);
}

// 将来「今週」表示を追加する場合の取得処理。現時点では描画には未使用。
function getThisWeekRequestRankingItems(items) {
  return items
    .filter((item) => {
      return item.taskType === "requestSong" && item.weekLabel === "今週";
    })
    .sort((a, b) => Number(a.rank || 999) - Number(b.rank || 999))
    .slice(0, 3);
}

// ランキング本体のHTMLを生成する。
// 人気曲は常時表示し、USEN順位とランキング推移グラフへのリンクを折り畳み内へ表示する。
function renderRequestRanking({
  recentRequestItems,
  usenRankingItems,
}) {
  return `
    <div class="request-ranking-content" data-expanded="false">
      ${renderRequestRankingBlock(
        {
          main: "応援、届いてるかな？",
          ruby: "our support",
        },
        recentRequestItems,
        usenRankingItems
      )}

      <button
        type="button"
        id="requestRankingToggleButton"
        class="request-ranking-toggle"
        aria-expanded="false"
      >
        応援の成果を見る
      </button>
    </div>
  `;
}

function renderRequestRankingBlock(title, items, usenRankingItems) {
  const firstItem = items[0];

  return `
    <section class="request-ranking-block">
      <h2 class="request-ranking-title ruby-h">
        <ruby>
          ${escapeHtml(title.main)}
          <rt>${escapeHtml(title.ruby)}</rt>
        </ruby>
      </h2>

      <div class="request-ranking-main">
        ${
          firstItem
            ? renderCurrentRequestSong(firstItem)
            : '<p class="request-ranking-empty">データなし</p>'
        }
      </div>

      <div class="request-ranking-extra">
        ${renderRequestRankingUsenBlock(usenRankingItems)}

        <a
          href="https://seachicken-sz.github.io/secondzDailyRoutine/usen_ranking/"
          class="primary-button request-ranking-graph-button"
        >
          ランキング推移グラフを見る
        </a>
        <div id="homeRadioOnairArea"></div>
      </div>
    </section>
  `;
}

// 折り畳み前に表示する現在の人気曲。
function renderCurrentRequestSong(item) {
  const title = item.name || item.title || item.songTitle || "タイトル不明";

  return `
    <p class="request-ranking-current-song">
      今のおすすめは「<strong>${escapeHtml(title)}</strong>」！
    </p>
    <p>USEN推し活ランキングやラジオオンエア情報をチェック！</p>
  `;
}

// 人気リクエスト曲の折り畳み内に表示するUSEN順位。
function renderRequestRankingUsenBlock(items) {
  const rankingItems = Array.isArray(items)
    ? items
        .filter((item) => {
          const rank = Number(item.rank);
          return rank >= 1 && rank <= 30;
        })
        .sort((a, b) => Number(a.rank) - Number(b.rank))
    : [];

  if (rankingItems.length === 0) {
    return "";
  }

  return `
    <section class="request-ranking-usen">
      <h3 class="request-ranking-usen-title">
        USEN推し活リクエスト順位
      </h3>

      <div class="request-ranking-usen-list">
        ${rankingItems
          .map((item) => {
            const rankNumber = Number(item.rank);
            const rank = escapeHtml(rankNumber);
            const songTitle = escapeHtml(
              item.songTitle || "タイトル不明"
            );

            const hour = escapeHtml(
              formatUsenHour(item.hour || item.capturedHour)
            );

            const rankStatus =
              rankNumber <= 20
                ? {
                    className: "is-top20",
                    text: "超いい感じ！水曜18時まで20位以内をキープするとDAISOや松屋で流れるよ！",
                  }
                : {
                    className: "is-top30",
                    text: "いい感じ！水曜18時まで20位以内にあがるとDAISOや松屋で確実に流れるよ！",
                  };

            return `
              <div class="request-ranking-usen-item ${rankStatus.className}">
                ${
                  hour
                    ? `<span class="request-ranking-usen-time">${hour}現在</span>`
                    : ""
                }

                <div class="request-ranking-usen-rank-row">
                  <strong class="request-ranking-usen-song">
                    ${songTitle}
                  </strong>

                  <strong class="request-ranking-usen-rank">
                    ${rank}位
                  </strong>
                </div>

                <span class="request-ranking-usen-status">
                  ${rankStatus.text}
                </span>
              </div>
            `;
          })
          .join("")}
      </div>
    </section>
  `;
}

function renderRequestRankingItem(item) {
  const rank = Number(item.rank || 0);
  const title = item.title || "タイトル不明";

  return `
    <div class="request-ranking-item">
      <span class="request-ranking-rank">${rank}</span>

      <span class="request-ranking-song">
        <span class="request-ranking-song-title">
          ${escapeHtml(title)}
        </span>
      </span>
    </div>
  `;
}

// 「応援の成果を見る」ボタンでUSEN順位とグラフリンクを開閉する。
function setupRequestRankingToggle() {
  const content = document.querySelector(".request-ranking-content");
  const button = document.getElementById("requestRankingToggleButton");
  const extraArea = content?.querySelector(".request-ranking-extra");

  if (!content || !button || !extraArea) {
    return;
  }

  if (extraArea.children.length === 0) {
    button.classList.add("hidden");
    return;
  }

  button.addEventListener("click", () => {
    const isExpanded = content.dataset.expanded === "true";
    const nextExpanded = !isExpanded;

    content.dataset.expanded = String(nextExpanded);
    button.setAttribute("aria-expanded", String(nextExpanded));
    button.textContent = nextExpanded ? "閉じる" : "応援の成果を見る";
  });
}

// 外部JSON由来の文字列をHTMLへ埋め込む前にエスケープする。
function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

let homeRadioOnairItems = [];
let homeRadioOnairTimer = null;
async function loadHomeRadioOnair() {
  try {
    const data = await loadJsonFile("../data/radioOnairJson.json", "radioOnairJson.json");
    homeRadioOnairItems = Array.isArray(data) ? data : [];
  } catch (error) {
    console.warn("ラジオオンエア情報取得失敗", error);
  }
  refreshHomeSupportCard();
  if (homeRadioOnairTimer === null) {
    homeRadioOnairTimer = setInterval(refreshHomeSupportCard, 30000);
    window.addEventListener("pageshow", refreshHomeSupportCard);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshHomeSupportCard();
    });
  }
}
function refreshHomeSupportCard() {
  const song = getDefaultHomeRequestSong();
  const main = document.querySelector(".request-ranking-main");
  const mainHtml = song ? renderCurrentRequestSong(song) : '<p class="request-ranking-empty">データなし</p>';
  if (main && main.innerHTML !== mainHtml) main.innerHTML = mainHtml;
  const area = document.getElementById("homeRadioOnairArea");
  if (!area) return;
  const now = Date.now();
  const items = homeRadioOnairItems.filter(item => {
    const age = now - Date.parse(item.onairAt);
    return item.songName && item.stationName && age >= 0 && age < 7 * 86400000;
  }).sort((a,b) => Date.parse(b.onairAt) - Date.parse(a.onairAt));
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.songName)) groups.set(item.songName, []);
    groups.get(item.songName).push(item);
  }
  const names = [...groups.keys()].sort((a,b) => Number(b === song?.name) - Number(a === song?.name));
  const dateFormat = new Intl.DateTimeFormat("ja-JP", {timeZone:"Asia/Tokyo",month:"2-digit",day:"2-digit"});
  const weekdayFormat = new Intl.DateTimeFormat("ja-JP", {timeZone:"Asia/Tokyo",weekday:"short"});
  const timeFormat = new Intl.DateTimeFormat("ja-JP", {timeZone:"Asia/Tokyo",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  const html = names.length ? '<section class="request-ranking-usen"><h3 class="request-ranking-usen-title">ラジオオンエア情報</h3><p style="text-align:left;font-size:.85em;line-height:1.6;margin:8px 0 12px"><strong>「シェアラジコ」</strong>で番組をたくさんシェアしよう！<br>radikoを開いたら<strong>「シェア」</strong>ボタンから<strong>SNSにシェア！</strong><br>timeleszの曲を流して良かったと思ってもらえるように、感想やお礼も書くと◎</p>' + names.map(name => {
    let lastDay = "";
    return '<div style="margin-top:12px;text-align:left"><strong>🎵 ' + escapeHtml(name) + '</strong>' + groups.get(name).map(item => {
      const date = new Date(item.onairAt);
      const day = dateFormat.format(date) + " (" + weekdayFormat.format(date) + ")";
      const heading = day !== lastDay ? '<div style="margin-top:8px;margin-left:12px;font-weight:bold">' + day + '</div>' : "";
      lastDay = day;
      const url = /^https:\/\/radiko\.jp\//.test(item.radikoUrl || "") ? item.radikoUrl : "";
      return heading + '<div style="display:flex;align-items:center;gap:8px;margin-left:24px;padding:6px 0;border-bottom:1px solid var(--color-border)"><div style="flex:1;min-width:0;font-size:.85em">' + escapeHtml(item.stationName) + (item.programName ? " " + escapeHtml(item.programName) : "") + ' ' + timeFormat.format(date) + '頃〜</div>' + (url ? '<a class="primary-button" style="flex:none;width:auto;padding:4px 10px;font-size:.8em;background:var(--color-brand);color:#fff;border-color:var(--color-brand)" target="_blank" rel="noopener noreferrer" href="' + escapeHtml(url) + '">radiko</a>' : "") + '</div>';
    }).join("") + '</div>';
  }).join("") + '</section>' : "";
  if (area.dataset.rendered !== html) {
    area.innerHTML = html;
    area.dataset.rendered = html;
  }
}
