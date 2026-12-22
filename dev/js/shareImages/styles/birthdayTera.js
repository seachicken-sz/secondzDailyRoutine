// 143 — annual 12/31 birthday share image (Last Note)
async function renderBirthdayTera({canvas, ctx, theme, themeKey, tasks, userName = ""}) {
  const assetDir = "../img/shareImg/birthday/1231/";
  const [peony, hollyhock, watercolor, message] = await Promise.all([
    loadShareImageAsset(assetDir + "peony.PNG"),
    loadShareImageAsset(assetDir + "hollyhock.PNG"),
    loadShareImageAsset(assetDir + "watercolor.PNG"),
    loadShareImageAsset(assetDir + "message.PNG").catch(() => null)
  ]);

  // CanvasはCSSフォントを自動で待たないため、描画前にタイトル書体を読み込む。
  if (document.fonts) {
    await document.fonts.load('400 104px "Allura"', "Task complete!").catch(() => []);
  }

  const w = CANVAS_WIDTH, x = 112, y = 222, pw = w - 224;
  const row = 76, ph = 88 + tasks.length * row, bottom = y + ph;
  canvas.width = w;
  canvas.height = Math.max(MIN_CANVAS_HEIGHT, bottom + 330);
  const h = canvas.height;
  const sky = "#6baed4";
  // 143専用の淡色パレット。通常の共有画像テーマには影響させない。
  const accentColors = {
    normal: "#C9E9E1",
    red: "#EBA6AD",
    purple: "#D4C4E8",
    green: "#BEDDC9",
    sky: "#D5EAF5",
    lime: "#E4EFBD",
    pink: "#F2C9DC",
    white: "#E5F3FA",
    blue: "#B5C9ED",
    orange: "#F5D0B3"
  };
  const accent = accentColors[themeKey] || sky;
  const font = '"Zen Maru Gothic", sans-serif';

  // 水色のベース。長いタスクリストでも水彩素材は縦に引き伸ばさない。
  const base = ctx.createLinearGradient(0, 0, w * .25, h);
  base.addColorStop(0, "#78a9c9");
  base.addColorStop(.5, "#a6cde3");
  base.addColorStop(1, "#80b1d0");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // 透過水彩画像の色の濃淡とアルファを残したまま、選択カラーへ着色する。
  // source-in の単色塗りでは元画像の紙目・絵の具の濃淡が失われるため、
  // 不透明度だけでなく元画像の明度を使って色を補間する。
  function tintWatercolor(img, color) {
    const layer = document.createElement("canvas");
    layer.width = Math.min(img.naturalWidth, 1024);
    layer.height = Math.round(layer.width * img.naturalHeight / img.naturalWidth);
    const lc = layer.getContext("2d");
    lc.drawImage(img, 0, 0, layer.width, layer.height);
    const pixels = lc.getImageData(0, 0, layer.width, layer.height);
    const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
    for (let i = 0; i < pixels.data.length; i += 4) {
      if (!pixels.data[i + 3]) continue;
      const light = pixels.data[i] * .2126 + pixels.data[i + 1] * .7152 + pixels.data[i + 2] * .0722;
      // 黒・グレーを混ぜず、白と指定色の間だけで水彩の濃淡を作る。
      const strength = .32 + .68 * Math.min(1, Math.max(0, (255 - light) / 66));
      for (let c = 0; c < 3; c++) pixels.data[i + c] = Math.round(255 - (255 - rgb[c]) * strength);
    }
    lc.putImageData(pixels, 0, 0);
    // アルファの境界を柔らかくし、元の紙目を少量重ねて残す。
    const soft = document.createElement("canvas");
    soft.width = layer.width;
    soft.height = layer.height;
    const sc = soft.getContext("2d");
    sc.filter = "blur(24px)";
    sc.drawImage(layer, 0, 0);
    sc.filter = "none";
    sc.globalAlpha = .18;
    sc.drawImage(layer, 0, 0);
    return soft;
  }

  if (watercolor) {
    const blueWash = tintWatercolor(watercolor, sky);
    const accentWash = tintWatercolor(watercolor, accent);

    function wash(img, left, top, width, opacity, mirror = false) {
      const height = width * img.height / img.width;
      ctx.save();
      ctx.globalAlpha = opacity;
      if (mirror) {
        ctx.translate(left + width, top);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, width, height);
      } else {
        ctx.drawImage(img, left, top, width, height);
      }
      ctx.restore();
    }

    // 余白やタスク数に合わせて水彩を重ね、継ぎ目を重ね合わせる。
    wash(blueWash, -360, -320, 1330, .8, true);
    wash(accentWash, 285, -200, 1320, .96);
    for (let top = 350, i = 0; top < h - 260; top += 620, i++) {
      const left = i % 2 === 0;
      wash(left ? blueWash : accentWash, left ? -380 : 220, top, 1260, .72, !left);
      wash(left ? accentWash : blueWash, left ? 480 : -540, top + 155, 1140, .65, left);
    }
    wash(accentWash, -460, h - 650, 1370, .96, true);
    wash(blueWash, 400, h - 440, 1100, .7);
  } else {
    // 素材の読み込みに失敗しても、選択カラーとタスクは表示する。
    const fallback = ctx.createLinearGradient(w, 0, 0, h);
    fallback.addColorStop(0, hexToRgba(accent, .35));
    fallback.addColorStop(.5, hexToRgba(accent, 0));
    fallback.addColorStop(1, hexToRgba(accent, .35));
    ctx.fillStyle = fallback;
    ctx.fillRect(0, 0, w, h);
  }

  // 誕生日メッセージは左下固定。素材の余白と傾きをそのまま使用する。
  if (message) {
    const mw = 802, mh = mw * message.naturalHeight / message.naturalWidth;
    ctx.drawImage(message, 0, h - mh - 40, mw, mh);
  }

  // 白線画は個別に、元の縦横比を保ったまま上下の端へ配置する。
  if (peony) {
    const fw = 530, fh = fw * peony.naturalHeight / peony.naturalWidth;
    ctx.save();
    ctx.translate(170, 240);
    ctx.rotate(-25 * Math.PI / 180);
    ctx.drawImage(peony, -fw / 2, -fh / 2, fw, fh);
    ctx.restore();
  }
  if (hollyhock) {
    const fh = 735, fw = fh * hollyhock.naturalWidth / hollyhock.naturalHeight;
    ctx.drawImage(hollyhock, w - fw - 14, h - fh + 14, fw, fh);
  }

  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '400 104px "Allura", "Caveat", cursive';
  ctx.shadowColor = "rgba(34, 69, 95, .65)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.fillText("Task complete!", w / 2 + 8, 114, w - 290);
  ctx.restore();

  // 半透明の白いすりガラス風カード。淡色背景でもタスク文字が読める配色。
  ctx.save();
  ctx.shadowColor = "rgba(43, 82, 105, .15)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  const glass = ctx.createLinearGradient(x, y, x + pw, bottom);
  glass.addColorStop(0, "rgba(255,255,255,.55)");
  glass.addColorStop(.55, "rgba(255,255,255,.40)");
  glass.addColorStop(1, "rgba(255,255,255,.50)");
  ctx.fillStyle = glass;
  roundRect(ctx, x, y, pw, ph, 32);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(255,255,255,.65)";
  roundRectStroke(ctx, x, y, pw, ph, 32);

  const ink = "#304e61";
  tasks.forEach((task, i) => {
    const cy = y + 44 + i * row + 25;
    ctx.save();
    ctx.strokeStyle = "#6196b8";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.arc(x + 65, cy, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 57, cy);
    ctx.lineTo(x + 63, cy + 6);
    ctx.lineTo(x + 74, cy - 8);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = '500 34px ' + font;
    drawEllipsizedText(ctx, String(task), x + 112, cy, pw - 158);
    if (i < tasks.length - 1) {
      ctx.strokeStyle = "rgba(87,134,163,.2)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 112, cy + 37);
      ctx.lineTo(x + pw - 45, cy + 37);
      ctx.stroke();
    }
    ctx.restore();
  });

  // クレジットは白文字で中央に配置する。
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(34,69,95,.35)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1;
  ctx.textBaseline = "bottom";
  ctx.font = "26px " + font;
  const creditY = h - 32;
  ctx.fillText(SHARE_IMAGE_TOOL_NAME, w / 2, userName ? creditY - 32 : creditY);
  if (userName) drawEllipsizedText(ctx, userName, w / 2, creditY, 570);
  ctx.restore();
}

SHARE_IMAGE_RENDERERS.birthdayTera = renderBirthdayTera;
