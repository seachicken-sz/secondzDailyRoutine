// チェックモードの操作案内。モード移動には既存の処理を使い、設定・タスクの操作は行わない。
(() => {
  const byId = id => document.getElementById(id);
  const overlay = byId("checkModeGuide");
  const panel = byId("checkModeGuidePanel");
  const title = byId("checkModeGuideTitle");
  const copy = byId("checkModeGuideCopy");
  const progress = byId("checkModeGuideProgress");
  const details = byId("checkModeGuideDetails");
  const example = byId("checkModeGuideExample");
  const cutouts = byId("checkModeGuideCutouts");
  const hotspot = byId("checkModeGuideTarget");
  const back = byId("checkModeGuideBack");
  const next = byId("checkModeGuideNext");
  const skip = byId("checkModeGuideSkip");
  if (![overlay,panel,title,copy,progress,details,example,cutouts,hotspot,back,next,skip].every(Boolean)) return;

  const tver = "#tverModeContent";
  const dream = "#dreamPassModeContent";
  const onair = "#usenModeContent";
  const guideTitle = "便利なチェックモードの使い方";
  const steps = [
    { mode: "home", title: guideTitle, target: ".home-shortcut-section:has(.home-check-mode-links)", copy: "ここから3種類のチェックモードに移動できます！" },
    { mode: "home", title: guideTitle, target: '.home-check-mode-links [data-home-mode="tver"]', copy: "まずはTVerチェックモードを開いてみましょう！", tap: "TVer" },
    { mode: "tver", title: "共通機能", target: tver+" .check-mode-tab-nav", copy: "上部のボタンから各モードに切り替えられます。" },
    { mode: "tver", title: "共通機能", target: tver+" .tver-mode-default-setting", copy: "チェックを入れると、次回起動時からこの画面が表示されます。" },
    { mode: "tver", title: "共通機能", target: [tver+' [data-home-mode="home"]', "#homeLogoImage"], copy: "HOMEボタンかロゴをタップすると、HOME画面に戻れます。" },
    { mode: "tver", title: "TVerチェックモード", target: "#tverMemberFilter", copy: "出演メンバーで番組を絞り込めます。" },
    { mode: "tver", title: "TVerチェックモード", target: "#tverUnwatchedOnly", copy: "まだ見ていない番組だけを表示できます。" },
    { mode: "tver", title: "TVerチェックモード", target: tver+" .check-mode-sort-label", copy: "新しい順・古い順に並び替えられます。" },
    { mode: "tver", title: "TVerチェックモード", target: tver+" [data-tver-pin]", fallback: ["bi-pin-angle","ピン留め"], copy: "お気に入りの番組を一覧の先頭に表示できます。" },
    { mode: "tver", title: "TVerチェックモード", target: tver+" .tver-mode-check", fallback: ["bi-check-square","見た"], copy: "タムごとからTVerに移動すると自動でチェックされます。自分でチェックを入れてもOK！視聴管理にご活用ください。" },
    { mode: "tver", title: "TVerチェックモード", details: [
      ["bi-play-btn","再生ボタン","TVerで番組を再生できます。"],
      ["bi-box-arrow-up","シェアボタン","番組情報をSNSなどで共有できます。"],
      ["bi-graph-up-arrow","グラフボタン","一部の番組では、詳しいランキングの推移を確認できます。"]
    ] },
    { mode: "tver", title: "ドリパスチェックモード", target: tver+' [data-home-mode="dreampass"]', copy: "次はドリパスチェックモードを開いてみましょう！", tap: "ドリパス" },
    { mode: "dream", title: "ドリパスチェックモード", target: "#dreamPassMemberFilter", copy: "出演メンバーで作品を絞り込めます。" },
    { mode: "dream", title: "ドリパスチェックモード", target: dream+" .check-mode-sort-label", fallback: ["bi-sort-numeric-down","順位昇順／順位降順"], copy: "投票中の作品を順位昇順・降順に並び替えられます。" },
    { mode: "dream", title: "ドリパスチェックモード", target: dream+" [data-dreampass-pin]", fallback: ["bi-pin-angle","ピン留め"], copy: "気になる作品をお気に入りに登録できます。" },
    { mode: "dream", title: "ドリパスチェックモード", details: [
      ["bi-check-square","投票中","現在投票受付中の作品。見たい作品に投票しよう！"],
      ["bi-check-circle","上映候補入り","上位にランクインし、上映候補入りした作品。お気に入りに登録して上映を待とう！"],
      ["bi-film","チケット販売中","チケット販売が決定！チケット情報をチェックしよう！"],
      ["bi-ticket-perforated","チケット情報","上映の成立状況やチケット情報を確認できます。"]
    ] },
    { mode: "dream", title: "オンエアチェックモード", target: dream+' [data-home-mode="usen"]', copy: "次はオンエアチェックモードを開いてみましょう！", tap: "オンエア" },
    { mode: "onair", tab: "request", title: "オンエアチェックモード", target: onair+" .usen-mode-inner-tabs", copy: "楽曲ごとの情報と、オンエア実績の一覧を切り替えられます。" },
    { mode: "onair", tab: "request", title: "楽曲別", target: onair+" #usenRequestSongs .usen-mode-favorite", fallback: ["bi-heart","お気に入り"], copy: "好きな曲をお気に入りに登録できます。" },
    { mode: "onair", tab: "request", title: "楽曲別", target: onair+" #usenRequestSongs .onair-request-link", fallback: ["","USEN"], copy: "その曲のUSEN推し活リクエストページに移動できます。" },
    { mode: "onair", tab: "request", title: "楽曲別", copy: "オンエア実績のある曲には「実績あり」が表示されます。\n\nタップすると、USENやラジオのオンエア情報を確認できます。\n\nradikoで聞いたり、シェアラジコで応援の気持ちを伝えよう！" },
    { mode: "onair", tab: "request", title: "オンエア実績", target: "#usenRankingTab", copy: "次はオンエア実績を見てみましょう！", tap: "オンエア実績" },
    { mode: "onair", tab: "ranking", title: "オンエア実績", target: "#usenCurrentRanks .onair-rank-row", fallback: ["bi-music-note-list","前週・前日・現在"], copy: "前週・前日・現在の順位から、みんなの応援の成果をチェック！" },
    { mode: "onair", tab: "ranking", title: "オンエア実績", target: "#onairUsenResults .usen-mode-details-link", copy: "過去の順位の推移など、詳しい成績を確認できます。" },
    { mode: "onair", tab: "ranking", title: "オンエア実績", target: "#onairRadioResults .usen-mode-section-heading", copy: "過去1週間の確認済みラジオオンエアを日付順にチェック！" },
    { mode: "onair", tab: "ranking", title: "オンエア実績", target: "#radioModeList .radio-mode-listen", fallback: ["bi-broadcast","radiko"], copy: "radikoで聞いたり、共有ボタンからシェアラジコで応援しよう！" }
  ];

  let session = null, stepIndex = 0, frame = 0, observer = null, lastTargets = [];
  const svgNS = "http://www.w3.org/2000/svg";
  function element(tag, value, parent, className = "") {
    const el = document.createElement(tag);
    el.textContent = value;
    if (className) el.className = className;
    parent.append(el);
    return el;
  }
  function icon(parent, name) {
    if (!name) return;
    element("i","",parent,"bi "+name).setAttribute("aria-hidden","true");
  }
  function isShown(el) {
    if (!el || el.closest(".hidden")) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function targetsFor(step) {
    return (Array.isArray(step.target) ? step.target : step.target ? [step.target] : [])
      .map(selector => [...document.querySelectorAll(selector)].find(isShown)).filter(Boolean);
  }
  function visibleMode() {
    if (!byId("tverModeContent")?.classList.contains("hidden")) return "tver";
    if (!byId("dreamPassModeContent")?.classList.contains("hidden")) return "dream";
    if (!byId("usenModeContent")?.classList.contains("hidden")) return "onair";
    return "home";
  }
  function showStepMode(step) {
    if (visibleMode() !== step.mode) {
      if (step.mode === "home") showNormalHomeMode();
      else if (step.mode === "tver") setTverModeEnabled(true);
      else if (step.mode === "dream") setDreamPassModeEnabled(true);
      else if (step.mode === "onair") setUsenModeEnabled(true);
      homeStepElement.scrollTo({top:0,behavior:"instant"});
    }
    if (step.mode === "onair" && step.tab && usenModeTab !== step.tab) {
      usenModeSetTab(step.tab);
      homeStepElement.scrollTo({top:0,behavior:"instant"});
    }
  }
  function scrollToTargets(targets) {
    if (!targets.length) return;
    const first = targets[0].getBoundingClientRect();
    const home = homeStepElement.getBoundingClientRect();
    // ハイライト対象の下に案内パネルを置けるように余裕を確保する。
    const position = Math.min(90, Math.max(12, (home.height - panel.offsetHeight - first.height) / 2));
    homeStepElement.scrollTo({top: Math.max(0, homeStepElement.scrollTop + first.top - home.top - position), behavior:"instant"});
  }
  function queueLayout() {
    if (session && !frame) frame = requestAnimationFrame(layout);
  }
  function layout() {
    frame = 0;
    if (!session) return;
    const step = steps[stepIndex];
    const targets = targetsFor(step);
    if (targets.length !== lastTargets.length || targets.some((el,i)=>el!==lastTargets[i])) {
      lastTargets = targets;
      scrollToTargets(targets);
    }
    example.classList.toggle("hidden", targets.length > 0 || !step.fallback);
    const width = overlay.clientWidth, height = overlay.clientHeight;
    cutouts.replaceChildren();
    const rects = targets.map(el => {
      const r = el.getBoundingClientRect();
      const left = Math.max(0,r.left-3), top = Math.max(0,r.top-3);
      const right = Math.min(width,r.right+3), bottom = Math.min(height,r.bottom+3);
      return {left,top,right,bottom};
    }).filter(r=>r.right>r.left && r.bottom>r.top);
    rects.forEach(r => {
      const shape = document.createElementNS(svgNS,"rect");
      Object.entries({x:r.left,y:r.top,width:r.right-r.left,height:r.bottom-r.top,rx:8,fill:"black"}).forEach(([k,v])=>shape.setAttribute(k,String(v)));
      cutouts.append(shape);
    });
    hotspot.classList.toggle("hidden", !step.tap || !rects.length);
    if (step.tap && rects.length) {
      const r = rects[0];
      hotspot.setAttribute("aria-label",step.tap+"をタップ");
      Object.assign(hotspot.style,{left:r.left+"px",top:r.top+"px",width:(r.right-r.left)+"px",height:(r.bottom-r.top)+"px"});
    }
    // 複数の対象を囲む場合も案内パネルが隠さない位置を優先する。
    panel.style.maxHeight = "";
    if (!rects.length) {
      panel.style.top = Math.max(12,(height-panel.offsetHeight)/2)+"px";
      return;
    }
    const upper = Math.min(...rects.map(r=>r.top));
    const lower = Math.max(...rects.map(r=>r.bottom));
    const spaceBelow = height-lower-24, spaceAbove = upper-24;
    const below = spaceBelow >= panel.offsetHeight || spaceBelow >= spaceAbove;
    const available = Math.max(0,below?spaceBelow:spaceAbove);
    // 短い画面ではパネル内をスクロール可能にする。
    if (available >= 116) panel.style.maxHeight = available+"px";
    panel.style.top = Math.max(12,Math.min(height-panel.offsetHeight-12, below?lower+12:upper-panel.offsetHeight-12))+"px";
  }
  function render() {
    if (!session) return;
    const step = steps[stepIndex];
    showStepMode(step);
    progress.textContent = (stepIndex+1)+" / "+steps.length;
    title.textContent = step.title;
    copy.textContent = step.copy || "";
    copy.classList.toggle("hidden",!step.copy);
    details.replaceChildren();
    details.classList.toggle("hidden",!step.details);
    (step.details || []).forEach(([symbol,label,description])=>{
      const row = element("div","",details,"check-mode-guide-detail");
      icon(row,symbol);
      const labelBox = element("div","",row);
      element("strong",label,labelBox);
      element("p",description,labelBox);
    });
    example.replaceChildren();
    if (step.fallback) {
      icon(example,step.fallback[0]);
      element("span",step.fallback[1],example);
      element("small","表示例",example);
    }
    example.classList.toggle("hidden",!step.fallback);
    back.disabled = stepIndex === 0;
    next.textContent = stepIndex === steps.length-1 ? "閉じる" : "次へ";
    skip.classList.toggle("hidden",stepIndex===steps.length-1);
    panel.scrollTop = 0;
    lastTargets = [];
    layout();
    queueLayout();
    title.focus({preventScroll:true});
  }
  function advance() {
    if (!session) return;
    if (stepIndex === steps.length-1) close();
    else { stepIndex++; render(); }
  }
  function open() {
    if (session || !isStandaloneMode() || state.currentStepElement !== homeStepElement) return false;
    session = { focus:document.activeElement, inert:[], tab:usenModeTab };
    showNormalHomeMode();
    homeStepElement.scrollTo({top:0,behavior:"instant"});
    [...overlay.parentElement.children].forEach(el=>{
      if (el===overlay || el.inert || ["SCRIPT","STYLE","LINK"].includes(el.tagName)) return;
      el.inert=true; session.inert.push(el);
    });
    overlay.classList.remove("hidden");
    stepIndex=0;
    window.addEventListener("resize",queueLayout);
    window.addEventListener("scroll",queueLayout,true);
    window.visualViewport?.addEventListener("resize",queueLayout);
    // 再取得でカードが差し替わっても追従し、対象が無い場合は見本で説明する。
    observer = new MutationObserver(queueLayout);
    observer.observe(homeStepElement,{childList:true,subtree:true});
    render();
    return true;
  }
  function close() {
    if (!session) return;
    const saved=session;
    session=null;
    observer?.disconnect(); observer=null;
    cancelAnimationFrame(frame); frame=0;
    window.removeEventListener("resize",queueLayout);
    window.removeEventListener("scroll",queueLayout,true);
    window.visualViewport?.removeEventListener("resize",queueLayout);
    overlay.classList.add("hidden");
    saved.inert.forEach(el=>{el.inert=false;});
    if (usenModeTab !== saved.tab) usenModeSetTab(saved.tab);
    showNormalHomeMode();
    homeStepElement.scrollTo({top:0,behavior:"instant"});
    if (saved.focus instanceof HTMLElement && saved.focus.isConnected && !saved.focus.closest(".hidden")) saved.focus.focus({preventScroll:true});
    else byId("settingButton")?.focus({preventScroll:true});
  }
  hotspot.addEventListener("click",()=>{if(session && steps[stepIndex].tap) advance();});
  next.addEventListener("click",advance);
  back.addEventListener("click",()=>{if(session&&stepIndex>0){stepIndex--;render();}});
  skip.addEventListener("click",close);
  overlay.addEventListener("keydown",event=>{
    if(event.key==="Escape"){event.preventDefault();close();return;}
    if(event.key!=="Tab")return;
    const focusable=[...overlay.querySelectorAll("button:not(:disabled)")].filter(el=>!el.closest(".hidden"));
    const first=focusable[0],last=focusable.at(-1);
    if(event.shiftKey&&(document.activeElement===first||document.activeElement===title)){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  });
  window.tamugotoCheckModeGuide={open};
})();
