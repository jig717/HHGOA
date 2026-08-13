// Hacker House Goa 2026 — canvas rendering engine.
// Pure functions: given a 2D context, an image, a photo transform (pan/zoom)
// and a theme, paint either the PFP frame or the Builder ID card.
(function (global) {

  const THEMES = {
    dusk: {
      bgA: "#0B2E33", bgB: "#3A2E2A",
      accent: "#FF6B4A", accent2: "#FFB347",
      ink: "#0B2E33", paper: "#F2E6D0", line: "#F2E6D0"
    },
    lagoon: {
      bgA: "#06282A", bgB: "#0E4A48",
      accent: "#1FB6A3", accent2: "#FFE08A",
      ink: "#06282A", paper: "#EFF6EE", line: "#EFF6EE"
    },
    midnight: {
      bgA: "#08110A", bgB: "#132313",
      accent: "#C6FF3D", accent2: "#79E0C9",
      ink: "#0A1B0E", paper: "#E9F5D8", line: "#C6FF3D"
    },
    forest: {
      bgA: "#063725", bgB: "#042318",
      accent: "#F5C518", accent2: "#FF2D95",
      ink: "#052A1B", paper: "#FAF3E0", line: "#F5C518"
    }
  };

  // ---------- generic helpers ----------

  function roundRectPath(ctx, x, y, w, h, r) {
    if (typeof r === "number") r = { tl: r, tr: r, br: r, bl: r };
    ctx.beginPath();
    ctx.moveTo(x + r.tl, y);
    ctx.lineTo(x + w - r.tr, y);
    ctx.arcTo(x + w, y, x + w, y + r.tr, r.tr);
    ctx.lineTo(x + w, y + h - r.br);
    ctx.arcTo(x + w, y + h, x + w - r.br, y + h, r.br);
    ctx.lineTo(x + r.bl, y + h);
    ctx.arcTo(x, y + h, x, y + h - r.bl, r.bl);
    ctx.lineTo(x, y + r.tl);
    ctx.arcTo(x, y, x + r.tl, y, r.tl);
    ctx.closePath();
  }

  // Draws `img` covering a rect (like CSS background-size:cover),
  // combined with user pan (normalized -1..1) and zoom (1..2.5).
  function drawImageCover(ctx, img, rectX, rectY, rectW, rectH, transform) {
    const { zoom = 1, panX = 0, panY = 0 } = transform || {};
    const imgRatio = img.width / img.height;
    const rectRatio = rectW / rectH;
    let baseW, baseH;
    if (imgRatio > rectRatio) {
      baseH = rectH;
      baseW = baseH * imgRatio;
    } else {
      baseW = rectW;
      baseH = baseW / imgRatio;
    }
    const w = baseW * zoom;
    const h = baseH * zoom;
    // max drag range so image always still covers the rect
    const maxDX = Math.max(0, (w - rectW) / 2);
    const maxDY = Math.max(0, (h - rectH) / 2);
    const cx = rectX + rectW / 2 + panX * maxDX;
    const cy = rectY + rectH / 2 + panY * maxDY;

    ctx.save();
    roundRectPath(ctx, rectX, rectY, rectW, rectH, 0);
    ctx.clip();
    ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
    ctx.restore();
  }

  function sunburst(ctx, cx, cy, rInner, rOuter, count, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha != null ? alpha : 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < count * 2; i++) {
      const r = i % 2 === 0 ? rOuter : rInner;
      const a = (Math.PI * 2 * i) / (count * 2) - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function wavePath(ctx, x, y, w, amp, cycles) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    const step = w / (cycles * 2);
    for (let i = 0; i < cycles * 2; i++) {
      const cx = x + step * i + step / 2;
      const cy = y + (i % 2 === 0 ? -amp : amp);
      const ex = x + step * (i + 1);
      ctx.quadraticCurveTo(cx, cy, ex, y);
    }
  }

  function dotGrid(ctx, x, y, w, h, gap, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha != null ? alpha : 1;
    ctx.fillStyle = color;
    for (let yy = y; yy < y + h; yy += gap) {
      for (let xx = x; xx < x + w; xx += gap) {
        ctx.beginPath();
        ctx.arc(xx, yy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Draws text evenly around a circle, always upright for the viewer.
  // angleStart (radians, 0 = right, PI/2 = bottom) marks the centre of the arc.
  // Pass flip=true for text sitting in the bottom half of the circle so
  // it reads left-to-right instead of upside down.
  function arcText(ctx, text, cx, cy, radius, angleStart, spread, font, color, flip) {
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let chars = text.split("");
    if (flip) chars = chars.reverse();
    const totalWidth = chars.reduce((sum, c) => sum + ctx.measureText(c).width, 0);
    let angle = angleStart - (spread / 2);
    for (const c of chars) {
      const w = ctx.measureText(c).width;
      const charAngle = (w / totalWidth) * spread;
      const a = angle + charAngle / 2;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.rotate(a + Math.PI / 2 + (flip ? Math.PI : 0));
      ctx.fillText(c, 0, 0);
      ctx.restore();
      angle += charAngle;
    }
    ctx.restore();
  }

  function fitText(ctx, text, maxWidth, startSize, family, weight) {
    let size = startSize;
    while (size > 14) {
      ctx.font = `${weight} ${size}px ${family}`;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 2;
    }
    return size;
  }

  function bgGradientWash(ctx, w, h, theme) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, theme.bgA);
    g.addColorStop(1, theme.bgB);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // soft radial glow, upper right — "sunset" light source
    const glow = ctx.createRadialGradient(w * 0.86, h * 0.08, 0, w * 0.86, h * 0.08, w * 0.6);
    glow.addColorStop(0, hexA(theme.accent2, 0.35));
    glow.addColorStop(1, hexA(theme.accent2, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }

  function hexA(hex, alpha) {
    const c = hex.replace("#", "");
    const r = parseInt(c.substring(0, 2), 16);
    const g = parseInt(c.substring(2, 4), 16);
    const b = parseInt(c.substring(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  // ---------- FORMAT A: PFP frame ----------

  function renderFrame(ctx, size, img, transform, themeKey) {
    const theme = THEMES[themeKey] || THEMES.dusk;
    ctx.clearRect(0, 0, size, size);

    // Photo fills the whole square — the frame ring lives inside the
    // safe zone so it survives X's circular crop.
    if (img) {
      drawImageCover(ctx, img, 0, 0, size, size, transform);
    } else {
      bgGradientWash(ctx, size, size, theme);
    }

    // darken edges slightly so ring/text stay legible over any photo
    const vign = ctx.createRadialGradient(size / 2, size / 2, size * 0.30, size / 2, size / 2, size * 0.5);
    vign.addColorStop(0, "rgba(0,0,0,0)");
    vign.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.fillStyle = vign;
    ctx.fillRect(0, 0, size, size);

    const cx = size / 2, cy = size / 2;
    const outerR = size * 0.485;
    const ringR = size * 0.435;

    // outer thin ring
    ctx.save();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = size * 0.014;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // tick marks around ring (radar / sun-dial feel)
    ctx.save();
    ctx.strokeStyle = hexA(theme.paper, 0.85);
    ctx.lineWidth = size * 0.006;
    for (let i = 0; i < 60; i++) {
      const a = (Math.PI * 2 * i) / 60;
      const len = i % 5 === 0 ? size * 0.02 : size * 0.01;
      const r1 = ringR;
      const r2 = ringR - len;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();

    // bottom arc badge plate
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, ringR + size * 0.018, Math.PI * 0.18, Math.PI * 0.82);
    ctx.lineWidth = size * 0.145;
    ctx.strokeStyle = theme.ink;
    ctx.globalAlpha = 0.001; // invisible, just to reserve region visually if needed
    ctx.stroke();
    ctx.restore();

    // Curved brand text, bottom of ring — stays inside circular crop
    arcText(
      ctx, "HACKER HOUSE GOA 2026", cx, cy, size * 0.40,
      Math.PI / 2, Math.PI * 0.62,
      `700 ${Math.round(size * 0.052)}px 'Space Grotesk', sans-serif`,
      theme.paper, true
    );

    // top sun glyph, small
    sunburst(ctx, cx, cy - outerR + size * 0.02, size * 0.014, size * 0.028, 10, theme.accent2, 0.95);
    ctx.save();
    ctx.fillStyle = theme.paper;
    ctx.beginPath();
    ctx.arc(cx, cy - outerR + size * 0.02, size * 0.014, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // small side markers at 9 & 3 o'clock — quiet, crop-safe accents
    [Math.PI, 0].forEach((a) => {
      ctx.save();
      ctx.fillStyle = theme.accent2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * ringR, cy + Math.sin(a) * ringR, size * 0.009, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // ---------- FORMAT B: Builder ID card (square badge) ----------
  // An original badge layout: ribbon + corner seal + circular photo +
  // playful footer stats. Not a reproduction of any other product's
  // artwork — decorative shapes are drawn from primitives below.

  function ribbonPath(ctx, cx, topY, w, h, notch) {
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, topY);
    ctx.lineTo(cx + w / 2, topY);
    ctx.lineTo(cx + w / 2, topY + h);
    ctx.lineTo(cx, topY + h - notch);
    ctx.lineTo(cx - w / 2, topY + h);
    ctx.closePath();
  }

  function stickerBadge(ctx, cx, cy, text, angle, theme, size) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.font = `700 ${size}px 'Space Grotesk', sans-serif`;
    const padX = size * 0.75, padY = size * 0.55;
    const tw = ctx.measureText(text).width;
    const bw = tw + padX * 2, bh = size + padY * 2;
    roundRectPath(ctx, -bw / 2, -bh / 2, bw, bh, bh * 0.3);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.setLineDash([size * 0.22, size * 0.18]);
    ctx.lineWidth = Math.max(2, size * 0.09);
    ctx.strokeStyle = theme.paper;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = theme.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 0, size * 0.04);
    ctx.restore();
  }

  function decorativeBarcode(ctx, x, y, w, h, seed, color) {
    ctx.save();
    ctx.fillStyle = color;
    let cursor = x;
    let s = seed;
    const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    while (cursor < x + w) {
      const barW = 1 + rand() * 4;
      if (rand() > 0.35) ctx.fillRect(cursor, y, barW, h);
      cursor += barW + 1.5;
    }
    ctx.restore();
  }

  function renderCard(ctx, w, h, img, transform, themeKey, data) {
    const theme = THEMES[themeKey] || THEMES.forest;
    const { name, role, title, flex, loadout, builderCode } = data || {};
    const cx = w / 2;

    ctx.clearRect(0, 0, w, h);
    bgGradientWash(ctx, w, h, theme);
    dotGrid(ctx, 0, 0, w, h, w * 0.02, 1.1, theme.paper, 0.05);

    // outer card frame
    const pad = w * 0.03;
    ctx.save();
    ctx.strokeStyle = hexA(theme.accent2, 0.7);
    ctx.lineWidth = w * 0.006;
    roundRectPath(ctx, pad, pad, w - pad * 2, h - pad * 2, w * 0.045);
    ctx.stroke();
    ctx.restore();

    // vertical rotated meta text along the two side margins
    ctx.save();
    ctx.font = `700 ${Math.round(w * 0.016)}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = hexA(theme.paper, 0.55);
    ctx.textAlign = "center";
    ctx.translate(pad + w * 0.028, h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("28 – 31 OCT 2026", 0, 0);
    ctx.restore();
    ctx.save();
    ctx.font = `700 ${Math.round(w * 0.016)}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = hexA(theme.paper, 0.55);
    ctx.textAlign = "center";
    ctx.translate(w - pad - w * 0.028, h / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillText("GOA, INDIA", 0, 0);
    ctx.restore();

    // top-left "postmark" badge
    ctx.save();
    ctx.translate(w * 0.135, h * 0.10);
    ctx.rotate(-0.09);
    ctx.strokeStyle = hexA(theme.paper, 0.7);
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = w * 0.0035;
    roundRectPath(ctx, -w * 0.058, -h * 0.038, w * 0.116, h * 0.076, 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = theme.paper;
    ctx.font = `700 ${Math.round(w * 0.012)}px 'JetBrains Mono', monospace`;
    ctx.textAlign = "center";
    ctx.fillText("GOA", 0, -h * 0.006);
    ctx.fillText("INDIA", 0, h * 0.018);
    ctx.restore();

    // top-right circular seal, arced text (single pass — avoids overlapping text)
    const sealR = w * 0.068, sealCx = w * 0.865, sealCy = h * 0.105;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sealCx, sealCy, sealR, 0, Math.PI * 2);
    ctx.strokeStyle = hexA(theme.paper, 0.6);
    ctx.lineWidth = w * 0.003;
    ctx.stroke();
    ctx.restore();
    arcText(ctx, "BUILD IN GOA", sealCx, sealCy, sealR * 0.72, -Math.PI / 2, Math.PI * 0.9,
      `700 ${Math.round(w * 0.0105)}px 'JetBrains Mono', monospace`, theme.paper, false);
    ctx.save();
    ctx.font = `${Math.round(sealR * 0.5)}px sans-serif`;
    ctx.fillStyle = theme.accent;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("☼", sealCx, sealCy + sealR * 0.15);
    ctx.restore();

    // top ribbon badge, centered
    const ribbonW = w * 0.30, ribbonH = h * 0.06;
    ctx.save();
    ribbonPath(ctx, cx, pad - h * 0.006, ribbonW, ribbonH, ribbonH * 0.35);
    ctx.fillStyle = theme.accent2;
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.font = `700 ${Math.round(w * 0.019)}px 'Space Grotesk', sans-serif`;
    ctx.fillStyle = theme.paper;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("HACKER HOUSE GOA 2026", cx, pad - h * 0.006 + ribbonH * 0.42);
    ctx.restore();

    // event wordmark
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = `700 ${Math.round(w * 0.082)}px 'Space Grotesk', sans-serif`;
    ctx.fillStyle = theme.accent;
    ctx.fillText("HACKER HOUSE", cx, h * 0.225);
    ctx.restore();

    // ---- circular photo ----
    const avatarR = w * 0.155;
    const acx = cx, acy = h * 0.415;

    ctx.save();
    ctx.beginPath();
    ctx.arc(acx, acy, avatarR + w * 0.016, 0, Math.PI * 2);
    ctx.fillStyle = theme.paper;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(acx, acy, avatarR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (img) {
      drawImageCover(ctx, img, acx - avatarR, acy - avatarR, avatarR * 2, avatarR * 2, transform);
    } else {
      ctx.fillStyle = theme.ink;
      ctx.fillRect(acx - avatarR, acy - avatarR, avatarR * 2, avatarR * 2);
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(acx, acy, avatarR + w * 0.006, 0, Math.PI * 2);
    ctx.setLineDash([w * 0.014, w * 0.010]);
    ctx.lineWidth = w * 0.008;
    ctx.strokeStyle = theme.accent2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // builder-title tag overlapping the photo's lower edge
    ctx.save();
    const tagText = `[ ${title || "Builder"} ]`;
    ctx.font = `700 ${Math.round(w * 0.02)}px 'JetBrains Mono', monospace`;
    const tagW = ctx.measureText(tagText).width + w * 0.03;
    const tagX = acx - tagW / 2, tagY = acy + avatarR - h * 0.024;
    roundRectPath(ctx, tagX, tagY, tagW, h * 0.042, h * 0.021);
    ctx.fillStyle = theme.ink;
    ctx.fill();
    ctx.strokeStyle = theme.accent2;
    ctx.lineWidth = w * 0.003;
    ctx.stroke();
    ctx.fillStyle = theme.accent2;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(tagText, acx, tagY + h * 0.021);
    ctx.restore();

    // tilted sticker badge, upper-right of the photo
    stickerBadge(ctx, acx + avatarR * 0.92, acy - avatarR * 0.85, "LET'S SHIP!", -0.16, theme, w * 0.024);

    // ---- name / role ----
    const nameY = h * 0.685;
    ctx.save();
    ctx.textAlign = "center";
    const nameText = name || "Your Name";
    const nameSize = fitText(ctx, nameText, w * 0.8, w * 0.045, "'Space Grotesk', sans-serif", 700);
    ctx.font = `700 ${nameSize}px 'Space Grotesk', sans-serif`;
    ctx.fillStyle = theme.paper;
    ctx.fillText(nameText, cx, nameY);
    ctx.restore();

    ctx.save();
    ctx.textAlign = "center";
    const roleText = role || "Full-stack builder";
    const roleSize = fitText(ctx, roleText, w * 0.75, w * 0.022, "'Inter', sans-serif", 600);
    ctx.font = `600 ${roleSize}px 'Inter', sans-serif`;
    ctx.fillStyle = hexA(theme.paper, 0.72);
    ctx.fillText(roleText, cx, nameY + w * 0.038);
    ctx.restore();

    // divider
    ctx.save();
    ctx.strokeStyle = hexA(theme.paper, 0.22);
    ctx.lineWidth = w * 0.0025;
    ctx.beginPath();
    ctx.moveTo(pad + w * 0.05, h * 0.76);
    ctx.lineTo(w - pad - w * 0.05, h * 0.76);
    ctx.stroke();
    ctx.restore();

    // ---- footer: 3-column stats ----
    const colY = h * 0.80;
    const col1X = pad + w * 0.06, col2X = cx, col3X = w - pad - w * 0.06;

    // col 1 — builder class (reuses the same rerollable title as a "class")
    ctx.save();
    ctx.textAlign = "left";
    ctx.font = `700 ${Math.round(w * 0.013)}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = hexA(theme.paper, 0.5);
    ctx.fillText("BUILDER CLASS", col1X, colY);
    ctx.font = `700 ${Math.round(w * 0.021)}px 'Space Grotesk', sans-serif`;
    ctx.fillStyle = theme.accent2;
    ctx.fillText(title || "Builder", col1X, colY + h * 0.036);
    decorativeBarcode(ctx, col1X, colY + h * 0.058, w * 0.14, h * 0.028,
      (name || "x").length * 97 + 13, hexA(theme.paper, 0.55));
    ctx.restore();

    // col 2 — loadout (centered)
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = `700 ${Math.round(w * 0.013)}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = hexA(theme.paper, 0.5);
    ctx.fillText("LOADOUT", col2X, colY);
    ctx.font = `500 ${Math.round(w * 0.016)}px 'Inter', sans-serif`;
    ctx.fillStyle = theme.paper;
    const items = (loadout && loadout.length ? loadout : ["Chai on tap", "Dark mode only", "Lo-fi beats"]);
    items.slice(0, 3).forEach((item, i) => {
      ctx.fillText(item, col2X, colY + h * 0.036 + i * h * 0.026);
    });
    ctx.restore();

    // col 3 — currently shipping + builder id (right aligned)
    ctx.save();
    ctx.textAlign = "right";
    ctx.font = `700 ${Math.round(w * 0.013)}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = hexA(theme.paper, 0.5);
    ctx.fillText("CURRENTLY SHIPPING", col3X, colY);
    const flexText = flex || "the next big thing";
    const flexSize = fitText(ctx, flexText, w * 0.26, w * 0.018, "'Space Grotesk', sans-serif", 700);
    ctx.font = `700 ${flexSize}px 'Space Grotesk', sans-serif`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(flexText, col3X, colY + h * 0.036);
    ctx.font = `500 ${Math.round(w * 0.012)}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = hexA(theme.paper, 0.55);
    ctx.fillText(`ID ${builderCode || "HHGOA-00000"}`, col3X, colY + h * 0.062);
    ctx.restore();

    // bottom hashtag ribbon
    ctx.save();
    const tagBottomText = "#HHGoa2026";
    ctx.font = `700 ${Math.round(w * 0.017)}px 'JetBrains Mono', monospace`;
    const btw = ctx.measureText(tagBottomText).width + w * 0.05;
    const bty = h - pad - h * 0.05;
    roundRectPath(ctx, cx - btw / 2, bty, btw, h * 0.04, h * 0.02);
    ctx.fillStyle = theme.accent2;
    ctx.fill();
    ctx.fillStyle = theme.ink;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(tagBottomText, cx, bty + h * 0.02);
    ctx.restore();
  }

  global.HHGoaRenderer = { THEMES, renderFrame, renderCard, hexA };
})(window);
