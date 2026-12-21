/* The BHA QC form's questions and its PDF, for QC review (qc.html).
   Copied from the BHA QC form (repo bha-qc, index.html: FIELDS and makePdf). When a question changes there, change it
   here too, so a supervisor sees and signs the same form. The one difference: the PDF ends with the electronic
   approval (name, position, time) instead of a drawn supervisor signature. */
window.QCForm = (() => {
"use strict";
const FIELDS = [
  {k:"date", l:"Date", t:"date", auto:1},
  {k:"time", l:"Submit time", t:"time", auto:1},
  {k:"client", l:"Client/Company", t:"text", r:1},
  {k:"location", l:"Location", t:"text", r:1},
  {k:"well", l:"Well Name", t:"text", r:1},
  {k:"stage", l:"Stage #", t:"text", r:1},
  {k:"bha", l:"BHA Description", t:"text", h:"Example: 4gun x 3shot 21g"},
  {k:"crew1", l:"Crew Member 1 Name", t:"text", r:1, h:"First and last name", remember:1},
  {k:"crew2", l:"Crew Member 2 Name", t:"text", r:1, h:"First and last name", remember:1},
  {k:"crew3", l:"Crew Member 3 Name", t:"text", h:"First and last name", remember:1},
  {sec:"Pre-Run Inspection Checklist"},
  {k:"plug", l:"Plug Description", t:"text", h:"Example: Purple Seal"},
  {k:"ball", l:"Ball Orientation", t:"radio", r:1, o:["Ball in place","Ball drop","Solid plug"]},
  {k:"pPlug", l:"Attach pic of Plug with Ball (In/Out/Solid)", t:"photo", r:1},
  {k:"cWeight", l:"Weight bar, CCL, BRT, Cable Head are in good condition and all connections are tight.", t:"check", r:1},
  {k:"cGuns", l:"All gun adapters are serviced, insulation and resistance checked, new o-rings installed, properly orientated.", t:"check", r:1},
  {k:"pOrings", l:"Attach pics of O-RINGS AND SUBS", t:"photo"},
  {k:"setting", l:"Setting tool is fully serviced, bleed off is tight, oil at correct level for bottom hole temp.", t:"radio", r:1, o:["Completed","Not Applicable"],
    h:"Take pics of new o-rings on subs, torque wrench applied to bleed off nut, puck depth and oil level. Attach pics below. If you are running a YJ, NCS or other setting tool that you do not have to service, select \"Not Applicable\"."},
  {k:"pSetting", l:"Attach pics for ALL SUBS WITH NEW ORINGS, TORQUE WRENCH ON NUT, PUCK DEPTH AND OIL", t:"photo", r:1, when:v => v.setting !== "Not Applicable"},
  {k:"cIgniter", l:"Igniter is tested with blaster/Galvo meter and installed correctly.", t:"check", r:1},
  {k:"pIgniter", l:"Attach pics of IGNITER OHMS", t:"photo", r:1},
  {k:"cPower", l:"Power charge is installed into setting tool.", t:"check", r:1},
  {k:"pPower", l:"Attach pic of POWER CHARGE", t:"photo", r:1},
  {k:"cBridge", l:"Bridge plug and running gear are properly installed.", t:"check", r:1},
  {k:"cScrews", l:"Running gear installed and all set & shear screws checked.", t:"check", r:1},
  {k:"cSwitches", l:"All switches and detonators are verified.", t:"check", r:1},
  {k:"pSwitches", l:"Attach pic of VERIFIED SWITCHES", t:"photo", r:1},
  {k:"torque", l:"String is torqued to spec", t:"radio", r:1, o:["Completed","Not applicable"], h:"If E-Wrench is not required, select \"Not applicable\"."},
  {sec:"Sign off"},
  {k:"unitEmail", l:"Unit Email", t:"email", r:1, remember:1, h:"The QC goes here for the supervisor to review."},
  {k:"opSig", l:"Operator Signature", t:"sig", r:1, h:"Lead operator signs and submits."},
  {k:"supName", l:"Supervisor Name", t:"text", r:1, h:"First and last name", remember:1},
  {k:"clientEmail", l:"Client/Company Email (if applicable)", t:"email", h:"The completed QC is sent here once the supervisor signs off."},
  {sec:"Supervisor review", sup:1},
  {k:"supSig", l:"Supervisor sign off here that QC has been reviewed", t:"sig", r:1, sup:1},
];
const Q = FIELDS.filter(f => f.k);
/* ---------- PDF ---------- */
const PW = 612, PH = 792, MX = 40, MT = 40, CW = PW - 2 * MX;
const enc = s => String(s ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...").replace(/✓/g, "").replace(/[^\x20-\x7e\xa0-\xff]/g, "?");
const pstr = s => "(" + s.replace(/([\\()])/g, "\\$1") + ")";
const tw = (s, sz, b) => s.length * sz * (b ? .56 : .51);
function wrap(s, sz, b, w) {
  const out = []; for (const para of enc(s).split("\n")) { let line = ""; for (const word of para.split(/\s+/)) { const t = line ? line + " " + word : word; if (tw(t, sz, b) > w && line) { out.push(line); line = word } else line = t } out.push(line) } return out;
}
async function toJpeg(src, max = 1100, q = .62) {
  const blob = typeof src === "string" ? await (await fetch(src)).blob() : src;
  const bmp = await createImageBitmap(blob).catch(() => null); if (!bmp) return null;
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  const b = await new Promise(ok => c.toBlob(ok, "image/jpeg", q)), u8 = new Uint8Array(await b.arrayBuffer());
  let bin = ""; for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return {w: c.width, h: c.height, data: bin};
}
function fmtDate(d) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ""); return m ? `${m[2]}/${m[3]}/${m[1]}` : (d || "") }
function fmtTime(t) { const m = /^(\d{1,2}):(\d{2})/.exec(t || ""); if (!m) return t || ""; let h = +m[1]; const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return `${h}:${m[2]} ${ap}` }
const shown = (f, v) => f.t === "check" ? (v[f.k] ? "Completed" : "Not completed") : f.t === "date" ? fmtDate(v[f.k]) : f.t === "time" ? fmtTime(v[f.k]) : (v[f.k] || "");

/**
 * v = answers, ph = photos {key: [{blob, w, h}]}, opSig = data URL of the operator's signature,
 * extra = { opWhen, stamp: [[label, text], ...] } (stamp = the electronic approval), small = shrink the photos more.
 */
async function makePdf(v, ph, opSig, extra = {}, small = false) {
  const imgs = {}; let n = 0;
  const img = async (src, max, q) => { const j = await toJpeg(src, max, q).catch(() => null); if (!j) return null; const k = "Im" + (n++); imgs[k] = j; return k };
  const raw = async p => { const u8 = new Uint8Array(await p.blob.arrayBuffer()); let bin = ""; for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); const k = "Im" + (n++); imgs[k] = {w: p.w, h: p.h, data: bin}; return k };
  const logo = await img("logo.jpg", 400, .8);
  const pages = []; let o = "", y = 0;
  const newPage = () => { if (o) pages.push(o); o = ""; y = MT };
  const Y = yy => PH - yy;
  const text = (s, x, yy, sz, b, c = "0 0 0") => { o += `BT ${c} rg /${b ? "F2" : "F1"} ${sz} Tf ${x.toFixed(1)} ${Y(yy).toFixed(1)} Td ${pstr(enc(s))} Tj ET\n` };
  const rule = (yy, c = ".82 .82 .8") => { o += `${c} RG .6 w ${MX} ${Y(yy)} m ${PW - MX} ${Y(yy)} l S\n` };
  const fill = (x, yy, w, h, c) => { o += `${c} rg ${x} ${Y(yy + h)} ${w} ${h} re f\n` };
  const draw = (k, x, yy, w, h) => { o += `q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${x.toFixed(1)} ${Y(yy + h).toFixed(1)} cm /${k} Do Q\n` };
  const need = h => { if (y + h > PH - 50) newPage() };
  newPage();
  // header
  if (logo) { const L = imgs[logo], k = Math.min(46 / L.h, 66 / L.w), h = L.h * k, w = L.w * k; draw(logo, MX, y, w, h); }
  text("BHA QC Data Entry Form", MX + 75, y + 20, 16, 1);
  text("Boreal Eline QC", MX + 75, y + 38, 10, 0, ".35 .35 .35");
  if (extra.stamp) { const s = "Complete", w = tw(s, 9, 1) + 16; fill(PW - MX - w, y + 8, w, 18, ".85 .93 .87"); text(s, PW - MX - w + 8, y + 21, 9, 1) }
  y += 60; rule(y); y += 8;
  const row = (label, value) => {
    const lw = 190, ls = wrap(label, 9, 1, lw - 8), vs = wrap(value || "-", 10, 0, CW - lw), h = Math.max(ls.length * 11, vs.length * 12.5) + 7;
    need(h); ls.forEach((l, i) => text(l, MX, y + 10 + i * 11, 9, 1, ".3 .3 .3")); vs.forEach((l, i) => text(l, MX + lw, y + 10 + i * 12.5, 10, 0)); y += h; rule(y - 3, ".92 .92 .9");
  };
  const head = s => { need(40); y += 10; fill(MX, y, CW, 20, ".12 .14 .15"); text(s, MX + 8, y + 14, 11, 1, "1 1 1"); y += 28 };
  const grid = async (list) => {
    const cols = 2, gap = 10, cw = (CW - gap) / cols, maxH = 230;
    for (let i = 0; i < list.length; i += cols) {
      const set = []; for (const p of list.slice(i, i + cols)) { const k = p.w && p.blob.type === "image/jpeg" && !small ? await raw(p) : await img(p.blob, small ? 800 : 1100, small ? .5 : .6); if (k) set.push(k) }
      if (!set.length) continue;
      const hs = set.map(k => Math.min(maxH, imgs[k].h * cw / imgs[k].w)), h = Math.max(...hs);
      need(h + 8); set.forEach((k, j) => { const I = imgs[k], s = Math.min(cw / I.w, maxH / I.h); draw(k, MX + j * (cw + gap), y, I.w * s, I.h * s) }); y += h + 8;
    }
  };
  head("Job details");
  let sec = "";
  for (const f of FIELDS) {
    if (f.sec) { if (!f.sup) head(f.sec); sec = f.sec; continue }
    if (f.sup || f.t === "sig") continue;
    if (f.when && !f.when(v)) { if (f.t === "photo") row(f.l, "Not applicable"); continue }
    if (f.t === "photo") { const list = ph[f.k] || []; row(f.l, list.length ? `${list.length} photo${list.length > 1 ? "s" : ""}` : "No photos"); await grid(list); continue }
    row(f.l, shown(f, v));
  }
  // signatures
  const sigBlock = async (label, src, name, when) => {
    need(100); text(label, MX, y + 10, 9, 1, ".3 .3 .3"); y += 16;
    if (src) { const k = await img(src, 600, .85); if (k) { const I = imgs[k], h = 60, w = Math.min(240, I.w * h / I.h); draw(k, MX, y, w, h) } }
    y += 62; rule(y, ".6 .6 .6"); y += 12; text([name, when].filter(Boolean).join("  ·  "), MX, y, 9); y += 14;
  };
  await sigBlock("Operator Signature", opSig, "", extra.opWhen || "");
  if (extra.stamp) {
    need(60 + extra.stamp.length * 20);
    head("Supervisor approval");
    extra.stamp.forEach(([l, t]) => row(l, t));
  }
  pages.push(o);
  // footer + assemble
  const foot = "BHA QC  ·  " + [v.client, v.well, "Stage " + (v.stage || ""), fmtDate(v.date)].filter(Boolean).join("  ·  ");
  const streams = pages.map((s, i) => s + `.82 .82 .8 RG .5 w ${MX} 34 m ${PW - MX} 34 l S\nBT .45 .45 .45 rg /F1 7 Tf ${MX} 24 Td ${pstr(enc(foot))} Tj ET\nBT .45 .45 .45 rg /F1 7 Tf ${PW - MX - 50} 24 Td (Page ${i + 1} of ${pages.length}) Tj ET\n`);
  const objs = [], add = s => { objs.push(s); return objs.length };
  const cat = add(""), pid = add("");
  const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"), f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const xo = Object.entries(imgs).map(([k, im]) => `/${k} ${add(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n${im.data}\nendstream`)} 0 R`).join(" ");
  const res = `<< /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> /XObject << ${xo} >> >>`;
  const kids = streams.map(s => { const c = add(`<< /Length ${s.length} >>\nstream\n${s}endstream`); return add(`<< /Type /Page /Parent ${pid} 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources ${res} /Contents ${c} 0 R >>`) });
  objs[cat - 1] = `<< /Type /Catalog /Pages ${pid} 0 R >>`; objs[pid - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + " 0 R").join(" ")}] /Count ${kids.length} >>`;
  const info = add(`<< /Title ${pstr(enc("BHA QC " + foot))} /Producer (Boreal BHA QC) >>`);
  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"; const off = [];
  objs.forEach((s, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${s}\nendobj\n` });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(x => String(x).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return btoa(out);
}
// Date, client, location, well, stage. If it's too long the middle is cut, so the stage always stays.
const fname = v => {
  const safe = s => s.replace(/[^\w.\- ]+/g, "_"), tail = safe(v.stage ? " Stage " + v.stage : "").slice(0, 30);
  return safe(["BHA QC", v.date, v.client, v.location, v.well].filter(Boolean).join(" ")).slice(0, 110 - tail.length).trim() + tail + ".pdf";
};

return {FIELDS, Q, makePdf, shown, fname, fmtDate, fmtTime};
})();
