/* Sync — accounts and profile storage. Supabase auth (magic link) + one row per user holding the whole state as JSON.
   Rules: the app works fully without an account (local only). Signing in pulls the newer of local/remote by `updated`, then every save pushes (debounced).
   Delete removes the row and signs out; local state is kept unless the founder also clears it. Nothing is sent anywhere until the founder signs in.
   Setup: app/config.js + the SQL in README (table status27_state, RLS: owner only; the archived suite keeps its own table, ascent_state). */
(function () {
  "use strict";
  window.ASCENT_PLUGINS = window.ASCENT_PLUGINS || [];
  window.ASCENT_PLUGINS.push(function (api) {
    const { route, h, em, screen, topline, nav, fmtDate } = api;
    const S = () => api.state(); const save = api.save;
    const cfg = window.ASCENT_CONFIG || {}; const ready = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase);
    const sb = ready ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
    let user = null, pushTimer = null, status = ready ? "idle" : "off", lastSync = null, justSignedIn = false, linkError = null;
    const SYNC = window.ASCENT_SYNC = { ready, get user() { return user; }, get status() { return status; }, get lastSync() { return lastSync; }, signIn, verifyCode, signOut, pull, push, deleteAccount, client: sb };
    let pendingEmail = null;
    const TABLE = "status27_state";

    async function signIn(email) { const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } }); if (error) throw error; }
    async function verifyCode(email, token) { const { error } = await sb.auth.verifyOtp({ email, token: token.replace(/\D/g, ""), type: "email" }); if (error) throw error; }
    async function signOut() { await sb.auth.signOut(); user = null; status = "idle"; }
    function stripLocal(st) { const copy = JSON.parse(JSON.stringify(st)); delete copy.testMode; return copy; }
    async function push() {
      if (!sb || !user) return; status = "saving";
      const st = S(); const { error } = await sb.from(TABLE).upsert({ user_id: user.id, state: stripLocal(st), updated_at: new Date(st.updated || Date.now()).toISOString() }, { onConflict: "user_id" });
      status = error ? "error" : "synced"; if (!error) lastSync = Date.now(); if (error) console.warn("sync push", error.message);
    }
    async function pull() {
      if (!sb || !user) return "none"; status = "loading";
      const { data, error } = await sb.from(TABLE).select("state, updated_at").eq("user_id", user.id).maybeSingle();
      if (error) { status = "error"; console.warn("sync pull", error.message); return "error"; }
      const local = S(); const remoteAt = data ? new Date(data.updated_at).getTime() : 0; const localAt = local.updated || local.started || 0;
      if (data && remoteAt > localAt) { const next = data.state; next.testMode = local.testMode; api.replaceState(next); status = "synced"; lastSync = Date.now(); return "remote"; }
      await push(); return data ? "local" : "first";
    }
    async function deleteAccount() { if (!sb || !user) return; const { error } = await sb.from(TABLE).delete().eq("user_id", user.id); if (error) throw error; await signOut(); }

    if (sb) {
      const fromLink = /access_token=|error_description=|refresh_token=/.test(location.hash) || /[?&]code=/.test(location.search);
      // diagnostic: remember the shape of how a link landed (keys only, never values), so the Account screen can show it
      if (/access_token|error|code=|type=/.test(location.hash + location.search)) { try { const keys = (location.hash.replace(/^#\/?/, "") + "&" + location.search.replace(/^\?/, "")).split(/[&#]/).map(kv => kv.split("=")[0]).filter(Boolean); localStorage.setItem("status27-link-debug", JSON.stringify({ at: Date.now(), keys, ua: navigator.userAgent.slice(0, 80), standalone: !!(navigator.standalone || matchMedia("(display-mode: standalone)").matches) })); } catch {} }
      sb.auth.onAuthStateChange((ev2) => { try { const d = JSON.parse(localStorage.getItem("status27-link-debug") || "null"); if (d) { d.events = (d.events || []).concat(ev2).slice(-6); localStorage.setItem("status27-link-debug", JSON.stringify(d)); } } catch {} });
      sb.auth.onAuthStateChange((event, session) => { const was = user; user = session ? session.user : null; if (user && (!was || was.id !== user.id)) pull().then(() => { if (fromLink || location.hash.startsWith("#/account")) { justSignedIn = true; nav("/account"); } }); if (!user) status = "idle"; if ((location.hash.replace(/^#\/?/, "") || "") === "") nav("/"); });
      if (fromLink && /error_description=/.test(location.hash)) setTimeout(() => { linkError = decodeURIComponent((location.hash.match(/error_description=([^&]*)/) || [, "The link did not work."])[1]).replace(/\+/g, " "); nav("/account"); }, 50);
      window.addEventListener("ascent:save", () => { if (!user) return; clearTimeout(pushTimer); pushTimer = setTimeout(push, 1500); });
      window.addEventListener("pagehide", () => { if (user && pushTimer) { clearTimeout(pushTimer); push(); } });
    }

    route(/^account$/, () => {
      const el = screen("", topline(0, "Account", () => nav("/")));
      el.append(h("p", { class: "eyebrow" }, "Your data"), h("h1", {}, em("Keep it *across devices*")));
      if (!ready) { el.append(h("p", { class: "help" }, "Accounts are not switched on in this build. Everything you have done lives in this browser only: clear the browser and it is gone, change phones and it does not follow. Nothing has been sent anywhere."), h("p", { class: "fine" }, "To switch them on: fill app/config.js with the Supabase project URL and anon key, and run the SQL in the README.")); return el; }
      if (!user) {
        try { const d = JSON.parse(localStorage.getItem("status27-link-debug") || "null"); if (d && S().testMode) el.append(h("p", { class: "fine" }, `Last link landed ${new Date(d.at).toLocaleString()} with: ${d.keys.join(", ") || "nothing"} · events: ${(d.events || []).join(" → ") || "none"} · ${d.standalone ? "installed app" : "browser"} · ${d.ua}`)); } catch {}
        if (linkError) { el.append(h("div", { class: "callout accent" }, h("h3", {}, "That link did not work"), linkError + " Ask for a new one below; links last an hour and work once.")); linkError = null; }
        const inp = h("input", { type: "email", placeholder: "you@company.com", autocomplete: "email", value: pendingEmail || "" }); const note = h("p", { class: "fine" });
        const codeBox = h("div", {}); codeBox.hidden = !pendingEmail;
        const code = h("input", { type: "text", inputmode: "numeric", autocomplete: "one-time-code", placeholder: "6-digit code from the email", maxlength: 8 });
        const verify = h("button", { class: "btn btn-primary", onclick: async () => { const t = code.value.trim(); if (t.replace(/\D/g, "").length < 6) { note.textContent = "The six digits from the email."; return; } verify.disabled = true; verify.textContent = "Checking…"; try { await verifyCode(pendingEmail || inp.value.trim(), t); justSignedIn = true; pendingEmail = null; } catch (err) { verify.disabled = false; verify.textContent = "Sign in with the code"; note.textContent = "That code did not work: " + (err.message || "unknown error") + ". Codes last an hour and work once; ask for a new one if needed."; } } }, "Sign in with the code");
        codeBox.append(h("h2", {}, "Enter the code"), h("p", { class: "help" }, "Six digits from the email."), code, h("div", { class: "actions" }, verify));
        const btn = h("button", { class: "btn btn-primary", onclick: async () => { const e = inp.value.trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { note.textContent = "An email address, so the link has somewhere to go."; return; } btn.disabled = true; btn.textContent = "Sending…"; try { await signIn(e); pendingEmail = e; codeBox.hidden = false; code.focus(); note.textContent = "Sent. Type the code from the email below, or open the link on this device."; btn.textContent = "Send again"; btn.disabled = false; } catch (err) { btn.disabled = false; btn.textContent = "Send me a code"; note.textContent = "That did not send: " + (err.message || "unknown error") + ". Try again in a minute."; } } }, pendingEmail ? "Send again" : "Send me a code");
        el.append(h("p", { class: "help" }, "No password. We email you a code; type it here and your work follows you to any device."), inp, h("div", { class: "actions" }, btn), note, codeBox);
        el.append(window.ASCENT_MORE("What we store, and the rules", h("p", { class: "help" }, "Everything the app knows: your weekly focus, your practice plans and scores, what you typed or said in the scenarios, and your log entries. Stored under your account, encrypted at rest, readable by you and by nobody else in the product. Never sold, never used to train anything. Delete removes all of it at once. Until you sign in, nothing leaves this device.")));
        return el;
      }
      const st = S(); const line = status === "synced" ? `Saved${lastSync ? " · " + new Date(lastSync).toLocaleTimeString() : ""}` : status === "saving" ? "Saving…" : status === "error" ? "Could not reach the server; your work is safe on this device and will sync when it can." : "Signed in";
      if (justSignedIn) { justSignedIn = false; el.append(h("div", { class: "callout accent" }, h("h3", {}, "Signed in"), "This device is now saving to your account. Everything you do here follows you to any device you sign in on.")); }
      el.append(h("div", { class: "callout" }, h("h3", {}, user.email), line));
      el.append(h("div", { class: "actions" }, h("a", { class: "btn btn-primary", href: "#/" }, "Back")));
      el.append(h("div", { class: "actions" }, h("button", { class: "btn", onclick: async () => { await push(); nav("/account"); } }, "Save now"), h("button", { class: "btn", onclick: async () => { await signOut(); nav("/account"); } }, "Sign out on this device")));
      el.append(window.ASCENT_MORE("Delete or clear", h("p", { class: "help" }, "Delete removes everything stored under your account: focus, practice, transcripts and log. This device keeps its local copy until you clear it. There is no undo."), h("div", { class: "actions row" }, h("button", { class: "btn btn-link", style: { color: "var(--crisis)" }, onclick: async () => { if (!confirm("Delete everything stored under your account? There is no undo.")) return; try { await deleteAccount(); alert("Deleted. You are signed out on this device."); nav("/account"); } catch (e) { alert("Could not delete: " + e.message); } } }, "Delete my account data"), h("button", { class: "btn btn-link", onclick: () => { if (!confirm("Clear this device too? The app starts over here.")) return; localStorage.removeItem("status27-v1"); location.reload(); } }, "Clear this device"))));
      el.append(h("p", { class: "fine" }, `Local copy last changed ${fmtDate(st.updated || st.started)}.`));
      return el;
    });
  });
})();
