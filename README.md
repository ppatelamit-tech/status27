# Status 27

Emotional intelligence training built on status dynamics. Live at https://status27.com/app/.

- **Two strips.** `data/connection.js` holds the 27 moves, their clusters, levers and practice scenarios. `data/strip.js` holds the control strip: what a person sets while making a move (words, voice, face, body, space, reactivity).
- **Two activities.** Practice: a scenario and a move; plan the settings in focus, say or type it, get graded, then hold the plan when the other person pushes back. Log: a real conversation, in six short steps.
- **One focus a week.** One cluster and up to three of its elements.
- `app/app.js` is the whole client (hash router, localStorage key `status27-v1`). `app/sync.js` is optional account sync to Supabase table `status27_state`.
- `netlify/functions/grade.js` grades a practice attempt (`mode: "connection"`, with an optional `plan` of wording settings to check), generates the other person's reply (`mode: "pushback"`) and judges whether the plan was held (`mode: "hold"`).

## Account table

Run once in the Supabase SQL editor if `status27_state` does not exist:

```sql
create table if not exists public.status27_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.status27_state enable row level security;
create policy "status27 owner select" on public.status27_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "status27 owner insert" on public.status27_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "status27 owner update" on public.status27_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "status27 owner delete" on public.status27_state for delete to authenticated using ((select auth.uid()) = user_id);
```

## The archived full suite

The seven-domain founder app this replaced lives in `suite/` and still runs at `/suite/app/` with its own storage. See `suite/README.md`. The notes below describe that app.

---

# Status 27 — mental fitness app (pilot)

Mental fitness for founders, designed by a psychiatrist. Working name. Pilot build.

Seven capacities, each the working opposite of a block: capability/fear, enjoyment/guilt, drive/shame, connection/grief, communication/lies, vision/illusion, detachment/attachment. The app is organised as three pillars, parallel to physical fitness: **Development** (the seven capacities, like working out), **Foundations** (add and limit — sleep, movement, daylight, the phone — like nutrition) and **Recovery** (liminal rituals, like recovery). The home screen is the **Guide**: a short voice-or-text exchange about the day, after which the model picks one activity from each pillar (skippable); the tiles remain at `#/today` as Browse. One from each closes the day; all three closes the day; seven closed days in the first ten makes a founding member (free first year, founder's rate locked). Development ships the Profile (baseline across all seven) and all seven blocks: **Enjoyment** (nine audio adventures in three grades, Calm / Active / Adventure, from 5 to 20 minutes, all recorded with narration, sound beds, one-shots, and a composed ElevenLabs Music score), **Capability** (three challenges a day from chosen priority areas, points, levels, leaderboard, evidence file) **Communication** (30-second sets graded against a six-dimension rubric), **Drive** (forced-choice values sort to five, goal audit against values and "who am I proving this to", daily feed with a toward/prove check, 14-day values-behaviour gap), **Connection** (the Status 27 grid: nine-scenario baseline, Perform exercises graded by the model on stance/direction/lever/hand-off, Read and Replace drills, Harmful moves performed on purpose then replaced), **Vision** (prediction journal with calibration and Brier score, attack-the-thesis counter-case built by the model, twelve base-rate cards with named sources, narrative audit) and **Detachment** (identity inventory with concentration score, delegation challenges, the full failure written once and read for a week, absence days growing from four hours, succession letter).

## Layout

- `index.html` — landing page
- `app/` — the app (vanilla JS, hash router, localStorage; no build step)
  - `app.js` — routes and views · `app.css` — Still Water tokens · `grader-local.js` — offline rubric estimate
- `data/` — all content, editable without touching code
  - `domains.js` · `profile.js` (42 items + safety layer) · `capability.js` (deck) · `communication.js` (topics, rubric dimensions, hedge list)
- `app/development.js` — Drive, Connection, Vision, Detachment · `data/drive.js`, `data/connection.js` (27 enactments, clusters, baseline, Perform/Read/Replace items), `data/vision.js` (base-rate cards with sources), `data/detachment.js`
- `app/character.js` — intake questionnaire (94 items: BIS/BAS, Big Five, needs as pairs and vignettes, risk, regulatory focus, time orientation, interoception, chronotype, context), scoring and derivation, the character sheet (`#/sheet`), the three roads (`#/roads`) · `data/intake.js` — item bank, classes, weapons, epithets, trait signatures, gap moves. Design: the "Ascent Profile v2" doc.
- `app/guide.js` — the Guide: chat-first home, Web Speech in, speech synthesis out, catalogue built from state, rule-based fallback, crisis routing · `netlify/functions/guide.js` — the selector (Claude API; asks ≤3 questions, picks only catalogue ids, never advises)
- `app/today.js` — tile view (`#/today`), Foundations (check-in, weekly Add/Limit, Dull after dark, brief AUDIT-C and Lie/Bet screens), Recovery (trigger shelf, three-beat ritual player, build-your-own, overuse brake) · `data/foundations.js`, `data/recovery.js`
- `app/enjoyment.js` — Enjoyment player: narration file + ambient bed + one-shots + generative Web Audio score driven by scene moods · `tools/mix_enjoyment.py` assembles narration and cues from per-scene files
- `netlify/functions/leaderboard.mjs` — Capability leaderboard on Netlify Blobs (one key per player, player writes only their own)
- `netlify/functions/grade.js` — model grader (Claude API): Communication rubric, Connection enactment rubric (`mode:"connection"`), Vision counter-case (`mode:"counter"`). Needs `ANTHROPIC_API_KEY` in the Netlify environment; optional `GRADER_MODEL`.
- `assets/marks/<domain>.svg` — illustrated animal marks (not yet drawn; the app falls back to the animal's initial)

## Run locally

Any static server from the repo root, e.g. `python3 -m http.server 8080`, then open `/app/?test` for test mode (reset button). The grader falls back to the offline estimate when the function is not running; `netlify dev` runs both.

## Clinical line

General-wellness product. No diagnosis anywhere. Clinical screeners never shown as scores. Safety item routes to a crisis card and marks the Profile for referral. Four or more Early readings also recommends a clinician. Nothing is stored server-side; Communication transcripts are graded and discarded.

## Not yet

Stripe authorize-and-release, accounts, lesson video, re-measurement at block end, wearable import, illustrated marks.

## Accounts and profile storage (optional)

The app is fully usable with no account: everything lives in the browser. Accounts add cross-device sync and durable storage of the backend profile. They run on Supabase (magic-link email auth + one Postgres row per user holding the whole state as JSON, protected by row-level security).

Setup, once:

1. Create a Supabase project. In **Authentication → Providers → Email**, leave Email on and enable magic links (default). Add the site URL (`https://status27.netlify.app/app/`) under **Authentication → URL configuration → Redirect URLs**.
2. In the SQL editor, run:

```sql
create table if not exists public.ascent_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.ascent_state enable row level security;
create policy "own row: select" on public.ascent_state for select using (auth.uid() = user_id);
create policy "own row: insert" on public.ascent_state for insert with check (auth.uid() = user_id);
create policy "own row: update" on public.ascent_state for update using (auth.uid() = user_id);
create policy "own row: delete" on public.ascent_state for delete using (auth.uid() = user_id);
```

3. Put the project URL and the publishable key (public by design) into `app/config.js`. Deploy.

Behaviour: signing in pulls whichever of local/remote is newer by `updated`, then every save pushes after 1.5 s. Delete removes the row and signs out; "Clear this device" wipes the local copy. The free Supabase tier sends about four magic-link emails an hour from its own SMTP; for launch, set custom SMTP under **Authentication → SMTP settings** (Resend or Postmark work).
