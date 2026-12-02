# Status 27 — full suite (archived 2 December 2026)

The seven-domain founder app as it stood at commit 279c421 (also tagged `full-suite-v1` locally):
character build and intake, placements, the Guide, Today (exercise, diet, recovery), and all seven
Development modules (Capability, Enjoyment, Drive, Connection, Communication, Vision, Detachment).

It still runs at `/suite/app/`, on the same device storage (`ascent-mvp-v1`) and the same account
table (`ascent_state`) it always used, so nothing existing users saved is lost. It is not linked from the
main site. The live product at `/app/` is the Status 27 status-dynamics app; it stores its data separately.

To revive a module, lift its files from `suite/app` and `suite/data`.
