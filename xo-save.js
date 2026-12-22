/* Saves the board's crew change (XO) notes to api.borealpd.com by itself (boreal-api, src/apps/xonotes.js).
   The board hands over each shift's notes a few seconds after a change (XOSave.put). They are kept in this PC's queue until
   the server has them, so nothing is lost with no signal or when the board is closed. The XO Notes page is notes.html.
   If anything here fails, the board itself carries on. */
window.XOSave = (() => {
"use strict";
const API = "https://api.borealpd.com/xo/save", KEY = "whiteboard.xoq", RETRY = 60e3, MAX = 200, SEND = 20;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) } catch (e) { return null } };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(Q)) } catch (e) {} };
/* q: shifts waiting to go, by "job|date|sh|part". seen: what was last handed over, so only changes are sent.
   job: the board's current job. jobSent: the job details the server last got. closed: finished jobs it hasn't been told about.
   unit: the unit sign-in that last saved from this PC. at: when everything was last saved. */
const Q = Object.assign({q: {}, seen: {}, job: null, jobSent: "", closed: {}, unit: "", at: 0}, load());
let busy = false, failed = false, notUnit = "", typing = false, onOther = null;

const me = () => window.BorealSignin?.user?.email || "";
const details = j => j ? JSON.stringify(j) : "";
const jobNew = () => !!Q.job && Q.jobSent !== details(Q.job) && (Q.known === Q.job.id || Q.start === Q.job.id); // a job with no notes yet isn't sent, unless People was opened
const mine = r => !r.who || r.who === me();
const waiting = () => Object.keys(Q.q).length > 0 || Object.keys(Q.closed).length > 0 || jobNew();

/** job: {id, company, pad, trailer, now:{date, sh}}; notes: what each XO tab holds, empty ones left out. */
function put(job, notes) {
  Q.job = job;
  for (const n of notes) {
    const key = [job.id, n.date, n.sh, n.part].join("|"), text = JSON.stringify(n);
    if (Q.seen[key] === text) continue;
    delete Q.seen[key]; Q.seen[key] = text; // newest last
    Q.q[key] = {job, n: {...n, edited: Date.now()}, who: Q.unit};
  }
  for (const k of Object.keys(Q.seen).slice(0, -8)) delete Q.seen[k];
  for (const k of Object.keys(Q.q).slice(0, -MAX)) delete Q.q[k];
  typing = false; store(); paint();
}
/** The crew pressed New job: the old one is finished once its last notes are in. */
function close(job) { if (Q.known === job.id || Object.values(Q.q).some(r => r.job.id === job.id)) { Q.closed[job.id] = job; store() } }

/** Puts the board's job online before any notes are written, so people can be added to it. "" when it's there, or why it isn't. */
async function start() {
  Q.start = Q.job.id; notUnit = "";
  for (let i = 0; busy && i < 40; i++) await new Promise(r => setTimeout(r, 250));
  Q.jobSent = ""; // always ask the server, so a board copied from another unit's PC is noticed
  await flush();
  return Q.known === Q.job.id && !jobNew() ? "" : notUnit ? "unit" : "offline";
}

async function flush() {
  if (busy || !waiting() || !me() || navigator.onLine === false || notUnit === me()) return paint();
  const sent = Object.entries(Q.q).filter(([, r]) => mine(r)).slice(0, SEND), jobs = {}, cur = Q.job;
  const add = (j, more) => jobs[j.id] ||= {id: j.id, company: j.company, pad: j.pad, trailer: j.trailer, now: null, notes: [], ...more};
  for (const [, r] of sent) add(r.job).notes.push(r.n);
  const all = sent.length === Object.keys(Q.q).length, closed = all ? Object.values(Q.closed) : [];
  closed.forEach(j => { add(j).closed = true });
  if (cur && (jobs[cur.id] || jobNew())) Object.assign(add(cur), {company: cur.company, pad: cur.pad, trailer: cur.trailer, now: cur.now, current: true, closed: false, start: Q.start === cur.id});
  if (!Object.keys(jobs).length) return paint();
  busy = true; paint();
  try {
    const r = await fetch(API, {method: "POST", credentials: "include", headers: {"Content-Type": "text/plain;charset=utf-8"}, body: JSON.stringify({jobs: Object.values(jobs)})});
    const j = await r.json();
    if (j.code === "not_unit") { notUnit = me(); throw 0 }
    if (!j.ok) throw 0;
    for (const [k, r] of sent) if (Q.q[k]?.n.edited === r.n.edited) delete Q.q[k]; // changed again meanwhile: it goes next time
    closed.forEach(j => { delete Q.closed[j.id] });
    if (cur && j.other.includes(cur.id)) { Q.known = ""; onOther?.() } // this board came from another unit's PC: it needs its own job
    else if (cur && jobs[cur.id]) { Q.known = cur.id; Q.jobSent = details(cur); if (jobs[cur.id].start) Q.start = "" }
    Q.unit = me(); Q.at = Date.now(); failed = false; store();
  } catch (e) { failed = true }
  busy = false; paint();
  if (!failed && waiting() && Object.values(Q.q).some(mine)) setTimeout(flush, 500);
}

const time = t => new Date(t).toLocaleTimeString([], {hour: "numeric", minute: "2-digit"});
function paint() {
  const el = document.getElementById("xoState"); if (!el) return;
  const [cls, text] = notUnit && notUnit === me() ? ["w", "Kept on this PC. Sign in as the unit to save online"]
    : typing || waiting() ? navigator.onLine === false || !me() ? ["w", "No internet, kept on this PC"] : failed ? ["w", "Not online yet, kept on this PC"] : ["", "Saving"]
    : Q.at ? ["ok", "Saved " + (new Date(Q.at).toDateString() === new Date().toDateString() ? "" : new Date(Q.at).toLocaleDateString([], {month: "short", day: "numeric"}) + " ") + time(Q.at)] : ["", ""];
  el.className = "xost " + cls; el.textContent = text; el.hidden = !text;
}
addEventListener("online", flush); addEventListener("offline", paint);
addEventListener("borealsignin", () => { notUnit = ""; flush() });
setInterval(flush, RETRY);
/** The job this board last saved under, for a board that has no job id of its own yet. */
const lastJob = () => Q.job && !Q.closed[Q.job.id] ? Q.job : null;
return {put, close, start, lastJob, flush, paint, typing() { typing = true; paint() }, set onOther(f) { onOther = f }};
})();
