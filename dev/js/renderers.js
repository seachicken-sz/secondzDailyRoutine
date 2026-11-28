// ==================================================
// ページ描画処理
// ==================================================
//HOME - 最近のタムごと描画関数
function renderHomeInfoList(items) {
  if (!homeInfoListElement) {
    return;
  }
  homeInfoListElement.innerHTML = "";
  if (!items || items.length === 0) {
    homeInfoListElement.innerHTML = `<p class="empty-text">${MESSAGES.empty.homeInfo}</p>`;
    return;
  }
  // YYYYMMDDHHmm / YYYYMMDD / 通常の日付文字列を並び替え用の数値に変換する
  const getDateTimeValue = (value) => {
    if (!value) {
      return Number.MAX_SAFE_INTEGER;
    }
    const text = String(value).trim();
    // 例: 202606051900
    if (/^\d{12}$/.test(text)) {
      return Number(text);
    }
    // 例: 20260605
    if (/^\d{8}$/.test(text)) {
      return Number(`${text}0000`);
    }
    // 例: 2026-06-05 / 2026-06-05T19:00:00
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) {
      return Number.MAX_SAFE_INTEGER;
    }
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hour = String(date.getHours()).padStart(2, "0");
    const minute = String(date.getMinutes()).padStart(2, "0");
    return Number(`${year}${month}${day}${hour}${minute}`);
  };
  // 画面に表示する日付と同じ基準で並び替える
  // 優先順位：release → from → to → 日付なしは最後尾
  const getHomeInfoDisplayDateTime = (item) => {
    return getDateTimeValue(item.release || item.from || item.to);
  };
  // 表示日が古い順に並べる
  const sortedItems = [...items].sort((a, b) => {
    return getHomeInfoDisplayDateTime(a) - getHomeInfoDisplayDateTime(b);
  });
  sortedItems.forEach((item) => {
    const dateLabel = formatHomeInfoDateLabel(item);
    const text = dateLabel ? `${dateLabel} ${item.name}` : item.name;
    const hasUrl = item.url && String(item.url).trim() !== "";
    if (hasUrl) {
      const link = document.createElement("a");
      link.className = "home-list-link";
      link.href = item.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = text;
      homeInfoListElement.appendChild(link);
      return;
    }
    const div = document.createElement("div");
    div.className = "home-list-item";
    div.textContent = text;
    homeInfoListElement.appendChild(div);
  });
}

//Spotifyリクエストページ描画関数
function renderSpotifySongList(container, songs) {
  if (!container) {
    return;
  }
  container.innerHTML = "";
  songs.forEach((song) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "song-button spotify-song-button";
    button.textContent = song.name;
    button.addEventListener("click", () => {
      selectSong(song);
    });
    container.appendChild(button);
  });
}
//USEN推し活リクエスト描画関数
function createRoutineUsenHeart(song) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "usen-mode-favorite routine-usen-heart";
  button.dataset.routineUsenFavorite = usenModeSongId(song);
  button.dataset.songName = song.name;
  button.onclick = () => {
    if (toggleUsenFavoriteKey(usenModeSongId(song))) {
      syncRoutineUsenHearts();
      renderHomeUsenExtraList();
      renderHomeDailyExtraList(state.dailyGroups || []);
    }
  };
  return button;
}
function syncRoutineUsenHearts() {
  const keys = readUsenFavoriteKeys();
  document.querySelectorAll("[data-routine-usen-favorite]").forEach(button => {
    const active = keys.includes(button.dataset.routineUsenFavorite);
    button.classList.toggle("is-favorite", active);
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute("aria-label", button.dataset.songName + "をお気に入り" + (active ? "解除" : "登録"));
    button.innerHTML = '<i aria-hidden="true" class="bi bi-heart' + (active ? '-fill' : '') + '"></i>';
  });
}
function renderRequestSongList(container, songs) {
  if (!container) {
    return;
  }
  container.innerHTML = "";
  songs.forEach((song) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "song-button request-song-button";
    button.textContent = song.name;
    button.addEventListener("click", () => {
      selectRequestSong(song);
    });
    if (!isDailyRequestSongMode() && usenModeSafeSongUrl(song)) {
      const row = document.createElement("div");
      row.className = "routine-usen-song-row";
      row.append(createRoutineUsenHeart(song), button);
      container.appendChild(row);
    } else container.appendChild(button);
  });
  syncRoutineUsenHearts();
}
//期間限定タスク描画関数
function renderOnceTaskCheckList(tasks) {
  if (!onceTaskListElement) {
    return;
  }
  onceTaskListElement.innerHTML = "";
  if (!tasks || tasks.length === 0) {
    onceTaskListElement.innerHTML = `<p class="empty-text">${MESSAGES.empty.onceTasks}</p>`;
    return;
  }
  tasks.forEach((task, index) => {
    const isDone = isOnceTaskDone(task);
    const label = document.createElement("label");
    label.className = "check-item";
    if (isDone) {
      label.classList.add("is-done");
    }
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = !isDone;
    checkbox.dataset.index = String(index);
    const text = document.createElement("span");
    text.textContent = isDone ? `${task.name}（済）` : task.name;
    label.appendChild(checkbox);
    label.appendChild(text);
    onceTaskListElement.appendChild(label);
  });
}
