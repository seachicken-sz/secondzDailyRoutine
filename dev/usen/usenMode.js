"use strict";
// dev専用。順位データは独立ページの週次JSONを参照し、二重管理しない。
const USEN_MODE_MANIFEST = "../usen_ranking/data/manifest.json";
const USEN_MODE_FAVORITES_KEY = "secondzDailyRoutineUsenModeFavorites";
const USEN_MODE_PALETTE = ["#02b9a5","#8b5cf6","#ef4444","#0ea5e9","#eab308","#ec4899","#65a30d"];
let usenModeData = null, usenModeChart = null, usenModeFavorites = [], usenModeFilter = "all";
let usenModeRequestSongs = [], usenModeLoadId = 0;
let usenFixedData = null, usenOverrideSongs = [], usenExtraFavorites = [];
const USEN_EXTRA_FAVORITES_KEY = "secondzDailyRoutineOnairExtraFavorites";
let usenModeTab = "ranking", onairService="all";
function usenSongNameKey(name) { return String(name || "").normalize("NFKC").trim().toLocaleLowerCase("ja"); }
function usenJstDate(date = new Date()) { const parts=new Intl.DateTimeFormat("en", {timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);const get=t=>parts.find(p=>p.type===t).value;return get("year")+"-"+get("month")+"-"+get("day"); }
function usenPreviousDate(today) { const date=new Date(today+"T00:00:00Z"); date.setUTCDate(date.getUTCDate()-1); return date.toISOString().slice(0,10); }
function usenBroadcastPeriod(today=usenJstDate()) {
  return [usenFixedData?.broadcast,usenFixedData?.nextBroadcast].find(p=>p && p.startDate<=today && today<=p.endDate)||null;
}
function usenTimeleszSongs(period) { return (period?.songs||[]).filter(s=>String(s.artist).trim().toLowerCase()==="timelesz"); }
function usenDailyPeriod(today=usenJstDate()) {
  const yesterday=usenPreviousDate(today);
  return (usenFixedData?.dailyHistory||[]).concat(usenFixedData?.daily||[]).find(p=>p?.endDate===yesterday)||null;
}
function usenMatchSong(song, ranks) { const url=String(song.url||"").match(/(?:^|\/song\/)(\d+)\/?$/)?.[1]; return ranks.find(r=>url && String(r.songId)===url)||ranks.find(r=>usenSongNameKey(r.songTitle)===usenSongNameKey(song.name)); }
function usenModeRadioItems(song) { return radioModeItems.filter(item=>usenSongNameKey(item.songName)===usenSongNameKey(song.name) && Date.parse(item.onairAt)<=Date.now()); }
function usenModeBroadcastRank(song) { return usenMatchSong(song,usenTimeleszSongs(usenBroadcastPeriod())); }
function usenModeHasResult(song) { return !!usenModeBroadcastRank(song)||usenModeRadioItems(song).length>0; }
function usenModeFavorite(song) { return usenModeSafeSongUrl(song)?usenModeFavorites.includes(usenModeSongId(song)):usenExtraFavorites.includes(usenSongNameKey(song.name)); }
function usenModeReadExtraFavorites() { try { const keys=JSON.parse(localStorage.getItem(USEN_EXTRA_FAVORITES_KEY)||"[]"); return Array.isArray(keys)?keys:[]; } catch { return []; } }
function usenModeToggleExtraFavorite(key) {
  const keys=usenModeReadExtraFavorites();
  if(keys.includes(key)&&!confirm("お気に入りから解除しますか？"))return;
  const next=keys.includes(key)?keys.filter(k=>k!==key):[...keys,key];
  try { localStorage.setItem(USEN_EXTRA_FAVORITES_KEY,JSON.stringify(next)); usenExtraFavorites=next; usenModeRenderSongList(); } catch { alert("お気に入りを保存できませんでした。"); }
}
function usenModeMigrateFavorites() {
  usenExtraFavorites=usenModeReadExtraFavorites();
  const matches=usenModeRequestSongs.filter(s=>usenModeSafeSongUrl(s)&&usenExtraFavorites.includes(usenSongNameKey(s.name)));
  if(!matches.length)return;
  const keys=[...new Set([...readUsenFavoriteKeys(),...matches.map(usenModeSongId)])];
  try {
    localStorage.setItem(USEN_MODE_FAVORITES_KEY,JSON.stringify(keys)); usenModeFavorites=keys;
    usenExtraFavorites=usenExtraFavorites.filter(k=>!matches.some(s=>usenSongNameKey(s.name)===k));
    localStorage.setItem(USEN_EXTRA_FAVORITES_KEY,JSON.stringify(usenExtraFavorites));
  } catch(error){ console.warn("お気に入り移行失敗",error); }
}
function usenModeEscape(value) { return String(value ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;"); }
function usenModeCurrentRanks() { if(usenModeData?.period && Date.parse(usenModeData.period.endAt)<=Date.now())return []; return (usenModeData?.songs || []).filter(s => Number.isFinite(Number(s.currentRank)) && s.currentRank != null && Number(s.currentRank) >= 1 && Number(s.currentRank) <= 100); }
function usenModeDayDone() { return typeof isDailyTaskDone === "function" && isDailyTaskDone({id:"home_usen_request"}); }
function usenModeSetTab(tab) {
  const next = tab === "request" ? "request" : "ranking";
  usenModeTab = next;
  ["request","ranking"].forEach(name => {
    document.getElementById("usen"+(name==="request"?"Request":"Ranking")+"Panel")?.classList.toggle("hidden",name!==next);
    document.getElementById("usen"+(name==="request"?"Request":"Ranking")+"Tab")?.setAttribute("aria-selected",String(name===next));
  });
  if(next==="ranking") { usenModeRenderRanks(); renderRadioMode(); requestAnimationFrame(usenModeRenderChart); }
  else usenModeRenderSongList();
}
function readUsenFavoriteKeys() {
  try { const v = JSON.parse(localStorage.getItem(USEN_MODE_FAVORITES_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
function toggleUsenFavoriteKey(id) {
  const keys = readUsenFavoriteKeys();
  if (keys.includes(id) && !confirm("お気に入りから解除しますか？")) return false;
  const next = keys.includes(id) ? keys.filter(v => v !== id) : [...keys, id];
  try { localStorage.setItem(USEN_MODE_FAVORITES_KEY, JSON.stringify(next)); } catch { alert("お気に入りを保存できませんでした。"); return false; }
  usenModeFavorites = next;
  usenModeSyncFavoriteButtons();
  usenModeRenderSongList();
  return true;
}
function initializeUsenMode() {
  try { const v = JSON.parse(localStorage.getItem(USEN_MODE_FAVORITES_KEY) || "[]"); usenModeFavorites = Array.isArray(v)?v:[]; } catch { usenModeFavorites=[]; }
  document.getElementById("usenModeDefaultCheckbox")?.addEventListener("change",e=>setHomeDefaultMode(e.target.checked?"usen":"normal","usen"));
  document.getElementById("usenRequestTab")?.addEventListener("click",()=>usenModeSetTab("request"));
  document.getElementById("usenRankingTab")?.addEventListener("click",()=>usenModeSetTab("ranking"));
  const songSearch = document.getElementById("usenSongSearch");
  const songSearchClear = document.getElementById("usenSongSearchClear");
  const syncSongSearchClear = () => songSearchClear?.classList.toggle("hidden",!songSearch?.value);
  songSearch?.addEventListener("input",()=>{ syncSongSearchClear(); usenModeRenderSongList(); });
  songSearchClear?.addEventListener("click",()=>{
    if (!songSearch) return;
    songSearch.value = "";
    syncSongSearchClear();
    usenModeRenderSongList();
    songSearch.focus();
  });
  syncSongSearchClear();
  document.getElementById("usenAllSongsFilter")?.addEventListener("click",()=>usenModeSetFilter("all"));
  document.getElementById("usenFavoriteSongsFilter")?.addEventListener("click",()=>usenModeSetFilter("favorites"));
  document.getElementById("usenResultsSongsFilter")?.addEventListener("click",()=>usenModeSetFilter("results"));
  document.getElementById("onairFavoriteOnly")?.addEventListener("change",()=>{usenModeRenderRanks();renderRadioMode();});
  document.querySelectorAll("[data-onair-service]").forEach(button=>button.addEventListener("click",()=>{onairService=button.dataset.onairService;document.querySelectorAll("[data-onair-service]").forEach(b=>{b.classList.toggle("active",b===button);b.setAttribute("aria-pressed",String(b===button));});document.getElementById("onairUsenResults")?.classList.toggle("hidden",onairService==="radio");document.getElementById("onairRadioResults")?.classList.toggle("hidden",onairService==="usen");if(onairService!=="radio")requestAnimationFrame(usenModeRenderChart);}));
  document.getElementById("usenModeContent")?.addEventListener("click",async event=>{
    const toggle=event.target.closest("[data-onair-toggle]");
    if(toggle){const song=usenModeAvailableSongs().find(s=>"onair-"+encodeURIComponent(usenSongNameKey(s.name))===toggle.dataset.onairToggle);if(song)usenModeToggleDetail(toggle,song);return;}
    const extraFavorite=event.target.closest("[data-onair-favorite]");
    if(extraFavorite){usenModeToggleExtraFavorite(extraFavorite.dataset.onairFavorite);return;}
    const favorite=event.target.closest("[data-usen-favorite]");
    if(favorite) {
      const id=favorite.dataset.usenFavorite;
      if (toggleUsenFavoriteKey(id)) { renderHomeUsenExtraList(); renderHomeDailyExtraList(state.dailyGroups || []); }
      return;
    }
    const request=event.target.closest("a[data-usen-song]");
    if(!request)return;
    const song=usenModeRequestSongs.find(s=>String(s.id||s.name)===request.dataset.usenSong);
    if(!song||!usenModeSafeSongUrl(song)){event.preventDefault();return;}
    if(typeof markDailyTaskDone==="function")markDailyTaskDone({id:"home_usen_request"},"usenMode");
    if(typeof sendRequestSongLog==="function")void sendRequestSongLog(song).catch(console.error);
    // 既存のおかわりDailyにも完了を反映
    if(typeof renderHomeUsenExtraList==="function")renderHomeUsenExtraList();
    if(typeof renderHomeDailyExtraList==="function")renderHomeDailyExtraList(state.dailyGroups||[]);

  });
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!document.getElementById("usenModeContent")?.classList.contains("hidden"))void usenModeLoad();});
  syncHomeDefaultModeCheckboxes();
  if(getHomeDefaultMode()==="usen")setUsenModeEnabled(true);
}
function setUsenModeEnabled(enabled) {
  const content=document.getElementById("usenModeContent");
  if(!content)return;
  const wasHidden=content.classList.contains("hidden");
  if(enabled&&state.currentStepElement!==homeStepElement)showOnlyStep(homeStepElement,{recordHistory:false,saveFlow:false});
  if(enabled) {
    hideRadioModeContent();
    document.getElementById("normalHomeContent")?.classList.add("hidden");
    document.getElementById("tverModeContent")?.classList.add("hidden");
    document.getElementById("dreamPassModeContent")?.classList.add("hidden");
    homeStepElement.classList.remove("tver-mode-active","dream-pass-mode-active");
  }else document.getElementById("normalHomeContent")?.classList.remove("hidden");
  content.classList.toggle("hidden",!enabled);
  homeStepElement.classList.toggle("usen-mode-active",enabled);
  syncHomeModeButtons();
  if(enabled&&wasHidden) {
    usenModeSetTab(usenModeTab);
    if(typeof sendCheckModeLog==="function")void sendCheckModeLog("usen","open");
    void usenModeLoad();
  }
}
function usenModeSetFilter(filter) {
  usenModeFilter=filter;
  ["All","Favorite","Results"].forEach(t=>{
    const b=document.getElementById("usen"+t+"SongsFilter");
    if(b){const selected=(t==="All"?"all":t==="Favorite"?"favorites":"results")===filter;b.classList.toggle("active",selected);b.setAttribute("aria-pressed",String(selected));}
  });
  usenModeRenderSongList();
}
function usenModeSafeSongUrl(song) {
  const raw=String(song?.url||"").trim();
  if(!/^\d+$/.test(raw)&&!/^https:\/\//i.test(raw))return null;
  try {
    const url=new URL(buildRequestSongUrl(raw));
    if(url.protocol!=="https:"||url.hostname!=="usen.oshireq.com"||url.port||url.username||url.password||!/^\/song\/\d+\/?$/.test(url.pathname))return null;
    return url.href;
  }catch{return null;}
}
function usenModeSongId(song){return String(song.id||song.name);}
function usenModeAvailableSongs() {
  const songs=new Map();
  const add=song=>{
    if(!song?.name)return;
    const key=usenSongNameKey(song.name);
    const previous=songs.get(key);
    if(!previous || (!usenModeSafeSongUrl(previous)&&usenModeSafeSongUrl(song)))songs.set(key,{...previous,...song});
  };
  usenModeRequestSongs.forEach(add);
  usenOverrideSongs.forEach(s=>{const key=usenSongNameKey(s.songName); if(songs.has(key))songs.get(key).priority=true;else add({name:s.songName,priority:true});});
  radioModeItems.forEach(s=>add({name:s.songName}));
  usenTimeleszSongs(usenBroadcastPeriod()).forEach(s=>add({name:s.songTitle}));
  return [...songs.values()];
}
function usenModeSongRow(song) {
  const id=usenModeSongId(song),isFavorite=usenModeFavorite(song),url=usenModeSafeSongUrl(song);
  const label=usenModeEscape(song.name), rank=usenModeBroadcastRank(song), radio=usenModeRadioItems(song);
  const hasResult=!!rank||radio.length>0;
  const favoriteAttr=url?'data-usen-favorite="'+usenModeEscape(id)+'"':'data-onair-favorite="'+usenModeEscape(usenSongNameKey(song.name))+'"';
  const heart='<button type="button" class="usen-mode-favorite'+(isFavorite?' is-favorite':'')+'" '+favoriteAttr+' aria-label="'+label+'をお気に入り'+(isFavorite?'解除':'登録')+'" aria-pressed="'+isFavorite+'"><i class="bi bi-heart'+(isFavorite?'-fill':'')+'" aria-hidden="true"></i></button>';
  const request=url?'<a class="radio-mode-listen onair-request-link" data-usen-song="'+usenModeEscape(id)+'" href="'+usenModeEscape(url)+'" target="_blank" rel="noopener noreferrer">リクエスト</a>':'';
  const title='<span class="usen-mode-song-name member-work-link-title">'+label+'</span>';
  const detailId='onair-'+encodeURIComponent(usenSongNameKey(song.name));
  const row=hasResult?'<button type="button" class="onair-song-title" aria-expanded="false" data-onair-toggle="'+usenModeEscape(detailId)+'">'+title+'<span class="onair-result-label">実績あり</span><i class="bi bi-chevron-down" aria-hidden="true"></i></button>':'<div class="onair-song-title">'+title+'</div>';
  return '<div class="onair-song-group" data-onair-group="'+usenModeEscape(detailId)+'"><div class="usen-mode-song-row member-work-link-card">'+heart+row+request+'</div>'+(hasResult?'<div class="onair-song-detail hidden" data-onair-detail="'+usenModeEscape(detailId)+'">'+(rank?'<p class="onair-song-usen"><strong>USEN推し活リクエスト</strong><span>前週 '+Number(rank.rank)+'位　放送中</span></p>':'')+'<div class="onair-song-radio"></div></div>':'')+'</div>';
}
function usenModeSyncFavoriteButtons() {
  document.querySelectorAll("#usenModeContent [data-usen-favorite]").forEach(button=>{
    const selected=usenModeFavorites.includes(button.dataset.usenFavorite);
    button.classList.toggle("is-favorite",selected);
    button.setAttribute("aria-pressed",String(selected));
    button.setAttribute("aria-label",(button.closest(".usen-mode-song-row")?.querySelector(".usen-mode-song-name")?.textContent||"曲")+"をお気に入り"+(selected?"解除":"登録"));
    const icon=button.querySelector("i");
    if(icon)icon.className="bi bi-heart"+(selected?"-fill":"");
  });
}
function usenModeRenderSongList() {
  const list=document.getElementById("usenRequestSongs");
  if(!list)return;
  const open=new Set([...list.querySelectorAll("[data-onair-toggle][aria-expanded=true]")].map(b=>b.dataset.onairToggle));
  const query=usenSongNameKey(document.getElementById("usenSongSearch")?.value);
  const filtered=usenModeAvailableSongs().filter(song=>
    (usenModeFilter!=="favorites"||usenModeFavorite(song))&&
    (usenModeFilter!=="results"||usenModeHasResult(song))&&usenSongNameKey(song.name).includes(query));
  filtered.sort((a,b)=>Number(!!(b.flag||b.priority))-Number(!!(a.flag||a.priority))||Number(usenModeHasResult(b))-Number(usenModeHasResult(a)));
  list.innerHTML=filtered.map(usenModeSongRow).join("")||'<p class="usen-mode-caption">該当する曲はありません。</p>';
  filtered.forEach(song=>{
    const key='onair-'+encodeURIComponent(usenSongNameKey(song.name));
    if(!open.has(key))return;
    const button=[...list.querySelectorAll("[data-onair-toggle]")].find(b=>b.dataset.onairToggle===key);
    if(button)usenModeToggleDetail(button,song);
  });
}
function usenModeToggleDetail(button,song) {
  const detail=button.closest("[data-onair-group]")?.querySelector("[data-onair-detail]");
  if(!detail)return;
  const expanded=button.getAttribute("aria-expanded")!=="true";
  button.setAttribute("aria-expanded",String(expanded));detail.classList.toggle("hidden",!expanded);
  if(!expanded)return;
  const body=detail.querySelector(".onair-song-radio");
  const radio=usenModeRadioItems(song).sort((a,b)=>Date.parse(b.onairAt)-Date.parse(a.onairAt));
  body.replaceChildren();
  if(radio.length) {
    const heading=document.createElement("h4");heading.textContent="ラジオオンエア";body.append(heading);
    radio.slice(0,3).forEach(item=>body.append(createRadioModeCard(item,true)));
    if(radio.length>3){const more=document.createElement("button");more.type="button";more.className="secondary-button";more.textContent="残り"+(radio.length-3)+"件を表示";more.onclick=()=>{radio.slice(3).forEach(item=>body.append(createRadioModeCard(item,true)));more.remove();};body.append(more);}
  }
}
function usenModeRenderSongs() { usenModeRenderSongList(); }
function usenModeFormatDate(s) {
  if(!s)return "--";
  const d=new Date(s);if(!Number.isFinite(d.getTime()))return "--";
  return d.getFullYear()+"/"+String(d.getMonth()+1).padStart(2,"0")+"/"+String(d.getDate()).padStart(2,"0")+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
}
async function usenModeLoad() {
  const id=++usenModeLoadId;
  const tasks=[
    Array.isArray(state.requestSongs)&&state.requestSongs.length?Promise.resolve(state.requestSongs):loadRequestSongs(),
    loadRadioRequestSongOverrides(),
    fetch("../data/usenFixedRankingJson.json?v="+Date.now(),{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("確定順位: "+r.status);return r.json();}),
    (async()=>{const response=await fetch(USEN_MODE_MANIFEST+"?v="+Date.now(),{cache:"no-store"});if(!response.ok)throw Error("manifest: "+response.status);const manifest=await response.json();const files=(manifest.files||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));const source=files[0]?.path;if(!source||!/^([\w.-]+)\.json$/.test(source))throw Error("順位データがありません");const result=await fetch("../usen_ranking/data/"+source+"?v="+Date.now(),{cache:"no-store"});if(!result.ok)throw Error("ranking: "+result.status);return result.json();})(),
    loadRadioMode()
  ];
  const [songs,overrides,fixed,current]=await Promise.allSettled(tasks);
  if(id!==usenModeLoadId)return;
  if(songs.status==="fulfilled")usenModeRequestSongs=songs.value;
  if(overrides.status==="fulfilled")usenOverrideSongs=overrides.value;else usenOverrideSongs=[];
  usenFixedData=fixed.status==="fulfilled"&&fixed.value?.dataType==="usen-fixed-ranking"?fixed.value:null;
  usenModeData=current.status==="fulfilled"?current.value:null;
  usenModeFavorites=readUsenFavoriteKeys();usenModeMigrateFavorites();
  const status=document.getElementById("usenFixedRankingStatus");if(status)status.textContent=[!usenFixedData?"確定順位を取得できませんでした。":"",!usenModeData?"現在順位を取得できませんでした。":""].filter(Boolean).join(" ");
  const songStatus=document.getElementById("usenRequestStatus");if(songStatus)songStatus.textContent=[songs.status==="rejected"?"USEN楽曲一覧を取得できませんでした。":"",overrides.status==="rejected"?"期間限定曲を取得できませんでした。":"",!usenFixedData?"USEN放送実績を取得できませんでした。":"",!radioModeLoaded?"ラジオ実績を取得できませんでした。":""].filter(Boolean).join(" ");
  usenModeRefreshResultFilter();usenModeRenderRanks();usenModeRenderSongs();usenModeRenderChart();renderRadioMode();
}
function usenModeResultVisible(name) {
  const filter=document.getElementById("radioModeSongFilter")?.value||"";
  if(filter&&usenSongNameKey(filter)!==usenSongNameKey(name))return false;
  if(!document.getElementById("onairFavoriteOnly")?.checked)return true;
  const song=usenModeAvailableSongs().find(s=>usenSongNameKey(s.name)===usenSongNameKey(name));
  return song?usenModeFavorite(song):usenExtraFavorites.includes(usenSongNameKey(name));
}
function usenModeRefreshResultFilter() {
  const select=document.getElementById("radioModeSongFilter");if(!select)return;
  const selected=select.value;
  const names=new Map();
  [...radioModeItems.map(s=>s.songName),...usenTimeleszSongs(usenBroadcastPeriod()).map(s=>s.songTitle),...usenTimeleszSongs(usenFixedData?.weekly).map(s=>s.songTitle),...usenTimeleszSongs(usenDailyPeriod()).map(s=>s.songTitle),...usenModeCurrentRanks().map(s=>s.songTitle)].forEach(n=>{if(n)names.set(usenSongNameKey(n),n);});
  select.replaceChildren(new Option("すべての曲",""),...[...names.values()].map(n=>new Option(n,n)));
  if(names.has(usenSongNameKey(selected)))select.value=names.get(usenSongNameKey(selected));
}
function usenModeRankText(rank) { return Number.isInteger(Number(rank))&&rank!=null&&Number(rank)>0?Number(rank)+"位":"-"; }
function usenModeRankDiff(previous,current) { if(usenModeRankText(previous)==="-"||usenModeRankText(current)==="-")return "";const diff=Number(previous)-Number(current);return " ("+(diff>0?"+"+diff:diff<0?String(diff):"±0")+")"; }
function usenModeRenderRanks() {
  const updated=document.getElementById("usenRankingUpdated");if(updated)updated.textContent="最終取得 "+usenModeFormatDate(usenModeData?.latestCapturedAt);
  const el=document.getElementById("usenCurrentRanks");if(!el)return;
  const period=usenBroadcastPeriod(),broadcast=usenTimeleszSongs(period),weekly=usenTimeleszSongs(usenFixedData?.weekly),daily=usenTimeleszSongs(usenDailyPeriod()),current=usenModeCurrentRanks();
  const map=new Map();
  [...broadcast,...weekly,...daily,...current].forEach(r=>{const k=usenSongNameKey(r.songTitle);if(k&&!map.has(k))map.set(k,{name:r.songTitle,url:r.songId});});
  const rows=[...map.values()].filter(song=>usenModeResultVisible(song.name)).sort((a,b)=>Number(!!usenMatchSong(b,broadcast))-Number(!!usenMatchSong(a,broadcast))||(usenMatchSong(a,current)?.currentRank||999)-(usenMatchSong(b,current)?.currentRank||999));
  el.innerHTML=rows.map(song=>{
    const airing=usenMatchSong(song,broadcast),prevWeek=airing||usenMatchSong(song,weekly),prevDay=usenMatchSong(song,daily),now=usenMatchSong(song,current);
    const diff=usenModeRankDiff(prevDay?.rank,now?.currentRank);
    return '<div class="onair-rank-row"><strong class="onair-rank-title">'+usenModeEscape(song.name)+'</strong><div class="onair-rank-values"><span>前週 <b>'+usenModeRankText(prevWeek?.rank)+'</b></span><span>前日 <b>'+usenModeRankText(prevDay?.rank)+'</b></span><span>現在 <b>'+usenModeRankText(now?.currentRank)+usenModeEscape(diff)+'</b></span></div>'+(airing?'<p class="onair-broadcast"><strong>放送中</strong> '+usenModeEscape(period.startDate.slice(5).replace("-","/"))+'〜'+usenModeEscape(period.endDate.slice(5).replace("-","/"))+'</p>':'')+'</div>';
  }).join("")||'<p class="usen-mode-caption">現在確認できるUSEN順位・放送実績はありません。</p>';
}
function usenModeRenderChart() {
  const canvas=document.getElementById("usenWeeklyChart");
  if(!canvas||typeof Chart==="undefined")return;
  if(!usenModeData){if(usenModeChart){usenModeChart.destroy();usenModeChart=null;}document.getElementById("usenChartEmpty")?.classList.remove("hidden");document.getElementById("usenChartLegend")?.replaceChildren();return;}
  if(document.getElementById("usenRankingPanel")?.classList.contains("hidden")||onairService==="radio")return;
  if(usenModeChart)usenModeChart.destroy();
  const songs=usenModeData.songs||[];
  const start=Date.parse(usenModeData.period?.startAt),end=Date.parse(usenModeData.period?.endAt);
  const datasets=songs.map((song,i)=>({
    label:song.songTitle||song.songId,
    data:(song.points||[]).map(p=>({x:Date.parse(p.capturedAt),y:Number(p.rank)<=50?Number(p.rank):null})).filter(p=>Number.isFinite(p.x)&&p.x>=start&&p.x<end),
    borderColor:USEN_MODE_PALETTE[i%USEN_MODE_PALETTE.length],backgroundColor:USEN_MODE_PALETTE[i%USEN_MODE_PALETTE.length],
    borderWidth:2.5,pointRadius:0,tension:.15,spanGaps:false
  }));
  document.getElementById("usenChartEmpty")?.classList.toggle("hidden",!!datasets.length);
  const legend=document.getElementById("usenChartLegend");
  if(legend)legend.innerHTML=datasets.map(s=>'<span><i style="background:'+s.borderColor+'"></i>'+usenModeEscape(s.label)+'</span>').join("");
  if(!datasets.length)return;
  usenModeChart=new Chart(canvas,{type:"line",data:{datasets},options:{responsive:true,maintainAspectRatio:false,animation:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>ctx.dataset.label+": "+ctx.parsed.y+"位"}}},scales:{x:{type:"linear",min:start,max:end,ticks:{stepSize:86400000,maxRotation:0,callback:value=>{const d=new Date(value);return String(d.getMonth()+1)+"/"+d.getDate();}}},y:{reverse:true,min:1,max:50,afterBuildTicks:axis=>{axis.ticks=[1,20,30,50].map(value=>({value}));},ticks:{callback:value=>value+"位"},grid:{color:ctx=>ctx.tick?.value===20?"rgba(239,68,68,.48)":ctx.tick?.value===30?"rgba(234,179,8,.48)":"rgba(0,0,0,.08)",lineWidth:ctx=>[20,30].includes(ctx.tick?.value)?2:1}}}}});
}
