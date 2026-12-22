/* PDF of crew change notes for the XO Notes page (notes.html): plain text and lines, so it's small and works on phones.
   XOPdf.make([{title, status, unit, company, pad, trailer, parts:[note]}]) -> Uint8Array; each shift starts a new page. */
window.XOPdf = (() => {
"use strict";
const PW = 612, PH = 792, MX = 40, CW = PW - 2 * MX, NAVY = ".043 .165 .357", GREY = ".36 .41 .45", LINE = ".72 .75 .78";
const enc = s => String(s ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...").replace(/•/g, "\xb7").replace(/[^\x20-\x7e\xa0-\xff\n]/g, "?");
const pstr = s => "(" + s.replace(/([\\()])/g, "\\$1") + ")";
// Helvetica widths per 1000 for space to ~ (WinAnsi); others count as an average letter.
const W = "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584".split(" ").map(Number);
const tw = (s, sz, b) => { let n = 0; for (const c of s) n += W[c.charCodeAt(0) - 32] ?? 580; return n * sz / 1000 * (b ? 1.07 : 1) };
function wrap(s, sz, b, w) {
  const out = [];
  for (const para of enc(s).split("\n")) {
    let line = "";
    for (let word of para.split(/\s+/)) {
      while (tw(word, sz, b) > w) { let n = word.length; while (n > 1 && tw(word.slice(0, n), sz, b) > w) n--; if (line) { out.push(line); line = "" } out.push(word.slice(0, n)); word = word.slice(n) }
      const t = line ? line + " " + word : word;
      if (tw(t, sz, b) > w && line) { out.push(line); line = word } else line = t;
    }
    out.push(line);
  }
  return out;
}
const day = d => d ? new Date(d + "T12:00").toLocaleDateString("en-CA", {year: "numeric", month: "short", day: "numeric"}) : "";

let logo; // logo.jpg as it is: a PDF can hold a JPEG
async function getLogo() {
  if (logo !== undefined) return logo;
  try {
    const u = new Uint8Array(await (await fetch("logo.jpg")).arrayBuffer()); let i = 2;
    while (i < u.length && !(u[i + 1] >= 0xc0 && u[i + 1] <= 0xc2)) i += 2 + (u[i + 2] << 8 | u[i + 3]);
    let data = ""; for (const x of u) data += String.fromCharCode(x);
    logo = {data, h: u[i + 5] << 8 | u[i + 6], w: u[i + 7] << 8 | u[i + 8]};
  } catch (e) { return null }
  return logo;
}

async function make(shifts) {
  const im = await getLogo(), pages = [];
  let o = "", y = 0, foot = "";
  const Y = v => (PH - v).toFixed(1);
  const end = () => { if (o) pages.push({o, foot}); o = "" }, start = () => { end(); o = " "; y = 40 };
  const need = h => { if (y + h > PH - 50) start() };
  const text = (s, x, yy, sz, b, c = "0 0 0") => { o += `BT ${c} rg /${b ? "F2" : "F1"} ${sz} Tf ${x.toFixed(1)} ${Y(yy)} Td ${pstr(enc(s))} Tj ET\n` };
  const right = (s, x, yy, sz, b, c) => text(s, x - tw(enc(s), sz, b), yy, sz, b, c);
  const rule = (yy, c = LINE, w = .6) => { o += `${c} RG ${w} w ${MX} ${Y(yy)} m ${PW - MX} ${Y(yy)} l S\n` };
  const head = s => { need(50); y += 12; text(s, MX, y + 9, 11.5, 1, NAVY); y += 16 };
  // cols: [{x, w, r}] in points from the margin; r = right-aligned
  const row = (cols, cells, b) => {
    const ls = cells.map((c, i) => wrap(c, 10, b || cols[i].b, cols[i].w - 8)), h = Math.max(...ls.map(l => l.length)) * 12.5 + 5;
    need(h); rule(y);
    ls.forEach((l, i) => l.forEach((t, k) => cols[i].r ? right(t, MX + cols[i].x + cols[i].w, y + 12 + k * 12.5, 10, b || cols[i].b) : text(t, MX + cols[i].x, y + 12 + k * 12.5, 10, b || cols[i].b)));
    y += h;
  };
  const para = (s, x, w, mark, c) => { wrap(s, 10, 0, w).forEach((l, i) => { need(13); if (!i && mark) text(mark, x - 34, y + 10, 10, mark !== "\xb7", c); text(l, x, y + 10, 10); y += 13 }) };

  for (const s of shifts) {
    end(); foot = [s.unit, s.company, s.pad, s.title].filter(Boolean).join(", "); start();
    if (im) o += `q ${(44 * im.w / im.h).toFixed(1)} 0 0 44 ${MX} ${Y(y + 44)} cm /Im Do Q\n`;
    right("XO Notes", PW - MX, y + 20, 20, 1, NAVY); right(s.title, PW - MX, y + 38, 11, 0); y += 52; rule(y, NAVY, 2); y += 4;
    const two = [{x: 0, w: 60, b: 1}, {x: 60, w: 206}, {x: 270, w: 60, b: 1}, {x: 330, w: 202}];
    row(two, ["Unit", s.unit, "Trailer", s.trailer || ""]); row(two, ["Company", s.company || "", "Pad", s.pad || ""]);
    s.parts.forEach((n, i) => {
      if (i) head("Earlier this shift, before it was cleared");
      row([{x: 0, w: 60, b: 1}, {x: 60, w: CW - 60}], ["Crew", n.crew || ""]);
      const eq = [{x: 0, w: 220}, {x: 220, w: 180}, {x: 400, w: 132}];
      if (n.eq.length && !i) { head("Packages and equipment"); row(eq, ["Item", "S/N or Color", "Expiry"], 1); n.eq.forEach(e => row(eq, [e.name, e.sn, day(e.exp)])) }
      const wc = [{x: 0, w: 120, b: 1}, {x: 120, w: 202}, {x: 322, w: 70, r: 1}, {x: 392, w: 70, r: 1}, {x: 462, w: 70, r: 1, b: 1}], num = v => v == null ? "" : String(v);
      head("Wells"); row(wc, ["Well", "This shift", "Total", "Completed", "Remaining"], 1);
      n.wells.forEach(w => row(wc, [w.name, w.stages || "-", num(w.total), num(w.done), num(w.left)]));
      need(18); rule(y, "0 0 0", 1); text(`${n.count} stage${n.count === 1 ? "" : "s"} this shift`, MX, y + 13, 10.5, 1); if (n.left != null) right(`${n.left} total remaining`, PW - MX, y + 13, 10.5, 1); y += 18;
      head("Operations"); if (n.ops.length) n.ops.forEach(t => para(t, MX + 34 - 22, CW - 12, "", "")); else para("-", MX, CW);
      for (const [t, l] of [["Weekly checks", n.weekly], ["Daily duties", n.daily]]) if (l.length) { head(t); l.forEach(c => para(c.t, MX + 46, CW - 46, c.ok ? "Done" : "No", c.ok ? ".07 .48 .23" : GREY)) }
    });
  }
  end();
  const objs = [], add = v => objs.push(v), cat = add(""), pid = add("");
  const f = b => add(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica${b} /Encoding /WinAnsiEncoding >>`), f1 = f(""), f2 = f("-Bold");
  const xo = im ? `/XObject << /Im ${add(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n${im.data}\nendstream`)} 0 R >>` : "";
  const kids = pages.map((p, i) => {
    o = p.o; rule(PH - 34); text(p.foot.slice(0, 110), MX, PH - 22, 8, 0, GREY); right(`Page ${i + 1} of ${pages.length}`, PW - MX, PH - 22, 8, 0, GREY);
    const c = add(`<< /Length ${o.length} >>\nstream\n${o}endstream`);
    return add(`<< /Type /Page /Parent ${pid} 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> ${xo} >> /Contents ${c} 0 R >>`);
  });
  objs[cat - 1] = `<< /Type /Catalog /Pages ${pid} 0 R >>`; objs[pid - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + " 0 R").join(" ")}] /Count ${kids.length} >>`;
  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"; const off = [];
  objs.forEach((v, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${v}\nendobj\n` });
  const at = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(x => String(x).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${at}\n%%EOF\n`;
  return Uint8Array.from(out, c => c.charCodeAt(0));
}
return {make};
})();
