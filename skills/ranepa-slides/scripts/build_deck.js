#!/usr/bin/env node
// Сборка презентации РАНХиГС из плана в JSON.
//   node build_deck.js plan.json out.pptx
// Рядом с out.pptx пишется out.layout.json: все текстовые блоки с размерами и кеглем
// для проверки check_deck.py. Формат плана: references/plan-format.md.
"use strict";
const fs = require("fs");
const path = require("path");

let pptxgen;
try { pptxgen = require("pptxgenjs"); } catch (e) {
  console.error("Нет pptxgenjs: npm install -g pptxgenjs (или npm install pptxgenjs рядом с планом)");
  process.exit(2);
}

const ASSETS = path.join(__dirname, "..", "assets");
const LOGO = path.join(ASSETS, "logo_color.png");
const IMG_STUB = path.join(ASSETS, "img_placeholder.png");

// ---- Палитра и сетка (дюймы) ----
const RED = "921A1D", TXT = "231F20", GRAY = "8C8C8C", BG = "F4F4F4", PINK = "FAEDED", WHITE = "FFFFFF", LIGHT = "C9C9C9", BAR = "BFBFBF";
const M = 0.6, CW = 12.133, R = M + CW;
const TOP = 2.25, BOT = 6.76;
const BODY = 18, SMALL = 14;
const LOGO_W = 1.9, LOGO_H = LOGO_W / 3.227;
const FOOT = "Российская академия народного хозяйства и государственной службы при Президенте Российской Федерации".toUpperCase();
const TITLE_BOX = { x: M, y: 0.98, w: 9.8, h: 0.88, size: 26 };
const COVER_TITLE = { x: M, y: 1.4, w: 5.0, h: 3.2, size: 34 };
const COVER_SUB = { x: M, y: 4.85, w: 5.0, h: 1.4, size: 18 };
const COVER_AUTH = { x: 7.0, y: 3.9, w: 5.73, h: 2.85, size: 18 };

const plan = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const out = process.argv[3] || "presentation.pptx";
const layout = { deck: out, slides: [] };

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.theme = { headFontFace: "Arial", bodyFontFace: "Arial" };
pres.title = plan.title || "Презентация";
pres.author = (plan.authors || []).map((a) => a.name).join(", ");

pres.defineSlideMaster({
  title: "RANEPA_CONTENT",
  background: { color: WHITE },
  objects: [
    { rect: { x: M, y: 0.35, w: 0.46, h: 0.46, fill: { color: RED }, line: { color: RED, width: 0 } } },
    { image: { x: R - LOGO_W, y: 0.35, w: LOGO_W, h: LOGO_H, path: LOGO, altText: "Логотип РАНХиГС" } },
    { line: { x: M, y: 1.98, w: CW, h: 0, line: { color: "D9D9D9", width: 0.75 } } },
    { text: { text: FOOT, options: { x: M, y: 7.0, w: CW, h: 0.25, fontSize: 8, color: GRAY, charSpacing: 1.5, margin: 0, valign: "middle" } } },
    { placeholder: { options: { name: "section", type: "body", align: "left", x: 1.2, y: 0.35, w: 8.6, h: 0.46, fontSize: SMALL, color: GRAY, valign: "middle", margin: 0 }, text: "Название раздела" } },
    { placeholder: { options: { name: "title", type: "title", align: "left", x: TITLE_BOX.x, y: TITLE_BOX.y, w: TITLE_BOX.w, h: TITLE_BOX.h, fontSize: TITLE_BOX.size, bold: true, color: RED, valign: "bottom", margin: 0 }, text: "Заголовок-утверждение" } },
  ],
  slideNumber: { x: M, y: 0.35, w: 0.46, h: 0.46, color: WHITE, fontSize: 14, bold: true, align: "center", valign: "middle", margin: 0 },
});
pres.defineSlideMaster({
  title: "RANEPA_TITLE",
  background: { color: WHITE },
  objects: [
    { rect: { x: 0, y: 0, w: 6.2, h: 7.5, fill: { color: RED }, line: { color: RED, width: 0 } } },
    { image: { x: R - 2.6, y: 0.6, w: 2.6, h: 2.6 / 3.227, path: LOGO, altText: "Логотип РАНХиГС" } },
    { placeholder: { options: { name: "title", type: "title", align: "left", ...xywh(COVER_TITLE), fontSize: COVER_TITLE.size, bold: true, color: WHITE, valign: "bottom", margin: 0 }, text: "Название презентации" } },
    { placeholder: { options: { name: "subtitle", type: "body", align: "left", ...xywh(COVER_SUB), fontSize: COVER_SUB.size, color: WHITE, valign: "top", margin: 0 }, text: "Подзаголовок" } },
    { placeholder: { options: { name: "author", type: "body", align: "left", ...xywh(COVER_AUTH), fontSize: COVER_AUTH.size, color: TXT, valign: "bottom", margin: 0 }, text: "Автор" } },
  ],
});

function xywh(b) { return { x: b.x, y: b.y, w: b.w, h: b.h }; }

// ---- Учёт текстовых блоков для проверки ----
let cur = null;
// paras: [{runs:[{text,size,bold,italic}], after}]
function rec(name, box, paras, extra) {
  cur.boxes.push(Object.assign({ name, x: box.x, y: box.y, w: box.w, h: box.h, paras }, extra || {}));
}
const P = (text, size, o) => ({ runs: [{ text, size, bold: !!(o && o.bold), italic: !!(o && o.italic) }], after: (o && o.after) || 0 });
// Абзацы -> массив runs для pptxgenjs
function toRuns(paras, base) {
  const res = [];
  paras.forEach((p, i) => {
    p.runs.forEach((r, j) => {
      const last = j === p.runs.length - 1;
      const o = Object.assign({}, base || {}, { fontSize: r.size, bold: r.bold, italic: r.italic });
      if (r.color) o.color = r.color;
      if (last) { o.paraSpaceAfter = p.after; if (i < paras.length - 1) o.breakLine = true; }
      res.push({ text: r.text, options: o });
    });
  });
  return res;
}
function text(s, name, box, paras, o) {
  s.addText(toRuns(paras, { color: (o && o.color) || TXT }), Object.assign({ isTextBox: true, margin: 0, valign: "top", color: TXT, fontFace: "Arial", objectName: name }, xywh(box), o || {}));
  rec(name, box, paras);
}
const lead = (b, t, size, after) => ({ runs: [{ text: b ? b + " " : "", size, bold: true }, { text: t || "", size }].filter((r) => r.text), after });

function newSlide(sp) {
  const s = pres.addSlide({ masterName: "RANEPA_CONTENT" });
  s.addText(sp.section || "", { placeholder: "section" });
  s.addText(sp.title, { placeholder: "title" });
  cur = { n: layout.slides.length + 1, type: sp.type, title: sp.title, source: sp.source || "", conclusion: sp.conclusion || "", boxes: [] };
  rec("title", TITLE_BOX, [P(sp.title, TITLE_BOX.size, { bold: true })], { maxLines: 2 });
  notes(s, sp);
  layout.slides.push(cur);
  return s;
}
function notes(s, sp) {
  const parts = [];
  if (sp.reader) parts.push("ЧИТАЕТ: " + sp.reader);
  if (sp.notes) parts.push(sp.notes);
  if (parts.length) s.addNotes(parts.join("\n\n"));
}
function source(s, sp, y) {
  if (!sp.source) return;
  text(s, "source", { x: M, y, w: CW, h: 0.35 }, [P(sp.source.startsWith("Источник") ? sp.source : "Источник: " + sp.source, SMALL)], { color: GRAY });
}

// ---- Авторы ----
function authorParas(authors, city, year) {
  const paras = [];
  const key = (a) => [a.faculty || "", a.group || ""].join("|");
  const same = authors.length > 0 && authors.every((a) => key(a) === key(authors[0]));
  const line = (a) => [a.faculty, a.group ? "группа " + a.group : ""].filter(Boolean).join(", ");
  authors.forEach((a, i) => {
    paras.push({ runs: [{ text: a.name, size: 18, bold: true }], after: 4 });
    if (!same && line(a)) paras.push({ runs: [{ text: line(a), size: 18 }], after: i < authors.length - 1 ? 10 : 14 });
  });
  if (same && line(authors[0])) paras.push({ runs: [{ text: line(authors[0]), size: 18 }], after: 14 });
  if (city || year) paras.push({ runs: [{ text: [city, year].filter(Boolean).join(", "), size: 16, color: GRAY }], after: 0 });
  return paras;
}
function cover(titleText, subtitle, isFinal) {
  const s = pres.addSlide({ masterName: "RANEPA_TITLE" });
  s.addText(titleText, { placeholder: "title" });
  cur = { n: layout.slides.length + 1, type: isFinal ? "final" : "cover", title: titleText, boxes: [] };
  rec("title", COVER_TITLE, [P(titleText, COVER_TITLE.size, { bold: true })]);
  if (subtitle) { s.addText(subtitle, { placeholder: "subtitle" }); rec("subtitle", COVER_SUB, [P(subtitle, COVER_SUB.size)]); }
  const ap = authorParas(plan.authors || [], plan.city === undefined ? "Москва" : plan.city, plan.year || new Date().getFullYear());
  s.addText(toRuns(ap, { color: TXT }), { placeholder: "author" });
  rec("authors", COVER_AUTH, ap);
  layout.slides.push(cur);
  return s;
}

// ---- Размер картинки (PNG, JPEG) ----
function imgSize(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1], len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + len;
    }
  }
  return null;
}

// ---- Макеты ----
const L = {};

L.toc = (s, sp) => {
  const items = sp.items || [];
  const rh = Math.min(0.95, (BOT - 2.45) / Math.max(items.length, 1));
  items.forEach((t, i) => {
    const y = 2.45 + i * rh;
    text(s, `toc-num-${i + 1}`, { x: M, y, w: 0.6, h: rh - 0.1 }, [P(String(i + 1), 28, { bold: true })], { color: RED, valign: "middle" });
    text(s, `toc-item-${i + 1}`, { x: 1.35, y, w: 8.0, h: rh - 0.1 }, [P(t, 22)], { valign: "middle" });
    if (i < items.length - 1) s.addShape(pres.shapes.LINE, { x: 1.35, y: y + rh - 0.05, w: 8.0, h: 0, line: { color: "E3E3E3", width: 0.75 } });
  });
};

L.theses = (s, sp) => {
  const th = sp.theses || [];
  const hasKey = !!sp.key;
  const w = hasKey ? 6.9 : CW * 0.7;
  text(s, "theses", { x: M, y: TOP + 0.1, w, h: BOT - TOP - 0.1 }, th.map((t) => lead(t.lead, t.text, BODY, 18)));
  if (hasKey) {
    text(s, "key-label", { x: 8.3, y: 2.6, w: 4.43, h: 0.4 }, [P(sp.key_label || "Главное", SMALL)], { color: GRAY });
    text(s, "key", { x: 8.3, y: 3.05, w: 4.43, h: 3.4 }, [P(sp.key, 28, { italic: true })], { color: RED });
  }
};

L.cards = (s, sp) => {
  const items = sp.items || [];
  const n = items.length, gap = 0.3, w = (CW - (n - 1) * gap) / n, h = sp.card_h || 3.9;
  items.forEach((c, i) => {
    const x = M + i * (w + gap);
    s.addShape(pres.shapes.RECTANGLE, { x, y: TOP, w, h, fill: { color: BG }, line: { color: BG, width: 0 }, objectName: `card-${i + 1}` });
    const paras = [];
    if (c.label) paras.push({ runs: [{ text: c.label, size: SMALL, color: GRAY }], after: 6 });
    paras.push(P(c.head, 22, { bold: true, after: 12 }));
    if (c.text) paras.push(P(c.text, BODY));
    text(s, `card-text-${i + 1}`, { x: x + 0.35, y: TOP + 0.35, w: w - 0.7, h: h - 0.7 }, paras);
  });
};

L.steps = (s, sp) => {
  const items = sp.items || [], n = items.length, cw = CW / n;
  items.forEach((c, i) => {
    const x = M + i * cw;
    text(s, `step-num-${i + 1}`, { x, y: TOP, w: 1.2, h: 1.0 }, [P(String(i + 1), 60, { bold: true })], { color: RED });
    text(s, `step-head-${i + 1}`, { x, y: 3.3, w: cw - 0.4, h: 0.8 }, [P(c.head, 22, { bold: true })]);
    text(s, `step-text-${i + 1}`, { x, y: 4.15, w: cw - 0.4, h: BOT - 4.15 }, [P(c.text || "", BODY)]);
  });
};

L.timeline = (s, sp) => {
  const items = sp.items || [], n = items.length, cw = CW / n, ly = 3.15;
  s.addShape(pres.shapes.LINE, { x: M, y: ly, w: CW, h: 0, line: { color: LIGHT, width: 1.5 } });
  items.forEach((c, i) => {
    const x = M + i * cw;
    text(s, `tl-date-${i + 1}`, { x, y: TOP + 0.05, w: cw - 0.3, h: 0.6 }, [P(c.date, 30, { bold: true })], { color: RED });
    s.addShape(pres.shapes.OVAL, { x, y: ly - 0.11, w: 0.22, h: 0.22, fill: { color: RED }, line: { color: WHITE, width: 2 } });
    text(s, `tl-head-${i + 1}`, { x, y: 3.45, w: cw - 0.4, h: 0.8 }, [P(c.head, 20, { bold: true })]);
    text(s, `tl-text-${i + 1}`, { x, y: 4.3, w: cw - 0.4, h: BOT - 4.3 }, [P(c.text || "", BODY)]);
  });
};

L.chain = (s, sp) => {
  const items = sp.items || [], n = items.length, gap = 0.7, w = (CW - (n - 1) * gap) / n, y = 2.55, h = 2.5;
  const key = sp.key_index === undefined ? -1 : sp.key_index;
  items.forEach((c, i) => {
    const x = M + i * (w + gap), k = i === key;
    s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: k ? RED : BG }, line: { color: k ? RED : BG, width: 0 } });
    text(s, `chain-${i + 1}`, { x: x + 0.3, y: y + 0.3, w: w - 0.6, h: h - 0.6 }, [P(c.head, 20, { bold: true, after: 10 }), P(c.text || "", BODY)], { color: k ? WHITE : TXT });
    if (i < n - 1) s.addShape(pres.shapes.LINE, { x: x + w + 0.12, y: y + h / 2, w: gap - 0.24, h: 0, line: { color: GRAY, width: 1.75, endArrowType: "triangle" } });
  });
  if (sp.conclusion) text(s, "conclusion", { x: M, y: 5.6, w: CW, h: 0.9 }, [P(sp.conclusion, 22, { italic: true })]);
};

L.compare = (s, sp) => {
  const w = (CW - 0.3) / 2;
  [[sp.left, PINK, RED], [sp.right, BG, TXT]].forEach(([col, fill, hc], i) => {
    const x = M + i * (w + 0.3);
    s.addShape(pres.shapes.RECTANGLE, { x, y: TOP, w, h: BOT - TOP, fill: { color: fill }, line: { color: fill, width: 0 } });
    text(s, `cmp-head-${i + 1}`, { x: x + 0.4, y: TOP + 0.35, w: w - 0.8, h: 0.55 }, [P(col.head, 24, { bold: true })], { color: hc });
    text(s, `cmp-text-${i + 1}`, { x: x + 0.4, y: TOP + 1.1, w: w - 0.8, h: BOT - TOP - 1.4 }, (col.items || []).map((t) => lead(t.lead, t.text, BODY, 16)));
  });
};

L.quote = (s, sp) => {
  s.addShape(pres.shapes.RECTANGLE, { x: M, y: TOP, w: 7.4, h: BOT - TOP, fill: { color: RED }, line: { color: RED, width: 0 } });
  text(s, "quote", { x: M + 0.5, y: TOP + 0.5, w: 6.4, h: 2.85 }, [P(sp.quote, sp.quote_size || 28)], { color: WHITE });
  text(s, "quote-source", { x: M + 0.5, y: TOP + 3.45, w: 6.4, h: 0.7 }, [P(sp.quote_source || "", 16)], { color: WHITE });
  (sp.explain || []).slice(0, 2).forEach((e, i) => {
    text(s, `quote-note-${i + 1}`, { x: 8.4, y: [2.45, 4.55][i], w: 4.33, h: 1.95 }, [P(e.head, 22, { bold: true, after: 8 }), P(e.text, BODY)]);
  });
};

L.chart = (s, sp) => {
  const labels = sp.labels, values = sp.values;
  const hi = sp.highlight === undefined ? values.length - 1 : sp.highlight;
  s.addChart(pres.charts.BAR, [{ name: sp.series || "Показатель", labels, values }], {
    x: M, y: TOP, w: 7.6, h: 3.95, barDir: sp.horizontal ? "bar" : "col", barGapWidthPct: 60,
    chartColors: values.map((_, i) => (i === hi ? RED : BAR)),
    showValue: true, dataLabelPosition: "outEnd", dataLabelColor: TXT, dataLabelFontSize: 14, dataLabelFontFace: "Arial",
    dataLabelFormatCode: sp.format || "General",
    catAxisLabelColor: TXT, catAxisLabelFontSize: 14, catAxisLabelFontFace: "Arial",
    valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" }, catAxisLineShow: true, catAxisLineColor: LIGHT,
    showLegend: false, showTitle: false,
  });
  text(s, "chart-head", { x: 8.6, y: TOP + 0.2, w: 4.13, h: 0.9 }, [P(sp.head || "Что видно на графике", 22, { bold: true })]);
  text(s, "chart-text", { x: 8.6, y: TOP + 1.15, w: 4.13, h: 2.9 }, [P(sp.text || "", BODY)]);
  source(s, sp, 6.4);
};

L.table = (s, sp) => {
  const cols = sp.columns, rows = sp.rows, nc = cols.length;
  const first = sp.first_col_w || Math.max(CW - (nc - 1) * 2.2, CW * 0.35);
  const rest = (CW - first) / Math.max(nc - 1, 1);
  const colW = [first, ...Array(nc - 1).fill(rest)];
  const al = (j) => (sp.align && sp.align[j]) || (j === 0 ? "left" : "right");
  const hdr = cols.map((t, j) => ({ text: t, options: { bold: true, color: RED, align: al(j), border: [{ type: "none" }, { type: "none" }, { pt: 1.5, color: RED }, { type: "none" }] } }));
  const body = rows.map((r) => r.map((t, j) => ({ text: String(t), options: { align: al(j), border: [{ type: "none" }, { type: "none" }, { pt: 0.75, color: "D9D9D9" }, { type: "none" }] } })));
  const rowH = 0.58;
  s.addTable([hdr, ...body], { x: M, y: TOP, w: CW, colW, rowH, fontFace: "Arial", fontSize: BODY, color: TXT, valign: "middle", margin: [0, 0.12, 0, 0.12] });
  // ячейки для проверки: одна строка в ячейке
  [cols, ...rows].forEach((r, i) => r.forEach((t, j) => rec(`cell-${i}-${j}`, { x: 0, y: 0, w: colW[j] - 0.24, h: rowH }, [P(String(t), BODY, { bold: i === 0 })], { maxLines: 1, cell: true })));
  const endY = TOP + rowH * (rows.length + 1);
  cur.tableBottom = endY;
  source(s, sp, Math.min(endY + 0.25, 6.4));
};

L.stats = (s, sp) => {
  const items = sp.items || [], n = items.length, cw = CW / n;
  items.forEach((c, i) => {
    const x = M + i * cw;
    text(s, `stat-num-${i + 1}`, { x, y: 2.65, w: cw - 0.3, h: 1.3 }, [P(String(c.value), 66, { bold: true })], { color: RED, valign: "bottom" });
    text(s, `stat-label-${i + 1}`, { x, y: 4.15, w: cw - 0.45, h: 1.9 }, [P(c.label, BODY)]);
  });
  source(s, sp, 6.4);
};

L.image = (s, sp) => {
  const box = { x: M, y: TOP, w: 6.3, h: BOT - TOP };
  let file = sp.image && fs.existsSync(sp.image) ? sp.image : IMG_STUB;
  if (sp.image && file === IMG_STUB) console.error(`! слайд ${cur.n}: нет файла ${sp.image}, поставлена заглушка`);
  const sz = imgSize(file);
  let w = box.w, h = box.h;
  if (sz) { const k = Math.min(box.w / sz.w, box.h / sz.h); w = sz.w * k; h = sz.h * k; }
  s.addImage({ path: file, x: box.x + (box.w - w) / 2, y: box.y, w, h, altText: sp.alt || sp.head || "Изображение" });
  if (file === IMG_STUB) cur.stubImage = true;
  text(s, "pic-head", { x: 7.3, y: TOP, w: 5.43, h: 0.9 }, [P(sp.head || "", 24, { bold: true })]);
  text(s, "pic-text", { x: 7.3, y: TOP + 0.95, w: 5.43, h: BOT - TOP - 0.95 }, (sp.items || []).map((t) => lead(t.lead, t.text, BODY, 16)));
  if (sp.caption) text(s, "caption", { x: M, y: Math.min(TOP + h + 0.1, 6.4), w: 6.3, h: 0.35 }, [P(sp.caption, SMALL)], { color: GRAY });
};

// ---- Сборка ----
cover(plan.title, plan.subtitle, false);
for (const sp of plan.slides || []) {
  if (!L[sp.type]) { console.error(`Неизвестный тип слайда: ${sp.type}`); process.exit(1); }
  const s = newSlide(sp);
  L[sp.type](s, sp);
}
if (plan.final !== false) cover(plan.final_title || "Спасибо за внимание", null, true);

// ---- Тема с цветами РАНХиГС ----
async function patchTheme(file) {
  let JSZip;
  try { JSZip = require("jszip"); } catch (e) {
    try { JSZip = require(require.resolve("jszip", { paths: [path.dirname(require.resolve("pptxgenjs"))] })); } catch (e2) { return false; }
  }
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const C = { dk1: "231F20", lt1: "FFFFFF", dk2: "921A1D", lt2: "F4F4F4", accent1: "921A1D", accent2: "E62B25", accent3: "E78E24", accent4: "F99B1C", accent5: "F26722", accent6: "8C8C8C", hlink: "921A1D", folHlink: "8C8C8C" };
  for (const name of Object.keys(zip.files).filter((n) => /^ppt\/theme\/theme\d+\.xml$/.test(n))) {
    let xml = await zip.file(name).async("string");
    for (const [k, v] of Object.entries(C)) {
      xml = xml.replace(new RegExp(`<a:${k}>[\\s\\S]*?</a:${k}>`), `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`);
    }
    xml = xml.replace(/<a:clrScheme name="[^"]*"/, '<a:clrScheme name="RANEPA"');
    zip.file(name, xml);
  }
  fs.writeFileSync(file, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  return true;
}

(async () => {
  await pres.writeFile({ fileName: out });
  const themed = await patchTheme(out);
  const lj = out.replace(/\.pptx$/i, "") + ".layout.json";
  fs.writeFileSync(lj, JSON.stringify(layout, null, 1));
  console.log(`ok: ${out} (${layout.slides.length} слайдов${themed ? "" : ", тема не обновлена: нет jszip"})`);
  console.log(`для проверки: python3 -I check_deck.py ${lj}`);
})();
