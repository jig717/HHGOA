(function () {
  "use strict";

  const CANVAS_SIZES = {
    frame: { w: 1200, h: 1200 },
    card: { w: 1200, h: 1200 }
  };
  const MAX_FILE_MB = 15;
  const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

  const state = {
    format: "frame",
    theme: "forest",
    img: null,
    fileName: "",
    transform: { zoom: 1, panX: 0, panY: 0 },
    name: "",
    role: "",
    title: "",
    flex: "",
    loadout: [],
    builderCode: ""
  };

  // ---------- element refs ----------
  const el = (id) => document.getElementById(id);
  const canvas = el("art-canvas");
  const ctx = canvas.getContext("2d");
  const canvasWrap = el("canvas-wrap");
  const dropzone = el("dropzone");
  const fileInput = el("file-input");
  const uploadStatus = el("upload-status");
  const repositionBlock = el("reposition-block");
  const zoomRange = el("zoom-range");
  const cardFields = el("card-fields");
  const nameInput = el("name-input");
  const roleInput = el("role-input");
  const titleInput = el("title-input");
  const flexInput = el("flex-input");
  const rerollBtn = el("reroll-btn");
  const downloadBtn = el("download-btn");
  const shareBtn = el("share-btn");
  const regenerateBtn = el("regenerate-btn");
  const shareStatus = el("share-status");
  const shareCompose = el("share-compose");
  const composeText = el("compose-text");
  const openXBtn = el("open-x-btn");
  const copyTextBtn = el("copy-text-btn");
  const tabFrame = el("tab-frame");
  const tabCard = el("tab-card");
  const previewCaption = el("preview-caption");
  const swatches = document.querySelectorAll(".swatch");

  // ---------- rendering ----------
  let rafPending = false;
  function scheduleRender() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      render();
    });
  }

  function render() {
    const size = CANVAS_SIZES[state.format];
    if (canvas.width !== size.w || canvas.height !== size.h) {
      canvas.width = size.w;
      canvas.height = size.h;
    }
    if (state.format === "frame") {
      HHGoaRenderer.renderFrame(ctx, size.w, state.img, state.transform, state.theme);
    } else {
      HHGoaRenderer.renderCard(ctx, size.w, size.h, state.img, state.transform, state.theme, {
        name: state.name, role: state.role, title: state.title, flex: state.flex,
        loadout: state.loadout, builderCode: state.builderCode
      });
    }
    const ready = !!state.img;
    canvasWrap.classList.toggle("has-content", ready);
    downloadBtn.disabled = !ready;
    shareBtn.disabled = !ready;
    regenerateBtn.disabled = !ready || state.format !== "card";
  }

  // ---------- format tabs ----------
  function setFormat(format) {
    state.format = format;
    const isCard = format === "card";
    tabFrame.classList.toggle("is-active", !isCard);
    tabFrame.setAttribute("aria-selected", String(!isCard));
    tabCard.classList.toggle("is-active", isCard);
    tabCard.setAttribute("aria-selected", String(isCard));
    cardFields.hidden = !isCard;
    canvasWrap.dataset.format = format;
    previewCaption.textContent = isCard
      ? "1200×1200 — square builder pass, sized for an X post image."
      : "Circular overlay shows how X will crop your profile photo.";
    if (isCard && !state.title) {
      state.title = BuilderTitles.randomTitle();
      titleInput.value = state.title;
    }
    if (isCard && !state.loadout.length) {
      state.loadout = BuilderTitles.randomLoadout(3);
      state.builderCode = BuilderTitles.randomBuilderCode();
    }
    scheduleRender();
  }
  tabFrame.addEventListener("click", () => setFormat("frame"));
  tabCard.addEventListener("click", () => setFormat("card"));
  [tabFrame, tabCard].forEach((btn, i, arr) => {
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        arr[1 - i].focus();
        arr[1 - i].click();
      }
    });
  });

  // ---------- theme swatches ----------
  swatches.forEach((btn) => {
    btn.addEventListener("click", () => {
      swatches.forEach((b) => { b.classList.remove("is-active"); b.setAttribute("aria-pressed", "false"); });
      btn.classList.add("is-active");
      btn.setAttribute("aria-pressed", "true");
      state.theme = btn.dataset.theme;
      document.documentElement.style.setProperty("--theme-accent", getComputedStyle(btn).getPropertyValue("--sw"));
      scheduleRender();
    });
  });

  // ---------- upload handling ----------
  function setStatus(node, msg, kind) {
    node.textContent = msg;
    node.classList.remove("is-error", "is-ok");
    if (kind) node.classList.add(kind === "error" ? "is-error" : "is-ok");
  }

  function isHeic(file) {
    const name = (file.name || "").toLowerCase();
    return file.type === "image/heic" || file.type === "image/heif" ||
      name.endsWith(".heic") || name.endsWith(".heif");
  }

  // heic2any is loaded lazily (only when someone actually uploads a HEIC
  // file) so a blocked or slow CDN never affects the JPEG/PNG/WEBP path,
  // and any load failure surfaces as a friendly message instead of a
  // page-level script error.
  let heicLibPromise = null;
  function loadHeicLib() {
    if (window.heic2any) return Promise.resolve(window.heic2any);
    if (heicLibPromise) return heicLibPromise;
    heicLibPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js";
      script.crossOrigin = "anonymous";
      script.onload = () => {
        if (window.heic2any) resolve(window.heic2any);
        else reject(new Error("HEIC converter failed to initialize."));
      };
      script.onerror = () => reject(new Error("Could not reach the HEIC converter — check your connection, or convert to JPEG/PNG first."));
      document.head.appendChild(script);
    });
    return heicLibPromise;
  }

  async function handleFile(file) {
    if (!file) return;
    setStatus(uploadStatus, "", null);

    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setStatus(uploadStatus, `That file is too large — please use something under ${MAX_FILE_MB}MB.`, "error");
      return;
    }

    const okType = ACCEPTED_TYPES.includes(file.type) || isHeic(file);
    if (!okType) {
      setStatus(uploadStatus, "Unsupported format — please upload a JPEG, PNG, WEBP or HEIC photo.", "error");
      return;
    }

    setStatus(uploadStatus, "Loading photo…", null);

    try {
      let blob = file;
      if (isHeic(file)) {
        setStatus(uploadStatus, "Converting HEIC photo…", null);
        const heic2anyFn = await loadHeicLib();
        blob = await heic2anyFn({ blob: file, toType: "image/jpeg", quality: 0.92 });
      }
      const bitmap = await loadImage(blob);
      state.img = bitmap;
      state.transform = { zoom: 1, panX: 0, panY: 0 };
      zoomRange.value = 100;
      repositionBlock.hidden = false;
      dropzone.classList.add("has-image");
      setStatus(uploadStatus, `Loaded "${file.name}" — drag the preview to reposition.`, "ok");
      scheduleRender();
    } catch (err) {
      console.error(err);
      setStatus(uploadStatus, err.message || "Could not read that image — please try a different file.", "error");
    }
  }

  // Uses FileReader → data URI rather than URL.createObjectURL, since
  // blob: URLs can be blocked as an <img> source inside sandboxed preview
  // frames (some CSPs restrict img-src to data:/https: only).
  function loadImage(blobOrFile) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("That file doesn't look like a valid image."));
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("That file doesn't look like a valid image."));
        img.src = reader.result;
      };
      reader.readAsDataURL(blobOrFile);
    });
  }

  fileInput.addEventListener("change", (e) => handleFile(e.target.files[0]));
  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); }
  });
  ["dragenter", "dragover"].forEach((evt) =>
    dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.add("is-dragover"); })
  );
  ["dragleave", "drop"].forEach((evt) =>
    dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.remove("is-dragover"); })
  );
  dropzone.addEventListener("drop", (e) => {
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    handleFile(file);
  });

  // ---------- zoom & pan ----------
  zoomRange.addEventListener("input", () => {
    state.transform.zoom = Number(zoomRange.value) / 100;
    scheduleRender();
  });

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  // Unified drag-to-pan + pinch-to-zoom, built on Pointer Events so mouse,
  // touch and pen all go through one code path on modern devices. A small
  // mouse/single-touch fallback (no pinch) covers the rare browser without
  // Pointer Event support.
  const supportsPointerEvents = typeof window.PointerEvent === "function";
  const activePointers = new Map(); // id -> {x,y}
  let dragBase = null;   // { x, y, panX, panY } for one-finger pan
  let pinchBase = null;  // { dist, zoom } for two-finger pinch

  function pointsFromMap() { return Array.from(activePointers.values()); }
  function distanceBetween(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  function beginPan(pos) {
    dragBase = { x: pos.x, y: pos.y, panX: state.transform.panX, panY: state.transform.panY };
  }
  function beginPinch() {
    const pts = pointsFromMap();
    pinchBase = { dist: distanceBetween(pts[0], pts[1]), zoom: state.transform.zoom };
    dragBase = null;
  }
  function onPointerDown(id, pos) {
    if (!state.img) return;
    activePointers.set(id, pos);
    if (activePointers.size === 1) beginPan(pos);
    else if (activePointers.size === 2) beginPinch();
  }
  function onPointerMove(id, pos) {
    if (!activePointers.has(id)) return;
    activePointers.set(id, pos);
    if (activePointers.size >= 2 && pinchBase) {
      const pts = pointsFromMap();
      const dist = distanceBetween(pts[0], pts[1]);
      const next = clamp(pinchBase.zoom * (dist / pinchBase.dist), 1, 2.5);
      state.transform.zoom = next;
      zoomRange.value = Math.round(next * 100);
      scheduleRender();
      return;
    }
    if (activePointers.size === 1 && dragBase) {
      const rect = canvasWrap.getBoundingClientRect();
      const dx = (pos.x - dragBase.x) / rect.width;
      const dy = (pos.y - dragBase.y) / rect.height;
      state.transform.panX = clamp(dragBase.panX - dx * 2.2, -1, 1);
      state.transform.panY = clamp(dragBase.panY - dy * 2.2, -1, 1);
      scheduleRender();
    }
  }
  function onPointerEnd(id) {
    activePointers.delete(id);
    pinchBase = null;
    if (activePointers.size === 1) {
      beginPan(pointsFromMap()[0]); // resume pan from the remaining finger
    } else {
      dragBase = null;
    }
  }

  if (supportsPointerEvents) {
    canvasWrap.addEventListener("pointerdown", (e) => {
      onPointerDown(e.pointerId, { x: e.clientX, y: e.clientY });
      canvasWrap.setPointerCapture && canvasWrap.setPointerCapture(e.pointerId);
    });
    canvasWrap.addEventListener("pointermove", (e) => onPointerMove(e.pointerId, { x: e.clientX, y: e.clientY }));
    ["pointerup", "pointercancel", "pointerleave"].forEach((evt) =>
      canvasWrap.addEventListener(evt, (e) => onPointerEnd(e.pointerId))
    );
  } else {
    canvasWrap.addEventListener("mousedown", (e) => onPointerDown("mouse", { x: e.clientX, y: e.clientY }));
    window.addEventListener("mousemove", (e) => onPointerMove("mouse", { x: e.clientX, y: e.clientY }));
    window.addEventListener("mouseup", () => onPointerEnd("mouse"));
    canvasWrap.addEventListener("touchstart", (e) => {
      const t = e.touches[0];
      if (t) onPointerDown("touch", { x: t.clientX, y: t.clientY });
    }, { passive: true });
    window.addEventListener("touchmove", (e) => {
      const t = e.touches[0];
      if (t) onPointerMove("touch", { x: t.clientX, y: t.clientY });
    }, { passive: true });
    window.addEventListener("touchend", () => onPointerEnd("touch"));
  }

  canvasWrap.addEventListener("wheel", (e) => {
    if (!state.img) return;
    e.preventDefault();
    const next = clamp(state.transform.zoom - e.deltaY * 0.001, 1, 2.5);
    state.transform.zoom = next;
    zoomRange.value = Math.round(next * 100);
    scheduleRender();
  }, { passive: false });

  // ---------- card form fields ----------
  nameInput.addEventListener("input", () => { state.name = nameInput.value.trim(); scheduleRender(); });
  roleInput.addEventListener("input", () => { state.role = roleInput.value.trim(); scheduleRender(); });
  titleInput.addEventListener("input", () => { state.title = titleInput.value.trim(); scheduleRender(); });
  flexInput.addEventListener("input", () => { state.flex = flexInput.value.trim(); scheduleRender(); });
  rerollBtn.addEventListener("click", () => {
    state.title = BuilderTitles.randomTitle();
    titleInput.value = state.title;
    scheduleRender();
  });
  regenerateBtn.addEventListener("click", () => {
    // "Generate Another Pass" — keep the photo, reroll everything else.
    state.title = BuilderTitles.randomTitle();
    titleInput.value = state.title;
    state.loadout = BuilderTitles.randomLoadout(3);
    state.builderCode = BuilderTitles.randomBuilderCode();
    scheduleRender();
  });

  // ---------- download ----------
  function currentFilename(ext) {
    const who = (state.name || "builder").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    return `hhgoa2026-${state.format}${who ? "-" + who : ""}.${ext}`;
  }

  function exportBlob() {
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png", 1));
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Could not prepare the image for download."));
      reader.readAsDataURL(blob);
    });
  }

  async function triggerDownload() {
    const blob = await exportBlob();
    const dataUrl = await blobToDataUrl(blob);
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = currentFilename("png");
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  downloadBtn.addEventListener("click", async () => {
    if (!state.img) return;
    try {
      await triggerDownload();
    } catch (err) {
      console.error(err);
      setStatus(uploadStatus, "Couldn't generate the download in this environment — try opening the standalone file directly in a full browser tab.", "error");
    }
  });

  // ---------- share to X ----------
  function defaultComposeText() {
    if (state.format === "card") {
      const title = state.title ? ` — ${state.title}` : "";
      return `I'm building at Hacker House Goa 2026${title}. 🌊☀️\n\n#HHGoa2026 #BuildInPublic`;
    }
    return `New profile pic, courtesy of Hacker House Goa 2026. See you on the beach 🌊☀️\n\n#HHGoa2026`;
  }

  shareBtn.addEventListener("click", async () => {
    if (!state.img) return;
    composeText.value = defaultComposeText();
    shareCompose.hidden = false;
    shareCompose.scrollIntoView({ behavior: "smooth", block: "start" });
    setStatus(shareStatus, "Downloading your image so you can attach it in the compose window…", "ok");
    try {
      await triggerDownload();
    } catch (err) {
      console.error(err);
      setStatus(shareStatus, "Couldn't auto-download here — use the Download PNG button, then attach it manually.", "error");
    }
  });

  openXBtn.addEventListener("click", () => {
    const text = encodeURIComponent(composeText.value);
    window.open(`https://twitter.com/intent/tweet?text=${text}`, "_blank", "noopener,noreferrer");
  });

  copyTextBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(composeText.value);
      setStatus(shareStatus, "Post text copied to clipboard.", "ok");
    } catch {
      setStatus(shareStatus, "Couldn't copy automatically — select the text above and copy manually.", "error");
    }
  });

  // Swallow errors from optional/environmental sources (blocked CDNs,
  // sandboxed-preview quirks) so they surface as an in-page status
  // message instead of an uncaught console/error-overlay event.
  window.addEventListener("error", (e) => { console.warn("Non-fatal:", e.message); });
  window.addEventListener("unhandledrejection", (e) => { console.warn("Non-fatal:", e.reason); e.preventDefault && e.preventDefault(); });

  // ---------- scroll reveal + stat counters ----------
  function initReveal() {
    const targets = document.querySelectorAll("[data-reveal]");
    if (!targets.length) return;
    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });
    targets.forEach((el) => io.observe(el));
  }

  function countUp(node, target, opts) {
    const { prefix = "", suffix = "", duration = 1100 } = opts || {};
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) { node.textContent = `${prefix}${target}${suffix}`; return; }
    const start = performance.now();
    function tick(now) {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      node.textContent = `${prefix}${Math.round(target * eased)}${suffix}`;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function initStatCounters() {
    const stats = document.querySelectorAll(".stat-num[data-count]");
    if (!stats.length) return;
    const run = (node) => {
      const target = Number(node.dataset.count);
      const prefix = node.dataset.prefix || "";
      const suffix = node.dataset.suffix || "";
      countUp(node, target, { prefix, suffix });
    };
    if (!("IntersectionObserver" in window)) { stats.forEach(run); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { run(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.4 });
    stats.forEach((el) => io.observe(el));
  }

  // ---------- init ----------
  state.title = BuilderTitles.randomTitle();
  titleInput.value = state.title;
  state.loadout = BuilderTitles.randomLoadout(3);
  state.builderCode = BuilderTitles.randomBuilderCode();
  setFormat("frame");
  scheduleRender();
  initReveal();
  initStatCounters();
})();
