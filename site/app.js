// Break the webhook: replays stutter's recorded results for real apps.
// Every outcome shown comes from a results.json written by `stutter hunt`;
// this file only looks them up. Nothing is simulated.
"use strict";

const REPO = "https://github.com/Leo-Zh9/stutter";

// Which recorded runs each app shows. Paths are relative to the site root,
// where the Pages workflow copies them from the repository unchanged.
const RUNS = {
  "better-auth": [
    { label: "better-auth 1.7.30", note: "@better-auth/stripe built from better-auth main at 8f192d7", trace: "targets/react-starter-kit/trace.jsonl", results: "targets/react-starter-kit/hunt-ba1730-main/results.json", hunt: "targets/react-starter-kit/hunt-ba1730-main" },
    { label: "with my fix for cause 2", note: "@better-auth/stripe built from fix/stripe-deleted-before-created at 38cf6e1 (PR #13458). 13 reorders still fail, against 15 without it. None of them comes down to cause 2 any more: the deleted-first pairs now fail only through a later event the fix doesn't touch.", trace: "targets/react-starter-kit/trace.jsonl", results: "targets/react-starter-kit/hunt-ba1730-fix/results.json", hunt: "targets/react-starter-kit/hunt-ba1730-fix" },
  ],
  "saas-starter": [{ label: "main @ 6e33e58", trace: "targets/saas-starter/trace.jsonl", results: "targets/saas-starter/hunt/results.json", hunt: "targets/saas-starter/hunt" }],
  "boxyhq": [{ label: "main @ abc9b68", trace: "targets/boxyhq/trace.jsonl", results: "targets/boxyhq/hunt/results.json", hunt: "targets/boxyhq/hunt" }],
  "paykit": [{ label: "main @ c7572ff", trace: "targets/paykit/trace.jsonl", results: "targets/paykit/hunt/results.json", hunt: "targets/paykit/hunt" }],
};

const state = { status: null, target: null, run: 0, data: {}, mode: "swap", picked: null, order: null, fault: null };

const $ = (sel, el = document) => el.querySelector(sel);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
};

async function loadJSON(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}
async function loadTrace(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  const text = await res.text();
  return text.split("\n").filter(Boolean).map((line) => {
    const r = JSON.parse(line);
    const body = typeof r.body === "string" ? JSON.parse(r.body) : r.body;
    const obj = body.data.object;
    return { seq: r.seq, type: body.type.replace("customer.subscription.", ""), sub: obj.id, customer: obj.customer, status: obj.status, cancelAtPeriodEnd: obj.cancel_at_period_end };
  });
}

// The schedules stutter ran, as stutter derives them: every lost and crash point
// it fired, and every reorder of two events about the same customer.
function schedules(events, results) {
  const byCustomer = {};
  for (const e of events) (byCustomer[e.customer] ||= []).push(e.seq);
  const pairs = [];
  for (const seqs of Object.values(byCustomer))
    for (let i = 0; i < seqs.length; i++) for (let j = i + 1; j < seqs.length; j++) pairs.push(`reorder(#${seqs[i]},#${seqs[j]})`);
  const failing = {};
  for (const f of results.findings) for (const fault of f.found_by_single_faults) (failing[fault] ||= []).push(f);
  const noop = new Set(results.no_op_reorder_pairs || []);
  const reorder = results.by_fault_type.reorder;
  // Only claim a passing pair when the pairs derived here are exactly the ones stutter counted.
  const pairsMatch = reorder && reorder.run === pairs.length && reorder.n_fired === reorder.run;
  const lost = results.by_fault_type.lost;
  const lostAllFired = lost && lost.run === events.length && lost.n_fired === lost.run;
  return { pairs: new Set(pairs), failing, noop, pairsMatch, lostAllFired };
}

function outcome(fault) {
  const { sched, results } = state.data[key()];
  if (sched.failing[fault]) return { kind: "fail", findings: sched.failing[fault] };
  if (fault.startsWith("reorder")) {
    if (!sched.pairs.has(fault)) return { kind: "notrun", why: "stutter only reorders two events about the same customer, the only order Stripe leaves undefined that matters to one record." };
    if (!sched.pairsMatch) return { kind: "unknown" };
    if (sched.noop.has(fault)) return { kind: "noop" };
    return { kind: "pass" };
  }
  if (fault.startsWith("lost")) return sched.lostAllFired ? { kind: "pass" } : { kind: "unknown" };
  return { kind: "unknown" };
}

function key() { return `${state.target}/${state.run}`; }

async function ensureData() {
  const k = key();
  if (state.data[k]) return state.data[k];
  const run = RUNS[state.target][state.run];
  const [events, results] = await Promise.all([loadTrace(run.trace), loadJSON(run.results)]);
  const d = { events, results, sched: schedules(events, results) };
  state.data[k] = d;
  return d;
}

function customerIndex(events) {
  const ids = [...new Set(events.map((e) => e.customer))];
  return Object.fromEntries(ids.map((c, i) => [c, i]));
}

function eventLabel(e) {
  return `${e.type} ${e.sub}`;
}

function renderTabs() {
  const nav = $("#tabs");
  nav.replaceChildren(...state.status.targets.map((t) =>
    h("button", { class: "tab" + (t.id === state.target ? " on" : ""), "aria-pressed": t.id === state.target ? "true" : "false", onclick: () => select(t.id) }, t.title)));
}

async function select(id, run = 0) {
  state.target = id; state.run = run; state.picked = null; state.fault = null; state.order = null;
  state.mode = "swap";
  renderTabs();
  $("#app").replaceChildren(h("p", { class: "loading" }, "Loading the recorded runs…"));
  try {
    await ensureData();
  } catch (err) {
    $("#app").replaceChildren(h("p", { class: "error" }, `Couldn't load this run: ${err.message}`));
    return;
  }
  render();
  history.replaceState(null, "", `#${id}${run ? "/" + run : ""}`);
}

function render() {
  const t = state.status.targets.find((x) => x.id === state.target);
  const runs = RUNS[state.target];
  const run = runs[state.run];
  const { events, results, sched } = state.data[key()];
  const cidx = customerIndex(events);
  const order = state.order || events.map((e) => e.seq);
  const crashFaults = Object.keys(sched.failing).filter((f) => f.startsWith("crash"));
  const hasCrash = crashFaults.length > 0;

  const intro = h("section", { class: "intro" },
    h("h2", {}, t.title),
    t.via ? h("p", { class: "small" }, `Through ${t.via}.`) : null,
    h("p", {}, `${events.length} Stripe subscription events across ${Object.keys(cidx).length} customers, recorded once in Stripe's order. In that order every delivery got a 2xx and the database ended in the right state.`),
    runs.length > 1 ? h("div", { class: "runs", role: "group", "aria-label": "Version" },
      runs.map((r, i) => h("button", { class: "chip" + (i === state.run ? " on" : ""), "aria-pressed": i === state.run ? "true" : "false", onclick: () => select(state.target, i) }, r.label))) : null,
    run.note ? h("p", { class: "small" }, run.note) : null,
    h("p", { class: "small" }, "Totals for this run: ",
      Object.entries(results.by_fault_type).map(([k, v]) => `${k} ${v.failed} of ${v.n_fired} failed`).join(", "), ". ",
      h("a", { href: `${REPO}/blob/main/${t.doc}` }, "Write-up and issue drafts"), "."));

  const modes = h("div", { class: "modes", role: "group", "aria-label": "Fault" },
    modeButton("swap", "Swap two"),
    modeButton("lost", "Deliver twice"),
    hasCrash ? modeButton("crash", "Crash after commit") : null);
  const hint = h("p", { class: "hint" }, {
    swap: state.picked == null ? "Tap an event, then another event for the same customer, to deliver them in the other order." : "Now tap another event for the same customer.",
    lost: "Tap an event. Its 200 never reaches Stripe, so Stripe delivers it again.",
    crash: "Tap a highlighted event. The app is killed right after its first commit for that event, restarted, and Stripe delivers it again.",
  }[state.mode]);

  const list = h("ol", { class: "events" }, order.map((seq) => {
    const e = events.find((x) => x.seq === seq);
    const ci = cidx[e.customer];
    const picked = state.picked != null && state.picked === seq;
    const pickedE = state.picked != null ? events.find((x) => x.seq === state.picked) : null;
    const dim = state.mode === "swap" && pickedE && pickedE.customer !== e.customer;
    const crashable = state.mode === "crash" && crashFaults.includes(`crash(#${seq}@commit1)`);
    const disabled = dim || (state.mode === "crash" && !crashable);
    const inFault = state.fault && faultSeqs(state.fault).includes(seq);
    return h("li", {},
      h("button", {
        class: `event c${ci % 6}` + (picked ? " picked" : "") + (disabled ? " dim" : "") + (inFault ? " infault" : ""),
        disabled: disabled ? true : false,
        onclick: () => tap(seq),
        "aria-label": `Event ${seq}: ${e.type} ${e.sub}, status ${e.status}, customer ${e.customer}`,
      },
        h("span", { class: "seq" }, `#${seq}`),
        h("span", { class: "what" }, h("b", {}, e.type), " ", h("code", {}, e.sub)),
        h("span", { class: "status" }, e.status + (e.cancelAtPeriodEnd ? ", cancels at period end" : "")),
        h("span", { class: "cust" }, e.customer)));
  }));

  const result = state.fault ? renderOutcome(t, run) : null;
  const controls = h("div", { class: "controls" },
    state.fault || state.picked != null ? h("button", { class: "link", onclick: reset }, "Back to Stripe's order") : null);

  $("#app").replaceChildren(intro, modes, hint, result, controls, list);
  if (result && state.scroll) { result.scrollIntoView({ behavior: "smooth", block: "nearest" }); state.scroll = false; }
}

function modeButton(mode, label) {
  return h("button", { class: "chip" + (state.mode === mode ? " on" : ""), "aria-pressed": state.mode === mode ? "true" : "false", onclick: () => { state.mode = mode; state.picked = null; render(); } }, label);
}

function faultSeqs(fault) {
  return [...fault.matchAll(/#(\d+)/g)].map((m) => Number(m[1]));
}

function reset() { state.picked = null; state.fault = null; state.order = null; render(); }

function tap(seq) {
  const { events } = state.data[key()];
  if (state.mode === "swap") {
    if (state.picked == null || state.fault) { state.fault = null; state.order = null; state.picked = seq; render(); return; }
    if (state.picked === seq) { state.picked = null; render(); return; }
    const a = Math.min(state.picked, seq), b = Math.max(state.picked, seq);
    const order = events.map((e) => e.seq);
    order[order.indexOf(a)] = b; order[order.indexOf(b)] = a;
    state.order = order; state.fault = `reorder(#${a},#${b})`; state.picked = null; state.scroll = true;
  } else if (state.mode === "lost") {
    state.order = null; state.fault = `lost(#${seq})`; state.scroll = true;
  } else {
    state.order = null; state.fault = `crash(#${seq}@commit1)`; state.scroll = true;
  }
  render();
}

function renderOutcome(t, run) {
  const o = outcome(state.fault);
  const label = h("p", { class: "fault" }, h("code", {}, state.fault));
  if (o.kind === "pass") return h("section", { class: "outcome pass", "aria-live": "polite" }, label,
    h("h3", {}, "Same final state as Stripe's order."), h("p", {}, "stutter ran this exact fault on the app and compared the whole database with the fault-free run. Nothing differed."));
  if (o.kind === "noop") return h("section", { class: "outcome noop", "aria-live": "polite" }, label,
    h("h3", {}, "Same final state, but it proves little."), h("p", {}, "Dropping both of these events also leaves the final state unchanged, so their order couldn't have mattered here. stutter reports these separately rather than counting them as passes."));
  if (o.kind === "notrun") return h("section", { class: "outcome notrun", "aria-live": "polite" }, label, h("h3", {}, "Not run."), h("p", {}, o.why));
  if (o.kind === "unknown") return h("section", { class: "outcome notrun", "aria-live": "polite" }, label,
    h("h3", {}, "Ran, but this run's report lists only the faults that failed."), h("p", {}, "This one isn't among them, and the counts don't let me say which passing runs this was, so I won't claim a result."));
  const f = o.findings[0];
  const causeId = ((t.run_faults || {})[run.hunt] || {})[state.fault] || t.faults[state.fault];
  const cause = causeId && t.causes[causeId];
  const diff = (typeof f.diff === "string" ? JSON.parse(f.diff) : f.diff).map((d) => ({ ...d, row: JSON.parse(d.row) }));
  const crash = state.fault.startsWith("crash");
  return h("section", { class: "outcome fail", "aria-live": "polite" }, label,
    h("h3", {}, "The database ended in a different state."),
    h("p", { class: "small" }, crash ? "The app was restarted and the event redelivered, as Stripe would, before the database was compared." : "Any delivery that didn't get a 2xx was retried, as Stripe would, before the database was compared."),
    rowsTable(diff),
    h("details", { open: true }, h("summary", {}, "Smallest version"),
      h("ol", { class: "steps" }, f.delivery_order.map((s) => h("li", {}, s.replace(/#(\d+)/g, (m, n) => `${m} ${eventShort(Number(n))}`)))),
      h("p", { class: "small" }, `Reproduced in ${f.reproduced_in_replays} of ${f.replays} fresh replays` + (f.reproduced_by_repro_sh >= 0 ? `, and by its curl script in ${f.reproduced_by_repro_sh} of ${f.replays}. ` : ". A crash can't be scripted with curl. "),
        f.reproduced_by_repro_sh >= 0 ? h("a", { href: `${REPO}/tree/main/${run.hunt}/${f.dir}` }, "repro.sh and the event bodies")
          : h("a", { href: `${REPO}/tree/main/targets/paykit/repro-claim` }, "A repro that sets up the state the crash leaves"))),
    cause ? h("div", { class: "cause" },
      h("p", {}, h("b", {}, "Why: "), cause.text),
      h("p", {}, h("b", {}, "Upstream: "), cause.status, cause.upstream ? [" · ", h("a", { href: cause.upstream }, cause.upstream.replace("https://github.com/", ""))] : null)) : null);
}

function eventShort(seq) {
  const e = state.data[key()].events.find((x) => x.seq === seq);
  return e ? `(${e.type} ${e.sub}, ${e.status})` : "";
}

function rowsTable(diff) {
  // One comparison per table: rows the fault-free run has (-) against rows this run has (+).
  const tables = [...new Set(diff.map((d) => d.table))];
  return h("div", {}, tables.map((name) => {
    const s = diff.filter((d) => d.table === name && d.sign === "-").map((d) => d.row);
    const g = diff.filter((d) => d.table === name && d.sign === "+").map((d) => d.row);
    const cols = [...new Set([...s, ...g].flatMap((r) => Object.keys(r)))];
    // Show the columns that differ, plus whatever identifies the row.
    const differs = cols.filter((c) => new Set([...s, ...g].map((r) => JSON.stringify(r[c]))).size > 1);
    const ident = ["stripe_subscription_id", "stripeSubscriptionId", "stripe_event_id", "id", "stripe_customer_id", "customerId"]
      .filter((c) => cols.includes(c) && !differs.includes(c)).slice(0, 1);
    const show = [...ident, ...differs];
    const table = (title, rows, cls) => h("div", { class: `rows ${cls}` },
      h("h4", {}, title),
      rows.length ? h("div", { class: "scroll" }, h("table", {},
        h("thead", {}, h("tr", {}, show.map((c) => h("th", {}, c)))),
        h("tbody", {}, rows.map((r) => h("tr", {}, show.map((c) => h("td", { class: differs.includes(c) ? "d" : "" }, fmt(r[c])))))))) : h("p", { class: "small" }, "no row"));
    return h("div", { class: "tablediff" }, h("p", { class: "tname" }, h("code", {}, name)),
      h("div", { class: "compare" }, table("Fault-free run", s, "should"), table("This run", g, "got")));
  }));
}

function fmt(v) {
  if (v === null || v === undefined) return "null";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

(async function main() {
  try {
    state.status = await loadJSON("upstream-status.json");
  } catch (err) {
    $("#app").replaceChildren(h("p", { class: "error" }, `Couldn't load the data: ${err.message}`));
    return;
  }
  $("#checked").textContent = state.status.checked;
  const fromHash = () => {
    const [id, run] = location.hash.slice(1).split("/");
    const known = state.status.targets.some((t) => t.id === id);
    const target = known ? id : state.status.targets[0].id;
    const r = known && RUNS[id][Number(run)] ? Number(run) : 0;
    if (target !== state.target || r !== state.run) select(target, r);
  };
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();
