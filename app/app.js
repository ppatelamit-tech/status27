/* Status 27 — status dynamics, trained. Vanilla JS, hash router, localStorage. No build step.
   Two strips: the 27 moves (data/connection.js) and the control strip (data/strip.js): what a person sets while making a move.
   Two activities: Practice (a scenario and a move; plan the settings in focus, say it, then hold it when they push back)
   and Log (a real conversation: what you set, what they did, whether you held).
   The full seven-domain suite this replaced is archived, still runnable, under /suite/. */
(function () {
  "use strict";
  const CN = window.ASCENT_CONNECTION, ST = window.S27_STRIP;
  const KEY = "status27-v1";
  const app = document.getElementById("app");

  // ---------- state ----------
  function fresh() { return { v: 1, app: "status27", started: Date.now(), focus: null, practice: { mode: "type", runs: [] }, drills: [], log: [], theme: "auto", testMode: location.search.includes("test") }; }
  function load() { try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch { return null; } }
  function save(quiet) { st.updated = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} if (!quiet) try { window.dispatchEvent(new CustomEvent("ascent:save")); } catch {} }
  function replaceState(obj) { st = obj; normalise(); save(true); applyTheme(); render(); }
  let st = load() || fresh();
  function normalise() { if (!st || st.app !== "status27") st = fresh(); st.practice = st.practice || { mode: "type", runs: [] }; st.practice.runs = st.practice.runs || []; st.drills = st.drills || []; st.log = st.log || []; st.theme = st.theme || "auto"; }
  normalise();
  function applyTheme() { const hr = new Date().getHours(); const on = st.theme === "dark" || (st.theme === "auto" && (hr >= 20 || hr < 6)); document.documentElement.classList.toggle("night", on); }

  // ---------- dom helpers ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const k in attrs || {}) { const v = attrs[k]; if (k === "class") el.className = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else if (k === "style" && typeof v === "object") Object.assign(el.style, v); else if (v != null && v !== false) el.setAttribute(k, v === true ? "" : v); }
    kids.flat(Infinity).forEach(k => { if (k == null || k === false) return; el.appendChild(typeof k === "string" || typeof k === "number" ? document.createTextNode(String(k)) : k); });
    return el;
  }
  function em(text) { return text.split(/\*(.+?)\*/).map((p, i) => i % 2 ? h("span", { class: "display-em" }, p) : p); }
  function topline(pct, where, onBack) { return h("div", { class: "topline" }, h("button", { class: "back", "aria-label": "Back", onclick: onBack || (() => history.back()) }, "←"), h("div", { class: "bar" }, h("div", { style: { width: pct + "%" } })), h("div", { class: "where" }, where)); }
  function screen(cls, ...kids) { return h("section", { class: "screen " + (cls || "") }, ...kids); }
  function nav(hash) { const target = "#" + hash; if (location.hash === target) render(); else location.hash = hash; }
  function fmtDate(ts) { return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" }); }
  // Collapsed fine print behind a link-styled summary.
  const MORE = window.ASCENT_MORE = function (label, ...content) { const d = h("details", { class: "more" }); d.append(h("summary", {}, label), h("div", { class: "more-body" }, ...content)); return d; };
  // Select, then Next: a tap marks the choice and reveals one Next button.
  const SETTLE = window.ASCENT_SETTLE = function (ev, fn, label) { const btn = ev.currentTarget; const grp = btn.closest(".options") || btn.parentElement; [...grp.children].forEach(b => b.setAttribute && b.setAttribute("aria-checked", "false")); btn.setAttribute("aria-checked", "true"); grp._next = fn; let row = grp.nextElementSibling; if (!row || !row.classList.contains("next-row")) { row = h("div", { class: "actions next-row" }, h("button", { class: "btn btn-primary", onclick: () => { if (grp._next) { const f = grp._next; grp._next = null; f(); } } }, label || "Next")); grp.after(row); } };
  function options(list, onPick, label) { return h("div", { class: "options", role: "radiogroup" }, ...list.map(([v, t, sub]) => h("button", { class: "opt", role: "radio", "aria-checked": "false", onclick: ev => SETTLE(ev, () => onPick(v), label) }, h("span", { class: "dot" }), h("span", {}, t, sub ? h("span", { class: "opt-sub" }, sub) : null)))); }
  // One row of chips with a label; shows the picked setting's signal line underneath when given.
  function chipRow(lbl, opts, value, onPick) { const sig = h("p", { class: "sig" }); const c = h("div", { class: "chips" }); const set = v => { [...c.children].forEach((x, i) => x.setAttribute("aria-checked", String(opts[i][0] === v))); const o = opts.find(o => o[0] === v); sig.textContent = o && o[2] ? o[2] : ""; sig.hidden = !sig.textContent; }; opts.forEach(([v, label]) => c.append(h("button", { class: "chip", role: "radio", "aria-checked": "false", onclick: () => { onPick(v); set(v); } }, label))); set(value); return h("div", { class: "el-block" }, h("label", { class: "lbl" }, lbl), c, sig); }
  function ta(ph, val) { const t = h("textarea", { placeholder: ph, maxlength: 2000 }); if (val) t.value = val; return t; }

  // ---------- the two strips ----------
  const E = n => CN.enactments.find(e => e.n === n);
  const lever = id => CN.levers.find(l => l.id === id);
  const stanceLine = e => `${CN.axes.you[e.you]}, ${CN.axes.other[e.other]}: ${CN.axes.shift[e.shift]}${e.toHigh ? " to high" : ""}.`;
  const VAL = { Healing: "var(--em)", Neutral: "#9AA3B2", Risky: "var(--accent)", Harmful: "#A34457" };
  function eCard(e, full) { return h("div", { class: "callout", style: { borderLeft: `3px solid ${VAL[e.valence]}` } }, h("h3", {}, `#${e.n} ${e.name}`, h("span", { style: { color: "var(--t-faint)", fontWeight: 400 } }, ` · ${e.valence}`)), h("div", {}, stanceLine(e)), h("div", { class: "fine", style: { marginTop: "6px" } }, "Lever: " + e.levers.map(l => lever(l).name).join(", ")), full ? h("div", { style: { marginTop: "8px" } }, e.note) : null, full ? h("div", { class: "fine", style: { marginTop: "6px", fontStyle: "italic" } }, e.founder) : null); }
  const cluster = id => ST.clusters.find(c => c.id === id);
  const element = (cid, eid) => { const c = cluster(cid); return c && c.elements.find(x => x.id === eid); };
  const setting = (el, sid) => el && el.sets.find(s => s[0] === sid);
  function focusEls() { const f = st.focus; if (!f) return []; return (f.elements || []).map(id => element(f.cluster, id)).filter(Boolean); }
  const weekStart = () => { const f = st.focus; return f ? f.since : 0; };
  const weekNo = () => st.focus ? Math.floor((Date.now() - st.focus.since) / (7 * 864e5)) + 1 : 0;
  function tally() { const from = weekStart(); const runs = st.practice.runs.filter(r => r.at >= from); const logs = st.log.filter(l => l.at >= from); const pushed = runs.filter(r => r.push && r.push.held != null); return { runs: runs.length, logs: logs.length, pushed: pushed.length, held: pushed.filter(r => r.push.held >= 2).length + logs.filter(l => l.held === "held").length, heldOf: pushed.length + logs.filter(l => l.held).length }; }

  // ---------- router ----------
  const routes = []; function route(re, fn) { routes.push([re, fn]); }
  function render() {
    const hash = location.hash.replace(/^#\/?/, "") || "";
    if (/^(access_token|error|error_description|type|refresh_token|expires_in)=/.test(hash) || /[&#?]access_token=/.test(location.href) || /[?&]code=/.test(location.search)) { app.innerHTML = ""; app.append(screen("", h("p", { class: "eyebrow" }, "Account"), h("h1", {}, "Signing you in…"), h("p", { class: "help" }, "One moment. If this does not move on its own, the link may have expired: ask for a new one."), h("div", { class: "actions" }, h("a", { class: "btn btn-link", href: "#/account" }, "Account")))); return; }
    for (const [re, fn] of routes) { const m = hash.match(re); if (m) { stopSpeech(); app.innerHTML = ""; try { app.append(fn(...m.slice(1))); } catch (e) { app.append(screen("", h("h1", {}, "Something went wrong"), h("p", { class: "help" }, String(e)), h("div", { class: "actions" }, h("button", { class: "btn btn-primary", onclick: () => nav("/") }, "Home")))); console.error(e); } window.scrollTo(0, 0); return; } }
    nav("/");
  }
  window.addEventListener("hashchange", render);

  // ---------- speech ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const canSpeak = !!SR;
  let activeRec = null; function stopSpeech() { if (activeRec) { try { activeRec.onend = null; activeRec.stop(); } catch {} activeRec = null; } }
  // A mic button that dictates into a textarea. Tap to start, tap to stop.
  function dictate(tx) { if (!canSpeak) return null; let on = false, base = ""; const btn = h("button", { class: "btn", type: "button" }, "Say it instead"); btn.onclick = () => { if (on) { stopSpeech(); on = false; btn.textContent = "Say it instead"; return; } base = tx.value.trim(); const rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = "en-US"; let fin = ""; rec.onresult = ev => { let interim = ""; for (let i = ev.resultIndex; i < ev.results.length; i++) { const r = ev.results[i]; if (r.isFinal) fin += (fin ? " " : "") + r[0].transcript.trim(); else interim += r[0].transcript; } tx.value = [base, fin, interim].filter(Boolean).join(" "); }; rec.onerror = () => { on = false; btn.textContent = "Say it instead"; }; rec.onend = () => { if (on) { try { rec.start(); } catch {} } }; try { rec.start(); activeRec = rec; on = true; btn.textContent = "Stop listening"; } catch {} }; return btn; }

  const signedIn = () => !!(window.ASCENT_SYNC && window.ASCENT_SYNC.user);
  const aiOn = () => st.ai !== "off";
  const AI_NOTE = "What you type or say here is sent to an AI model (Anthropic's Claude) to be read against the rubric. Our server does not keep a copy. It stays in your own history on this device, and in your account if you are signed in. You can turn AI grading off in Settings.";
  // Let the person mark an AI reading as fair or off. Stored with the attempt; sent to the team without their words.
  function fairRow(kind, store, meta) {
    const wrap = h("div", { class: "fair" }); const said = h("p", { class: "fine" }); said.hidden = true;
    const send = (fair, note) => { const sb = window.ASCENT_SYNC && window.ASCENT_SYNC.client; if (!sb) return false; try { sb.from("status27_feedback").insert(Object.assign({ kind, fair, note: note || null, user_id: signedIn() ? window.ASCENT_SYNC.user.id : null }, meta)).then(() => {}, () => {}); } catch {} return true; };
    const row = chipRow("Was this reading fair?", [["fair", "Fair"], ["off", "Off"]], store.fair == null ? null : store.fair ? "fair" : "off", v => { store.fair = v === "fair"; save(); extra.innerHTML = ""; const sent = v === "fair" ? send(true) : true; said.hidden = false; said.textContent = v === "fair" ? (sent ? "Noted. Sent without your words." : "Noted on this device.") : "Noted. What did it get wrong? One line helps us tune it.";
      if (v === "off") { const inp = h("input", { type: "text", maxlength: 300, placeholder: "Optional" }); extra.append(inp, h("div", { class: "actions row" }, h("button", { class: "btn btn-link", onclick: () => { const ok = send(false, inp.value.trim()); store.fairNote = inp.value.trim(); save(); extra.innerHTML = ""; said.textContent = ok ? "Sent without your words. Thank you." : "Saved on this device."; } }, "Send"))); } });
    const extra = h("div", {}); wrap.append(row, said, extra); return wrap;
  }
  /* ================= HOME ================= */
  route(/^$/, () => {
    const B = (window.ASCENT_CONFIG || {}).brand || {}; let menuOpen = false; const menu = h("div", { class: "menu" }); menu.hidden = true;
    const head = h("div", { class: "wordmark" }, B.app || "Status 27", h("small", {}, B.tag || ""), st.focus ? h("button", { class: "more", "aria-label": "Menu", onclick: () => { menuOpen = !menuOpen; menu.hidden = !menuOpen; } }, "···") : null);
    if (!st.focus) {
      const el = screen("home setup", head);
      el.append(h("p", { class: "eyebrow" }, "Status dynamics"), h("h1", {}, em("Every conversation moves *someone's standing*.")), h("p", { class: "help" }, "Up, down, or held. You are doing it already, mostly by accident, and so is the other person. Status 27 trains two things: the 27 moves, and what you control while you make one. Your words, voice, face, body and space."));
      const ol = h("ol", { class: "steps setup-steps" }); [["Pick one thing to work on this week", "One cluster, up to three elements of it."], ["Practice it", "A scenario and a move. Set it, say it, then hold it when they push back."], ["Log it", "A real conversation from your week: what you set, what they did, whether you held."]].forEach(([t, l], i) => ol.append(h("li", { class: i === 0 ? "now" : "" }, h("strong", {}, t), h("div", { class: "fine", style: { marginTop: "2px" } }, l))));
      el.append(ol, h("div", { class: "spacer" }), h("div", { class: "actions" }, h("a", { class: "btn btn-primary", href: "#/focus" }, "Begin · pick this week's focus"), h("a", { class: "btn btn-link", href: "#/account" }, signedIn() ? "Account" : "Already have an account? Sign in")));
      el.append(MORE("How the AI is used", h("p", { class: "help" }, "In practice, an AI reads what you type or say and scores it against a fixed four-part rubric, plays the other person when they push back, and judges whether you held your plan. It cannot see your face or body or hear your tone, so those parts are yours to rate. Its readings can be wrong, and you can mark any of them as off. You can also switch it off and practice without it.")));
      el.append(MORE("Training, not treatment", h("p", { class: "help" }, "This is a training program for social skill. It is not medical or psychological care and does not diagnose or treat anything. Until you sign in, everything you enter stays on this device.")));
      return el;
    }
    const el = screen("home", head, menu); const c = cluster(st.focus.cluster); const t = tally();
    [["The 27 moves", "#/library"], ["The control strip", "#/strip"], ["Quick drills", "#/drills"], ["Your pattern", "#/pattern"], ["Settings", "#/settings"]].forEach(([l, href]) => menu.append(h("a", { class: "btn btn-link", href }, l)));
    el.append(h("p", { class: "eyebrow" }, `Week ${weekNo()} · this week's focus`), h("h1", {}, em(`*${c.name}*`)), h("p", { class: "help" }, focusEls().map(x => x.name).join(" · ")));
    if (st.focus.mantra) el.append(h("p", { class: "mantra" }, `“${st.focus.mantra}”`));
    el.append(h("a", { class: "pillar", href: "#/practice" }, h("div", { class: "p-head" }, h("span", { class: "p-label" }, "Practice"), h("span", { class: "p-sub" }, t.runs ? `${t.runs} this week` : "about 3 minutes")), h("div", { class: "p-body" }, h("div", {}, h("div", { class: "p-title" }, "A scenario and a move"), h("div", { class: "p-line" }, `Set your ${c.name.toLowerCase()}, say it, then hold it when they push back.`)))));
    el.append(h("a", { class: "pillar", href: "#/log/new" }, h("div", { class: "p-head" }, h("span", { class: "p-label" }, "Log"), h("span", { class: "p-sub" }, t.logs ? `${t.logs} this week` : "about 2 minutes")), h("div", { class: "p-body" }, h("div", {}, h("div", { class: "p-title" }, "A real conversation"), h("div", { class: "p-line" }, "What you set, what they did, and whether you held your plan.")))));
    el.append(h("p", { class: "fine", style: { marginTop: "16px" } }, t.heldOf ? `Held your plan ${t.held} of ${t.heldOf} times this week.` : "Nothing held or dropped yet this week."));
    if (!signedIn()) el.append(h("a", { class: "pillar resume", href: "#/account" }, h("div", { class: "p-body" }, h("div", {}, h("div", { class: "p-title" }, "Sign in to keep this"), h("div", { class: "p-line" }, "Right now your work is saved on this device only. An emailed code, no password.")))));
    el.append(h("div", { class: "actions row", style: { marginTop: "10px" } }, h("a", { class: "btn btn-link", href: "#/focus" }, "Change focus"), st.log.length ? h("a", { class: "btn btn-link", href: "#/log" }, "Past entries") : null));
    return el;
  });

  /* ================= FOCUS ================= */
  route(/^focus$/, () => {
    const el = screen("", topline(0, "This week", () => nav("/"))); const box = h("div", {}); el.append(box); let cid = null, picked = [];
    function stepCluster() { box.innerHTML = ""; box.append(h("p", { class: "eyebrow" }, "Pick one"), h("p", { class: "statement" }, "What do you want to work on this week?"), options(ST.clusters.map(c => [c.id, c.id === "verbal" && !st.focus ? c.name + " · a good first week" : c.name, c.line]), v => { cid = v; picked = []; stepElements(); })); }
    function stepElements() {
      const c = cluster(cid); box.innerHTML = ""; const els = c.elements.filter(x => !x.audit); const next = h("button", { class: "btn btn-primary" }, "Next"); next.disabled = true;
      const list = h("div", { class: "options" }); els.forEach(x => { const b = h("button", { class: "opt", role: "checkbox", "aria-checked": "false", onclick: () => { const i = picked.indexOf(x.id); if (i >= 0) picked.splice(i, 1); else { if (picked.length >= ST.maxFocus) return; picked.push(x.id); } b.setAttribute("aria-checked", String(picked.includes(x.id))); next.disabled = !picked.length; note.textContent = `${picked.length} of ${ST.maxFocus}`; } }, h("span", { class: "dot" }), h("span", {}, x.name, h("span", { class: "opt-sub" }, x.sets.map(s => s[1]).join(" / ")))); list.append(b); });
      const note = h("p", { class: "fine" }, `0 of ${ST.maxFocus}`); next.onclick = stepMantra;
      box.append(h("p", { class: "eyebrow" }, c.name), h("p", { class: "statement" }, `Which parts of it? Up to ${ST.maxFocus}.`), h("p", { class: "help" }, "Fewer is better. Nobody can watch more than a couple of things about themselves in a real conversation."), list, note, h("div", { class: "actions" }, next, h("button", { class: "btn btn-link", onclick: stepCluster }, "Back")));
    }
    function stepMantra() {
      box.innerHTML = ""; const inp = h("input", { type: "text", maxlength: 80, placeholder: "I have time." }); if (st.focus && st.focus.mantra) inp.value = st.focus.mantra;
      box.append(h("p", { class: "eyebrow" }, "Optional"), h("p", { class: "statement" }, "A line to hold in your head this week."), h("p", { class: "help" }, "One short sentence in the first person that describes how you stand, not what you want to happen. It is what keeps your words, voice and body agreeing with each other."), inp, h("div", { class: "actions" }, h("button", { class: "btn btn-primary", onclick: () => { st.focus = { cluster: cid, elements: picked.slice(), mantra: inp.value.trim(), since: Date.now() }; save(); nav("/"); } }, "Start the week")));
    }
    stepCluster(); return el;
  });

  /* ================= PRACTICE ================= */
  function performItem(id) { const base = CN.perform.items.find(i => i.id === id.replace(/r$/, "")); if (!base) return null; if (/r$/.test(id) && base.replace) return { id, target: base.replace, t: base.t.replace(/Perform .*$/, "") + "This time, the replacement: say what you would actually say.", isReplacement: true }; return base; }
  function nextItem(not) { const seen = new Set(st.practice.runs.map(r => r.id)); const all = CN.perform.items.filter(i => i.id !== not); const pool = all.filter(i => !seen.has(i.id)); const arr = pool.length ? pool : all; return arr[Math.floor(Math.random() * arr.length)]; }
  const targetOf = e => ({ n: e.n, name: e.name, stance: stanceLine(e), valence: e.valence, levers: e.levers.map(l => lever(l).name), note: e.note });
  const LOCAL_PUSH = { raise: ["I don't know. You're better at this than I am; it's probably safer if you just handle it.", "Hands it back, so you end up doing it and they stay where they were."], hold: ["So that's it? You're not actually going to do anything about this?", "Presses you to move off your position by calling it inaction."], lower: ["With respect, I've been doing this a long time. I know what I'm looking at.", "Appeals to experience to put you back below them."] };

  route(/^practice(?:\/([\w-]+))?$/, id => {
    if (!st.focus) { nav("/focus"); return screen(""); }
    const item = id ? performItem(id) : nextItem(); if (!item) { nav("/"); return screen(""); } if (!id) { nav("/practice/" + item.id); return screen(""); }
    const e = E(item.target); const els = focusEls(); const c = cluster(st.focus.cluster); const plan = {}; let tick = null;
    const el = screen("", h("div", {})); const box = h("div", {}); el.append(box); let regrade = null;
    const top = (pct, back) => el.firstChild.replaceChildren(topline(pct, "Practice", () => { if (tick) clearInterval(tick); stopSpeech(); if (back) back(); else nav("/"); }));
    const head = () => [h("p", { class: "eyebrow" }, item.harmful ? "Harmful, done well" : item.isReplacement ? "The replacement" : `The move · ${e.valence}`), h("p", { class: "topic" }, item.t), eCard(e, false)];
    const run = { id: item.id, target: e.n, harmful: !!item.harmful, at: Date.now(), focus: { cluster: c.id, plan } };

    function stepPlan() {
      top(5); box.innerHTML = ""; box.append(...head(), h("h2", {}, `Set your ${c.name.toLowerCase()}`), h("p", { class: "help" }, "There is no single right setting. Choose on purpose, and see what it does."));
      els.forEach(x => box.append(chipRow(x.name, x.sets, plan[x.id], v => { plan[x.id] = v; go.disabled = els.some(y => !plan[y.id]); })));
      const go = h("button", { class: "btn btn-primary", onclick: stepPerform }, "Next"); go.disabled = true;
      box.append(h("div", { class: "actions" }, go, !item.isReplacement ? h("button", { class: "btn btn-link", onclick: () => nav("/practice/" + nextItem(item.id).id) }, "Different situation") : null));
    }
    function planLine() { return h("p", { class: "fine" }, "Your plan: " + els.map(x => `${x.name} → ${setting(x, plan[x.id])[1]}`).join(" · ")); }

    function stepPerform() {
      const hasMc = !!(item.mc && !item.isReplacement); let mode = st.practice.mode || "type"; if (mode === "mc" && !hasMc) mode = "type"; if (mode === "speak" && !canSpeak) mode = "type";
      const modes = CN.perform.modes.filter(([v]) => (v !== "mc" || hasMc) && (v !== "speak" || canSpeak));
      function draw() {
        top(35, els.length ? stepPlan : null); if (tick) clearInterval(tick); stopSpeech(); box.innerHTML = ""; box.append(...[...head(), els.length ? planLine() : null].filter(Boolean));
        const row = h("div", { class: "chips" }); modes.forEach(([v, l]) => row.append(h("button", { class: "chip", role: "radio", "aria-checked": String(mode === v), onclick: () => { mode = v; st.practice.mode = v; save(); draw(); } }, l))); box.append(row);
        if (mode === "mc") return drawMc(); if (mode === "type") return drawType(); drawSpeak();
      }
      function drawMc() {
        const opts = item.mc.map(o => ({ tag: o[0], t: o[1] })).sort(() => Math.random() - 0.5);
        box.append(h("p", { class: "help" }, item.mcNote || "Which line is the move, done well? One is how a skilled person would say it; one is right but blunt; two go wrong."), options(opts.map(o => [o, o.t]), o => {
          const TAGS = item.harmful ? CN.perform.mcTagsHarmful : CN.perform.mcTags; const [pts, line] = TAGS[o.tag];
          Object.assign(run, { mode: "mc", pick: o.tag, total: pts * 4, scores: [pts, pts, pts, pts], notes: [line, "", "", ""], transcript: o.t, source: "choice", planCheck: [] }); stepResult();
        }));
      }
      function drawType() { const tx = ta("Type what you would say to them, as you would say it."); if (run.draft) tx.value = run.draft; tx.oninput = () => { run.draft = tx.value; }; const msg = h("p", { class: "fine" }); box.append(tx, h("div", { class: "actions" }, h("button", { class: "btn btn-primary", onclick: ev => grade(tx.value.trim(), 0, "type", ev.currentTarget, msg) }, "Grade it")), msg, aiOn() ? MORE("What happens to what I type", h("p", { class: "help" }, AI_NOTE)) : h("p", { class: "fine" }, "AI grading is off. This will be scored on your device by a rough word count.")); }
      function drawSpeak() {
        const P = CN.perform; let phase = "ready", transcript = "", interim = "", t0 = 0, secs = 0;
        const ring = h("div", { class: "ring" }, h("div", { class: "t" }, String(P.prep_seconds))); const live = h("div", { class: "live-text" }); const note = h("p", { class: "mic-note" }, "Ten seconds to think, then up to sixty to speak."); const acts = h("div", { class: "actions" });
        const setRing = (n, total, isLive) => { ring.style.setProperty("--pct", Math.round((1 - n / total) * 100) + "%"); ring.querySelector(".t").textContent = String(n); ring.classList.toggle("live", !!isLive); };
        function begin() { phase = "speaking"; t0 = Date.now(); secs = P.speak_seconds; setRing(secs, P.speak_seconds, true); note.textContent = "Say it to them."; const rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = "en-US"; rec.onresult = ev => { interim = ""; for (let i = ev.resultIndex; i < ev.results.length; i++) { const r = ev.results[i]; if (r.isFinal) transcript += (transcript ? " " : "") + r[0].transcript.trim(); else interim += r[0].transcript; } live.textContent = transcript + (interim ? " " + interim : ""); }; rec.onerror = ev => { note.textContent = ev.error === "not-allowed" ? "Microphone blocked. Switch to Type it." : "Transcription hiccup. Keep going."; }; rec.onend = () => { if (phase === "speaking") { try { rec.start(); } catch {} } }; try { rec.start(); activeRec = rec; } catch {} tick = setInterval(() => { secs--; setRing(secs, P.speak_seconds, true); if (secs <= 0) done(); }, 1000); acts.innerHTML = ""; acts.append(h("button", { class: "btn", onclick: done }, "I'm done")); }
        function done() { if (phase !== "speaking") return; phase = "grading"; const spoken = Math.max(1, Math.round((Date.now() - t0) / 1000)); clearInterval(tick); stopSpeech(); const text = (transcript + (interim ? " " + interim : "")).trim(); acts.innerHTML = ""; const b = h("button", { class: "btn btn-primary" }, "Grading…"); b.disabled = true; acts.append(b); grade(text, spoken, "speak", b, note).then(ok => { if (ok === false) draw(); }); }
        acts.append(h("button", { class: "btn btn-primary", onclick: () => { phase = "prep"; secs = P.prep_seconds; setRing(secs, P.prep_seconds); note.textContent = "Think. Where do you stand, and which way are you moving them?"; acts.innerHTML = ""; tick = setInterval(() => { secs--; setRing(secs, P.prep_seconds); if (secs <= 0) { clearInterval(tick); begin(); } }, 1000); } }, "Ready"));
        box.append(h("div", { class: "timer" }, ring, note), live, acts);
      }
      async function grade(text, seconds, mode, btn, msg) {
        if (!text || text.split(/\s+/).length < 8) { msg.textContent = mode === "type" ? "A sentence or two more: at least eight words." : "Not enough came through. Try again, or switch to Type it."; return false; }
        if (btn) { btn.disabled = true; btn.textContent = "Grading…"; } if (msg) msg.textContent = aiOn() ? "An AI reader is checking your stance, direction, lever and hand-off. About ten seconds." : "";
        const wordPlan = els.filter(x => x.check === "words").map(x => ({ id: x.id, element: x.name, setting: setting(x, plan[x.id])[1], signal: setting(x, plan[x.id])[2] }));
        let result;
        try { if (!aiOn()) throw new Error("off"); const r = await fetch("/api/grade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "connection", scenario: item.t, transcript: text, seconds: seconds || 60, target: targetOf(e), harmful: !!item.harmful, plan: wordPlan }) }); if (!r.ok) throw new Error(String(r.status)); result = await r.json(); }
        catch { result = window.ASCENT_LOCAL_GRADE_CONNECTION(item, e, text); }
        const words = text.split(/\s+/).length; const wpm = mode === "speak" && seconds >= 5 ? Math.round(words / (seconds / 60)) : null;
        const planCheck = els.map(x => { const s = setting(x, plan[x.id]); const out = { id: x.id, name: x.name, setting: s[1], kept: null, note: "" };
          if (x.check === "words") { const i = wordPlan.findIndex(w => w.id === x.id); const p = (result.plan || [])[i]; if (p) { out.kept = p.kept; out.note = p.note || (p.kept == null ? "Not enough in what you said to tell either way." : ""); } else out.note = aiOn() ? "Not checked: the AI reader was not reachable." : "Not checked: AI grading is off."; }
          else if (x.check === "tempo") { if (wpm == null) out.note = "Pace is only timed when you say it aloud."; else { const band = Object.keys(ST.pace).find(k => wpm >= ST.pace[k][0] && wpm < ST.pace[k][1]); out.kept = band === plan[x.id]; out.note = `${wpm} words a minute, which is ${band}.`; } }
          else out.note = "Yours to judge: the app cannot see or hear this one."; return out; });
        Object.assign(run, { mode, total: result.total, scores: result.scores, notes: result.notes, transcript: text, seconds, wpm, source: result.source, planCheck }); stepResult(); return true;
      }
      regrade = grade; draw();
    }

    function stepResult() {
      if (!run.saved) { run.saved = true; st.practice.runs.unshift(run); } delete run.draft; save();
      top(65); box.innerHTML = ""; const mc = run.mode === "mc"; const pts = mc ? run.scores[0] : run.total; const pass = mc ? pts === 3 : run.total >= 9;
      box.append(h("p", { class: "eyebrow" }, `#${e.n} ${e.name}`), h("div", { class: "score" }, h("span", { class: "big" }, pts), h("span", { class: "of" }, mc ? "of 3" : "of 12"), h("span", { class: "verdict" + (pass ? " pass" : "") }, mc ? (pts === 3 ? (item.harmful ? "As it really sounds" : "The move") : pts === 1 ? (item.harmful ? "The cartoon" : "Blunt") : "Not that") : run.harmful ? (pass ? "True to life" : "Not how it really sounds") : pass ? "Enacted" : "Not yet")));
      if (mc) { const TAGS = item.harmful ? CN.perform.mcTagsHarmful : CN.perform.mcTags; box.append(h("p", { class: "help" }, run.notes[0])); const ul = h("ul", { class: "dims" }); const names = item.harmful ? { right: "The move, done well", blunt: "The cartoon", wrongdir: "The replacement", wrongstance: "Wrong stance" } : { right: "The move", blunt: "Blunt", wrongdir: "Wrong direction", wrongstance: "Wrong stance" }; item.mc.forEach(([tag, t]) => ul.append(h("li", { style: { opacity: tag === run.pick ? 1 : 0.75 } }, h("span", { class: "dn" }, names[tag]), h("span", { class: "pts" }, TAGS[tag][0]), h("span", { class: "note" }, t)))); box.append(MORE("All four lines", ul)); }
      else { const ul = h("ul", { class: "dims" }); CN.perform.dims.forEach((dn, k) => ul.append(h("li", {}, h("span", { class: "dn" }, dn), h("span", { class: "pts" }, run.scores[k]), h("span", { class: "note" }, run.notes[k])))); box.append(ul);
        if (run.source === "model") box.append(h("p", { class: "source" }, "Read by an AI against the four-part rubric. It is a reading, not a verdict, and it can be wrong."));
        else if (aiOn()) { const again = h("button", { class: "btn btn-link", onclick: () => { again.disabled = true; again.textContent = "Grading…"; regrade && regrade(run.transcript, run.seconds, run.mode, null, null); } }, "Grade again"); box.append(h("div", { class: "callout" }, h("h3", {}, "A rough estimate"), "The AI reader could not be reached, so this was scored on your device by counting words. It is not a real reading.", h("div", { class: "actions row" }, again))); }
        else box.append(h("p", { class: "source" }, "Scored on your device by a rough word count, because AI grading is off. Turn it on in Settings for a real reading."));
        box.append(h("h2", {}, `Your ${c.name.toLowerCase()}`)); const pl = h("ul", { class: "dims" }); run.planCheck.forEach(p => pl.append(h("li", {}, h("span", { class: "dn" }, `${p.name}: ${p.setting}`), h("span", { class: "pts" }, p.kept === true ? "✓" : p.kept === false ? "✕" : "·"), h("span", { class: "note" }, p.note)))); box.append(pl);
        box.append(MORE("What you said", h("p", { class: "help" }, run.transcript)));
 }
      const acts = h("div", { class: "actions" });
      if (item.harmful && item.replace) acts.append(h("a", { class: "btn btn-primary", href: `#/practice/${item.id}r` }, `Now the replacement · #${item.replace} ${E(item.replace).name}`));
      else acts.append(h("button", { class: "btn btn-primary", onclick: stepPush }, "They push back"));
      if (!pass && !mc) acts.append(h("button", { class: "btn", onclick: stepPerform }, "Same situation, again")); acts.append(h("a", { class: "btn btn-link", href: "#/practice" }, "Next situation"), h("a", { class: "btn btn-link", href: "#/" }, "Done for now")); box.append(h("div", { class: "spacer" }), acts);
      if (!mc && run.source === "model") box.append(fairRow("grade", run, { item: run.id, target: run.target, mode: run.mode, scores: { scores: run.scores, plan: run.planCheck.map(p => p.kept) } }));
    }

    async function stepPush() {
      top(85, stepResult); box.innerHTML = ""; box.append(h("p", { class: "eyebrow" }, "They push back"), h("div", { class: "chat" }, h("div", { class: "bubble me" }, run.transcript), h("div", { class: "bubble thinking" }, aiOn() ? "The other person is answering…" : "···")));
      let their;
      try { if (!aiOn()) throw new Error("off"); const r = await fetch("/api/grade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "pushback", scenario: item.t, target: targetOf(e), said: run.transcript }) }); if (!r.ok) throw new Error(String(r.status)); their = await r.json(); if (!their.line) throw new Error("empty"); }
      catch { const [line, bid] = LOCAL_PUSH[e.shift]; their = { line, bid, source: "offline" }; }
      run.push = { their: their.line, bid: their.bid, source: their.source }; save();
      box.innerHTML = ""; const tx = ta("Answer them, as you would say it."); const msg = h("p", { class: "fine" }); const mic = dictate(tx);
      box.append(h("p", { class: "eyebrow" }, "They push back"), h("div", { class: "chat" }, h("div", { class: "bubble me" }, run.transcript), h("div", { class: "bubble guide" }, h("span", {}, their.line))), h("p", { class: "fine", style: { marginTop: "-4px" } }, their.source === "model" ? "The other person is played by AI. " : "A stock reply. ", their.source === "model" ? h("button", { class: "btn-inline", onclick: stepPush }, "Try a different reply") : null), h("p", { class: "help" }, `The other person wants standing too. Notice what they just did, and keep to your plan: ${stanceLine(e).toLowerCase()}`), ...(els.length ? [planLine()] : []), tx,
        h("div", { class: "actions" }, h("button", { class: "btn btn-primary", onclick: async ev => { const reply = tx.value.trim(); if (reply.split(/\s+/).length < 4) { msg.textContent = "A sentence, at least."; return; } stopSpeech(); const b = ev.currentTarget; b.disabled = true; b.textContent = "Checking whether you held…"; let out; try { if (!aiOn()) throw new Error("off"); const r = await fetch("/api/grade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "hold", scenario: item.t, target: targetOf(e), said: run.transcript, their: their.line, reply }) }); if (!r.ok) throw new Error(String(r.status)); out = await r.json(); } catch { out = null; } run.push.reply = reply; if (out) Object.assign(run.push, { held: out.held, note: out.note, noticed: out.noticed, judged: "model" }); save(); stepHeld(); } }, "Send"), mic), msg);
    }
    function stepHeld() {
      const p = run.push; top(100); box.innerHTML = ""; box.append(h("p", { class: "eyebrow" }, "Did you hold it?"));
      const show = () => { const add = (...k) => box.append(...k.filter(x => x != null)); add(h("div", { class: "score" }, h("span", { class: "big" }, p.held), h("span", { class: "of" }, "of 3"), h("span", { class: "verdict" + (p.held >= 2 ? " pass" : "") }, p.held === 3 ? "Held, and saw it" : p.held === 2 ? "Held" : p.held === 1 ? "Wobbled" : "Dropped it")), h("p", { class: "help" }, p.note || ""), h("div", { class: "callout" }, h("h3", {}, "What they were doing"), p.noticed || p.bid), MORE("The exchange", h("div", { class: "chat" }, h("div", { class: "bubble me" }, run.transcript), h("div", { class: "bubble guide" }, h("span", {}, p.their)), h("div", { class: "bubble me" }, p.reply))), p.judged === "model" ? h("p", { class: "source" }, "Judged by an AI. It can be wrong.") : null, p.judged === "model" ? fairRow("hold", p, { item: run.id, target: run.target, mode: run.mode, scores: { held: p.held } }) : null, h("div", { class: "spacer" }), h("div", { class: "actions" }, h("a", { class: "btn btn-primary", href: "#/practice" }, "Next situation"), h("a", { class: "btn btn-link", href: "#/log/new" }, "Log a real one"), h("a", { class: "btn btn-link", href: "#/" }, "Done for now"))); };
      if (p.held != null) return show();
      box.append(h("p", { class: "help" }, aiOn() ? "The AI reader could not be reached, so this one is yours to call." : "AI grading is off, so this one is yours to call."), h("div", { class: "callout" }, h("h3", {}, "What they were doing"), p.bid), options([[3, "Held, and I saw what they did"], [2, "Held"], [1, "Wobbled"], [0, "Dropped it"]], v => { p.held = v; p.judged = "self"; save(); box.innerHTML = ""; box.append(h("p", { class: "eyebrow" }, "Did you hold it?")); show(); }, "Save"));
    }
    if (els.length) stepPlan(); else stepPerform(); return el;
  });

  /* ================= LOG ================= */
  route(/^log\/new$/, () => {
    if (!st.focus) { nav("/focus"); return screen(""); }
    const c = cluster(st.focus.cluster); const els = focusEls(); const d0 = st.draft && st.draft.entry && st.draft.entry.cluster === c.id ? st.draft : null; const entry = d0 ? d0.entry : { at: Date.now(), cluster: c.id, used: {} }; const N = 6; let step = d0 ? Math.min(d0.step, N - 1) : 0;
    const el = screen("", h("div", {})); const box = h("div", {}); const top = el.firstChild; el.append(box);
    const bar = () => { top.replaceChildren(topline(Math.round(step / N * 100), `${step + 1} of ${N}`, () => { if (step === 0) nav("/"); else { step--; steps[step](); } })); };
    const go = () => { step++; st.draft = { entry, step }; save(true); bar(); steps[step](); };
    const steps = [
      () => { box.innerHTML = ""; box.append(h("p", { class: "eyebrow" }, "A real conversation"), h("p", { class: "statement" }, "Who was it with?"), options(ST.who, v => { entry.who = v; go(); })); },
      () => { box.innerHTML = ""; box.append(h("p", { class: "eyebrow" }, "A real conversation"), h("p", { class: "statement" }, "How much was riding on it?"), options(ST.stakes, v => { entry.stakes = v; go(); })); },
      () => { box.innerHTML = ""; let you = null, shift = null; const list = h("div", {});
        const drawList = () => { list.innerHTML = ""; if (!you || !shift) return; const m = CN.enactments.filter(x => x.you === you && x.shift === shift); list.append(h("p", { class: "help" }, "Which was it closest to?"), options(m.map(x => [x.n, `#${x.n} ${x.name}`, `${CN.axes.other[x.other]} · ${x.valence}`]), v => { entry.move = v; go(); })); };
        box.append(h("p", { class: "eyebrow" }, "The move"), h("p", { class: "statement" }, "Which move were you making?"), chipRow("Where did you stand?", [["H", "Above them"], ["N", "Level"], ["L", "Below them"]], null, v => { you = v; drawList(); }), chipRow("Which way did you move them?", [["raise", "Raised them"], ["hold", "Held them"], ["lower", "Lowered them"]], null, v => { shift = v; drawList(); }), list, h("div", { class: "actions row" }, h("button", { class: "btn btn-link", onclick: () => { entry.move = null; go(); } }, "Not sure, skip"))); },
      () => { box.innerHTML = ""; box.append(h("p", { class: "eyebrow" }, c.name), h("p", { class: "statement" }, "What did you actually do?")); const next = h("button", { class: "btn btn-primary", onclick: go }, "Next"); next.disabled = true;
        els.forEach(x => box.append(chipRow(x.name, x.sets.concat([["unnoticed", "Did not notice", ""]]), entry.used[x.id], v => { entry.used[x.id] = v; next.disabled = els.some(y => !entry.used[y.id]); }))); if (!els.length) next.disabled = false; box.append(h("div", { class: "actions" }, next)); },
      () => { box.innerHTML = ""; const next = h("button", { class: "btn btn-primary", onclick: go }, "Next"); next.disabled = true; const chk = () => { next.disabled = !(entry.theirs && entry.held && entry.leak); };
        box.append(h("p", { class: "eyebrow" }, "The other person"), h("p", { class: "statement" }, "They were playing too. What happened?"), chipRow(`On ${c.name.toLowerCase()}, they`, ST.theirs, null, v => { entry.theirs = v; chk(); }), chipRow("Your plan", ST.held, null, v => { entry.held = v; chk(); }), chipRow("What gave you away", ST.leak, null, v => { entry.leak = v; chk(); }), h("div", { class: "actions" }, next)); },
      () => { box.innerHTML = ""; const a = ta("One line: what they said or did right after."), b = ta("One line: the setting you would change, and to what."); a.style.minHeight = b.style.minHeight = "70px";
        box.append(h("p", { class: "eyebrow" }, "Last one"), h("label", { class: "lbl" }, "What did they do next?"), a, h("label", { class: "lbl" }, "What would you set differently?"), b, h("div", { class: "actions" }, h("button", { class: "btn btn-primary", onclick: () => { entry.next = a.value.trim(); entry.change = b.value.trim(); entry.at = Date.now(); st.log.unshift(entry); delete st.draft; save(); nav("/log"); } }, "Save the entry"))); }
    ];
    bar(); steps[step](); if (d0 && step > 0) box.prepend(h("p", { class: "fine" }, "Picking up where you left off. ", h("button", { class: "btn-inline", onclick: () => { delete st.draft; save(true); nav("/log/new"); } }, "Start a new entry instead"))); return el;
  });
  let undoLog = null; window.addEventListener("hashchange", () => { if (!/^#\/log$/.test(location.hash)) undoLog = null; });
  const label = (list, v) => (list.find(x => x[0] === v) || [, "—"])[1];
  route(/^log$/, () => {
    const el = screen("", topline(0, "Log", () => nav("/"))); el.append(h("h1", {}, em("Real *conversations*")));
    if (undoLog) { const u = undoLog; el.append(h("div", { class: "callout" }, "Entry removed. ", h("button", { class: "btn-inline", onclick: () => { st.log.splice(Math.min(u.i, st.log.length), 0, u.entry); undoLog = null; save(); nav("/log"); } }, "Undo"))); }
    if (!st.log.length) el.append(h("p", { class: "help" }, "Nothing logged yet. An entry takes about two minutes and is best done the same day."));
    const ul = h("ul", { class: "evidence" }); st.log.forEach(l => { const c = cluster(l.cluster); const used = Object.keys(l.used || {}).map(id => { const x = element(l.cluster, id); const s = setting(x, l.used[id]); return x ? `${x.name}: ${s ? s[1] : "did not notice"}` : null; }).filter(Boolean).join(" · ");
      ul.append(h("li", { style: { borderLeftColor: l.held === "held" ? "var(--em)" : l.held === "dropped" ? "#A34457" : "var(--accent)" } }, h("div", {}, `${label(ST.who, l.who)}${l.move ? ` · #${l.move} ${E(l.move).name}` : ""}`), h("div", { class: "fine" }, used), l.next ? h("div", { class: "fine" }, "Then: " + l.next) : null, l.change ? h("div", { class: "fine" }, "Next time: " + l.change) : null, h("div", { class: "meta" }, h("span", {}, fmtDate(l.at)), h("span", {}, c ? c.name : ""), h("span", { class: "delta" }, label(ST.held, l.held)), l.leak && l.leak !== "none" ? h("span", {}, "leaked: " + label(ST.leak, l.leak).toLowerCase()) : null, h("button", { class: "btn-inline", onclick: () => { const i = st.log.indexOf(l); if (i < 0) return; st.log.splice(i, 1); undoLog = { entry: l, i }; save(); nav("/log"); } }, "Remove")))); });
    el.append(ul, h("div", { class: "spacer" }), h("div", { class: "actions" }, h("a", { class: "btn btn-primary", href: "#/log/new" }, "New entry"), st.log.length ? h("a", { class: "btn btn-link", href: "#/pattern" }, "Your pattern") : null)); return el;
  });

  /* ================= PATTERN ================= */
  route(/^pattern$/, () => {
    const el = screen("", topline(0, "Your pattern", () => nav("/"))); el.append(h("h1", {}, em("What you *reach for*")), h("p", { class: "help" }, "Counted from your log and your practice plans. The first few entries in any cluster are your baseline; movement shows after that."));
    let any = false;
    ST.clusters.forEach(c => { const rows = []; c.elements.forEach(x => { const counts = {}; st.log.filter(l => l.cluster === c.id && l.used && l.used[x.id]).forEach(l => counts[l.used[x.id]] = (counts[l.used[x.id]] || 0) + 1); const planned = {}; st.practice.runs.filter(r => r.focus && r.focus.cluster === c.id && r.focus.plan[x.id]).forEach(r => planned[r.focus.plan[x.id]] = (planned[r.focus.plan[x.id]] || 0) + 1); if (!Object.keys(counts).length && !Object.keys(planned).length) return;
        const fmt = o => x.sets.filter(s => o[s[0]]).map(s => `${s[1]} ${o[s[0]]}`).concat(o.unnoticed ? [`did not notice ${o.unnoticed}`] : []).join(" · ");
        rows.push(h("li", {}, h("span", { class: "dn" }, x.name), h("span", { class: "note" }, Object.keys(counts).length ? "In real conversations: " + fmt(counts) : "", Object.keys(counts).length && Object.keys(planned).length ? h("br") : null, Object.keys(planned).length ? "Chosen in practice: " + fmt(planned) : ""))); });
      if (rows.length) { any = true; el.append(h("h2", {}, c.name), h("ul", { class: "dims wide" }, ...rows)); } });
    const leaks = {}; st.log.filter(l => l.leak && l.leak !== "none").forEach(l => leaks[l.leak] = (leaks[l.leak] || 0) + 1);
    if (Object.keys(leaks).length) el.append(h("h2", {}, "What gives you away"), h("p", { class: "help" }, ST.leak.filter(x => leaks[x[0]]).map(x => `${x[1]} ${leaks[x[0]]}`).join(" · ")));
    if (!any) el.append(h("div", { class: "callout" }, "Nothing to count yet. Practice once or log one conversation and this fills in."), h("div", { class: "actions" }, h("a", { class: "btn btn-primary", href: "#/practice" }, "Practice now")));
    return el;
  });

  /* ================= SETTINGS ================= */
  route(/^settings$/, () => {
    const el = screen("", topline(0, "Settings", () => nav("/"))); el.append(h("h1", {}, "Settings"));
    el.append(chipRow("AI grading", [["on", "On", "An AI reads your practice attempts, plays the other person, and judges whether you held. What you type or say is sent to it and not kept by our server."], ["off", "Off", "Nothing you type leaves this device. Scoring is a rough word count, the other person gives a stock reply, and you judge your own hold."]], aiOn() ? "on" : "off", v => { st.ai = v; save(); }));
    el.append(chipRow("Appearance", [["auto", "Auto", "Dark from 8 pm to 6 am."], ["light", "Light", ""], ["dark", "Dark", ""]], st.theme, v => { st.theme = v; save(); applyTheme(); }));
    el.append(h("a", { class: "pillar", href: "#/account" }, h("div", { class: "p-body" }, h("div", {}, h("div", { class: "p-title" }, "Account"), h("div", { class: "p-line" }, signedIn() ? "Signed in. Your work follows you across devices." : "Not signed in. Your work is saved on this device only.")))));
    el.append(MORE("How the AI is used", h("p", { class: "help" }, AI_NOTE), h("p", { class: "help" }, "The AI scores against a fixed rubric and can be wrong. It cannot see your face or body or hear your tone. Mark any reading as off and it reaches the people who tune it, without your words attached.")));
    return el;
  });

  /* ================= LIBRARY: the 27 and the strip ================= */
  route(/^library$/, () => {
    const el = screen("", topline(0, "The 27", () => nav("/"))); el.append(h("h1", {}, em("Twenty-seven *moves*")), h("p", { class: "help" }, CN.intro));
    CN.clusters.forEach(c => { el.append(h("h2", {}, c.name), h("p", { class: "fine", style: { marginTop: "-6px" } }, c.line)); const ul = h("ul", { class: "evidence" }); c.members.forEach(n => { const e = E(n); ul.append(h("li", { style: { cursor: "pointer", borderLeftColor: VAL[e.valence] }, onclick: () => nav("/e/" + n) }, h("div", {}, `#${e.n} ${e.name}`), h("div", { class: "meta" }, h("span", {}, e.valence), h("span", {}, stanceLine(e))))); }); el.append(ul); });
    return el;
  });
  route(/^e\/(\d+)$/, n => { const e = E(Number(n)); if (!e) { nav("/library"); return screen(""); } const el = screen("", topline(0, "The 27", () => nav("/library"))); el.append(h("p", { class: "eyebrow" }, e.valence), h("h1", {}, e.name), eCard(e, true), h("p", { class: "help" }, CN.valences[e.valence])); const p = CN.perform.items.find(i => i.target === e.n); if (p) el.append(h("div", { class: "actions" }, h("a", { class: "btn btn-primary", href: "#/practice/" + p.id }, "Practice this move"))); return el; });
  route(/^strip$/, () => {
    const el = screen("", topline(0, "The control strip", () => nav("/"))); el.append(h("h1", {}, em("What you *control*")), h("p", { class: "help" }, "The moves are what you do to someone's standing. This is how you do it: the dials you can set on purpose. No setting is right or wrong; each says something, and it has to agree with the others."));
    ST.clusters.forEach(c => { const body = h("div", {}); c.elements.forEach(x => body.append(h("h3", { style: { marginTop: "14px" } }, x.name), h("ul", { class: "dims wide" }, ...x.sets.map(s => h("li", {}, h("span", { class: "dn" }, s[1]), h("span", { class: "note" }, s[2])))))); el.append(h("h2", {}, c.name), h("p", { class: "fine", style: { marginTop: "-6px" } }, c.line), MORE(`${c.elements.length} elements`, body)); });
    return el;
  });

  /* ================= QUICK DRILLS: read the move, replace the move ================= */
  const nextDrill = (items, kind) => { const seen = new Set(st.drills.filter(l => l.kind === kind).map(l => l.id)); const pool = items.filter(i => !seen.has(i.id)); const arr = pool.length ? pool : items; return arr[Math.floor(Math.random() * arr.length)]; };
  route(/^drills$/, () => { const el = screen("", topline(0, "Quick drills", () => nav("/"))); el.append(h("h1", {}, em("See it *faster*")), h("p", { class: "help" }, "Two short recognition drills. A minute each."), h("a", { class: "pillar", href: "#/read" }, h("div", { class: "p-body" }, h("div", {}, h("div", { class: "p-title" }, "Read"), h("div", { class: "p-line" }, "Someone else is speaking. Name the move, its valence and the lever.")))), h("a", { class: "pillar", href: "#/replace" }, h("div", { class: "p-body" }, h("div", {}, h("div", { class: "p-title" }, "Replace"), h("div", { class: "p-line" }, "You caught yourself mid-move. Name what replaces it."))))); return el; });
  route(/^read(?:\/(\w+))?$/, id => {
    const item = id ? CN.read.items.find(i => i.id === id) : nextDrill(CN.read.items, "read"); if (!item) { nav("/drills"); return screen(""); } if (!id) { nav("/read/" + item.id); return screen(""); }
    const ans = E(item.answer); let pick = null, val = null, lev = null; const el = screen("", topline(0, "Read", () => nav("/drills"))); const box = h("div", {}); el.append(box); const msg = h("p", { class: "fine" });
    function draw() { box.innerHTML = ""; box.append(h("p", { class: "eyebrow" }, item.speaker), h("p", { class: "topic" }, item.t), chipRow("Which move is this?", item.options.map(n => [n, `#${n} ${E(n).name}`]), pick, v => pick = v), chipRow("Valence", Object.keys(CN.valences).map(v => [v, v]), val, v => val = v), chipRow("Lever", CN.levers.map(l => [l.id, l.name]), lev, v => lev = v), h("div", { class: "actions" }, h("button", { class: "btn btn-primary", onclick: () => { if (pick == null || !val || !lev) { msg.textContent = "All three: move, valence, lever."; return; } const score = (pick === ans.n ? 1 : 0) + (val === ans.valence ? 1 : 0) + (ans.levers.includes(lev) ? 1 : 0); st.drills.unshift({ kind: "read", id: item.id, score, at: Date.now() }); save(); show(score); } }, "Check")), msg); }
    function show(score) { box.innerHTML = ""; box.append(h("p", { class: "eyebrow" }, item.speaker), h("p", { class: "topic", style: { fontSize: "1.1rem" } }, item.t), h("div", { class: "score" }, h("span", { class: "big" }, score), h("span", { class: "of" }, "of 3"), h("span", { class: "verdict" + (score === 3 ? " pass" : "") }, score === 3 ? "Clean read" : score === 2 ? "Close" : "Look again")), h("ul", { class: "dims" }, h("li", {}, h("span", { class: "dn" }, "Move"), h("span", { class: "pts" }, pick === ans.n ? 1 : 0), h("span", { class: "note" }, `#${ans.n} ${ans.name}. ${pick !== ans.n ? `You said #${pick} ${E(pick).name}.` : ""}`)), h("li", {}, h("span", { class: "dn" }, "Valence"), h("span", { class: "pts" }, val === ans.valence ? 1 : 0), h("span", { class: "note" }, `${ans.valence}. ${CN.valences[ans.valence]}`)), h("li", {}, h("span", { class: "dn" }, "Lever"), h("span", { class: "pts" }, ans.levers.includes(lev) ? 1 : 0), h("span", { class: "note" }, ans.levers.map(l => lever(l).name).join(" or ")))), eCard(ans, true), h("div", { class: "spacer" }), h("div", { class: "actions" }, h("a", { class: "btn btn-primary", href: "#/read" }, "Next read"), h("a", { class: "btn btn-link", href: "#/" }, "Done for now"))); }
    draw(); return el;
  });
  route(/^replace(?:\/(\w+))?$/, id => {
    const item = id ? CN.replace.items.find(i => i.id === id) : nextDrill(CN.replace.items, "replace"); if (!item) { nav("/drills"); return screen(""); } if (!id) { nav("/replace/" + item.id); return screen(""); }
    const caught = E(item.caught), ans = E(item.answer); let pick = null, lev = null; const el = screen("", topline(0, "Replace", () => nav("/drills"))); const box = h("div", {}); el.append(box); const msg = h("p", { class: "fine" });
    function draw() { box.innerHTML = ""; box.append(h("p", { class: "eyebrow" }, `Caught · #${caught.n} ${caught.name}`), h("p", { class: "topic" }, item.t), chipRow("Replace it with", item.options.map(n => [n, `#${n} ${E(n).name}`]), pick, v => pick = v), chipRow("Using which lever", CN.levers.filter(l => l.id !== "none").map(l => [l.id, l.name]), lev, v => lev = v), h("div", { class: "actions" }, h("button", { class: "btn btn-primary", onclick: () => { if (pick == null || !lev) { msg.textContent = "Both: the move and the lever."; return; } const score = (pick === ans.n ? 1 : 0) + (lev === item.lever || ans.levers.includes(lev) ? 1 : 0); st.drills.unshift({ kind: "replace", id: item.id, score, at: Date.now() }); save(); show(score); } }, "Check")), msg); }
    function show(score) { box.innerHTML = ""; box.append(h("p", { class: "eyebrow" }, `Caught · #${caught.n} ${caught.name}`), h("div", { class: "score" }, h("span", { class: "big" }, score), h("span", { class: "of" }, "of 2"), h("span", { class: "verdict" + (score === 2 ? " pass" : "") }, score === 2 ? "Replaced" : score === 1 ? "Half" : "Not that")), h("p", { class: "help" }, `#${ans.n} ${ans.name}, with ${lever(item.lever).name.toLowerCase()}. ${pick !== ans.n ? `You chose #${pick} ${E(pick).name}. ` : ""}${lever(item.lever).line}`), h("h2", {}, "What you caught"), eCard(caught, true), h("h2", {}, "What replaces it"), eCard(ans, true), h("div", { class: "spacer" }), h("div", { class: "actions" }, h("a", { class: "btn btn-primary", href: "#/replace" }, "Next"), h("a", { class: "btn btn-link", href: "#/" }, "Done for now"))); }
    draw(); return el;
  });

  // ---------- plugins (account sync) ----------
  (window.ASCENT_PLUGINS || []).forEach(p => { try { p({ route, h, em, screen, topline, nav, fmtDate, state: () => st, save, replaceState }); } catch (e) { console.error(e); } });

  // ---------- boot ----------
  const tb = document.getElementById("testbar"); if (tb) { tb.hidden = !st.testMode; const r = document.getElementById("reset"); if (r) r.onclick = () => { st = fresh(); st.testMode = true; save(); nav("/"); render(); }; }
  applyTheme(); render();
})();
