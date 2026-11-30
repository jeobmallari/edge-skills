/* sheet-forge shared builder — used by scripts/index.html and assets/sheet-card.html.
   Requires the XLSX global (SheetJS). Pure functions, no DOM.
   sheetForgeApplyStyle needs the JSZip global; without it the workbook ships
   unstyled (styling is a progressive enhancement, never a blocker). */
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
  var tagged = 0;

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
      if (kind === 'H') current.rows.push({ type: 'H', cells: [body] });
      else current.rows.push({ type: 'ROW', cells: body.split('|').map(function (c) { return c.trim(); }) });
    } else {
      unknown++;
      if (!current) current = ensureSheet('Sheet1');
      current.rows.push({ type: 'ROW', cells: [line] });
    }
  }
  return { title: title, sheets: sheets, unknown: unknown, tagged: tagged };
}

function sheetForgeBuild(parsed) {
  var wb = XLSX.utils.book_new();
  var styles = [];
  if (parsed.title) { wb.Workbook = { WBOpts: { title: parsed.title } }; }
  for (var si = 0; si < parsed.sheets.length; si++) {
    var s = parsed.sheets[si];
    var aoa = [];
    var plan = { titleRow: 0, hRows: [] };
    if (si === 0 && parsed.title) { aoa.push([parsed.title]); aoa.push([]); plan.titleRow = 1; }
    for (var ri = 0; ri < s.rows.length; ri++) {
      var r = s.rows[ri];
      aoa.push(r.type === 'H' ? [r.cells[0]] : r.cells);
      if (r.type === 'H') plan.hRows.push(aoa.length); // 1-based row number in the sheet
    }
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
    styles.push(plan);
  }
  return { wb: wb, styles: styles };
}

function sheetForgeSlugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

function sheetForgeB64(bytes) {
  var bin = '';
  for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function sheetForgeB64Url(bytes) {
  return sheetForgeB64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// SheetJS CE cannot write per-cell styles (Pro-only). Inject a minimal
// styles.xml + cell s-attributes by operating on the xlsx zip directly:
//   s=1 -> title font (bold, 14pt)      s=2 -> section font (bold, 12pt) + light fill
// Refuses to touch the zip if the baseline markers are missing (CE version
// drift) — the unstyled file ships instead of a possibly-corrupt one.
function sheetForgeApplyStyle(array, stylePlan) {
  if (typeof JSZip === 'undefined') return Promise.resolve(null);
  function styleRow(xml, rowNum, sAttr) {
    var re = new RegExp('(<row r="' + rowNum + '"[^>]*>)([\\s\\S]*?)(</row>)');
    var m = xml.match(re);
    if (!m) return xml;
    var cells = m[2].replace(/<c r="[A-Z]{1,3}\d+"/g, function (tag) {
      return '<c s="' + sAttr + '" ' + tag.slice(3);
    });
    return xml.replace(re, m[1] + cells + m[3]);
  }
  return JSZip.loadAsync(array).then(function (zip) {
    var steps = [];
    steps.push(zip.file('xl/styles.xml').async('string').then(function (xml) {
      if (xml.indexOf('<fonts count="1">') < 0 ||
          xml.indexOf('<fills count="2">') < 0 ||
          xml.indexOf('<cellXfs count="1">') < 0) {
        throw new Error('unexpected styles.xml baseline');
      }
      var titleFont = '<font><b/><sz val="14"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>';
      var headFont = '<font><b/><sz val="12"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>';
      var headFill = '<fill><patternFill patternType="solid"><fgColor rgb="FFDDEBF7"/><bgColor indexed="64"/></patternFill></fill>';
      var titleXf = '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>';
      var headXf = '<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>';
      xml = xml.replace('<fonts count="1">', '<fonts count="3">').replace('</fonts>', titleFont + headFont + '</fonts>');
      xml = xml.replace('<fills count="2">', '<fills count="3">').replace('</fills>', headFill + '</fills>');
      xml = xml.replace('<cellXfs count="1">', '<cellXfs count="3">').replace('</cellXfs>', titleXf + headXf + '</cellXfs>');
      zip.file('xl/styles.xml', xml);
    }));
    for (var i = 0; i < stylePlan.length; i++) {
      (function (idx) {
        var plan = stylePlan[idx];
        steps.push(zip.file('xl/worksheets/sheet' + (idx + 1) + '.xml').async('string').then(function (xml) {
          if (plan.titleRow) xml = styleRow(xml, plan.titleRow, '1');
          for (var k = 0; k < plan.hRows.length; k++) xml = styleRow(xml, plan.hRows[k], '2');
          zip.file('xl/worksheets/sheet' + (idx + 1) + '.xml', xml);
        }));
      })(i);
    }
    return Promise.all(steps).then(function () {
      return zip.generateAsync({ type: 'array', compression: 'DEFLATE' });
    });
  }).catch(function (e) {
    console.warn('sheet-forge: styling failed, shipping unstyled workbook (' + e.message + ')');
    return null;
  });
}

if (typeof window !== 'undefined') {
  window.sheetForgeParse = sheetForgeParse;
  window.sheetForgeBuild = sheetForgeBuild;
  window.sheetForgeSlugify = sheetForgeSlugify;
  window.sheetForgeB64 = sheetForgeB64;
  window.sheetForgeB64Url = sheetForgeB64Url;
  window.sheetForgeApplyStyle = sheetForgeApplyStyle;
}
