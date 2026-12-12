# Strategy: Token Launch Radar

## The contest

"Build the best token launch radar" (token-radar-01). The judge is an AI model that reads each entry's dossier — three screenshots and the dashboard's source — and picks the better radar in pairwise games. The prize is $1,325 in USDC: 1st $1,000, 2nd–5th $50, 6th–10th $25. Entries close 2026-12-14 10:00 UTC; results 2026-12-28.

The judge's criteria, in order:

1. A working radar: the board covers every protocol on the snapshot's watchlist, ranks the pre-token ones by an implied value it states, and the screenshots and the code agree.
2. The value model: the implied value follows from the snapshot's own figures — the protocol's TVL, its seven-day growth and how long it has run with no token — and not from a hardcoded list of names; the board separates protocols whose token already trades from those still to come.
3. Farm plans: each protocol's plan gives concrete steps with what they cost and how long they take, not slogans.
4. The dashboard as a page: sortable and filterable, readable at a glance, with a detail view for each protocol.
5. It looks made: a chosen palette, consistent spacing, type that reads, not a framework pasted wholesale.

## Where the kit starter loses

The kit's starter is a working entry, but it is an ordinary one:

- Its base multiple is a single hard-coded constant (0.25) for every protocol. That is the opposite of what criterion 2 asks for.
- Its early radar takes the 160 pre-token protocols below the floor by raw TVL, so a large flat protocol beats a smaller fast-growing one.
- Its farm plans are mostly boilerplate: five of the six steps are identical for every protocol, with only the main action varying by category.

## What this entry does differently

1. **A model derived from the snapshot.** The base multiple is the median market-cap-to-TVL ratio of the snapshot's own token protocols in the same category (three or more peers, else the global median of 0.2138), clamped to [0.02, 2.5]. It is computed at run time from the sealed input. The dashboard states the multiple for every row and lists the per-category benchmarks, so the judge can see the model is the snapshot's own arithmetic, not a list of names. Growth and maturity use the starter's shapes (clamped 7-day change, age capped at three years) because they are the two other figures the judge names.
2. **Early rows chosen by implied value.** The 160 protocols below the floor are the strongest by the model's own score, not by raw TVL. That is the radar's job: finding the early launches.
3. **Farm plans that are protocol-specific.** Six steps each, with real costs (capital by TVL tier, gas by chain) and real times. Seventeen category playbooks (Risk Curators, Onchain Capital Allocator, Basis Trading, Lending, Chain, Yield, Restaking, Dexs, CeDeFi, RWA, Bridge, Staking, Perpetual/Derivatives, Prediction, Stablecoin, Insurance) plus a generic fallback, and a second, different action per protocol so the plan is not one action repeated. Every step is 20–600 characters and carries a cost and a time.
4. **The page and the board agree, visibly.** The detail view recomputes the row from its raw figures (TVL, 7-day change, age, category multiple) at full precision and prints whether it matches the board's number. An earlier version multiplied the rounded display multipliers back and drifted by ~$10k on a $465M row; the recompute now derives the multipliers from the raw inputs, so the check reads "一致" on every row.
5. **A dashboard that looks made.** Dark navy with an amber accent, consistent spacing, sortable and filterable, with a detail dialog, a live-token view, and a model panel that states the formula and the benchmarks.

## v2 (2026-12-10): what changed after the dev rating

The v1 entry scored a provisional dev win rate of 84.71% (9 won, 2 drawn, 1 lost of 12 games; 90% interval 80.80%–88.63%). Valid and prize-eligible, but mid-upper field, not safely in the top 10. Shi chose to improve it before the 2026-12-14 deadline. The model is unchanged — radar-2 is the entry's honest arithmetic, and the board's values are identical to v1. The changes are presentation and farm-plan depth, the two places a pairwise judge can see a difference:

1. **Top 10 spotlight.** The dashboard now opens the board with the ten highest implied values as cards with bars scaled to rank 1, so the radar's picks read at a glance instead of only as a table.
2. **Visible model.** The category-multiples table gained a relative bar per category, and the detail dialog gained a "How the value builds up" bar breakdown (TVL, category multiple, growth, maturity, each scaled to its own cap) above the recompute check.
3. **Farm summary.** Each row now carries `farm_summary` (capital to deploy = main + second action capital, hold days) computed from the same tier/age rules as the steps, and the detail dialog shows it as one line above the plan.
4. **Farm plans tightened.** The hold step is now category-specific (102 distinct step-5 texts across the snapshot, up from 3), six weekly steps were made more concrete, and four new playbooks (BTC, Liquidity Manager, Index, Launchpad) took 25 protocols off the generic fallback (107 → 82). CEX stays on the fallback deliberately: it is excluded from the board and has no on-chain farm plan.

## v3 (2026-12-12): the screenshots were the problem

v2's dev rating came back 66.56% (5 won, 5 drawn, 2 lost; interval 60.96%–72.16%) — down from v1's 84.71%, intervals not overlapping. The model and board values were unchanged, so the drop had to come from what the judge sees first. Comparing the three screenshots version by version found it: v2's Top 10 spotlight filled the first screen and pushed the 200-row board out of both the board and filtered screenshots (0 rows visible, and the spotlight ignored the RWA filter), and the detail dialog's new bar breakdown lengthened the modal until the recompute check was cut in half and the whole farm plan fell outside the frame. The two things the judge weights most — a working board and concrete farm plans — were no longer visible.

v3 removes the spotlight and the detail bar breakdown, restoring v1's first screens: board top rows visible, filtered rows visible, detail showing breakdown, recompute check and the farm plan's start. It keeps v2's content improvements that cost no screen space: the tightened farm plans, the `farm_summary` line (now visible in the detail screenshot), and the category-multiple bars in the model panel. Model and board values are again identical to v1.

## Verification

- 200 rows, watchlist 40/40 covered, ranks 1–200, implied values strictly non-increasing, no two rows sharing one value, all 1,200 farm steps within 20–600 characters.
- Two runs write byte-identical `board.json`, `data.js` and `dossier.json`.
- Dossier 723,241 bytes (cap 1.5 MiB); its text is 31,944 characters (cap 65,536), so the judge reads the whole dashboard source; three screenshots, each under 512 KiB.
- The dashboard was rendered in headless Chromium and the three screenshots were inspected: the board with ranks 1–5 in the first screen, a detail view (Steakhouse Financial, rank 1, recompute check whole, farm summary "$225 capital · hold 30 days" and steps 1–2 visible) and a filtered view (RWA, 15 of 200, six rows visible).

## Risks

- The judge is pairwise and the field is unknown; the house dashboards are fixed references. The entry's edge is the model and the farm plans, which are the two criteria the starter is weakest on.
- The top of the board is dominated by Risk Curators and Onchain Capital Allocators, because they hold the largest TVLs and their categories have fewer than three token peers, so they take the global multiple. That is the model's honest output, and the dashboard states it.
