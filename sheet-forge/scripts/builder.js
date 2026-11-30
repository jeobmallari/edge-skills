/* sheet-forge shared builder — used by scripts/index.html and assets/sheet-card.html.
   Requires the XLSX global (SheetJS). Pure functions, no DOM. */
'use strict';

// Recover document text from whatever shape the model sent. Small models
// (E2B observed 2026-11-30) start writing a JSON wrapper ("{"content": "...")
// but leave it unterminated, and write newlines as literal backslash-n.
// Nothing here is required — every branch degrades to "use the text as-is".
function sheetForgePreprocess(text) {
  var t = String(text);
  var m = t.match(/"[A-Za-z_]+"[ \t]*:[ \t]*"/); // first "<key>": " opener
  if (m) {
    t = t.slice(m.index + m[0].length); // drop the JSON prefix up to the opening quote
    t = t.replace(/["}\s]+$/, ''); // drop a clean closing "}/; a truncated payload has none
  }
  t = t.replace(/\\n/g, '\n'); // literal backslash-n -> real newlines
  t = t.replace(/^[ \t]*```[^\n]*\n?/g, '').replace(/^[ \t]*```[ \t]*$/gm, ''); // code fences
  return t;
}

function sheetForgeParse(text) {
  text = sheetForgePreprocess(text);
  var sheets = [];
  var current = null;
  var title = '';
  var unknown = 0;

  function sanitizeSheetName(s) {
    var n = String(s).replace(/[\\/:*?[\]]/g, '-').trim().slice(0, 31);
    return n || 'Sheet';
  }
  function ensureSheet(rawName) {
    var name = sanitizeSheetName(rawName);
    for (var i = 0; i < sheets.length; i++) if (sheets[i].name === name) return sheets[i];
    var base = name, k = 2;
    var taken = function (n) { for (var j = 0; j < sheets.length; j++) if (sheets[j].name === n) return true; return false; };
    while (taken(name)) { name = base.slice(0, 28) + '-' + k; k++; }
    var s = { name: name, rows: [] };
    sheets.push(s);
    return s;
  }

  var lines = String(text).split(/\r?\n/);
  var tagged = 0;
  for (var li = 0; li < lines.length; li++) {
    var line = lines[li].trim();
    if (!line || line.charAt(0) === '#') continue;
    // tolerate markdown decoration small models sometimes wrap lines in:
    // "- ROW: …", "1) H: …"
    var clean = line.replace(/^[-*\u2022][ \t]+|^[0-9]+[.)][ \t]+/, '');
    var m = clean.match(/^(TITLE|SHEET|H|ROW)[ \t]*:[ \t]*(.*)$/i);
    if (m) {
      tagged++;
      var kind = m[1].toUpperCase(), body = m[2].trim();
      if (kind === 'TITLE') { if (!title) title = body; continue; }
      if (kind === 'SHEET') { current = ensureSheet(body); continue; }
      if (!current) current = ensureSheet('Sheet1');
      if (kind === 'H') current.rows.push([body]);
      else current.rows.push(body.split('|').map(function (c) { return c.trim(); }));
    } else {
      unknown++;
      if (!current) current = ensureSheet('Sheet1');
      current.rows.push([line]);
    }
  }
  return { title: title, sheets: sheets, unknown: unknown, tagged: tagged };
}

function sheetForgeBuild(parsed) {
  var wb = XLSX.utils.book_new();
  if (parsed.title) { wb.Workbook = { WBOpts: { title: parsed.title } }; }
  for (var si = 0; si < parsed.sheets.length; si++) {
    var s = parsed.sheets[si];
    var aoa = [];
    if (si === 0 && parsed.title) { aoa.push([parsed.title]); aoa.push([]); }
    for (var ri = 0; ri < s.rows.length; ri++) aoa.push(s.rows[ri]);
    if (!aoa.length) aoa.push([s.name]);
    var ws = XLSX.utils.aoa_to_sheet(aoa);
    var maxc = 1;
    for (var r2 = 0; r2 < aoa.length; r2++) if (aoa[r2].length > maxc) maxc = aoa[r2].length;
    var widths = [];
    for (var c = 0; c < maxc; c++) {
      var w = 10;
      for (var r3 = 0; r3 < aoa.length; r3++) { var v = aoa[r3][c]; if (v) w = Math.max(w, String(v).length + 2); }
      widths.push({ wch: Math.min(60, w) });
    }
    ws['!cols'] = widths;
    if (si === 0 && parsed.title) ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: maxc - 1 } }];
    XLSX.utils.book_append_sheet(wb, ws, s.name);
  }
  return wb;
}

function sheetForgeSlugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

if (typeof window !== 'undefined') {
  window.sheetForgeParse = sheetForgeParse;
  window.sheetForgeBuild = sheetForgeBuild;
  window.sheetForgeSlugify = sheetForgeSlugify;
}
