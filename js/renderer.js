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

  // ---------- FORMAT B: Builder ID card ----------

  function renderCard(ctx, w, h, img, transform, themeKey, data) {
    const theme = THEMES[themeKey] || THEMES.dusk;
    const { name, role, title, flex } = data || {};

    ctx.clearRect(0, 0, w, h);
    bgGradientWash(ctx, w, h, theme);

    // faint dot texture across the whole card
    dotGrid(ctx, 0, 0, w, h, w * 0.018, 1.1, theme.paper, 0.05);

    // decorative sunburst, bleeding off top-right corner
    sunburst(ctx, w * 0.98, h * -0.08, w * 0.07, w * 0.16, 14, theme.accent, 0.9);
    sunburst(ctx, w * 0.98, h * -0.08, w * 0.03, w * 0.055, 14, theme.accent2, 1);

    // waves along the base of the card
    ctx.save();
    ctx.strokeStyle = hexA(theme.paper, 0.18);
    ctx.lineWidth = w * 0.004;
    for (let i = 0; i < 3; i++) {
      wavePath(ctx, 0, h * (0.92 + i * 0.035), w, h * 0.012, 10);
      ctx.stroke();
    }
    ctx.restore();

    // outer border frame
    ctx.save();
    ctx.strokeStyle = hexA(theme.paper, 0.35);
    ctx.lineWidth = w * 0.0035;
    roundRectPath(ctx, w * 0.018, h * 0.032, w * 0.964, h * 0.936, w * 0.018);
    ctx.stroke();
    ctx.restore();

    // top eyebrow row: event mark + issue index
    ctx.save();
    ctx.font = `700 ${Math.round(w * 0.019)}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = hexA(theme.paper, 0.75);
    ctx.textBaseline = "top";
    ctx.fillText("HACKER HOUSE GOA · 2026", w * 0.06, h * 0.065);
    ctx.textAlign = "right";
    ctx.fillText("BUILDER PASS", w * 0.94, h * 0.065);
    ctx.textAlign = "left";
    ctx.restore();

    // ---- avatar ----
    const avatarR = h * 0.30;
    const acx = w * 0.235;
    const acy = h * 0.52;

    ctx.save();
    ctx.beginPath();
    ctx.arc(acx, acy, avatarR + h * 0.018, 0, Math.PI * 2);
    ctx.fillStyle = theme.accent;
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
    ctx.arc(acx, acy, avatarR, 0, Math.PI * 2);
    ctx.lineWidth = h * 0.012;
    ctx.strokeStyle = theme.paper;
    ctx.stroke();
    ctx.restore();

    // small sun badge overlapping avatar edge
    ctx.save();
    const bx = acx + avatarR * 0.72, by = acy + avatarR * 0.72;
    ctx.beginPath();
    ctx.arc(bx, by, h * 0.05, 0, Math.PI * 2);
    ctx.fillStyle = theme.accent2;
    ctx.fill();
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = h * 0.006;
    ctx.stroke();
    ctx.font = `700 ${Math.round(h * 0.05)}px 'Space Grotesk', sans-serif`;
    ctx.fillStyle = theme.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("☼", bx, by + h * 0.002);
    ctx.restore();

    // ---- text column ----
    const textX = w * 0.52;
    const textW = w * 0.94 - textX;

    // builder title, terminal-style tag
    ctx.save();
    const tagText = `[ ${title || "Builder"} ]`;
    const tagSize = fitText(ctx, tagText, textW, w * 0.03, "'JetBrains Mono', monospace", 700);
    ctx.font = `700 ${tagSize}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = theme.accent2;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(tagText, textX, h * 0.30);
    ctx.restore();

    // name, big display type
    ctx.save();
    const nameText = name || "Your Name";
    const nameSize = fitText(ctx, nameText, textW, w * 0.062, "'Space Grotesk', sans-serif", 700);
    ctx.font = `700 ${nameSize}px 'Space Grotesk', sans-serif`;
    ctx.fillStyle = theme.paper;
    ctx.fillText(nameText, textX, h * 0.415);
    ctx.restore();

    // role
    ctx.save();
    const roleText = role || "Full-stack builder";
    const roleSize = fitText(ctx, roleText, textW, w * 0.028, "'Inter', sans-serif", 600);
    ctx.font = `600 ${roleSize}px 'Inter', sans-serif`;
    ctx.fillStyle = hexA(theme.paper, 0.78);
    ctx.fillText(roleText, textX, h * 0.475);
    ctx.restore();

    // divider
    ctx.save();
    ctx.strokeStyle = hexA(theme.paper, 0.25);
    ctx.lineWidth = w * 0.0025;
    ctx.beginPath();
    ctx.moveTo(textX, h * 0.53);
    ctx.lineTo(w * 0.94, h * 0.53);
    ctx.stroke();
    ctx.restore();

    // "currently shipping" flex line
    if (flex) {
      ctx.save();
      ctx.font = `500 ${Math.round(w * 0.017)}px 'JetBrains Mono', monospace`;
      ctx.fillStyle = hexA(theme.paper, 0.5);
      ctx.fillText("SHIPPING NOW", textX, h * 0.60);
      const flexSize = fitText(ctx, flex, textW, w * 0.024, "'Inter', sans-serif", 500);
      ctx.font = `500 ${flexSize}px 'Inter', sans-serif`;
      ctx.fillStyle = theme.paper;
      ctx.fillText(flex, textX, h * 0.655);
      ctx.restore();
    }

    // bottom-right stamp
    ctx.save();
    ctx.textAlign = "right";
    ctx.font = `700 ${Math.round(w * 0.017)}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = hexA(theme.paper, 0.55);
    ctx.fillText("GOA, INDIA · FEB 2026", w * 0.94, h * 0.90);
    ctx.restore();
  }

  global.HHGoaRenderer = { THEMES, renderFrame, renderCard, hexA };
})(window);
