// ==UserScript==
// @name         Prune
// @namespace    https://github.com/
// @version      1.0.0
// @author       me(kyl8) & gemini neon (i love gemini neon)
// @description  batch-delete tiktok posts
// @match        https://www.tiktok.com/*
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  let running = false;
  let scanning = false;
  let dryRun = true;
  let activeTab = "deletable";
  let report = { deletable: [], protected: [] };
  let logs = [];
  const seen = new Set();

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const ICONS = {
    logo: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>`,
    play: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
    stop: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>`,
    scan: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="7" y1="12" x2="17" y2="12"/></svg>`,
    copy: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    trash: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`,
    shield: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    list: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
    sliders: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
    minus: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    plus: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    reset: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`,
  };

  function getProfileKey() {
    const match = window.location.pathname.match(/^\/(@[^/]+)/);
    return `prune_tt_map_${match ? match[1] : "default"}`;
  }

  function getGridMap() {
    const key = getProfileKey();
    try {
      const ss = sessionStorage.getItem(key);
      if (ss) return JSON.parse(ss);
      const ls = localStorage.getItem(key);
      if (ls) {
        sessionStorage.setItem(key, ls);
        return JSON.parse(ls);
      }
      return {};
    } catch {
      return {};
    }
  }

  function saveGridMap(map) {
    const key = getProfileKey();
    const json = JSON.stringify(map);
    sessionStorage.setItem(key, json);
    try {
      localStorage.setItem(key, json);
    } catch {}
  }

  function clearGridMap() {
    const key = getProfileKey();
    sessionStorage.removeItem(key);
    try {
      localStorage.removeItem(key);
    } catch {}
  }

  function extractId(url) {
    const match = (url || "").match(/\/(?:video|photo)\/(\d+)/);
    return match ? match[1] : null;
  }

  function parseProtectedIds(raw) {
    const set = new Set();
    (raw || "")
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((entry) => {
        const fromUrl = extractId(entry);
        if (fromUrl) set.add(fromUrl);
        else if (/^\d+$/.test(entry)) set.add(entry);
      });
    return set;
  }

  function getDateFromId(id) {
    if (!id) return "N/A";
    try {
      const ts = Number(BigInt(id) >> 32n) * 1000;
      const d = new Date(ts);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      return `${yyyy}-${mm}-${dd}`;
    } catch {
      return "N/A";
    }
  }

  function parseNumber(text) {
    if (!text) return 0;
    const clean = text.trim().toUpperCase();
    if (clean === "0" || clean === "" || clean === "N/A") return 0;
    if (clean.includes("K") || clean.includes("M")) return 1000;
    return parseInt(clean.replace(/\D/g, ""), 10) || 0;
  }

  function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function firePointerOrMouse(el, type) {
    const opts = { bubbles: true, cancelable: true, view: window };
    if (type.startsWith("pointer") && typeof PointerEvent === "function") {
      el.dispatchEvent(new PointerEvent(type, { ...opts, pointerType: "mouse", isPrimary: true }));
    } else {
      el.dispatchEvent(new MouseEvent(type, opts));
    }
  }

  function realHover(el) {
    ["pointerover", "pointerenter", "mouseover", "mouseenter"].forEach((t) => firePointerOrMouse(el, t));
    const svg = el.querySelector?.("svg");
    if (svg) ["pointerover", "mouseover"].forEach((t) => firePointerOrMouse(svg, t));
  }

  function realClick(el) {
    realHover(el);
    ["pointerdown", "mousedown", "pointerup", "mouseup"].forEach((t) => firePointerOrMouse(el, t));
    if (typeof el.click === "function") el.click();
  }

  function findDeleteOption() {
    const regex = /^(Excluir|Apagar|Eliminar|Delete)$/i;
    const els = Array.from(document.querySelectorAll('div, span, button, li, p, a, [role="menuitem"]')).filter((el) => {
      if (!isVisible(el) || el.closest("#prune-root")) return false;
      const txt = el.textContent?.trim() || "";
      return regex.test(txt) && el.children.length <= 2;
    });
    if (els.length === 0) return null;

    const inPrivacyMenu = els.filter((el) => {
      let cur = el.parentElement;
      for (let i = 0; i < 4 && cur; i++) {
        if (/Configurações de privacidade|Privacy settings/i.test(cur.textContent || "")) return true;
        cur = cur.parentElement;
      }
      return false;
    });

    const pool = inPrivacyMenu.length > 0 ? inPrivacyMenu : els;
    pool.sort((a, b) => a.children.length - b.children.length);
    const minChildren = pool[0].children.length;
    const deepest = pool.filter((el) => el.children.length === minChildren);
    return deepest[deepest.length - 1];
  }

  function getCreatorMoreCandidates() {
    const out = [];
    const pushUnique = (el) => {
      if (el && isVisible(el) && !el.closest("#prune-root") && !out.includes(el)) out.push(el);
    };

    pushUnique(document.querySelector('[data-e2e="video-setting"]'));

    const iconMatches = Array.from(document.querySelectorAll('button, [role="button"], div[tabindex], div[data-e2e], span'))
      .filter((el) => {
        if (!isVisible(el) || el.closest("#prune-root")) return false;
        if ((el.textContent || "").trim().length > 0) return false;
        if (el.querySelectorAll("svg").length !== 1) return false;
        const r = el.getBoundingClientRect();
        return (
          r.left > window.innerWidth * 0.8 &&
          r.top >= 0 &&
          r.top <= 140 &&
          r.width >= 16 &&
          r.width <= 64 &&
          r.height >= 16 &&
          r.height <= 64
        );
      })
      .sort((a, b) => {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        if (Math.abs(ra.top - rb.top) > 15) return ra.top - rb.top;
        return rb.right - ra.right;
      });
    iconMatches.forEach(pushUnique);

    pushUnique(document.querySelector('[data-e2e="browse-video-more"]'));
    document
      .querySelectorAll('button[aria-label*="More" i], button[aria-label*="Mais" i], [data-e2e*="more"]')
      .forEach((el) => {
        if (el.getAttribute("data-e2e") !== "nav-more-menu") pushUnique(el);
      });

    return out;
  }

  async function openAndClickDelete() {
    const alreadyOpen = findDeleteOption();
    if (alreadyOpen) {
      realClick(alreadyOpen);
      return alreadyOpen;
    }

    const candidates = getCreatorMoreCandidates();

    for (const btn of candidates) {
      realHover(btn);
      for (let i = 0; i < 4; i++) {
        await sleep(150);
        const delOpt = findDeleteOption();
        if (delOpt) {
          realClick(delOpt);
          return delOpt;
        }
      }

      realClick(btn);
      for (let i = 0; i < 7; i++) {
        await sleep(150);
        const delOpt = findDeleteOption();
        if (delOpt) {
          realClick(delOpt);
          return delOpt;
        }
      }
    }
    return null;
  }

  function harvestVisibleGrid() {
    if (/\/(?:video|photo)\/\d+/.test(window.location.pathname)) return null;

    const links = Array.from(document.querySelectorAll('a[href*="/video/"], a[href*="/photo/"]'));
    if (links.length === 0) return null;

    const map = getGridMap();
    const before = Object.keys(map).length;

    links.forEach((a) => {
      const id = extractId(a.href);
      if (!id) return;

      const card = a.closest('[data-e2e="user-post-item"]') || a.parentElement?.parentElement || a;
      const viewsEl = card.querySelector('[data-e2e="video-views"], strong');
      const viewsText = viewsEl ? viewsEl.textContent.trim() : "0";
      const svgs = card.querySelectorAll("svg");
      const isPrivate =
        svgs.length > 1 || !!card.querySelector('[data-e2e*="lock"], [class*="Lock"], [class*="Private"]');

      map[id] = { viewsText, viewsNum: parseNumber(viewsText), isPrivate };
    });

    const after = Object.keys(map).length;
    if (after !== before) saveGridMap(map);
    return { total: after, added: after - before, priv: Object.values(map).filter((v) => v.isPrivate).length };
  }

  function getScrollContainer() {
    const sample =
      document.querySelector('[data-e2e="user-post-item"]') ||
      document.querySelector('a[href*="/video/"], a[href*="/photo/"]');
    let el = sample?.parentElement;
    while (el && el !== document.body && el !== document.documentElement) {
      const style = getComputedStyle(el);
      if ((style.overflowY === "auto" || style.overflowY === "scroll") && el.scrollHeight > el.clientHeight + 50) {
        return el;
      }
      el = el.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  }

  async function goToNextPost(currentId) {
    if (document.activeElement && document.activeElement.closest("#prune-root")) {
      document.activeElement.blur();
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      if (!running) return false;

      const nextPostBtn =
        document.querySelector('button[data-e2e="arrow-right"]:not([disabled])') ||
        document.querySelector('button[aria-label*="Go to next" i]:not([disabled]), button[aria-label*="próximo vídeo" i]:not([disabled])');

      if (attempt % 2 === 0 && nextPostBtn) {
        nextPostBtn.click();
      } else {
        const keyEvt = new KeyboardEvent("keydown", {
          key: "ArrowDown",
          code: "ArrowDown",
          keyCode: 40,
          which: 40,
          bubbles: true,
          cancelable: true,
        });
        window.dispatchEvent(keyEvt);
        document.dispatchEvent(keyEvt);

        if (attempt >= 2) {
          window.dispatchEvent(new WheelEvent("wheel", { deltaY: 300, bubbles: true }));
        }
      }

      for (let t = 0; t < 12; t++) {
        await sleep(250);
        if (!running) return false;
        const newId = extractId(window.location.href);
        if (newId && newId !== currentId) return true;
      }
    }
    return false;
  }

  function createUI() {
    if (document.getElementById("prune-root")) return;

    const style = document.createElement("style");
    style.textContent = `
      #prune-root, #prune-root * {
        box-sizing: border-box;
      }
      #prune-root {
        position: fixed;
        bottom: 24px;
        right: 24px;
        z-index: 2147483647;
        width: 452px;
        background: rgba(14, 15, 18, 0.94);
        color: #f4f4f5;
        border: 1px solid rgba(255, 255, 255, 0.13);
        border-radius: 16px;
        font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 13px;
        line-height: 1.4;
        box-shadow: 0 28px 70px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255, 255, 255, 0.04) inset;
        backdrop-filter: blur(22px);
        -webkit-backdrop-filter: blur(22px);
        overflow: hidden;
        user-select: none;
      }
      #prune-root.minimized {
        width: 240px;
      }
      #prune-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 13px 16px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.07);
        cursor: grab;
        background: rgba(255, 255, 255, 0.02);
      }
      #prune-root.minimized #prune-header {
        border-bottom: none;
      }
      #prune-header:active { cursor: grabbing; }
      .pr-brand {
        display: flex;
        align-items: center;
        gap: 9px;
      }
      .pr-logo-badge {
        width: 26px;
        height: 26px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.1);
        display: flex;
        align-items: center;
        justify-content: center;
        color: #f4f4f5;
      }
      .pr-title {
        font-size: 14px;
        font-weight: 700;
        letter-spacing: -0.025em;
        color: #ffffff;
      }
      .pr-mapped-pill {
        font-size: 11px;
        font-weight: 600;
        color: #a1a1aa;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.08);
        padding: 3px 9px;
        border-radius: 999px;
        font-variant-numeric: tabular-nums;
      }
      .pr-icon-btn {
        width: 28px;
        height: 28px;
        border-radius: 8px;
        border: 1px solid transparent;
        background: transparent;
        color: #a1a1aa;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background 0.15s, color 0.15s, border-color 0.15s;
      }
      .pr-icon-btn:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #ffffff;
        border-color: rgba(255, 255, 255, 0.08);
      }
      #prune-body {
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .pr-hero {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .pr-subtitle {
        font-size: 12px;
        color: #8b8d94;
        margin: 0;
      }
      .pr-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .pr-btn {
        height: 36px;
        padding: 0 14px;
        border-radius: 10px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(255, 255, 255, 0.06);
        color: #e4e4e7;
        font-size: 12.5px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        cursor: pointer;
        transition: background 0.15s, border-color 0.15s, transform 0.1s, color 0.15s;
        white-space: nowrap;
      }
      .pr-btn:hover {
        background: rgba(255, 255, 255, 0.11);
        border-color: rgba(255, 255, 255, 0.16);
        color: #ffffff;
      }
      .pr-btn:active { transform: scale(0.98); }
      .pr-btn-primary {
        background: #f4f4f5;
        color: #0b0c0e;
        border-color: #f4f4f5;
        flex: 1;
      }
      .pr-btn-primary:hover {
        background: #ffffff;
        border-color: #ffffff;
        color: #09090b;
      }
      .pr-btn-stop {
        background: rgba(239, 68, 68, 0.14);
        border-color: rgba(239, 68, 68, 0.32);
        color: #fca5a5;
        display: none;
      }
      .pr-btn-stop:hover {
        background: rgba(239, 68, 68, 0.24);
        border-color: rgba(239, 68, 68, 0.48);
        color: #fecaca;
      }
      .pr-btn-icon-only {
        width: 36px;
        padding: 0;
        flex-shrink: 0;
      }
      .pr-segmented {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 4px;
        padding: 4px;
        border-radius: 11px;
        background: rgba(0, 0, 0, 0.42);
        border: 1px solid rgba(255, 255, 255, 0.07);
      }
      .pr-seg-btn {
        height: 30px;
        border: 1px solid transparent;
        border-radius: 8px;
        background: transparent;
        color: #8b8d94;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s;
      }
      .pr-seg-btn:hover { color: #e4e4e7; }
      .pr-seg-btn.active {
        background: rgba(255, 255, 255, 0.1);
        color: #ffffff;
        border-color: rgba(255, 255, 255, 0.1);
      }
      .pr-seg-btn.active-danger {
        background: rgba(239, 68, 68, 0.16);
        color: #fca5a5;
        border-color: rgba(239, 68, 68, 0.34);
      }
      .pr-filters {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 12px;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.07);
      }
      .pr-field-label {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 11px;
        font-weight: 600;
        color: #a1a1aa;
        margin-bottom: 5px;
      }
      .pr-field-hint {
        font-weight: 400;
        color: #646770;
      }
      .pr-input {
        width: 100%;
        background: rgba(0, 0, 0, 0.42);
        color: #f4f4f5;
        border: 1px solid rgba(255, 255, 255, 0.09);
        border-radius: 9px;
        padding: 8px 11px;
        font-size: 12px;
        font-family: inherit;
        outline: none;
        transition: border-color 0.15s, background 0.15s;
      }
      .pr-input::placeholder { color: #52555e; }
      .pr-input:focus {
        border-color: rgba(255, 255, 255, 0.28);
        background: rgba(0, 0, 0, 0.58);
      }
      .pr-tabs-row {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .pr-tab {
        flex: 1;
        height: 34px;
        padding: 0 10px;
        border-radius: 10px;
        border: 1px solid rgba(255, 255, 255, 0.07);
        background: rgba(255, 255, 255, 0.03);
        color: #8b8d94;
        font-size: 12px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        cursor: pointer;
        transition: all 0.15s;
      }
      .pr-tab:hover {
        background: rgba(255, 255, 255, 0.07);
        color: #e4e4e7;
      }
      .pr-tab.active {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.14);
        color: #ffffff;
      }
      .pr-badge {
        min-width: 20px;
        height: 18px;
        padding: 0 6px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.08);
        color: #a1a1aa;
        font-variant-numeric: tabular-nums;
      }
      .pr-tab.active .pr-badge {
        background: #f4f4f5;
        color: #0b0c0e;
      }
      #prune-list {
        background: rgba(0, 0, 0, 0.38);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 12px;
        padding: 6px;
        height: 188px;
        overflow-y: auto;
        user-select: text;
      }
      #prune-list::-webkit-scrollbar { width: 6px; }
      #prune-list::-webkit-scrollbar-track { background: transparent; }
      #prune-list::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.14); border-radius: 999px; }
      .pr-empty {
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #5a5d66;
        font-size: 12px;
        text-align: center;
        padding: 0 20px;
      }
      .pr-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 7px 9px;
        border-radius: 8px;
        transition: background 0.12s;
      }
      .pr-row:hover { background: rgba(255, 255, 255, 0.04); }
      .pr-row-left {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      .pr-date {
        font-size: 11px;
        color: #71747e;
        font-variant-numeric: tabular-nums;
        flex-shrink: 0;
      }
      .pr-link {
        color: #e4e4e7;
        text-decoration: none;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 11.5px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pr-link:hover { color: #ffffff; text-decoration: underline; }
      .pr-tag {
        font-size: 10.5px;
        font-weight: 600;
        padding: 2px 8px;
        border-radius: 999px;
        flex-shrink: 0;
        white-space: nowrap;
      }
      .pr-tag-ready {
        background: rgba(250, 204, 21, 0.12);
        color: #fde047;
        border: 1px solid rgba(250, 204, 21, 0.22);
      }
      .pr-tag-deleted {
        background: rgba(239, 68, 68, 0.14);
        color: #fca5a5;
        border: 1px solid rgba(239, 68, 68, 0.26);
      }
      .pr-tag-protected {
        background: rgba(255, 255, 255, 0.06);
        color: #a1a1aa;
        border: 1px solid rgba(255, 255, 255, 0.09);
        max-width: 175px;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .pr-log-row {
        display: grid;
        grid-template-columns: 54px 8px 1fr;
        align-items: baseline;
        gap: 8px;
        padding: 6px 8px;
        border-radius: 7px;
        font-size: 11.5px;
        line-height: 1.45;
      }
      .pr-log-row:hover { background: rgba(255, 255, 255, 0.03); }
      .pr-log-time {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 10.5px;
        color: #5e616b;
        font-variant-numeric: tabular-nums;
      }
      .pr-log-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        display: inline-block;
        transform: translateY(-1px);
      }
      .pr-log-msg {
        color: #d4d4d8;
        word-break: break-word;
      }
      .pr-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 14px;
        background: rgba(255, 255, 255, 0.025);
        border-top: 1px solid rgba(255, 255, 255, 0.07);
      }
      .pr-status-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      #prune-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #52555e;
        flex-shrink: 0;
        transition: background 0.2s;
      }
      #prune-status {
        font-size: 11.5px;
        color: #a1a1aa;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .pr-footer-actions {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }
      .pr-mini-btn {
        height: 26px;
        padding: 0 9px;
        border-radius: 7px;
        border: 1px solid rgba(255, 255, 255, 0.08);
        background: rgba(255, 255, 255, 0.04);
        color: #a1a1aa;
        font-size: 11px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        cursor: pointer;
        transition: all 0.15s;
      }
      .pr-mini-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        color: #ffffff;
      }
    `;
    document.head.appendChild(style);

    const root = document.createElement("div");
    root.id = "prune-root";
    root.innerHTML = `
      <div id="prune-header">
        <div class="pr-brand">
          <div class="pr-logo-badge">${ICONS.logo}</div>
          <span class="pr-title">Prune</span>
          <span class="pr-mapped-pill" id="prune-mapped-pill">0 mapeados</span>
        </div>
        <button id="prune-min" class="pr-icon-btn" title="Minimizar">${ICONS.minus}</button>
      </div>

      <div id="prune-body">
        <div class="pr-hero">
          <p class="pr-subtitle">Mapeie a grade do perfil, abra o primeiro post e filtre automaticamente privados sem engajamento.</p>
          <div class="pr-actions">
            <button id="prune-start" class="pr-btn pr-btn-primary">${ICONS.play}<span>Iniciar</span></button>
            <button id="prune-stop" class="pr-btn pr-btn-stop">${ICONS.stop}<span>Parar</span></button>
            <button id="prune-scan" class="pr-btn">${ICONS.scan}<span>Escanear grade</span></button>
            <button id="prune-toggle-filters" class="pr-btn pr-btn-icon-only" title="Mostrar ou ocultar filtros">${ICONS.sliders}</button>
          </div>
        </div>

        <div class="pr-segmented">
          <button id="prune-mode-dry" class="pr-seg-btn active">Simulação</button>
          <button id="prune-mode-real" class="pr-seg-btn">Exclusão real</button>
        </div>

        <div id="prune-filters" class="pr-filters">
          <div>
            <div class="pr-field-label">
              <span>IDs ou links protegidos</span>
              <span class="pr-field-hint">opcional</span>
            </div>
            <textarea id="prune-ids" class="pr-input" rows="2" style="resize:vertical; font-family:ui-monospace, SFMono-Regular, Menlo, monospace;" placeholder="Cole IDs ou URLs separados por vírgula ou quebra de linha"></textarea>
          </div>
          <div>
            <div class="pr-field-label">
              <span>Datas protegidas</span>
              <span class="pr-field-hint">AAAA, AAAA-MM ou AAAA-MM-DD</span>
            </div>
            <input id="prune-dates" class="pr-input" type="text" value="" placeholder="ex: 2024, 2025-08, 2026-11-22">
          </div>
        </div>

        <div class="pr-tabs-row">
          <button id="prune-tab-del" class="pr-tab active">
            <span>Apagáveis</span>
            <span class="pr-badge" id="prune-cnt-del">0</span>
          </button>
          <button id="prune-tab-prot" class="pr-tab">
            <span>Protegidos</span>
            <span class="pr-badge" id="prune-cnt-prot">0</span>
          </button>
          <button id="prune-tab-logs" class="pr-tab">
            <span>Logs</span>
            <span class="pr-badge" id="prune-cnt-logs">0</span>
          </button>
        </div>

        <div id="prune-list">
          <div class="pr-empty">Nenhum post analisado ainda.</div>
        </div>
      </div>

      <div class="pr-footer" id="prune-footer">
        <div class="pr-status-wrap">
          <span id="prune-dot"></span>
          <span id="prune-status">Pronto para escanear</span>
        </div>
        <div class="pr-footer-actions">
          <button id="prune-copy" class="pr-mini-btn" title="Copiar relatório">${ICONS.copy}<span>Copiar</span></button>
          <button id="prune-clear" class="pr-mini-btn" title="Zerar mapa, lista e logs">${ICONS.reset}</button>
        </div>
      </div>
    `;

    document.body.appendChild(root);

    // Arrastar janela
    const header = document.getElementById("prune-header");
    let isDragging = false, offsetX = 0, offsetY = 0;

    header.addEventListener("mousedown", (e) => {
      if (e.target.closest("#prune-min")) return;
      isDragging = true;
      const rect = root.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      root.style.right = "auto";
      root.style.bottom = "auto";
      root.style.left = `${rect.left}px`;
      root.style.top = `${rect.top}px`;
    });
    window.addEventListener("mousemove", (e) => {
      if (!isDragging) return;
      root.style.left = `${Math.max(0, Math.min(window.innerWidth - root.offsetWidth, e.clientX - offsetX))}px`;
      root.style.top = `${Math.max(0, Math.min(window.innerHeight - 52, e.clientY - offsetY))}px`;
    });
    window.addEventListener("mouseup", () => { isDragging = false; });

    const bodyEl = document.getElementById("prune-body");
    const footerEl = document.getElementById("prune-footer");
    const minBtn = document.getElementById("prune-min");
    const filtersEl = document.getElementById("prune-filters");
    const toggleFiltersBtn = document.getElementById("prune-toggle-filters");
    const mappedPill = document.getElementById("prune-mapped-pill");
    const listEl = document.getElementById("prune-list");
    const statusEl = document.getElementById("prune-status");
    const dotEl = document.getElementById("prune-dot");
    const startBtn = document.getElementById("prune-start");
    const stopBtn = document.getElementById("prune-stop");
    const scanBtn = document.getElementById("prune-scan");
    const modeDryBtn = document.getElementById("prune-mode-dry");
    const modeRealBtn = document.getElementById("prune-mode-real");
    const tabDel = document.getElementById("prune-tab-del");
    const tabProt = document.getElementById("prune-tab-prot");
    const tabLogs = document.getElementById("prune-tab-logs");
    const cntDel = document.getElementById("prune-cnt-del");
    const cntProt = document.getElementById("prune-cnt-prot");
    const cntLogs = document.getElementById("prune-cnt-logs");

    const LEVEL_COLORS = {
      info: "#a1a1aa",
      ok: "#4ade80",
      warn: "#fbbf24",
      danger: "#f87171",
    };

    const setStatus = (text, level = "info") => {
      statusEl.textContent = text;
      statusEl.title = text;
      dotEl.style.background = LEVEL_COLORS[level] || "#52555e";
    };

    const addLog = (message, level = "info") => {
      const time = new Date().toLocaleTimeString("pt-BR", { hour12: false });
      logs.unshift({ time, message, level });
      if (logs.length > 300) logs.pop();
      cntLogs.textContent = logs.length;
      if (activeTab === "logs") renderList();
    };

    const setBusyUI = (busy) => {
      stopBtn.style.display = busy ? "inline-flex" : "none";
      startBtn.style.display = busy ? "none" : "inline-flex";
      scanBtn.disabled = busy;
      scanBtn.style.opacity = busy ? "0.45" : "1";
    };

    const updateMappedCount = (n) => {
      mappedPill.textContent = `${n} mapeados`;
    };

    const renderList = () => {
      cntDel.textContent = report.deletable.length;
      cntProt.textContent = report.protected.length;
      cntLogs.textContent = logs.length;

      if (activeTab === "logs") {
        if (logs.length === 0) {
          listEl.innerHTML = `<div class="pr-empty">Nenhuma atividade registrada ainda.</div>`;
          return;
        }
        listEl.innerHTML = logs
          .map(
            (l) => `
              <div class="pr-log-row">
                <span class="pr-log-time">${l.time}</span>
                <span class="pr-log-dot" style="background:${LEVEL_COLORS[l.level] || "#a1a1aa"};"></span>
                <span class="pr-log-msg">${escapeHtml(l.message)}</span>
              </div>
            `
          )
          .join("");
        return;
      }

      const items = activeTab === "deletable" ? report.deletable : report.protected;
      if (items.length === 0) {
        listEl.innerHTML = `<div class="pr-empty">${activeTab === "deletable" ? "Nenhum post apagável listado." : "Nenhum post protegido listado."}</div>`;
        return;
      }

      listEl.innerHTML = items
        .map((item) => {
          const badge =
            activeTab === "deletable"
              ? `<span class="pr-tag ${item.deleted ? "pr-tag-deleted" : "pr-tag-ready"}">${item.deleted ? "Apagado" : "Apagável"}</span>`
              : `<span class="pr-tag pr-tag-protected" title="${escapeHtml(item.reasons.join(", "))}">${escapeHtml(item.reasons.join(", "))}</span>`;

          return `
            <div class="pr-row">
              <div class="pr-row-left">
                <span class="pr-date">${item.date}</span>
                <a class="pr-link" href="${item.url}" target="_blank" rel="noopener">.../${item.id.slice(-7)}</a>
              </div>
              ${badge}
            </div>
          `;
        })
        .join("");
    };

    const switchTab = (tab) => {
      activeTab = tab;
      tabDel.classList.toggle("active", tab === "deletable");
      tabProt.classList.toggle("active", tab === "protected");
      tabLogs.classList.toggle("active", tab === "logs");
      renderList();
    };

    tabDel.onclick = () => switchTab("deletable");
    tabProt.onclick = () => switchTab("protected");
    tabLogs.onclick = () => switchTab("logs");

    modeDryBtn.onclick = () => {
      dryRun = true;
      modeDryBtn.classList.add("active");
      modeRealBtn.classList.remove("active-danger");
      setStatus("Modo simulação ativo (nada será excluído)", "info");
      addLog("Alternado para modo simulação", "info");
    };

    modeRealBtn.onclick = () => {
      dryRun = false;
      modeDryBtn.classList.remove("active");
      modeRealBtn.classList.add("active-danger");
      setStatus("Modo exclusão real armado", "danger");
      addLog("Modo exclusão real ativado", "warn");
    };

    toggleFiltersBtn.onclick = () => {
      const hidden = filtersEl.style.display === "none";
      filtersEl.style.display = hidden ? "flex" : "none";
      toggleFiltersBtn.style.background = hidden ? "rgba(255, 255, 255, 0.12)" : "";
    };

    minBtn.onclick = () => {
      const isMin = root.classList.toggle("minimized");
      bodyEl.style.display = isMin ? "none" : "flex";
      footerEl.style.display = isMin ? "none" : "flex";
      minBtn.innerHTML = isMin ? ICONS.plus : ICONS.minus;
      minBtn.title = isMin ? "Expandir" : "Minimizar";
    };

    document.getElementById("prune-clear").onclick = () => {
      if (running || scanning) return;
      clearGridMap();
      report = { deletable: [], protected: [] };
      logs = [];
      seen.clear();
      updateMappedCount(0);
      renderList();
      setStatus("Cache, listas e logs limpos", "info");
    };

    document.getElementById("prune-copy").onclick = async () => {
      const lines = [
        `=== RELATÓRIO PRUNE ===`,
        `Apagáveis: ${report.deletable.length}`,
        `Protegidos: ${report.protected.length}`,
        ``,
        `--- APAGÁVEIS (${report.deletable.length}) ---`,
        ...report.deletable.map((i) => `[${i.date}] ${i.url}${i.deleted ? " (APAGADO)" : ""}`),
        ``,
        `--- PROTEGIDOS (${report.protected.length}) ---`,
        ...report.protected.map((i) => `[${i.date}] ${i.url} (${i.reasons.join(", ")})`),
      ];
      try {
        await navigator.clipboard.writeText(lines.join("\n"));
        setStatus("Relatório copiado para a área de transferência", "ok");
        addLog(`Relatório copiado (${report.deletable.length} apagáveis, ${report.protected.length} protegidos)`, "ok");
      } catch {
        setStatus("Falha ao copiar relatório", "danger");
        addLog("Permissão de área de transferência negada", "danger");
      }
    };

    const initialMap = getGridMap();
    const initialCount = Object.keys(initialMap).length;
    if (initialCount > 0) saveGridMap(initialMap);
    updateMappedCount(initialCount);
    if (initialCount > 0) {
      setStatus(`${initialCount} posts carregados do cache`, "ok");
      addLog(`Cache restaurado com ${initialCount} posts mapeados`, "info");
    }

    setInterval(() => {
      if (running || scanning) return;
      const res = harvestVisibleGrid();
      if (res) updateMappedCount(res.total);
    }, 1000);

    scanBtn.onclick = async () => {
      if (scanning || running) return;
      const firstCheck = harvestVisibleGrid();
      if (!firstCheck) {
        setStatus("Abra a página do perfil antes de escanear", "danger");
        addLog("Nenhum post encontrado na tela atual", "danger");
        return;
      }

      scanning = true;
      setBusyUI(true);
      const scroller = getScrollContainer();
      let idleRounds = 0;

      setStatus("Escaneando grade automaticamente...", "warn");
      addLog("Iniciando varredura da grade do perfil", "info");

      while (scanning) {
        const res = harvestVisibleGrid();
        if (res) {
          updateMappedCount(res.total);
          if (res.added > 0) idleRounds = 0;
          else idleRounds++;
          setStatus(`Escaneando: ${res.total} posts (${res.priv} privados)`, "warn");
        }

        if (idleRounds >= 12) break;

        if (idleRounds > 0 && idleRounds % 2 === 0) {
          scroller.scrollTop = Math.max(0, scroller.scrollTop - 500);
          await sleep(400);
        }
        scroller.scrollTop = scroller.scrollHeight;
        window.scrollTo(0, document.documentElement.scrollHeight);
        await sleep(1500);
      }

      const finalRes = harvestVisibleGrid();
      scanning = false;
      setBusyUI(false);

      if (finalRes) {
        updateMappedCount(finalRes.total);
        setStatus(`Grade concluída: ${finalRes.total} posts (${finalRes.priv} privados)`, "ok");
        addLog(`Varredura finalizada: ${finalRes.total} mapeados (${finalRes.priv} privados)`, "ok");
      }
    };

    function inspectCurrentPost() {
      const url = window.location.href.split("?")[0];
      const id = extractId(url);
      const map = getGridMap();
      const gridInfo = id ? map[id] : null;

      const likeEl =
        document.querySelector('[data-e2e="browse-like-count"]') ||
        document.querySelector('[data-e2e="like-count"]');
      const likesText = likeEl ? likeEl.textContent.trim() : "N/A";
      const likesNum = parseNumber(likesText);
      const dateText = getDateFromId(id);

      const protectedIds = parseProtectedIds(document.getElementById("prune-ids").value);
      const protectedDates = document
        .getElementById("prune-dates")
        .value.split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const reasons = [];
      if (!id) reasons.push("sem ID");
      if (id && protectedIds.has(id)) reasons.push("ID protegido");
      if (!gridInfo) reasons.push("não mapeado");
      else if (!gridInfo.isPrivate) reasons.push("público");

      const viewsNum = gridInfo ? gridInfo.viewsNum : -1;
      const viewsText = gridInfo ? gridInfo.viewsText : "N/A";

      if (viewsNum > 0) reasons.push(`views: ${viewsText}`);
      if (likesNum > 0) reasons.push(`likes: ${likesText}`);
      if (likesText === "N/A") reasons.push("likes N/A");
      if (dateText === "N/A") reasons.push("data N/A");
      else if (protectedDates.some((d) => dateText.startsWith(d))) reasons.push(`data: ${dateText}`);

      return { id, url, viewsText, likesText, dateText, canDelete: reasons.length === 0, reasons };
    }

    stopBtn.onclick = () => {
      running = false;
      scanning = false;
      setBusyUI(false);
      setStatus("Processo pausado pelo usuário", "warn");
      addLog("Execução interrompida manualmente", "warn");
    };

    startBtn.onclick = async () => {
      if (running || scanning) return;
      running = true;
      setBusyUI(true);

      setStatus(dryRun ? "Analisando posts em simulação..." : "Excluindo posts sem proteção...", dryRun ? "ok" : "danger");
      addLog(dryRun ? "Loop iniciado em modo simulação" : "Loop iniciado em modo exclusão real", dryRun ? "info" : "warn");

      while (running) {
        const info = inspectCurrentPost();

        if (!info.id) {
          setStatus("Abra um post no player antes de iniciar", "danger");
          addLog("Nenhum post aberto no player", "danger");
          break;
        }

        if (!seen.has(info.id)) {
          seen.add(info.id);

          if (!info.canDelete) {
            report.protected.push({ id: info.id, url: info.url, date: info.dateText, reasons: info.reasons });
            renderList();
            addLog(`Protegido ${info.id.slice(-7)} (${info.reasons.join(", ")})`, "info");
          } else if (dryRun) {
            report.deletable.push({ id: info.id, url: info.url, date: info.dateText, deleted: false });
            renderList();
            addLog(`Marcado como apagável: ${info.id.slice(-7)} (${info.dateText})`, "warn");
          } else {
            const delOpt = await openAndClickDelete();
            if (!delOpt) {
              setStatus('Opção "Excluir" não encontrada no menu', "danger");
              addLog(`Falha ao abrir menu de exclusão no post ${info.id.slice(-7)}`, "danger");
              break;
            }

            let confirmBtn = null;
            for (let i = 0; i < 12; i++) {
              await sleep(250);
              confirmBtn =
                document.querySelector('[data-e2e="video-modal-delete"]') ||
                Array.from(document.querySelectorAll('button, [role="button"]')).find(
                  (b) =>
                    isVisible(b) &&
                    !b.closest("#prune-root") &&
                    b !== delOpt &&
                    !b.contains(delOpt) &&
                    !delOpt.contains(b) &&
                    /^(Excluir|Apagar|Eliminar|Delete)$/i.test(b.textContent?.trim() || "")
                );
              if (confirmBtn) break;
            }

            if (!confirmBtn) {
              setStatus("Botão de confirmação não encontrado", "danger");
              addLog(`Modal de confirmação não apareceu no post ${info.id.slice(-7)}`, "danger");
              break;
            }

            realClick(confirmBtn);
            report.deletable.push({ id: info.id, url: info.url, date: info.dateText, deleted: true });
            renderList();
            addLog(`Excluído ${info.id.slice(-7)} (${info.dateText})`, "danger");

            let changed = false;
            for (let t = 0; t < 16; t++) {
              await sleep(300);
              const newId = extractId(window.location.href);
              if (newId && newId !== info.id) {
                changed = true;
                break;
              }
            }
            if (!changed) {
              const moved = await goToNextPost(info.id);
              if (!moved) {
                setStatus(`Concluído: ${report.deletable.length} apagados, ${report.protected.length} protegidos`, "ok");
                addLog(`Loop finalizado (${report.deletable.length} apagados, ${report.protected.length} protegidos)`, "ok");
                break;
              }
            }
            continue;
          }
        }

        const moved = await goToNextPost(info.id);
        if (!moved) {
          setStatus(`Concluído: ${report.deletable.length} apagáveis, ${report.protected.length} protegidos`, "ok");
          addLog(`Loop finalizado (${report.deletable.length} apagáveis, ${report.protected.length} protegidos)`, "ok");
          break;
        }
        await sleep(800);
      }

      running = false;
      setBusyUI(false);
    };
  }

  const observer = new MutationObserver(() => {
    if (!document.getElementById("prune-root")) createUI();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  createUI();
})();
