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
  const completionKey = "tamugotoCheckModeGuideCompleted:" + location.pathname;
  const radioRange = ["#onairRadioResults .usen-mode-section-heading", "#radioModeList .radio-mode-day:first-child"];
  const hasCompleted = () => {
    try { return localStorage.getItem(completionKey) === "1"; } catch { return false; }
  };
  const steps = [
    { mode: "home", title: guideTitle, target: ".home-shortcut-section:has(.home-check-mode-links)", copy: "ここから3種類のチェックモードに移動できます！" },
    { mode: "home", title: guideTitle, target: '.home-check-mode-links [data-home-mode="tver"]', copy: "TVerボタンをタップして、TVerチェックモードを開いてみましょう！", tap: "TVer" },
    { mode: "tver", title: "TVerチェックモードに移動しました！", copy: "次へを押して、使い方を見てみましょう。", fixed: true },
    { mode: "tver", title: "チェックモード共通機能", fixed: true, target: tver+" .check-mode-tab-nav", copy: "上部のボタンから各モードに切り替えられます。" },
    { mode: "tver", title: "チェックモード共通機能", fixed: true, target: tver+" .tver-mode-default-setting", copy: "チェックを入れると、次回起動時にはチェックモード画面が表示されます。" },
    { mode: "tver", title: "チェックモード共通機能", fixed: true, target: [tver+' [data-home-mode="home"]', "#homeLogoImage"], copy: "HOMEボタンかロゴをタップすると、最初の画面に戻れます。" },
    { mode: "tver", title: "TVerチェックモード", copy: "それではTVerチェックモードの使い方を見てみましょう。", fixed: true },
    { mode: "tver", title: "TVerチェックモード", target: "#tverMemberFilter", copy: "出演メンバーで番組を絞り込めます。" },
    { mode: "tver", title: "TVerチェックモード", target: "#tverUnwatchedOnly", copy: "まだ見ていない番組だけを表示できます。" },
    { mode: "tver", title: "TVerチェックモード", target: tver+" .check-mode-sort-label", copy: "新しい順・古い順に並び替えられます。" },
    { mode: "tver", title: "TVerチェックモード", target: tver+" [data-tver-pin]", fallback: ["bi-pin-angle","ピン留め"], copy: "お気に入りの番組を一覧の先頭に表示できます。" },
    { mode: "tver", title: "TVerチェックモード", target: tver+" .tver-mode-check", fallback: ["bi-check-square","見た"], copy: "タムごとからTVerに移動すると自動でチェックされます。自分でチェックを入れてもOK！視聴管理にご活用ください。" },
    { mode: "tver", title: "TVerチェックモード", target: tver+" .tver-mode-group-episode-actions", buttonDetails: true, details: [
      ["bi-hand-thumbs-up","いいね","エピソードのいいね数を確認できます。"],
      ["bi-graph-up-arrow","グラフボタン","詳しいランキングの推移を確認できます。"],
      ["bi-play-btn","再生ボタン","TVerで番組を再生できます。"],
      ["bi-box-arrow-up","シェアボタン","番組情報をSNSなどで共有できます。"],
      ["","ランキング","一部のエピソードではランキングも表示されます。"]
    ] },
    { mode: "tver", title: "ドリパスチェックモード", target: tver+' [data-home-mode="dreampass"]', copy: "ドリパスボタンをタップして、ドリパスチェックモードを開いてみましょう！", tap: "ドリパス" },
    { mode: "dream", title: "ドリパスチェックモードに移動しました！", copy: "次へを押して、使い方を見てみましょう。", fixed: true },
    { mode: "dream", title: "ドリパスチェックモード", target: "#dreamPassMemberFilter", copy: "出演メンバーで作品を絞り込めます。" },
    { mode: "dream", title: "ドリパスチェックモード", target: dream+" .check-mode-sort-label", fallback: ["bi-sort-numeric-down","順位昇順／順位降順"], copy: "投票中の作品を順位昇順・降順に並び替えられます。" },
    { mode: "dream", title: "ドリパスチェックモード", target: dream+" [data-dreampass-pin]", fallback: ["bi-pin-angle","ピン留め"], copy: "気になる作品をお気に入りに登録できます。" },
    { mode: "dream", title: "ドリパスチェックモード", details: [
      ["bi-check-square","投票中","現在投票受付中の作品。見たい作品に投票しよう！"],
      ["bi-check-circle","上映候補入り","上位にランクインし、上映候補入りした作品。お気に入りに登録して上映を待とう！"],
      ["bi-film","チケット販売中","チケット販売が決定！チケット情報をチェックしよう！"],
      ["bi-ticket-perforated","チケット情報","上映の成立状況やチケット情報を確認できます。"]
    ] },
    { mode: "dream", title: "オンエアチェックモード", target: dream+' [data-home-mode="usen"]', copy: "オンエアボタンをタップして、オンエアチェックモードを開いてみましょう！", tap: "オンエア" },
    { mode: "onair", tab: "request", title: "オンエアチェックモードに移動しました！", copy: "次へを押して、使い方を見てみましょう。", fixed: true },
    { mode: "onair", tab: "request", title: "オンエアチェックモード", target: onair+" .usen-mode-inner-tabs", copy: "楽曲ごとの情報と、オンエア実績の一覧を切り替えられます。" },
    { mode: "onair", tab: "request", title: "オンエアチェックモード", target: onair+" .usen-mode-inner-tabs", copy: "まずは楽曲別タブから見てみましょう。" },
    { mode: "onair", tab: "request", title: "楽曲別", clearMenu: true, target: onair+" #usenRequestSongs .usen-mode-favorite[data-usen-favorite]", fallbackTarget: onair+" #usenRequestSongs .usen-mode-favorite", fallback: ["bi-heart","お気に入り"], copy: "好きな曲をお気に入りに登録できます。\n登録した曲はホーム画面に固定表示されます。" },
    { mode: "onair", tab: "request", title: "楽曲別", clearMenu: true, target: "#usenRequestSongs .usen-mode-song-row:has(.onair-result-label)", fallbackTarget: "#usenRequestSongs .usen-mode-song-row", copy: "オンエア実績のある曲には「実績あり」が表示されます。\nタップすると、USENやラジオのオンエア情報を確認できます。\nradikoで聞いたり、シェアラジコで応援の気持ちを伝えよう！" },
    { mode: "onair", tab: "request", title: "楽曲別", clearMenu: true, target: onair+" #usenRequestSongs .onair-request-link", fallback: ["","USEN"], copy: "その曲のUSEN推し活リクエストページに移動できます。" },
    { mode: "onair", tab: "request", title: "オンエア実績", target: "#usenRankingTab", copy: "オンエア実績ボタンをタップして、オンエア実績を見てみましょう！", tap: "オンエア実績" },
    { mode: "onair", tab: "ranking", title: "オンエア実績", copy: "次はオンエア実績を見てみましょう。", fixed: true },
    { mode: "onair", tab: "ranking", title: "オンエア実績", clearMenu: true, target: "#onairUsenResults", copy: "USEN推し活リクエストの前週・前日・現在の順位をチェック！" },
    { mode: "onair", tab: "ranking", title: "オンエア実績", clearMenu: true, target: "#onairUsenResults", copy: "過去の順位の推移などは「詳しく見る」ボタンから確認できます。" },
    { mode: "onair", tab: "ranking", title: "オンエア実績", clearMenu: true, target: radioRange, range: true, copy: "過去30日間の確認済みラジオオンエアを日付順にチェック！" },
    { mode: "onair", tab: "ranking", title: "オンエア実績", clearMenu: true, target: radioRange, range: true, copy: "radikoで聞いたり、radikoの共有ボタンからシェアラジコで番組を応援しよう！" },
    { mode: "onair", tab: "ranking", title: guideTitle, target: onair+' [data-home-mode="home"]', copy: "HOMEボタンをタップして、いつもの画面に戻りましょう！", tap: "HOME" },
    { mode: "home", title: "お疲れ様でした！", copy: "便利なチェックモード機能、ぜひ活用してみてください！", fixed: true }
  ];

  // 1-based inclusive groups: position once for related explanations.
  const scrollGroups = [[1,2],[3,6],[7,7],[8,10],[11,13],[14,14],[15,15],[16,17],[18,19],[20,20],[21,21],[22,23],[24,26],[27,27],[28,28],[29,30],[31,32],[33,33],[34,34]];
  const groupFor = index => scrollGroups.find(([first,last]) => index+1 >= first && index+1 <= last);
  let session = null, stepIndex = 0, frame = 0, observer = null, lastTargets = [], transition = 0, presenting = false;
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
    const targets = (Array.isArray(step.target) ? step.target : step.target ? [step.target] : [])
      .map(selector => [...document.querySelectorAll(selector)].find(isShown)).filter(Boolean);
    if (!targets.length && step.fallbackTarget) {
      const fallback = [...document.querySelectorAll(step.fallbackTarget)].find(isShown);
      if (fallback) targets.push(fallback);
    }
    return targets;
  }
  function visibleMode() {
    if (!byId("tverModeContent")?.classList.contains("hidden")) return "tver";
    if (!byId("dreamPassModeContent")?.classList.contains("hidden")) return "dream";
    if (!byId("usenModeContent")?.classList.contains("hidden")) return "onair";
    return "home";
  }
  function showStepMode(step) {
    let changed = false;
    if (visibleMode() !== step.mode) {
      changed = true;
      if (step.mode === "home") showNormalHomeMode();
      else if (step.mode === "tver") setTverModeEnabled(true);
      else if (step.mode === "dream") setDreamPassModeEnabled(true);
      else if (step.mode === "onair") setUsenModeEnabled(true);
      homeStepElement.scrollTo({top:0,behavior:"instant"});
    }
    if (step.mode === "onair" && step.tab && usenModeTab !== step.tab) {
      changed = true;
      usenModeSetTab(step.tab);
      homeStepElement.scrollTo({top:0,behavior:"instant"});
    }
    return changed;
  }
  // 固定メニューボタンの下端（セーフエリア込み）より下に説明対象を配置する。
  function viewportTop(home, step) {
    const top = Math.max(0,home.top);
    if (!step.clearMenu) return top;
    const menu = byId("homeMenuButton");
    if (!isShown(menu)) return top;
    const rect = menu.getBoundingClientRect();
    return Math.max(top,rect.bottom+8);
  }
  function scrollDestination(targets) {
    if (!targets.length) return homeStepElement.scrollTop;
    const home = homeStepElement.getBoundingClientRect();
    const top = viewportTop(home,steps[stepIndex]), bottom = Math.min(overlay.clientHeight, home.bottom);
    const rects = targets.map(el=>el.getBoundingClientRect());
    const first = Math.min(...rects.map(r=>r.top)), last = Math.max(...rects.map(r=>r.bottom));
    let delta = 0;
    if (last-first > bottom-top) {
      if (first >= bottom || last <= top) delta = first-top;
    } else if (first < top) delta = first-top;
    else if (last > bottom) delta = last-bottom;
    return Math.min(Math.max(0,homeStepElement.scrollHeight-homeStepElement.clientHeight),
      Math.max(0,homeStepElement.scrollTop+delta));
  }
  function groupDestination(targets, group) {
    if (!targets.length || !group) return scrollDestination(targets);
    const home = homeStepElement.getBoundingClientRect();
    const top = viewportTop(home,steps[stepIndex])+16;
    const bottom = Math.min(overlay.clientHeight,home.bottom)-16;
    const rects = [...new Set(steps.slice(group[0]-1,group[1]).flatMap(targetsFor))].map(el=>el.getBoundingClientRect());
    const current = targets.map(el=>el.getBoundingClientRect());
    const first = Math.min(...rects.map(r=>r.top));
    const last = Math.max(...rects.map(r=>r.bottom));
    const currentFirst = Math.min(...current.map(r=>r.top));
    const currentLast = Math.max(...current.map(r=>r.bottom));
    const reserve = Math.min(Math.max(panel.offsetHeight+24,220),Math.max(120,(bottom-top)*0.48));
    const usable = bottom-top-reserve;
    const anchor = last-first <= usable ? first : currentFirst;
    const end = last-first <= usable ? last : currentLast;
    // HOME always anchors the section above the explanation; other groups retain a good existing position.
    if (group[0] !== 1 && anchor >= top && end <= bottom-reserve) return homeStepElement.scrollTop;
    return Math.min(Math.max(0,homeStepElement.scrollHeight-homeStepElement.clientHeight),
      Math.max(0,homeStepElement.scrollTop+anchor-top));
  }
  const alive = token => !!session && transition === token;
  const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  function setPresenting(value) {
    presenting = value;
    overlay.classList.toggle("is-presenting",value);
    if (value) {
      overlay.setAttribute("tabindex","-1");
      overlay.focus({preventScroll:true});
    }
  }
  function animateScroll(destination, token) {
    const start = homeStepElement.scrollTop;
    if (reducedMotion()) {
      homeStepElement.scrollTo({top:destination,behavior:"instant"});
      return Promise.resolve();
    }
    const duration = Math.min(1000,Math.max(600,Math.abs(destination-start)*0.65));
    return new Promise(resolve=>{
      let began;
      const tick = now => {
        if (!alive(token)) { resolve(); return; }
        if (began === undefined) began = now;
        const t = Math.min(1,(now-began)/duration);
        const ease = t*t*(3-2*t);
        homeStepElement.scrollTo({top:start+(destination-start)*ease,behavior:"instant"});
        if(t<1) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
  }
  async function present(step, {preview=0, keep=false, groupStart=false, resetTop=false}={}) {
    const token=++transition;
    if(preview) {
      setPresenting(true);
      await pause(preview);
      if(!alive(token)) return;
    }
    const targets=targetsFor(step);
    panel.style.maxHeight="";
    const destination = resetTop ? 0 : groupStart ? groupDestination(targets,groupFor(stepIndex)) : scrollDestination(targets);
    if ((resetTop || (!step.fixed && !keep && targets.length)) && Math.abs(destination-homeStepElement.scrollTop)>1) {
      setPresenting(true);
      // 先に暗幕を消した状態を描画してからスクロールを始める。
      await pause(70);
      if(!alive(token)) return;
      await animateScroll(destination,token);
      if(!alive(token)) return;
      await pause(130);
      if(!alive(token)) return;
    }
    lastTargets=targets;
    setPresenting(false);
    layout();
    title.focus({preventScroll:true});
  }
  function queueLayout() {
    if (session && !presenting && !frame) frame = requestAnimationFrame(layout);
  }
  function layout() {
    frame = 0;
    if (!session || presenting) return;
    const step = steps[stepIndex];
    const targets = targetsFor(step);
    if (targets.length !== lastTargets.length || targets.some((el,i)=>el!==lastTargets[i])) {
      lastTargets = targets;
      if (!step.fixed && targets.length && Math.abs(scrollDestination(targets)-homeStepElement.scrollTop)>1) {
        void present(step);
        return;
      }
    }
    example.classList.toggle("hidden", targets.length > 0 || !step.fallback);
    const width = overlay.clientWidth, height = overlay.clientHeight;

    let bounds = targets.map(el => el.getBoundingClientRect());
    if (step.range && bounds.length) bounds = [{left:Math.min(...bounds.map(r=>r.left)),top:Math.min(...bounds.map(r=>r.top)),right:Math.max(...bounds.map(r=>r.right)),bottom:Math.max(...bounds.map(r=>r.bottom))}];
    const rects = bounds.map(r => {
      const left = Math.max(0,r.left-3), top = Math.max(0,r.top-3);
      const right = Math.min(width,r.right+3), bottom = Math.min(height,r.bottom+3);
      return {left,top,right,bottom};
    }).filter(r=>r.right>r.left && r.bottom>r.top);
    while (cutouts.children.length > rects.length) cutouts.lastElementChild.remove();
    rects.forEach((r,i) => {
      const shape = cutouts.children[i] || document.createElementNS(svgNS,"rect");
      Object.entries({x:r.left,y:r.top,width:r.right-r.left,height:r.bottom-r.top,rx:8,fill:"black"}).forEach(([k,v])=>shape.setAttribute(k,String(v)));
      if (!shape.parentNode) cutouts.append(shape);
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
    const below = spaceBelow >= panel.offsetHeight || (stepIndex < 2 && spaceBelow >= 116) || spaceBelow >= spaceAbove;
    const available = Math.max(0,below?spaceBelow:spaceAbove);
    // 短い画面ではパネル内をスクロール可能にする。
    if (available >= 116) panel.style.maxHeight = available+"px";
    else if (!step.tap && lower-upper > height/2) {
      panel.style.top = Math.max(12,height-panel.offsetHeight-12)+"px";
      return;
    }
    panel.style.top = Math.max(12,Math.min(height-panel.offsetHeight-12, below?lower+12:upper-panel.offsetHeight-12))+"px";
  }
  function render() {
    if (!session) return;
    const step = steps[stepIndex];
    const changed = showStepMode(step);
    progress.textContent = (stepIndex+1)+" / "+steps.length;
    title.textContent = step.title;
    copy.textContent = step.copy || "";
    copy.classList.toggle("hidden",!step.copy);
    details.replaceChildren();
    details.classList.toggle("hidden",!step.details);
    details.classList.toggle("is-button-details",!!step.buttonDetails);
    (step.details || []).forEach(([symbol,label,description])=>{
      if (step.buttonDetails) {
        const row = element("div","",details,"check-mode-guide-button-detail");
        const labelBox = element("div","",row,"check-mode-guide-button-label");
        if(symbol) {
          const sample = element("span","",labelBox,symbol==="bi-hand-thumbs-up"?"tver-mode-engagement":"check-mode-guide-tver-button");
          icon(sample,symbol);
          sample.setAttribute("aria-hidden","true");
        }
        element("strong",label,labelBox);
        element("p",description,row);
        return;
      }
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
    next.disabled = !!step.tap;
    skip.classList.remove("hidden");
    panel.scrollTop = 0;
    const previous = session.previousStep;
    session.previousStep=step;
    const groupStart = !previous || changed || groupFor(steps.indexOf(previous)) !== groupFor(stepIndex);
    const keep = !groupStart && previous?.target === step.target;
    // フィルター説明から戻る場合のみ、共通機能が見える位置に戻す。
    const resetTop = stepIndex === 5 && previous === steps[6];
    void present(step,{preview:stepIndex===0 && !previous?400:changed?800:0,keep,groupStart,resetTop});
  }
  function advance() {
    if (!session || presenting) return;
    if (stepIndex === steps.length-1) {
      try { localStorage.setItem(completionKey,"1"); } catch {}
      close();
    } else { stepIndex++; render(); }
  }
  function open(onClose) {
    if (session || !isStandaloneMode() || state.currentStepElement !== homeStepElement) return false;
    session = { focus:document.activeElement, inert:[], tab:usenModeTab, onClose };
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
    transition++;
    setPresenting(false);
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
    if (typeof saved.onClose === "function") saved.onClose();
  }
  hotspot.addEventListener("click",()=>{if(session && steps[stepIndex].tap) advance();});
  next.addEventListener("click",()=>{if(session && !steps[stepIndex].tap) advance();});
  back.addEventListener("click",()=>{if(session&&!presenting&&stepIndex>0){stepIndex--;render();}});
  skip.addEventListener("click",close);
  overlay.addEventListener("keydown",event=>{
    if(event.key==="Escape"){event.preventDefault();close();return;}
    if(event.key!=="Tab")return;
    if(presenting){event.preventDefault();return;}
    const focusable=[...overlay.querySelectorAll("button:not(:disabled)")].filter(el=>!el.closest(".hidden"));
    const first=focusable[0],last=focusable.at(-1);
    if(event.shiftKey&&(document.activeElement===first||document.activeElement===title)){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  });
  window.tamugotoCheckModeGuide={open,hasCompleted};
})();
