const WORDS_URL = './src/words_n4.json';
const STORAGE_KEY = 'jpWallpaperTemplates_v1';

/** @typedef {{ kanji: string, kana: string, meaning: string }} Word */
/** @typedef {{
 *  id: string,
 *  name: string,
 *  printStyle: 'grid' | 'inlineRuby',
 *  width: number,
 *  height: number,
 *  margin: number,
 *  columnGap: number,
 *  rowHeight: number,
 *  cellPadding: number,
 *  fontFamily: string,
 *  kanjiSize: number,
 *  kanaSize: number,
 *  meaningSize: number,
 *  backgroundColor: string,
 *  textColor: string,
 *  gridColor: string,
 *  showGrid: boolean,
 *  columnPercents: [number, number, number]
 * }} Template */

function $(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element: ${id}`);
  return el;
}

function clampInt(value, min, max) {
  const n = Number.parseInt(String(value), 10);
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function makeId() {
  return `tpl_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
}

/** @param {any} v @returns {'grid' | 'inlineRuby'} */
function normalizePrintStyle(v) {
  return v === 'inlineRuby' ? 'inlineRuby' : 'grid';
}

/** @param {any} t @returns {Template | null} */
function normalizeTemplate(t) {
  if (!t || typeof t !== 'object') return null;
  if (!t.id || !t.name) return null;

  // Keep existing stored fields, but ensure new/required fields exist.
  return {
    ...t,
    printStyle: normalizePrintStyle(t.printStyle),
    columnPercents: Array.isArray(t.columnPercents) && t.columnPercents.length === 3
      ? /** @type {[number, number, number]} */ (t.columnPercents)
      : [0.28, 0.28, 0.44],
    showGrid: Boolean(t.showGrid),
  };
}

/** @returns {Template[]} */
function defaultTemplates() {
  return [
   
    {
      id: 'default_samsung_s20_ultra_dark_1440x3200',
      name: 'Samsung S20 Ultra Dark (1440×3200)',
      printStyle: 'grid',
      width: 1440,
      height: 3200,
      margin: 96,
      columnGap: 36,
      rowHeight: 220,
      cellPadding: 18,
      fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, "Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif',
      kanjiSize: 104,
      kanaSize: 68,
      meaningSize: 56,
      backgroundColor: '#0b0c10',
      textColor: '#e8eaf2',
      gridColor: '#23283a',
      showGrid: true,
      columnPercents: [0.28, 0.28, 0.44],
    },
     {
      id: 'default_phone_dark_1080x2400',
      name: 'Phone Dark (1080×2400)',
      printStyle: 'grid',
      width: 1080,
      height: 2400,
      margin: 60,
      columnGap: 24,
      rowHeight: 78,
      cellPadding: 10,
      fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, "Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif',
      kanjiSize: 38,
      kanaSize: 26,
      meaningSize: 22,
      backgroundColor: '#0b0c10',
      textColor: '#e8eaf2',
      gridColor: '#23283a',
      showGrid: true,
      columnPercents: [0.28, 0.28, 0.44],
    },
    {
      id: 'default_phone_light_1170x2532',
      name: 'Phone Light (1170×2532)',
      printStyle: 'grid',
      width: 1170,
      height: 2532,
      margin: 64,
      columnGap: 24,
      rowHeight: 82,
      cellPadding: 10,
      fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, "Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif',
      kanjiSize: 40,
      kanaSize: 28,
      meaningSize: 22,
      backgroundColor: '#f7f7fb',
      textColor: '#111827',
      gridColor: '#cfd5e6',
      showGrid: true,
      columnPercents: [0.28, 0.28, 0.44],
    },
  ];
}

/** @returns {{ defaults: Template[], customs: Template[] }} */
function loadTemplates() {
  const defaults = defaultTemplates();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { defaults, customs: [] };
    const parsed = JSON.parse(raw);
    const customs = Array.isArray(parsed) ? parsed : [];
    return {
      defaults,
      customs: customs
        .map((t) => normalizeTemplate(t))
        .filter((t) => t !== null),
    };
  } catch {
    return { defaults, customs: [] };
  }
}

/** @param {Template[]} customs */
function saveCustomTemplates(customs) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(customs));
}

/** @param {Template} tpl */
function cloneTemplateForCustom(tpl) {
  return {
    ...tpl,
    id: makeId(),
    name: `${tpl.name} (Custom)`,
  };
}

/** @param {CanvasRenderingContext2D} ctx */
function setFont(ctx, size, family) {
  ctx.font = `${size}px ${family}`;
  ctx.textBaseline = 'middle';
}

/**
 * Basic wrap with max lines.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @param {number} maxLines
 */
function wrapText(ctx, text, maxWidth, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];

  /** @type {string[]} */
  const lines = [];
  let current = '';

  for (const w of words) {
    const trial = current ? `${current} ${w}` : w;
    if (ctx.measureText(trial).width <= maxWidth) {
      current = trial;
      continue;
    }
    if (current) lines.push(current);
    current = w;
    if (lines.length >= maxLines - 1) break;
  }
  if (lines.length < maxLines && current) lines.push(current);

  if (lines.length > maxLines) return lines.slice(0, maxLines);
  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    // Add ellipsis if there are remaining words.
    const used = lines.join(' ');
    const full = words.join(' ');
    if (used.length < full.length) {
      let clipped = last;
      while (clipped.length > 0 && ctx.measureText(`${clipped}…`).width > maxWidth) {
        clipped = clipped.slice(0, -1);
      }
      lines[maxLines - 1] = `${clipped}…`;
    }
  }

  return lines;
}

/**
 * Inline "furigana above word" renderer.
 * Layout: words flow left-to-right and wrap; no grid; meaning is omitted.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {Template} tpl
 * @param {Word[]} pageWords
 * @param {number} pageIndexZeroBased
 */
function renderPageInlineRuby(canvas, tpl, pageWords, pageIndexZeroBased) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not available');

  canvas.width = tpl.width;
  canvas.height = tpl.height;

  ctx.fillStyle = tpl.backgroundColor;
  ctx.fillRect(0, 0, tpl.width, tpl.height);

  const margin = tpl.margin;
  const innerX = margin;
  const innerY = margin;
  const innerW = tpl.width - margin * 2;
  const innerH = tpl.height - margin * 2;

  const gap = Math.max(6, tpl.columnGap);
  const mainSize = tpl.kanjiSize;
  const rubySize = Math.max(8, Math.round(tpl.kanaSize * 0.7));
  const minLineH = Math.round(mainSize * 1.35 + rubySize * 1.2);
  const lineH = Math.max(12, tpl.rowHeight, minLineH);

  ctx.fillStyle = tpl.textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  let x = innerX;
  let y = innerY;

  for (const w of pageWords) {
    const base = String(w.kanji || w.kana || '').trim();
    if (!base) continue;
    const ruby = w.kanji && w.kana && w.kanji !== w.kana ? String(w.kana) : '';

    setFont(ctx, mainSize, tpl.fontFamily);
    const mainW = ctx.measureText(base).width;

    let rubyW = 0;
    if (ruby) {
      setFont(ctx, rubySize, tpl.fontFamily);
      rubyW = ctx.measureText(ruby).width;
    }

    const boxW = Math.ceil(Math.max(mainW, rubyW));
    const nextX = x + boxW;

    if (nextX > innerX + innerW) {
      x = innerX;
      y += lineH;
      if (y + lineH > innerY + innerH) break;
    }

    const centerX = x + boxW / 2;

    if (ruby) {
      const rubyGap = Math.max(4, Math.round(rubySize * 0.35));
      const mainBaseline = y + lineH * 0.84;
      const rubyBaseline = mainBaseline - mainSize - rubyGap;

      setFont(ctx, rubySize, tpl.fontFamily);
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ruby, centerX, rubyBaseline);

      setFont(ctx, mainSize, tpl.fontFamily);
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(base, centerX, mainBaseline);
    } else {
      const mainBaseline = y + lineH * 0.80;
      setFont(ctx, mainSize, tpl.fontFamily);
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(base, centerX, mainBaseline);
    }

    x += boxW + gap;
  }

  // Page marker
  ctx.fillStyle = tpl.textColor;
  setFont(ctx, Math.max(14, Math.round(tpl.kanaSize * 0.8)), tpl.fontFamily);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 0.6;
  ctx.fillText(`Page ${pageIndexZeroBased + 1}`, innerX, tpl.height - margin / 2);
  ctx.globalAlpha = 1;
}

/**
 * Existing grid renderer (Kanji / Kana / Meaning).
 * @param {HTMLCanvasElement} canvas
 * @param {Template} tpl
 * @param {Word[]} pageWords
 * @param {number} pageIndexZeroBased
 */
function renderPageGrid(canvas, tpl, pageWords, pageIndexZeroBased) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not available');

  canvas.width = tpl.width;
  canvas.height = tpl.height;

  ctx.fillStyle = tpl.backgroundColor;
  ctx.fillRect(0, 0, tpl.width, tpl.height);

  const margin = tpl.margin;
  const innerX = margin;
  const innerY = margin;
  const innerW = tpl.width - margin * 2;
  const innerH = tpl.height - margin * 2;

  const [p1, p2, p3] = tpl.columnPercents;
  const gap = tpl.columnGap;
  const col1W = Math.floor(innerW * p1) - Math.floor(gap * 2 / 3);
  const col2W = Math.floor(innerW * p2) - Math.floor(gap * 2 / 3);
  const col3W = innerW - col1W - col2W - gap * 2;

  const col1X = innerX;
  const col2X = innerX + col1W + gap;
  const col3X = innerX + col1W + gap + col2W + gap;

  ctx.fillStyle = tpl.textColor;

  const rowH = tpl.rowHeight;
  const cellPad = tpl.cellPadding;

  const maxRows = Math.floor(innerH / rowH);
  const rowsToDraw = Math.min(maxRows, pageWords.length);

  const meaningLineH = Math.round(tpl.meaningSize * 1.25);

  for (let i = 0; i < rowsToDraw; i++) {
    const w = pageWords[i];
    const yTop = innerY + i * rowH;
    const yMid = yTop + rowH / 2;

    // Kanji
    setFont(ctx, tpl.kanjiSize, tpl.fontFamily);
    const kanji = w.kanji || '';
    ctx.textAlign = 'left';
    ctx.fillText(kanji, col1X + cellPad, yMid);

    // Kana
    setFont(ctx, tpl.kanaSize, tpl.fontFamily);
    const kana = w.kana || '';
    ctx.fillText(kana, col2X + cellPad, yMid);

    // Meaning (wrapped)
    setFont(ctx, tpl.meaningSize, tpl.fontFamily);
    const maxLines = Math.max(1, Math.floor((rowH - cellPad * 2) / meaningLineH));
    const meaningLines = wrapText(ctx, w.meaning || '', col3W - cellPad * 2, maxLines);
    const blockH = meaningLines.length * meaningLineH;
    let startY = yTop + (rowH - blockH) / 2 + meaningLineH / 2;
    for (let li = 0; li < meaningLines.length; li++) {
      ctx.fillText(meaningLines[li], col3X + cellPad, startY + li * meaningLineH);
    }

    if (tpl.showGrid) {
      ctx.strokeStyle = tpl.gridColor;
      ctx.lineWidth = 2;
      // Row line
      ctx.beginPath();
      ctx.moveTo(innerX, yTop);
      ctx.lineTo(innerX + innerW, yTop);
      ctx.stroke();
    }
  }

  if (tpl.showGrid) {
    ctx.strokeStyle = tpl.gridColor;
    ctx.lineWidth = 2;

    // Bottom line
    ctx.beginPath();
    ctx.moveTo(innerX, innerY + rowsToDraw * rowH);
    ctx.lineTo(innerX + innerW, innerY + rowsToDraw * rowH);
    ctx.stroke();

    // Vertical dividers
    ctx.beginPath();
    ctx.moveTo(col2X - gap / 2, innerY);
    ctx.lineTo(col2X - gap / 2, innerY + rowsToDraw * rowH);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(col3X - gap / 2, innerY);
    ctx.lineTo(col3X - gap / 2, innerY + rowsToDraw * rowH);
    ctx.stroke();

    // Outer border
    ctx.strokeRect(innerX, innerY, innerW, rowsToDraw * rowH);
  }

  // Light page marker
  ctx.fillStyle = tpl.textColor;
  setFont(ctx, Math.max(14, Math.round(tpl.meaningSize * 0.8)), tpl.fontFamily);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 0.6;
  ctx.fillText(`Page ${pageIndexZeroBased + 1}`, innerX, tpl.height - margin / 2);
  ctx.globalAlpha = 1;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {Template} tpl
 * @param {Word[]} pageWords
 * @param {number} pageIndexZeroBased
 */
function renderPage(canvas, tpl, pageWords, pageIndexZeroBased) {
  const style = normalizePrintStyle(tpl.printStyle);
  if (style === 'inlineRuby') {
    renderPageInlineRuby(canvas, tpl, pageWords, pageIndexZeroBased);
  } else {
    renderPageGrid(canvas, tpl, pageWords, pageIndexZeroBased);
  }
}

/** @param {string} dataUrl */
function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** @param {Word[]} words */
function paginate(words, wordsPerPage) {
  const pages = [];
  for (let i = 0; i < words.length; i += wordsPerPage) {
    pages.push(words.slice(i, i + wordsPerPage));
  }
  return pages;
}

function normalizeHexColor(v, fallback) {
  const s = String(v || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
}

/** @param {Template} tpl */
function maxRowsForTemplate(tpl) {
  const innerH = Math.max(0, tpl.height - tpl.margin * 2);
  const rowH = Math.max(1, tpl.rowHeight);
  return Math.max(1, Math.floor(innerH / rowH));
}

/** @returns {Template} */
function readTemplateForm(current) {
  const printStyle = normalizePrintStyle($('tplPrintStyle').value);
  const width = clampInt($('tplWidth').value, 320, 8000);
  const height = clampInt($('tplHeight').value, 320, 8000);
  const margin = clampInt($('tplMargin').value, 0, 2000);
  const columnGap = clampInt($('tplColumnGap').value, 0, 400);
  const rowHeight = clampInt($('tplRowHeight').value, 12, 400);
  const cellPadding = clampInt($('tplCellPad').value, 0, 200);

  const fontFamily = String($('tplFontFamily').value || '').trim() || current.fontFamily;

  const kanjiSize = clampInt($('tplKanjiSize').value, 8, 200);
  const kanaSize = clampInt($('tplKanaSize').value, 8, 200);
  const meaningSize = clampInt($('tplMeaningSize').value, 8, 200);

  const backgroundColor = normalizeHexColor($('tplBg').value, current.backgroundColor);
  const textColor = normalizeHexColor($('tplFg').value, current.textColor);
  const gridColor = normalizeHexColor($('tplGrid').value, current.gridColor);
  const showGrid = printStyle === 'inlineRuby' ? false : Boolean($('tplShowGrid').checked);

  return {
    ...current,
    printStyle,
    width,
    height,
    margin,
    columnGap,
    rowHeight,
    cellPadding,
    fontFamily,
    kanjiSize,
    kanaSize,
    meaningSize,
    backgroundColor,
    textColor,
    gridColor,
    showGrid,
  };
}

/** @param {Template} tpl */
function writeTemplateForm(tpl) {
  $('tplPrintStyle').value = normalizePrintStyle(tpl.printStyle);
  $('tplWidth').value = String(tpl.width);
  $('tplHeight').value = String(tpl.height);
  $('tplMargin').value = String(tpl.margin);
  $('tplColumnGap').value = String(tpl.columnGap);
  $('tplRowHeight').value = String(tpl.rowHeight);
  $('tplCellPad').value = String(tpl.cellPadding);
  $('tplFontFamily').value = tpl.fontFamily;
  $('tplKanjiSize').value = String(tpl.kanjiSize);
  $('tplKanaSize').value = String(tpl.kanaSize);
  $('tplMeaningSize').value = String(tpl.meaningSize);
  $('tplBg').value = tpl.backgroundColor;
  $('tplFg').value = tpl.textColor;
  $('tplGrid').value = tpl.gridColor;
  $('tplShowGrid').checked = Boolean(tpl.showGrid);
}

/** @param {Template} tpl */
function applyTemplateUiForStyle(tpl) {
  const style = normalizePrintStyle(tpl.printStyle);
  const isInline = style === 'inlineRuby';

  // Inline style never draws a grid, and doesn't use "meaning".
  $('tplShowGrid').disabled = isInline;
  $('tplGrid').disabled = isInline;
  $('tplMeaningSize').disabled = isInline;
  if (isInline) $('tplShowGrid').checked = false;
}

function setStatus(msg) {
  $('status').textContent = msg;
}

function parseSelectedPages(totalPages) {
  const mode = $('pageMode').value;
  if (mode === 'all') {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (mode === 'single') {
    const raw = String($('singlePage').value ?? '').trim();
    const p = raw === '' ? 1 : clampInt(raw, 1, totalPages);
    return [p];
  }
  const startRaw = String($('rangeStart').value ?? '').trim();
  const endRaw = String($('rangeEnd').value ?? '').trim();
  const start = startRaw === '' ? 1 : clampInt(startRaw, 1, totalPages);
  const end = endRaw === '' ? start : clampInt(endRaw, 1, totalPages);
  const s = Math.min(start, end);
  const e = Math.max(start, end);
  const pages = [];
  for (let p = s; p <= e; p++) pages.push(p);
  return pages;
}

async function loadWords() {
  const res = await fetch(WORDS_URL, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Failed to load words: ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error('Words JSON must be an array');
  return data;
}

function main() {
  /** @type {Word[]} */
  let words = [];

  /** @type {Template[]} */
  let defaults = [];
  /** @type {Template[]} */
  let customs = [];

  /** @type {Template | null} */
  let selectedTemplate = null;

  const canvas = /** @type {HTMLCanvasElement} */ ($('canvas'));

  function allTemplates() {
    return [...defaults, ...customs];
  }

  function isCustomId(id) {
    return customs.some((t) => t.id === id);
  }

  function refreshTemplateSelect(selectedId) {
    const sel = $('templateSelect');
    sel.innerHTML = '';

    const addGroup = (label, items) => {
      if (items.length === 0) return;
      const optGroup = document.createElement('optgroup');
      optGroup.label = label;
      for (const t of items) {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = t.name;
        optGroup.appendChild(opt);
      }
      sel.appendChild(optGroup);
    };

    addGroup('Defaults', defaults);
    addGroup('Custom', customs);

    const id = selectedId || (defaults[0]?.id ?? customs[0]?.id);
    if (id) sel.value = id;
  }

  function setSelectedTemplateById(id) {
    const tpl = allTemplates().find((t) => t.id === id) || null;
    selectedTemplate = tpl;
    if (!tpl) return;
    writeTemplateForm(tpl);
    applyTemplateUiForStyle(tpl);

    // Keep pagination consistent with the template's row capacity for grid style.
    // Inline style doesn't have a fixed "rows => words" capacity.
    if (normalizePrintStyle(tpl.printStyle) === 'grid') {
      const capacity = maxRowsForTemplate(tpl);
      $('wordsPerPage').value = String(capacity);
    }

    $('deleteTemplateBtn').disabled = !isCustomId(tpl.id);
    $('saveTemplateBtn').disabled = false;
  }

  function refreshPaginationLabels() {
    const wpp = clampInt($('wordsPerPage').value, 1, 200);
    const totalWords = words.length;
    const totalPages = Math.max(1, Math.ceil(totalWords / wpp));

    $('totalWords').textContent = String(totalWords);
    $('totalPages').textContent = String(totalPages);

    $('singlePage').max = String(totalPages);
    $('rangeStart').max = String(totalPages);
    $('rangeEnd').max = String(totalPages);

    // Don't force values while the user is actively editing (mobile keyboards
    // often need the field to become temporarily empty).
    const active = document.activeElement;

    const singleEl = $('singlePage');
    if (active !== singleEl) {
      const raw = String(singleEl.value ?? '').trim();
      if (raw !== '') singleEl.value = String(clampInt(raw, 1, totalPages));
    }

    const rangeStartEl = $('rangeStart');
    if (active !== rangeStartEl) {
      const raw = String(rangeStartEl.value ?? '').trim();
      if (raw !== '') rangeStartEl.value = String(clampInt(raw, 1, totalPages));
    }

    const rangeEndEl = $('rangeEnd');
    if (active !== rangeEndEl) {
      const raw = String(rangeEndEl.value ?? '').trim();
      if (raw !== '') rangeEndEl.value = String(clampInt(raw, 1, totalPages));
    }

    return { wpp, totalPages };
  }

  function applyModeVisibility() {
    const mode = $('pageMode').value;
    $('singleRow').style.display = mode === 'single' ? '' : 'none';
    $('rangeRow').style.display = mode === 'range' ? '' : 'none';
  }

  function currentPages() {
    const { wpp, totalPages } = refreshPaginationLabels();
    const pages = paginate(words, wpp);
    return { pages, totalPages, wpp };
  }

  function renderFirstSelectedPreview() {
    if (!selectedTemplate) return;
    const { pages, totalPages } = currentPages();
    const selection = parseSelectedPages(totalPages);
    const first = selection[0] || 1;
    const pageIndex = clampInt(first, 1, totalPages) - 1;
    renderPage(canvas, selectedTemplate, pages[pageIndex] || [], pageIndex);
  }

  async function init() {
    setStatus('Loading words…');
    words = await loadWords();

    const loaded = loadTemplates();
    defaults = loaded.defaults;
    customs = loaded.customs;

    refreshTemplateSelect(defaults[0]?.id);
    setSelectedTemplateById($('templateSelect').value);

    refreshPaginationLabels();
    applyModeVisibility();
    renderFirstSelectedPreview();

    setStatus('Ready. Adjust settings, preview, then download.');
  }

  // Events
  $('templateSelect').addEventListener('change', () => {
    setSelectedTemplateById($('templateSelect').value);
    renderFirstSelectedPreview();
  });

  for (const id of [
    'tplPrintStyle',
    'tplWidth',
    'tplHeight',
    'tplMargin',
    'tplColumnGap',
    'tplRowHeight',
    'tplCellPad',
    'tplFontFamily',
    'tplKanjiSize',
    'tplKanaSize',
    'tplMeaningSize',
    'tplBg',
    'tplFg',
    'tplGrid',
    'tplShowGrid',
  ]) {
    $(id).addEventListener('input', () => {
      if (!selectedTemplate) return;
      selectedTemplate = readTemplateForm(selectedTemplate);
      applyTemplateUiForStyle(selectedTemplate);
      renderFirstSelectedPreview();
    });
  }

  $('wordsPerPage').addEventListener('input', () => {
    refreshPaginationLabels();
    renderFirstSelectedPreview();
  });

  $('pageMode').addEventListener('change', () => {
    applyModeVisibility();
    renderFirstSelectedPreview();
  });

  for (const id of ['singlePage', 'rangeStart', 'rangeEnd']) {
    $(id).addEventListener('input', () => {
      refreshPaginationLabels();
      renderFirstSelectedPreview();
    });

    $(id).addEventListener('blur', () => {
      refreshPaginationLabels();
      renderFirstSelectedPreview();
    });
  }

  $('previewBtn').addEventListener('click', () => {
    renderFirstSelectedPreview();
    setStatus('Preview updated.');
  });

  $('downloadBtn').addEventListener('click', async () => {
    if (!selectedTemplate) return;

    const { pages, totalPages } = currentPages();
    const selection = parseSelectedPages(totalPages);

    setStatus(`Rendering ${selection.length} page(s)…`);

    // Render/download sequentially to avoid freezing the UI.
    for (let i = 0; i < selection.length; i++) {
      const pageNumber = selection[i];
      const pageIndex = pageNumber - 1;
      renderPage(canvas, selectedTemplate, pages[pageIndex] || [], pageIndex);

      // Let the browser paint between downloads.
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 30));

      const dataUrl = canvas.toDataURL('image/png');
      downloadDataUrl(dataUrl, `jp_n4_page_${pageNumber}.png`);
    }

    setStatus('Download triggered. If your browser blocks multiple downloads, allow it for this site.');
  });

  $('newTemplateBtn').addEventListener('click', () => {
    if (!selectedTemplate) return;
    const custom = cloneTemplateForCustom(readTemplateForm(selectedTemplate));
    custom.name = prompt('Template name?', custom.name) || custom.name;
    customs = [custom, ...customs];
    saveCustomTemplates(customs);

    refreshTemplateSelect(custom.id);
    setSelectedTemplateById(custom.id);
    renderFirstSelectedPreview();

    setStatus('Created a new custom template (saved to localStorage).');
  });

  $('saveTemplateBtn').addEventListener('click', () => {
    if (!selectedTemplate) return;

    const updated = readTemplateForm(selectedTemplate);
    if (isCustomId(updated.id)) {
      customs = customs.map((t) => (t.id === updated.id ? updated : t));
      saveCustomTemplates(customs);
      setStatus('Saved custom template.');
      renderFirstSelectedPreview();
      return;
    }

    // Saving a default creates a new custom.
    const custom = cloneTemplateForCustom(updated);
    custom.name = prompt('Save as new template name?', custom.name) || custom.name;
    customs = [custom, ...customs];
    saveCustomTemplates(customs);

    refreshTemplateSelect(custom.id);
    setSelectedTemplateById(custom.id);
    renderFirstSelectedPreview();

    setStatus('Saved as a new custom template (defaults are not modified).');
  });

  $('deleteTemplateBtn').addEventListener('click', () => {
    if (!selectedTemplate) return;
    if (!isCustomId(selectedTemplate.id)) return;

    const ok = confirm(`Delete template "${selectedTemplate.name}"?`);
    if (!ok) return;

    customs = customs.filter((t) => t.id !== selectedTemplate.id);
    saveCustomTemplates(customs);

    refreshTemplateSelect(defaults[0]?.id);
    setSelectedTemplateById($('templateSelect').value);
    renderFirstSelectedPreview();

    setStatus('Deleted custom template.');
  });

  init().catch((err) => {
    console.error(err);
    setStatus(String(err?.message || err));
  });
}

main();
