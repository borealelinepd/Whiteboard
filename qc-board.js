/* QC tags on the board, and the parts shared with the review page (qc.html).
   - Asks api.borealpd.com for this sign-in's QCs (boreal-api, src/apps/qcreview.js) and keeps the last answer on the PC,
     so the tags stay up with no signal.
   - Puts a tag beside each stage: QC (approved), Wait (needs a supervisor's PIN), No QC. A QC for a stage that isn't on
     the board yet waits in a dashed card above the + button.
   - Sends the board's unit, company, pad, well names and colours, and stage numbers (nothing else), so the review page
     can show what's missing on a phone and the QC form can offer the board's company, pad and wells.
   If anything here fails, the board itself carries on without tags. */
window.QCBoard = (() => {
"use strict";
const API = "https://api.borealpd.com/qc-review", KEY = "whiteboard.qc", SENT = "whiteboard.qcsent", EVERY = 120e3;
const RESEND = 6 * 36e5; // the QC form treats a board not updated for 2 days as not open
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get = k => { try { return JSON.parse(localStorage.getItem(k)) } catch (e) { return null } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} };

async function call(path, body) {
  let r, j;
  try {
    r = await fetch(API + path, {method: body ? "POST" : "GET", credentials: "include", cache: "no-store",
      ...(body ? {headers: {"Content-Type": "text/plain;charset=utf-8"}, body: JSON.stringify(body)} : {})});
    j = await r.json();
  } catch (e) { const x = new Error("No answer from the server. Check your signal and try again."); x.net = true; throw x }
  if (!j.ok) { const e = new Error(j.error || "The server refused it"); e.code = j.code || ""; e.status = r.status; throw e }
  return j;
}

/* ---------- matching QCs to stages ---------- */
// Only the whole number counts: "12.1" and "12 rerun" are stage 12 (same rule as the stage counter).
const base = s => { const m = /\d+/.exec(String(s ?? "")); return m ? +m[0] : NaN };
const wellKey = s => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** {job, since, wells:[{name, color, stages:["12"], earlier:["11"]}]} from the board's saved data. */
function snapshot(S) {
  const past = (S.history || []).slice().reverse();
  return {
    job: {unit: S.notes?.unit || "", company: S.notes?.company || "", pad: S.notes?.pad || ""},
    since: S.jobAt || 0,
    wells: S.wells.map(w => ({name: w.name, color: w.color || "", stages: w.stages.map(s => String(s.num)),
      earlier: past.flatMap(d => d.wells.filter(x => wellKey(x.name) === wellKey(w.name)).flatMap(x => x.stages.map(String)))})),
  };
}

/**
 * Lines the QCs up with a board. Returns {started, wells, loose}:
 *   wells[i].rows[j]   the QCs for today's stage j ([] = none sent)
 *   wells[i].ahead     QCs with no stage on today's board: for a stage not done yet, or still waiting from an earlier day
 *   wells[i].missing   stage numbers with no QC, earlier days included
 *   loose              waiting QCs whose well isn't on the board
 * Each run gets its own QC, so a stage that's on the board twice (a rerun) needs two.
 */
function match(board, qcs) {
  const list = qcs.filter(q => Date.parse(q.submittedAt) >= (board.since || 0));
  const wells = board.wells.map(w => {
    const mine = list.filter(q => wellKey(q.well) === wellKey(w.name)), used = new Set(), missing = [];
    const place = (stages, from) => stages.map((num, j) => {
      const b = base(num), left = mine.filter(q => !used.has(q) && base(q.stage) === b);
      const last = !stages.slice(j + 1).some(x => base(x) === b), got = last ? left : left.slice(0, 1);
      got.forEach(q => used.add(q));
      if (!got.length && !(b < from)) missing.push(num);
      return got;
    });
    const nums = mine.map(q => base(q.stage)).filter(n => !isNaN(n)), first = nums.length ? Math.min(...nums) : Infinity;
    // Reruns can be on another day than the first run, so an earlier day's stage takes its QC first.
    const early = place(w.earlier || [], first), rows = place(w.stages, 0);
    const done = Math.max(0, ...[...w.stages, ...(w.earlier || [])].map(base).filter(n => !isNaN(n)));
    const waitingEarly = early.flat().filter(q => !q.signedAt);
    const ahead = [...waitingEarly, ...mine.filter(q => !used.has(q) && (!q.signedAt || base(q.stage) > done))]
      .map(q => ({q, next: base(q.stage) > done})).sort((a, b) => base(a.q.stage) - base(b.q.stage));
    return {name: w.name, rows, ahead, missing, any: mine.length > 0};
  });
  const known = new Set(board.wells.map(w => wellKey(w.name)));
  const started = wells.some(w => w.any);
  if (!started) wells.forEach(w => { w.missing = [] });
  return {started, wells, loose: list.filter(q => !q.signedAt && !known.has(wellKey(q.well)))};
}
const waiting = qcs => qcs.filter(q => !q.signedAt);

/* ---------- on the board ---------- */
const grid = document.getElementById("grid");
if (!grid) return {call, match, snapshot, base, wellKey, esc, KEY};

document.head.insertAdjacentHTML("beforeend", `<style>
.srow{display:flex;gap:4px;align-items:stretch}.srow .stg{flex:1;min-width:0;width:auto}
.qct{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:0 7px;font-size:12px;font-weight:700;border-radius:8px;white-space:nowrap}
.qct.ok{color:light-dark(#0f6631,#8fe3ae);background:var(--greenBg);border-color:light-dark(#8fd1a6,#2f6b47)}
.qct.wait{color:#3d2a00;background:#ffd75e;border-color:#d9a400}
.qct.none{color:#fff;background:#c41f2e;border-color:#c41f2e;min-width:0}
.qcc{display:flex;flex-direction:column;align-items:stretch;gap:0;text-align:left;border:2px dashed #d9a400;border-radius:8px;padding:4px 6px;min-height:0;background:light-dark(#fff6d9,#3a2f10)}
.qcc.ok{border-color:light-dark(#6dbf8a,#2f6b47);background:var(--greenBg)}
.qcc small{font-size:11px;color:var(--mute)}.qcc span{display:flex;justify-content:space-between;align-items:center;gap:4px;font-weight:700}
.qcbar{display:flex;align-items:center;gap:8px 10px;flex-wrap:wrap;border:1px solid var(--line);border-radius:10px;padding:6px 10px;margin-bottom:10px;font-size:14px}
.qcbar.w{border-color:#d9a400;background:light-dark(#fff6d9,#3a2f10)}
.qcbar .t{flex:1;min-width:150px}.qcbar .no{color:var(--red);font-weight:700}.qcbar button{min-height:34px;font-size:14px}
</style>`);
const bar = document.createElement("div"); bar.className = "qcbar"; bar.hidden = true;
grid.before(bar);

// Only a unit's own sign-in gets all of the unit's QCs, so only there does an empty stage mean "No QC".
let S = null, data = get(KEY), last = 0, busy = false, timer = 0;
const open = id => { location.href = "qc.html?from=board" + (id ? "#" + id : "") };
const word = q => q.signedAt ? "✓ QC" : "Wait";
const tip = q => `QC for ${q.well} stage ${q.stage}: ${q.signedAt ? "approved" + (q.supName ? " by " + q.supName : "") : "waiting for a supervisor's PIN"}`;
const tag = list => {
  if (!list.length) return `<button type="button" class="qct none" data-qc="" title="No QC has been sent for this stage" aria-label="No QC">No QC</button>`;
  const q = list.find(x => !x.signedAt) || list[list.length - 1];
  return `<button type="button" class="qct ${q.signedAt ? "ok" : "wait"}" data-qc="${esc(q.id)}" title="${esc(tip(q))}" aria-label="${esc(tip(q))}">${word(q)}${list.length > 1 ? " " + list.length : ""}</button>`;
};

function paint(state) {
  if (state) { S = state; share() }
  try { draw() } catch (e) { console.error("QC tags", e); bar.hidden = true }
}
function draw() {
  bar.hidden = true;
  if (!S || !data) return;
  const m = match(snapshot(S), data.qcs), wait = waiting(data.qcs).length, none = !data.unit ? 0 : m.wells.reduce((n, w) => n + w.missing.length, 0);
  if (!m.started && !wait) return;
  bar.hidden = false; bar.className = "qcbar" + (wait ? " w" : "");
  bar.innerHTML = `<span class="t">${wait ? `<b>${wait} QC${wait > 1 ? "s" : ""} waiting for approval</b>` : "All QCs sent so far are approved"}${none ? ` · <span class="no">${none} stage${none > 1 ? "s have" : " has"} no QC</span>` : ""}</span><button type="button" data-qc="" class="${wait ? "primary" : ""}">${wait ? "Review QCs" : "See QCs"}</button>`;
  if (!m.started) return;
  m.wells.forEach((w, i) => {
    const el = grid.querySelector(`.well[data-w="${i}"]`); if (!el) return;
    w.rows.forEach((list, j) => {
      const b = el.querySelector(`.stg[data-s="${j}"]`); if (!b || (!list.length && !data.unit) || b.parentNode.classList.contains("srow")) return;
      const r = document.createElement("div"); r.className = "srow"; b.before(r); r.append(b); r.insertAdjacentHTML("beforeend", tag(list));
    });
    el.querySelectorAll(".qcc").forEach(x => x.remove());
    el.querySelector(".add").insertAdjacentHTML("beforebegin", w.ahead.map(({q, next}) =>
      `<button type="button" class="qcc ${q.signedAt ? "ok" : ""}" data-qc="${esc(q.id)}" title="${esc(tip(q))}"><small>${next ? "QC in for" : "Earlier stage"}</small><span>${esc(q.stage)}<em style="font-style:normal;font-size:12px">${word(q)}</em></span></button>`).join(""));
  });
}
// Before the board's own click handling, so a tag never opens the stage window.
const click = e => { const b = e.target.closest("[data-qc]"); if (!b) return; e.stopPropagation(); open(b.dataset.qc) };
grid.addEventListener("click", click, true); bar.addEventListener("click", click);

async function load() {
  if (busy || navigator.onLine === false || !window.BorealSignin?.user) return;
  busy = true; last = Date.now();
  const who = BorealSignin.user.email;
  try { const j = await call("/list"); data = {who, unit: j.me.unit, qcs: j.qcs, at: Date.now()}; set(KEY, data); redraw() }
  catch (e) { if (e.status === 401 || e.status === 404) { data = null; redraw() } } // otherwise keep showing the last answer
  busy = false;
}
// Draw again from scratch: the board redraws its columns, then calls paint().
function redraw() { grid.querySelectorAll(".srow").forEach(r => r.replaceWith(r.querySelector(".stg"))); grid.querySelectorAll(".qcc").forEach(x => x.remove()); paint() }

/* the board's job, wells and stages: a few seconds after the last change, and again every few hours while open */
function share() { clearTimeout(timer); timer = setTimeout(send, 4000) }
async function send() {
  if (!S || navigator.onLine === false || !window.BorealSignin?.user) return;
  const now = {who: BorealSignin.user.email, ...snapshot(S)};
  // A blank, untouched board is never sent, so a second PC doesn't overwrite the unit's board.
  const used = now.job.company.trim() || now.job.pad.trim() || now.wells.some(w => w.stages.length || w.earlier.length || !/^well \d+$/i.test(w.name.trim()));
  if (!used) return;
  const {at, ...old} = get(SENT) || {};
  if (JSON.stringify(old) === JSON.stringify(now) && Date.now() - at < RESEND) return;
  const {who, ...body} = now;
  try { await call("/board", body); set(SENT, {...now, at: Date.now()}) } catch (e) {}
}
// Typing a company or pad saves the board without redrawing it, so paint() doesn't run.
document.addEventListener("input", e => { if (e.target.closest?.("#pJob")) share() });

addEventListener("borealsignin", e => {
  if (!e.detail) return;
  if (data && data.who !== e.detail.email) { data = null; redraw() } // someone else signed in on this PC
  load(); share();
});
addEventListener("online", () => { load(); share() });
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - last > 20e3) load() });
setInterval(() => { load(); send() }, EVERY);
return {call, match, snapshot, base, wellKey, esc, KEY, paint};
})();
