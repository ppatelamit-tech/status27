/* Status 27 — status dynamics, trained. Vanilla JS, hash router, localStorage. No build step.
   Two strips: the 27 moves (data/connection.js) and the control strip (data/strip.js): what a person sets while making a move.
   Two activities: Practice (a situation and a move; set the dials in focus, say it, then hold it when they push back)
   and Log (a real conversation: what you set, what they did, whether you held).
   Four tabs: Today, Log, Moves, You. Flows (practice, a log entry, choosing a focus) hide the tabs and keep one action docked at the bottom.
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
  function applyTheme() { const hr = new Date().getHours(); const on = st.theme === "dark" || (st.theme === "auto" && (hr >= 20 || hr < 6)); document.documentElement.classList.toggle("night", on); const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = on ? "#0E1017" : "#F3F4F8"; }

  // ---------- dom helpers ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const k in attrs || {}) { const v = attrs[k]; if (v == null || v === false) continue; if (k === "class") el.className = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else if (k === "style" && typeof v === "object") Object.assign(el.style, v); else el.setAttribute(k, v === true ? "" : v); }
    kids.flat(Infinity).forEach(k => { if (k == null || k === false) return; el.appendChild(typeof k === "string" || typeof k === "number" ? document.createTextNode(String(k)) : k); });
    return el;
  }
  const put = (parent, ...kids) => { parent.append(...kids.flat(Infinity).filter(k => k != null && k !== false)); return parent; };
  const em = text => text.replace(/\*/g, ""); // headlines carry no accented word; kept so shared screens can call it
  function topline(pct, where, onBack) { return h("div", { class: "topline" }, h("button", { class: "back", "aria-label": "Back", onclick: onBack || (() => history.back()) }, "←"), pct == null ? h("div", { style: { flex: 1 } }) : h("div", { class: "bar" }, h("div", { style: { width: pct + "%" } })), h("div", { class: "where" }, where || "")); }
  function screen(cls, ...kids) { return h("section", { class: "screen " + (cls || "") }, ...kids); }
  function nav(hash) { const target = "#" + hash; if (location.hash === target) render(); else location.hash = hash; }
  function fmtDate(ts) { return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" }); }
  const MORE = window.ASCENT_MORE = function (label, ...content) { const d = h("details", { class: "more" }); d.append(h("summary", {}, label), h("div", { class: "more-body" }, ...content)); return d; };
  const dock = (...kids) => put(h("div", { class: "dock" }), ...kids);
  // Replace a step's content, with a short entrance so the change is visible.
  function swap(box, ...kids) { box.innerHTML = ""; box.classList.remove("step"); void box.offsetWidth; box.classList.add("step"); put(box, ...kids); window.scrollTo(0, 0); }
  // Select, then Next: a tap marks the choice and reveals one docked Next button.
  const SETTLE = window.ASCENT_SETTLE = function (ev, fn, label) { const btn = ev.currentTarget; const grp = btn.closest(".options") || btn.parentElement; [...grp.children].forEach(b => b.setAttribute && b.setAttribute("aria-checked", "false")); btn.setAttribute("aria-checked", "true"); grp._next = fn; let row = grp.nextElementSibling; if (!row || !row.classList.contains("next-row")) { row = h("div", { class: "next-row" }, h("button", { class: "btn btn-primary", onclick: () => { if (grp._next) { const f = grp._next; grp._next = null; f(); } } }, label || "Next")); grp.after(row); } };
  function options(list, onPick, label) { return h("div", { class: "options", role: "radiogroup" }, ...list.map(([v, t, sub]) => h("button", { class: "opt", role: "radio", "aria-checked": "false", onclick: ev => SETTLE(ev, () => onPick(v), label) }, h("span", { class: "dot" }), h("span", {}, t, sub ? h("span", { class: "opt-sub" }, sub) : null)))); }
  // A dial: two or three positions in one track, with what the chosen position signals underneath.
  function pick(kind, lbl, opts, value, onPick) { const sig = h("p", { class: "sig" }); const track = h("div", { class: kind === "dial" ? "dial" : "chips", role: "radiogroup", "aria-label": lbl }); const set = v => { [...track.children].forEach((x, i) => x.setAttribute("aria-checked", String(opts[i][0] === v))); const o = opts.find(o => o[0] === v); sig.textContent = o && o[2] ? o[2] : ""; sig.hidden = !sig.textContent; }; opts.forEach(([v, l]) => track.append(h("button", { class: kind === "dial" ? "seg" : "chip", role: "radio", "aria-checked": "false", onclick: () => { onPick(v); set(v); } }, l))); set(value); return h("div", { class: "el-block" }, lbl ? h("div", { class: "lbl" }, lbl) : null, track, sig); }
  const dial = (...a) => pick("dial", ...a), chipRow = (...a) => pick("chips", ...a);
  function ta(ph, val) { const t = h("textarea", { placeholder: ph, maxlength: 2000 }); if (val) t.value = val; return t; }
  const pips = (n, of) => h("span", { class: "pips", role: "img", "aria-label": `${n} of ${of || 3}` }, ...Array.from({ length: of || 3 }, (_, i) => h("i", { class: i < n ? "on" : "" })));

  // ---------- the two strips ----------
  const E = n => CN.enactments.find(e => e.n === n);
  const lever = id => CN.levers.find(l => l.id === id);
  const stanceLine = e => `${CN.axes.you[e.you]}, ${CN.axes.other[e.other]}: ${CN.axes.shift[e.shift]}${e.toHigh ? " to high" : ""}.`;
  const VAL = { Healing: "var(--heal)", Neutral: "var(--neutral)", Risky: "var(--risky)", Harmful: "var(--harm)" };
  function moveCard(e, full, href) { return put(h(href ? "a" : "div", { class: "move", href, style: `--v:${VAL[e.valence]}` }), h("div", { class: "move-top" }, h("span", { class: "move-n" }, e.n), h("span", { class: "move-name" }, e.name), h("span", { class: "move-val" }, e.valence)), h("div", { class: "move-stance" }, stanceLine(e)), full ? h("p", { class: "help" }, e.note) : null, full ? h("p", { class: "help" }, e.founder) : null, full ? h("div", { class: "fine" }, "Carried by: " + e.levers.map(l => lever(l).name.toLowerCase()).join(", ")) : null); }
  // The 27 as a map: rows are where you stand, columns are which way you move them, one dot per move, filled once practiced.
  const ROWS = [["H", "Above"], ["N", "Level"], ["L", "Below"]], COLS = [["raise", "Raise"], ["hold", "Hold"], ["lower", "Lower"]];
  function standingGrid(onCell, active) {
    const done = new Set(st.practice.runs.map(r => r.target)); const g = h("div", { class: "sgrid" }); g.append(h("span"), ...COLS.map(c => h("span", { class: "sg-col" }, c[1])));
    ROWS.forEach(([y, yl]) => { g.append(h("span", { class: "sg-row" }, yl)); COLS.forEach(([sh, sl]) => { const ms = CN.enactments.filter(e => e.you === y && e.shift === sh); const key = y + sh; g.append(put(h(onCell ? "button" : "div", { class: "sg-cell" + (active === key ? " on" : ""), "aria-label": `You stand ${yl.toLowerCase()}, ${sl.toLowerCase()} them: ${ms.filter(e => done.has(e.n)).length} of ${ms.length} practiced`, onclick: onCell ? () => onCell(key) : null }), ms.map(e => h("i", { class: "sg-dot" + (done.has(e.n) ? " done" : ""), style: `--v:${VAL[e.valence]}` })))); }); });
    return g;
  }
  const legend = () => h("div", { class: "legend" }, ...Object.keys(VAL).map(v => h("span", {}, h("i", { style: `--v:${VAL[v]}` }), v)));
  const cluster = id => ST.clusters.find(c => c.id === id);
  const element = (cid, eid) => { const c = cluster(cid); return c && c.elements.find(x => x.id === eid); };
  const setting = (el, sid) => el && el.sets.find(s => s[0] === sid);
  function focusEls() { const f = st.focus; if (!f) return []; return (f.elements || []).map(id => element(f.cluster, id)).filter(Boolean); }
  const weekNo = () => st.focus ? Math.floor((Date.now() - st.focus.since) / (7 * 864e5)) + 1 : 0;
  function tally() { const from = st.focus ? st.focus.since : 0; const runs = st.practice.runs.filter(r => r.at >= from); const logs = st.log.filter(l => l.at >= from); const pushed = runs.filter(r => r.push && r.push.held != null); return { runs: runs.length, logs: logs.length, held: pushed.filter(r => r.push.held >= 2).length + logs.filter(l => l.held === "held").length, heldOf: pushed.length + logs.filter(l => l.held).length }; }
  const signedIn = () => !!(window.ASCENT_SYNC && window.ASCENT_SYNC.user);
  const aiOn = () => st.ai !== "off";

  // ---------- router and tabs ----------
  const routes = []; function route(re, fn) { routes.push([re, fn]); }
  const TABS = [["", "Today", /^$/], ["log", "Log", /^log$/], ["moves", "Moves", /^(moves|controls)$/], ["you", "You", /^you$/]];
  const tabbar = h("div", { class: "tabbar" }, h("nav", { "aria-label": "Main" })); document.body.append(tabbar);
  function drawTabs(hash) { const on = st.focus && TABS.some(t => t[2].test(hash)); tabbar.hidden = !on; document.body.classList.toggle("has-tabs", !!on); if (!on) return; const n = tabbar.firstChild; n.innerHTML = ""; TABS.forEach(([href, l, re]) => n.append(h("a", { href: "#/" + href, "aria-current": re.test(hash) ? "page" : null }, l))); }
  function render() {
    const hash = location.hash.replace(/^#\/?/, "") || "";
    if (/^(access_token|error|error_description|type|refresh_token|expires_in)=/.test(hash) || /[&#?]access_token=/.test(location.href) || /[?&]code=/.test(location.search)) { app.innerHTML = ""; app.append(screen("", h("h1", {}, "Signing you in…"), h("p", { class: "help" }, "One moment. If this does not move on its own, the link may have expired."), h("div", { class: "actions" }, h("a", { class: "btn", href: "#/account" }, "Ask for a new code")))); return; }
    for (const [re, fn] of routes) { const m = hash.match(re); if (m) { stopSpeech(); app.innerHTML = ""; try { app.append(fn(...m.slice(1))); } catch (e) { app.append(screen("", h("h1", {}, "That screen did not load"), h("p", { class: "help" }, String(e)), h("div", { class: "actions" }, h("button", { class: "btn btn-primary", onclick: () => nav("/") }, "Go to Today")))); console.error(e); } drawTabs(location.hash.replace(/^#\/?/, "") || ""); window.scrollTo(0, 0); return; } }
    nav("/");
  }
  window.addEventListener("hashchange", render);

  // ---------- speech ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const canSpeak = !!SR;
  let activeRec = null; function stopSpeech() { if (activeRec) { try { activeRec.onend = null; activeRec.stop(); } catch {} activeRec = null; } }
  function dictate(tx) { if (!canSpeak) return null; let on = false, base = ""; const btn = h("button", { class: "btn btn-link", type: "button" }, "Say it instead"); btn.onclick = () => { if (on) { stopSpeech(); on = false; btn.textContent = "Say it instead"; return; } base = tx.value.trim(); const rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = "en-US"; let fin = ""; rec.onresult = ev => { let interim = ""; for (let i = ev.resultIndex; i < ev.results.length; i++) { const r = ev.results[i]; if (r.isFinal) fin += (fin ? " " : "") + r[0].transcript.trim(); else interim += r[0].transcript; } tx.value = [base, fin, interim].filter(Boolean).join(" "); }; rec.onerror = () => { on = false; btn.textContent = "Say it instead"; }; rec.onend = () => { if (on) { try { rec.start(); } catch {} } }; try { rec.start(); activeRec = rec; on = true; btn.textContent = "Stop listening"; } catch {} }; return btn; }

  /* ================= TODAY ================= */
  route(/^$/, () => {
    const B = (window.ASCENT_CONFIG || {}).brand || {};
    if (!st.focus) {
      return put(screen(""), h("div", { class: "brand" }, h("b", {}, B.app || "Status 27")),
        h("h1", {}, "Every conversation moves someone's standing."),
        h("p", { class: "help" }, "Up, down, or held. You do it already, mostly by accident, and so does the other person. This trains you to do it on purpose."),
        standingGrid(), h("p", { class: "fine" }, "Three places to stand, three ways to move them: 27 moves. Each dot is one."),
        h("ol", { class: "steps" }, h("li", {}, h("strong", {}, "Choose one thing to work on"), " this week: your words, voice, face, body or space."), h("li", {}, h("strong", {}, "Practice"), " a move in a situation, then hold it when they push back."), h("li", {}, h("strong", {}, "Log"), " a real conversation in two minutes.")),
        dock(h("a", { class: "btn btn-primary", href: "#/focus" }, "Choose this week's focus"), h("a", { class: "btn btn-link", href: "#/account" }, "I already have an account")));
    }
    const c = cluster(st.focus.cluster), t = tally(), done = new Set(st.practice.runs.map(r => r.target)).size;
    return put(screen(""), h("div", { class: "brand" }, h("b", {}, B.app || "Status 27"), h("span", {}, `Week ${weekNo()}`)),
      h("span", { class: "eyebrow" }, "This week you are working on"), h("h1", { style: { marginTop: "4px" } }, c.name),
      h("p", { class: "help" }, focusEls().map(x => x.name).join(", ") + "."), st.focus.mantra ? h("p", { class: "mantra" }, `“${st.focus.mantra}”`) : null,
      h("div", { class: "actions" }, h("a", { class: "btn btn-primary", href: "#/practice" }, "Practice a situation"), h("a", { class: "btn", href: "#/log/new" }, "Log a real conversation")),
      h("p", { class: "fine" }, [t.runs ? `${t.runs} practiced` : "Nothing practiced", t.logs ? `${t.logs} logged` : "nothing logged", t.heldOf ? `plan held ${t.held} of ${t.heldOf} times` : null].filter(Boolean).join(", ") + " this week."),
      h("h2", {}, "Moves you have practiced"), h("a", { href: "#/moves", style: { display: "block", textDecoration: "none" }, "aria-label": "Open the 27 moves" }, standingGrid()), h("p", { class: "fine" }, `${done} of 27. Rows are where you stand, columns are which way you move them.`),
      !signedIn() ? h("p", { class: "fine" }, "Saved on this device only. ", h("a", { href: "#/account" }, "Sign in to keep it")) : null,
      h("div", { class: "actions" }, h("a", { class: "btn btn-link", href: "#/focus" }, "Change this week's focus")));
  });

  /* ================= FOCUS ================= */
  route(/^focus$/, () => {
    const box = h("div", {}); const el = put(screen(""), h("div", {}), box); let cid = null, picked = [];
    const top = (pct, back) => el.firstChild.replaceChildren(topline(pct, "", back || (() => nav("/"))));
    function stepCluster() { top(10); swap(box, h("p", { class: "statement" }, "What do you want to work on this week?"), options(ST.clusters.map(c => [c.id, c.name, c.id === "verbal" && !st.focus ? "A good first week: the app can check this one for you." : c.line.split(". ")[0].replace(/\.$/, "") + "."]), v => { cid = v; picked = []; stepElements(); })); }
    function stepElements() {
      top(50, stepCluster); const c = cluster(cid); const els = c.elements.filter(x => !x.audit); const next = h("button", { class: "btn btn-primary", onclick: stepMantra }, "Next"); next.disabled = true; const note = h("p", { class: "fine" }, `Choose up to ${ST.maxFocus}.`);
      const list = h("div", { class: "options" }); els.forEach(x => { const b = h("button", { class: "opt", role: "checkbox", "aria-checked": "false", onclick: () => { const i = picked.indexOf(x.id); if (i >= 0) picked.splice(i, 1); else { if (picked.length >= ST.maxFocus) { note.textContent = `${ST.maxFocus} is the most. Untick one to swap.`; return; } picked.push(x.id); } b.setAttribute("aria-checked", String(picked.includes(x.id))); next.disabled = !picked.length; note.textContent = `${picked.length} of ${ST.maxFocus} chosen.`; } }, h("span", { class: "dot" }), h("span", {}, x.name, h("span", { class: "opt-sub" }, x.sets.map(s => s[1]).join(" / ")))); list.append(b); });
      swap(box, h("p", { class: "statement" }, `Which parts of your ${c.name.toLowerCase()}?`), h("p", { class: "help" }, "Fewer is better. Nobody can watch more than a couple of things about themselves in a live conversation."), list, dock(note, next));
    }
    function stepMantra() {
      top(90, stepElements); const inp = h("input", { type: "text", maxlength: 80, placeholder: "I have time.", "aria-label": "A line to hold in your head" }); if (st.focus && st.focus.mantra) inp.value = st.focus.mantra;
      swap(box, h("p", { class: "statement" }, "A line to hold in your head."), h("p", { class: "help" }, "Optional. One short sentence about how you stand, not what you want to happen. It keeps your words, voice and body agreeing."), inp, dock(h("button", { class: "btn btn-primary", onclick: () => { st.focus = { cluster: cid, elements: picked.slice(), mantra: inp.value.trim(), since: Date.now() }; save(); nav("/"); } }, "Start the week")));
    }
    stepCluster(); return el;
  });

  /* ================= PRACTICE ================= */
  function performItem(id) { const base = CN.perform.items.find(i => i.id === id.replace(/r$/, "")); if (!base) return null; if (/r$/.test(id) && base.replace) return { id, target: base.replace, t: base.t.replace(/Perform .*$/, "") + "This time, the replacement: say what you would actually say.", isReplacement: true }; return base; }
  function nextItem(not) { const seen = new Set(st.practice.runs.map(r => r.id)); const all = CN.perform.items.filter(i => i.id !== not); const pool = all.filter(i => !seen.has(i.id)); const arr = pool.length ? pool : all; return arr[Math.floor(Math.random() * arr.length)]; }
  const targetOf = e => ({ n: e.n, name: e.name, stance: stanceLine(e), valence: e.valence, levers: e.levers.map(l => lever(l).name), note: e.note });
  const LOCAL_PUSH = { raise: ["I don't know. You're better at this than I am; it's probably safer if you just handle it.", "Hands it back, so you end up doing it and they stay where they were."], hold: ["So that's it? You're not actually going to do anything about this?", "Presses you to move off your position by calling it inaction."], lower: ["With respect, I've been doing this a long time. I know what I'm looking at.", "Appeals to experience to put you back below them."] };
  // A quiet way to say a reading was wrong. Stored with the attempt; sent on without the person's words.
  function offLink(kind, store, meta) { if (store.fair === false) return h("p", { class: "fine" }, "You marked this reading as off."); const inp = h("input", { type: "text", maxlength: 300, placeholder: "What did it get wrong? Optional." }); const d = MORE("This reading seems off", inp, h("div", { class: "actions" }, h("button", { class: "btn", onclick: () => { store.fair = false; store.fairNote = inp.value.trim(); save(); const sb = window.ASCENT_SYNC && window.ASCENT_SYNC.client; try { if (sb) sb.from("status27_feedback").insert(Object.assign({ kind, fair: false, note: store.fairNote || null, user_id: signedIn() ? window.ASCENT_SYNC.user.id : null }, meta)).then(() => {}, () => {}); } catch {} d.replaceWith(h("p", { class: "fine" }, "Marked as off. Thank you.")); } }, "Mark as off"))); return d; }

  route(/^practice(?:\/([\w-]+))?$/, id => {
    if (!st.focus) { nav("/focus"); return screen(""); }
    const item = id ? performItem(id) : nextItem(); if (!item) { nav("/"); return screen(""); } if (!id) { nav("/practice/" + item.id); return screen(""); }
    const e = E(item.target), els = focusEls(), c = cluster(st.focus.cluster), plan = {}; let tick = null, regrade = null;
    const box = h("div", {}); const el = put(screen(""), h("div", {}), box);
    const top = (pct, back) => el.firstChild.replaceChildren(topline(pct, "Practice", () => { if (tick) clearInterval(tick); stopSpeech(); if (back) back(); else nav("/"); }));
    const head = () => [h("p", { class: "topic" }, item.t), moveCard(e, false)];
    const run = { id: item.id, target: e.n, harmful: !!item.harmful, at: Date.now(), focus: { cluster: c.id, plan } };
    const planLine = () => els.length ? h("p", { class: "fine" }, "Your plan: " + els.map(x => `${x.name.toLowerCase()} ${setting(x, plan[x.id])[1].toLowerCase()}`).join(", ") + ".") : null;

    function stepPlan() {
      top(5); const go = h("button", { class: "btn btn-primary", onclick: stepPerform }, "Next"); go.disabled = els.some(y => !plan[y.id]);
      swap(box, head(), h("h2", {}, `How will you set your ${c.name.toLowerCase()}?`), h("p", { class: "fine", style: { marginTop: "4px" } }, "No setting is the right one. Choose on purpose and see what it does."),
        els.map(x => dial(x.name, x.sets, plan[x.id], v => { plan[x.id] = v; go.disabled = els.some(y => !plan[y.id]); })),
        dock(go, !item.isReplacement ? h("button", { class: "btn btn-link", onclick: () => nav("/practice/" + nextItem(item.id).id) }, "Give me a different situation") : null));
    }

    function stepPerform() {
      const hasMc = !!(item.mc && !item.isReplacement); let mode = st.practice.mode || "type"; if (mode === "mc" && !hasMc) mode = "type"; if (mode === "speak" && !canSpeak) mode = "type";
      const modes = CN.perform.modes.filter(([v]) => (v !== "mc" || hasMc) && (v !== "speak" || canSpeak));
      function draw() {
        top(35, els.length ? stepPlan : null); if (tick) clearInterval(tick); stopSpeech();
        swap(box, head(), planLine(), dial("", modes, mode, v => { mode = v; st.practice.mode = v; save(); draw(); }));
        if (mode === "mc") drawMc(); else if (mode === "type") drawType(); else drawSpeak();
      }
      function drawMc() {
        const opts = item.mc.map(o => ({ tag: o[0], t: o[1] })).sort(() => Math.random() - 0.5);
        put(box, h("p", { class: "help" }, item.mcNote || "One of these is the move as a skilled person would say it. One is right but blunt. Two go wrong."), options(opts.map(o => [o, o.t]), o => { const TAGS = item.harmful ? CN.perform.mcTagsHarmful : CN.perform.mcTags; const [pts, line] = TAGS[o.tag]; Object.assign(run, { mode: "mc", pick: o.tag, total: pts * 4, scores: [pts, pts, pts, pts], notes: [line, "", "", ""], transcript: o.t, source: "choice", planCheck: [] }); stepResult(); }, "Choose this line"));
      }
      function drawType() { const tx = ta("Write it the way you would say it to them."); if (run.draft) tx.value = run.draft; tx.oninput = () => { run.draft = tx.value; }; const msg = h("p", { class: "fine", role: "status" }); put(box, tx, msg, dock(h("button", { class: "btn btn-primary", onclick: ev => grade(tx.value.trim(), 0, "type", ev.currentTarget, msg) }, "Grade it"))); }
      function drawSpeak() {
        const P = CN.perform; let phase = "ready", transcript = "", interim = "", t0 = 0, secs = 0;
        const ring = h("div", { class: "ring" }, h("div", { class: "t" }, String(P.prep_seconds))); const live = h("div", { class: "live-text" }); const note = h("p", { class: "mic-note", role: "status" }, "Ten seconds to think, then up to sixty to speak."); const acts = h("div", { class: "dock" });
        const setRing = (n, total, isLive) => { ring.style.setProperty("--pct", Math.round((1 - n / total) * 100) + "%"); ring.querySelector(".t").textContent = String(n); ring.classList.toggle("live", !!isLive); };
        function begin() { phase = "speaking"; t0 = Date.now(); secs = P.speak_seconds; setRing(secs, P.speak_seconds, true); note.textContent = "Say it to them."; const rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = "en-US"; rec.onresult = ev => { interim = ""; for (let i = ev.resultIndex; i < ev.results.length; i++) { const r = ev.results[i]; if (r.isFinal) transcript += (transcript ? " " : "") + r[0].transcript.trim(); else interim += r[0].transcript; } live.textContent = transcript + (interim ? " " + interim : ""); }; rec.onerror = ev => { note.textContent = ev.error === "not-allowed" ? "The microphone is blocked. Switch to Type it above." : "The transcription stumbled. Keep going."; }; rec.onend = () => { if (phase === "speaking") { try { rec.start(); } catch {} } }; try { rec.start(); activeRec = rec; } catch {} tick = setInterval(() => { secs--; setRing(secs, P.speak_seconds, true); if (secs <= 0) done(); }, 1000); acts.replaceChildren(h("button", { class: "btn btn-primary", onclick: done }, "I'm done")); }
        function done() { if (phase !== "speaking") return; phase = "grading"; const spoken = Math.max(1, Math.round((Date.now() - t0) / 1000)); clearInterval(tick); stopSpeech(); const text = (transcript + (interim ? " " + interim : "")).trim(); const b = h("button", { class: "btn btn-primary" }, "Grading…"); b.disabled = true; acts.replaceChildren(b); grade(text, spoken, "speak", b, note).then(ok => { if (ok === false) draw(); }); }
        acts.append(h("button", { class: "btn btn-primary", onclick: () => { phase = "prep"; secs = P.prep_seconds; setRing(secs, P.prep_seconds); note.textContent = "Think. Where do you stand, and which way are you moving them?"; acts.replaceChildren(); tick = setInterval(() => { secs--; setRing(secs, P.prep_seconds); if (secs <= 0) { clearInterval(tick); begin(); } }, 1000); } }, "Start the clock"));
        put(box, h("div", { class: "timer" }, ring, note), live, acts);
      }
      async function grade(text, seconds, mode, btn, msg) {
        if (!text || text.split(/\s+/).length < 8) { if (msg) msg.textContent = mode === "type" ? "Write a little more: at least eight words." : "Not enough came through. Try again, or switch to Type it."; return false; }
        if (btn) { btn.disabled = true; btn.textContent = "Grading…"; } if (msg) msg.textContent = aiOn() ? "Reading your stance, direction, lever and hand-off. About ten seconds." : "";
        const wordPlan = els.filter(x => x.check === "words").map(x => ({ id: x.id, element: x.name, setting: setting(x, plan[x.id])[1], signal: setting(x, plan[x.id])[2] }));
        let result;
        try { if (!aiOn()) throw new Error("off"); const r = await fetch("/api/grade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "connection", scenario: item.t, transcript: text, seconds: seconds || 60, target: targetOf(e), harmful: !!item.harmful, plan: wordPlan }) }); if (!r.ok) throw new Error(String(r.status)); result = await r.json(); }
        catch { result = window.ASCENT_LOCAL_GRADE_CONNECTION(item, e, text); }
        const words = text.split(/\s+/).length; const wpm = mode === "speak" && seconds >= 5 ? Math.round(words / (seconds / 60)) : null;
        const planCheck = els.map(x => { const s = setting(x, plan[x.id]); const out = { id: x.id, name: x.name, setting: s[1], kept: null, note: "" };
          if (x.check === "words") { const i = wordPlan.findIndex(w => w.id === x.id); const p = (result.plan || [])[i]; if (p) { out.kept = p.kept; out.note = p.note || (p.kept == null ? "Not enough in what you said to tell either way." : ""); } else out.note = "Not checked this time."; }
          else if (x.check === "tempo") { if (wpm == null) out.note = "Pace is only timed when you say it aloud."; else { const band = Object.keys(ST.pace).find(k => wpm >= ST.pace[k][0] && wpm < ST.pace[k][1]); out.kept = band === plan[x.id]; out.note = `${wpm} words a minute, which is ${band}.`; } }
          else out.note = "Yours to judge: the app cannot see or hear this one."; return out; });
        Object.assign(run, { mode, total: result.total, scores: result.scores, notes: result.notes, transcript: text, seconds, wpm, source: result.source, planCheck }); stepResult(); return true;
      }
      regrade = grade; draw();
    }

    function stepResult() {
      if (!run.saved) { run.saved = true; st.practice.runs.unshift(run); } delete run.draft; save(); top(65);
      const mc = run.mode === "mc", pts = mc ? run.scores[0] : run.total, pass = mc ? pts === 3 : run.total >= 9;
      const word = mc ? (pts === 3 ? (item.harmful ? "That is how it really sounds." : "That is the move.") : pts === 1 ? (item.harmful ? "That is the cartoon version." : "Right direction, too blunt.") : "Not that one.") : run.harmful ? (pass ? "True to life." : "Not how it really sounds.") : pass ? "You made the move." : "Not quite the move yet.";
      swap(box, h("span", { class: "eyebrow" }, `${e.n} ${e.name}`), h("p", { class: "verdict" }, word), mc ? h("p", { class: "help" }, run.notes[0]) : h("p", { class: "verdict-sub" }, `${run.total} of 12 across the four parts below.`));
      if (mc) { const TAGS = item.harmful ? CN.perform.mcTagsHarmful : CN.perform.mcTags; const names = item.harmful ? { right: "The move, done well", blunt: "The cartoon", wrongdir: "The replacement", wrongstance: "Wrong stance" } : { right: "The move", blunt: "Blunt", wrongdir: "Wrong direction", wrongstance: "Wrong stance" }; put(box, h("h2", {}, "The four lines"), h("ul", { class: "dims" }, item.mc.map(([tag, t]) => h("li", {}, h("span", { class: "dn" }, names[tag] + (tag === run.pick ? " (your choice)" : "")), pips(TAGS[tag][0]), h("span", { class: "note" }, t))))); }
      else {
        put(box, h("ul", { class: "dims" }, CN.perform.dims.map((dn, k) => h("li", {}, h("span", { class: "dn" }, dn), pips(run.scores[k]), h("span", { class: "note" }, run.notes[k])))));
        if (run.source !== "model") put(box, h("div", { class: "callout" }, aiOn() ? "The grader could not be reached, so this is a rough count made on your device, not a real reading. " : "Graded on your device by a rough count, because AI grading is off in Settings. ", aiOn() ? h("button", { class: "btn-inline", onclick: ev => { ev.currentTarget.textContent = "Grading…"; regrade && regrade(run.transcript, run.seconds, run.mode, null, null); } }, "Grade it again") : null));
        if (run.planCheck.length) put(box, h("h2", {}, `Your ${c.name.toLowerCase()}`), h("ul", { class: "dims" }, run.planCheck.map(p => h("li", {}, h("span", { class: "dn" }, `${p.name}: ${p.setting.toLowerCase()}`), h("span", { class: p.kept === true ? "mark-yes" : p.kept === false ? "mark-no" : "mark-na" }, p.kept === true ? "Kept" : p.kept === false ? "Not kept" : "Unchecked"), h("span", { class: "note" }, p.note)))));
        put(box, MORE("What you said", h("p", { class: "help" }, run.transcript)), run.source === "model" ? offLink("grade", run, { item: run.id, target: run.target, mode: run.mode, scores: { scores: run.scores } }) : null);
      }
      put(box, dock(item.harmful && item.replace ? h("a", { class: "btn btn-primary", href: `#/practice/${item.id}r` }, `Now say the replacement: ${E(item.replace).name}`) : h("button", { class: "btn btn-primary", onclick: stepPush }, "See how they push back"),
        !pass && !mc ? h("button", { class: "btn btn-link", onclick: stepPerform }, "Try this one again") : h("a", { class: "btn btn-link", href: "#/practice" }, "Skip to another situation")));
    }

    async function stepPush() {
      top(85, stepResult); swap(box, h("p", { class: "statement" }, "They push back."), h("div", { class: "chat" }, h("div", { class: "bubble me" }, run.transcript), h("div", { class: "bubble them thinking", role: "status" }, "They are answering…")));
      let their;
      try { if (!aiOn()) throw new Error("off"); const r = await fetch("/api/grade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "pushback", scenario: item.t, target: targetOf(e), said: run.transcript }) }); if (!r.ok) throw new Error(String(r.status)); their = await r.json(); if (!their.line) throw new Error("empty"); }
      catch { const [line, bid] = LOCAL_PUSH[e.shift]; their = { line, bid, source: "offline" }; }
      run.push = { their: their.line, bid: their.bid, source: their.source }; save();
      const tx = ta("Answer them."); const msg = h("p", { class: "fine", role: "status" });
      const send = async ev => { const reply = tx.value.trim(); if (reply.split(/\s+/).length < 4) { msg.textContent = "Give them at least a sentence."; return; } stopSpeech(); const b = ev.currentTarget; b.disabled = true; b.textContent = "Checking whether you held…"; let out; try { if (!aiOn()) throw new Error("off"); const r = await fetch("/api/grade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "hold", scenario: item.t, target: targetOf(e), said: run.transcript, their: their.line, reply }) }); if (!r.ok) throw new Error(String(r.status)); out = await r.json(); } catch { out = null; } run.push.reply = reply; if (out) Object.assign(run.push, { held: out.held, note: out.note, noticed: out.noticed, judged: "model" }); save(); stepHeld(); };
      swap(box, h("p", { class: "statement" }, "They push back."), h("div", { class: "chat" }, h("div", { class: "bubble me" }, run.transcript), h("div", { class: "bubble them" }, their.line)),
        h("p", { class: "help" }, "They want standing too. Notice what they just did, then keep to your plan."), h("p", { class: "fine" }, `You were: ${stanceLine(e).toLowerCase()}`), planLine(), tx, msg,
        dock(h("button", { class: "btn btn-primary", onclick: send }, "Send my answer"), dictate(tx), their.source === "model" ? h("button", { class: "btn btn-link", onclick: stepPush }, "Have them say something else") : null));
    }
    function stepHeld() {
      const p = run.push; top(100);
      const show = () => swap(box, h("p", { class: "verdict" }, p.held === 3 ? "You held, and you saw it." : p.held === 2 ? "You held." : p.held === 1 ? "You wobbled." : "You dropped it."), p.note ? h("p", { class: "help" }, p.note) : null,
        h("div", { class: "plain" }, h("h3", {}, "What they were doing"), h("p", { class: "help", style: { marginTop: 0 } }, p.noticed || p.bid)),
        MORE("Read the exchange again", h("div", { class: "chat" }, h("div", { class: "bubble me" }, run.transcript), h("div", { class: "bubble them" }, p.their), h("div", { class: "bubble me" }, p.reply))), p.judged === "model" ? offLink("hold", p, { item: run.id, target: run.target, mode: run.mode, scores: { held: p.held } }) : null,
        dock(h("a", { class: "btn btn-primary", href: "#/practice" }, "Practice another situation"), h("a", { class: "btn btn-link", href: "#/" }, "Finish for now")));
      if (p.held != null) return show();
      swap(box, h("p", { class: "statement" }, "Did you hold your plan?"), h("p", { class: "help" }, "This one is yours to call."), h("div", { class: "plain" }, h("h3", {}, "What they were doing"), h("p", { class: "help", style: { marginTop: 0 } }, p.bid)), options([[3, "I held, and I saw what they did"], [2, "I held"], [1, "I wobbled"], [0, "I dropped it"]], v => { p.held = v; p.judged = "self"; save(); show(); }, "Save"));
    }
    if (els.length) stepPlan(); else stepPerform(); return el;
  });

  /* ================= LOG ================= */
  route(/^log\/new$/, () => {
    if (!st.focus) { nav("/focus"); return screen(""); }
    const c = cluster(st.focus.cluster), els = focusEls(); const d0 = st.draft && st.draft.entry && st.draft.entry.cluster === c.id ? st.draft : null; const entry = d0 ? d0.entry : { at: Date.now(), cluster: c.id, used: {} }; const N = 6; let step = d0 ? Math.min(d0.step, N - 1) : 0;
    const box = h("div", {}); const el = put(screen(""), h("div", {}), box);
    const bar = () => el.firstChild.replaceChildren(topline(Math.round((step + 1) / N * 100), `${step + 1} of ${N}`, () => { if (step === 0) nav("/log"); else { step--; bar(); steps[step](); } }));
    const go = () => { step++; st.draft = { entry, step }; save(true); bar(); steps[step](); };
    const steps = [
      () => swap(box, h("p", { class: "statement" }, "Who was the conversation with?"), options(ST.who, v => { entry.who = v; go(); })),
      () => swap(box, h("p", { class: "statement" }, "How much was riding on it?"), options(ST.stakes, v => { entry.stakes = v; go(); })),
      () => { let you = null, shift = null; const list = h("div", {}); const drawList = () => { list.innerHTML = ""; if (!you || !shift) return; const m = CN.enactments.filter(x => x.you === you && x.shift === shift); put(list, h("h2", {}, "Which was it closest to?"), options(m.map(x => [x.n, x.name, `${CN.axes.other[x.other]}, ${x.valence.toLowerCase()}`]), v => { entry.move = v; go(); })); };
        swap(box, h("p", { class: "statement" }, "Which move were you making?"), dial("Where you stood", [["H", "Above them"], ["N", "Level"], ["L", "Below them"]], null, v => { you = v; drawList(); }), dial("Which way you moved them", [["raise", "Raised"], ["hold", "Held"], ["lower", "Lowered"]], null, v => { shift = v; drawList(); }), list, h("div", { class: "actions" }, h("button", { class: "btn btn-link", onclick: () => { entry.move = null; go(); } }, "I am not sure, skip this"))); },
      () => { const next = h("button", { class: "btn btn-primary", onclick: go }, "Next"); next.disabled = els.some(y => !entry.used[y.id]); swap(box, h("p", { class: "statement" }, `What did you actually do with your ${c.name.toLowerCase()}?`), els.map(x => dial(x.name, x.sets.concat([["unnoticed", "Did not notice", ""]]), entry.used[x.id], v => { entry.used[x.id] = v; next.disabled = els.some(y => !entry.used[y.id]); })), dock(next)); },
      () => { const next = h("button", { class: "btn btn-primary", onclick: go }, "Next"); const chk = () => { next.disabled = !(entry.theirs && entry.held && entry.leak); }; chk();
        swap(box, h("p", { class: "statement" }, "They were playing too. What happened?"), chipRow(`On ${c.name.toLowerCase()}, they`, ST.theirs, entry.theirs, v => { entry.theirs = v; chk(); }), dial("Your plan", ST.held, entry.held, v => { entry.held = v; chk(); }), chipRow("What gave you away", ST.leak, entry.leak, v => { entry.leak = v; chk(); }), dock(next)); },
      () => { const a = ta("What they said or did right after."), b = ta("The setting you would change, and to what."); a.style.minHeight = b.style.minHeight = "84px"; if (entry.next) a.value = entry.next; if (entry.change) b.value = entry.change;
        swap(box, h("p", { class: "statement" }, "Two lines to finish."), h("label", { class: "lbl" }, "What did they do next?"), a, h("label", { class: "lbl" }, "What would you set differently?"), b, dock(h("button", { class: "btn btn-primary", onclick: () => { entry.next = a.value.trim(); entry.change = b.value.trim(); entry.at = Date.now(); st.log.unshift(entry); delete st.draft; save(); nav("/log"); } }, "Save this entry"))); }
    ];
    bar(); steps[step](); if (d0 && step > 0) box.prepend(h("p", { class: "fine" }, "Picking up where you left off. ", h("button", { class: "btn-inline", onclick: () => { delete st.draft; save(true); nav("/log/new"); } }, "Start a new entry instead")));
    return el;
  });
  let undoLog = null; window.addEventListener("hashchange", () => { if (!/^#\/log$/.test(location.hash)) undoLog = null; });
  const label = (list, v) => (list.find(x => x[0] === v) || [, ""])[1];
  route(/^log$/, () => {
    const el = put(screen(""), h("h1", {}, "Real conversations"));
    if (undoLog) { const u = undoLog; put(el, h("div", { class: "callout", role: "status" }, "Entry removed. ", h("button", { class: "btn-inline", onclick: () => { st.log.splice(Math.min(u.i, st.log.length), 0, u.entry); undoLog = null; save(); nav("/log"); } }, "Undo"))); }
    if (!st.log.length) put(el, h("p", { class: "help" }, "Nothing here yet. After your next real conversation, take two minutes to log what you set and what they did. The same day is best."));
    put(el, h("ul", { class: "entries" }, st.log.map(l => { const c = cluster(l.cluster); const used = Object.keys(l.used || {}).map(id => { const x = element(l.cluster, id); const s = setting(x, l.used[id]); return x ? `${x.name.toLowerCase()} ${s ? s[1].toLowerCase() : "not noticed"}` : null; }).filter(Boolean).join(", ");
      return h("li", { class: "entry" }, h("div", { class: "entry-top" }, h("b", {}, l.move ? E(l.move).name : "A conversation"), h("span", { class: "held-" + l.held }, label(ST.held, l.held))), h("p", {}, `With ${label(ST.who, l.who).replace(/^[A-Z]/, m => m.toLowerCase())}. ${used ? used.charAt(0).toUpperCase() + used.slice(1) + "." : ""}`), l.next ? h("p", {}, "Then: " + l.next) : null, l.change ? h("p", {}, "Next time: " + l.change) : null,
        h("div", { class: "meta" }, h("span", {}, fmtDate(l.at)), c ? h("span", {}, c.name) : null, l.leak && l.leak !== "none" ? h("span", {}, `${label(ST.leak, l.leak)} gave it away`) : null, h("button", { class: "btn-inline", onclick: () => { const i = st.log.indexOf(l); if (i < 0) return; st.log.splice(i, 1); undoLog = { entry: l, i }; save(); nav("/log"); } }, "Remove"))); })),
      h("div", { class: "actions" }, h("a", { class: "btn btn-primary", href: "#/log/new" }, st.draft ? "Finish the entry you started" : "Log a conversation")));
    return el;
  });

  /* ================= MOVES: the 27 and the controls ================= */
  let cell = "Hraise";
  route(/^(moves|controls)$/, which => {
    const el = put(screen(""), h("h1", {}, which === "moves" ? "The 27 moves" : "What you control"), dial("", [["moves", "The 27 moves"], ["controls", "What you control"]], which, v => nav("/" + v)));
    if (which === "moves") {
      const body = h("div", {}); const draw = () => { const y = cell[0], sh = cell.slice(1); body.replaceChildren(standingGrid(k => { cell = k; draw(); }, cell), legend(), h("h2", {}, `You stand ${ROWS.find(r => r[0] === y)[1].toLowerCase()} and ${sh} them`), ...CN.enactments.filter(e => e.you === y && e.shift === sh).map(e => moveCard(e, false, "#/e/" + e.n))); };
      draw(); put(el, h("p", { class: "help" }, "Rows are where you stand. Columns are which way you move them. Filled dots are moves you have practiced."), body, h("div", { class: "actions" }, h("a", { class: "btn btn-link", href: "#/drills" }, "Two quick recognition drills")));
    } else {
      put(el, h("p", { class: "help" }, "The moves are what you do to someone's standing. These are the dials you set while you do it. No position is right or wrong; each says something, and they have to agree."),
        ST.clusters.map(c => [h("h2", {}, c.name), h("p", { class: "fine", style: { marginTop: "4px" } }, c.line), MORE(`See the ${c.elements.length} dials`, c.elements.map(x => [h("h3", { style: { marginTop: "16px" } }, x.name), h("ul", { class: "dims" }, x.sets.map(s => h("li", {}, h("span", { class: "dn" }, s[1]), h("span", {}), h("span", { class: "note" }, s[2]))))]))]));
    }
    return el;
  });
  route(/^e\/(\d+)$/, n => { const e = E(Number(n)); if (!e) { nav("/moves"); return screen(""); } const p = CN.perform.items.find(i => i.target === e.n); return put(screen(""), topline(null, "", () => nav("/moves")), h("h1", {}, e.name), moveCard(e, true), h("p", { class: "fine" }, CN.valences[e.valence]), p ? dock(h("a", { class: "btn btn-primary", href: "#/practice/" + p.id }, "Practice this move")) : h("p", { class: "fine" }, "No practice situation for this move yet.")); });
  route(/^(library|strip|pattern)$/, r => { nav(r === "library" ? "/moves" : r === "strip" ? "/controls" : "/you"); return screen(""); });

  /* ================= YOU: pattern, settings, account ================= */
  route(/^you$/, () => {
    const el = put(screen(""), h("h1", {}, "What you reach for")); let any = false;
    ST.clusters.forEach(c => { const rows = []; c.elements.forEach(x => { const real = {}, prac = {}; st.log.filter(l => l.cluster === c.id && l.used && l.used[x.id]).forEach(l => real[l.used[x.id]] = (real[l.used[x.id]] || 0) + 1); st.practice.runs.filter(r => r.focus && r.focus.cluster === c.id && r.focus.plan[x.id]).forEach(r => prac[r.focus.plan[x.id]] = (prac[r.focus.plan[x.id]] || 0) + 1); if (!Object.keys(real).length && !Object.keys(prac).length) return;
        const top = o => { const k = Object.keys(o).sort((a, b) => o[b] - o[a])[0]; const s = setting(x, k); const total = Object.values(o).reduce((a, b) => a + b, 0); return k ? `${s ? s[1] : "Not noticed"}, ${o[k]} of ${total}` : "No entries yet"; };
        rows.push(h("li", { style: { display: "block" } }, h("div", { class: "k" }, x.name), h("div", { class: "fine", style: { marginTop: "2px" } }, `In real conversations: ${top(real)}. In practice: ${top(prac)}.`))); });
      if (rows.length) { any = true; put(el, h("h2", {}, c.name), h("ul", { class: "rows" }, rows)); } });
    const leaks = {}; st.log.filter(l => l.leak && l.leak !== "none").forEach(l => leaks[l.leak] = (leaks[l.leak] || 0) + 1);
    if (Object.keys(leaks).length) put(el, h("h2", {}, "What gives you away"), h("p", { class: "help" }, ST.leak.filter(x => leaks[x[0]]).map(x => `${x[1]}, ${leaks[x[0]]} time${leaks[x[0]] > 1 ? "s" : ""}`).join("; ") + "."));
    if (!any) put(el, h("p", { class: "help" }, "This fills in as you practice and log: which position you choose for each dial, in practice and in real conversations, and where they differ."));
    put(el, h("h2", {}, "The app"), h("ul", { class: "rows" }, h("a", { href: "#/settings" }, h("span", { class: "k" }, "Settings")), h("a", { href: "#/account" }, h("span", { class: "k" }, "Account"), h("span", { class: "v" }, signedIn() ? "Signed in" : "Not signed in")), h("a", { href: "#/drills" }, h("span", { class: "k" }, "Quick drills"))),
      h("p", { class: "foot" }, "Status 27 is training, not treatment. If you are in crisis, call or text ", h("a", { href: "tel:988" }, "988"), "."));
    return el;
  });
  route(/^settings$/, () => put(screen(""), topline(null, "", () => nav("/you")), h("h1", {}, "Settings"),
    dial("Appearance", [["auto", "Auto", "Dark from 8 pm to 6 am."], ["light", "Light", ""], ["dark", "Dark", ""]], st.theme, v => { st.theme = v; save(); applyTheme(); }),
    dial("AI grading", [["on", "On", "Your practice attempts are read by an AI model, which also plays the other person. What you write is sent to it; our server keeps no copy."], ["off", "Off", "Nothing you write leaves this device. Scores are a rough count, the other person gives a stock reply, and you judge your own hold."]], aiOn() ? "on" : "off", v => { st.ai = v; save(); })));

  /* ================= QUICK DRILLS ================= */
  const nextDrill = (items, kind) => { const seen = new Set(st.drills.filter(l => l.kind === kind).map(l => l.id)); const pool = items.filter(i => !seen.has(i.id)); const arr = pool.length ? pool : items; return arr[Math.floor(Math.random() * arr.length)]; };
  route(/^drills$/, () => put(screen(""), topline(null, "", () => nav("/moves")), h("h1", {}, "Quick drills"), h("p", { class: "help" }, "A minute each. They train you to see a move faster."),
    h("ul", { class: "rows" }, h("a", { href: "#/read" }, h("span", {}, h("span", { class: "k" }, "Read"), h("div", { class: "fine", style: { marginTop: "2px" } }, "Someone else is speaking. Name the move."))), h("a", { href: "#/replace" }, h("span", {}, h("span", { class: "k" }, "Replace"), h("div", { class: "fine", style: { marginTop: "2px" } }, "You caught yourself mid-move. Name what replaces it."))))));
  route(/^read(?:\/(\w+))?$/, id => {
    const item = id ? CN.read.items.find(i => i.id === id) : nextDrill(CN.read.items, "read"); if (!item) { nav("/drills"); return screen(""); } if (!id) { nav("/read/" + item.id); return screen(""); }
    const ans = E(item.answer); let pk = null, val = null, lev = null; const box = h("div", {}); const el = put(screen(""), topline(null, "Read", () => nav("/drills")), box); const msg = h("p", { class: "fine", role: "status" });
    const show = score => swap(box, h("p", { class: "verdict" }, score === 3 ? "A clean read." : score === 2 ? "Close." : "Look again."), h("ul", { class: "dims" }, h("li", {}, h("span", { class: "dn" }, "Move"), pips(pk === ans.n ? 1 : 0, 1), h("span", { class: "note" }, `${ans.name}.${pk !== ans.n ? ` You said ${E(pk).name}.` : ""}`)), h("li", {}, h("span", { class: "dn" }, "Valence"), pips(val === ans.valence ? 1 : 0, 1), h("span", { class: "note" }, `${ans.valence}. ${CN.valences[ans.valence]}`)), h("li", {}, h("span", { class: "dn" }, "Lever"), pips(ans.levers.includes(lev) ? 1 : 0, 1), h("span", { class: "note" }, ans.levers.map(l => lever(l).name).join(" or ")))), moveCard(ans, true), dock(h("a", { class: "btn btn-primary", href: "#/read" }, "Read another")));
    swap(box, h("span", { class: "eyebrow" }, item.speaker), h("p", { class: "topic" }, item.t), chipRow("Which move is this?", item.options.map(n => [n, E(n).name]), pk, v => pk = v), chipRow("Valence", Object.keys(CN.valences).map(v => [v, v]), val, v => val = v), chipRow("Lever", CN.levers.map(l => [l.id, l.name]), lev, v => lev = v), msg, dock(h("button", { class: "btn btn-primary", onclick: () => { if (pk == null || !val || !lev) { msg.textContent = "Choose all three: move, valence and lever."; return; } const score = (pk === ans.n ? 1 : 0) + (val === ans.valence ? 1 : 0) + (ans.levers.includes(lev) ? 1 : 0); st.drills.unshift({ kind: "read", id: item.id, score, at: Date.now() }); save(); show(score); } }, "Check my read")));
    return el;
  });
  route(/^replace(?:\/(\w+))?$/, id => {
    const item = id ? CN.replace.items.find(i => i.id === id) : nextDrill(CN.replace.items, "replace"); if (!item) { nav("/drills"); return screen(""); } if (!id) { nav("/replace/" + item.id); return screen(""); }
    const caught = E(item.caught), ans = E(item.answer); let pk = null, lev = null; const box = h("div", {}); const el = put(screen(""), topline(null, "Replace", () => nav("/drills")), box); const msg = h("p", { class: "fine", role: "status" });
    const show = score => swap(box, h("p", { class: "verdict" }, score === 2 ? "Replaced." : score === 1 ? "Half of it." : "Not that one."), h("p", { class: "help" }, `${ans.name}, carried by ${lever(item.lever).name.toLowerCase()}. ${pk !== ans.n ? `You chose ${E(pk).name}. ` : ""}${lever(item.lever).line}`), h("h2", {}, "What you caught"), moveCard(caught, true), h("h2", {}, "What replaces it"), moveCard(ans, true), dock(h("a", { class: "btn btn-primary", href: "#/replace" }, "Do another")));
    swap(box, h("span", { class: "eyebrow" }, `You caught yourself: ${caught.name}`), h("p", { class: "topic" }, item.t), chipRow("Replace it with", item.options.map(n => [n, E(n).name]), pk, v => pk = v), chipRow("Carried by which lever", CN.levers.filter(l => l.id !== "none").map(l => [l.id, l.name]), lev, v => lev = v), msg, dock(h("button", { class: "btn btn-primary", onclick: () => { if (pk == null || !lev) { msg.textContent = "Choose both: the move and the lever."; return; } const score = (pk === ans.n ? 1 : 0) + (lev === item.lever || ans.levers.includes(lev) ? 1 : 0); st.drills.unshift({ kind: "replace", id: item.id, score, at: Date.now() }); save(); show(score); } }, "Check my answer")));
    return el;
  });

  // ---------- plugins (account sync) ----------
  (window.ASCENT_PLUGINS || []).forEach(p => { try { p({ route, h, em: t => [em(t)], screen, topline: (pct, where, back) => topline(null, "", back), nav, fmtDate, state: () => st, save, replaceState }); } catch (e) { console.error(e); } });

  // ---------- boot ----------
  const tb = document.getElementById("testbar"); if (tb) { tb.hidden = !st.testMode; const r = document.getElementById("reset"); if (r) r.onclick = () => { st = fresh(); st.testMode = true; save(); nav("/"); render(); }; }
  applyTheme(); render();
})();
