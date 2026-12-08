# AMAS Scout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PWA statica per lo scout live delle partite AMAS Volley Bari, con report, export Excel/JSON, archivio e heatmap.

**Architecture:** SPA vanilla con moduli ES. Lo stato partita è un event log append-only in localStorage; tutto
(punteggio, rotazione, libero, contatori, metriche, heatmap) è derivato da funzioni pure testate con `node --test`.
Le viste (setup, live, report, archivio) leggono lo stato derivato e scrivono solo eventi.

**Tech Stack:** HTML/CSS/JS (ES modules), nessuna build; SheetJS vendored; service worker; Node 18+ per i test.

**Spec:** `docs/superpowers/specs/2026-12-08-amas-scout-design.md`

## Global Constraints
- Nessuna build: i file in repo sono serviti così come sono da GitHub Pages (path relativi ovunque).
- Tutto funziona offline dopo la prima visita (sw.js precache di tutti gli asset).
- Voti e formule esattamente come nella spec (sezioni "Voti" e "Metriche").
- Colori: rosso #E1262D, blu #1D3A8F, fondo blu notte; testo in italiano.
- Ogni azione utente che cambia la partita = un evento salvato subito in localStorage (`amas.current`).

## Review Focus
- Refresh a metà set → stesso punteggio, rotazione, libero e contatori (test reducer da log serializzato).
- "−" su un contatore a zero → nessun effetto, nessun valore negativo.
- Sostituzione del centrale mentre il libero è in campo al suo posto → il libero resta, entra il nuovo centrale come "titolare" di quella posizione.
- Doppio libero: cambio del libero attivo mentre è in campo → in campo va l'altro libero.
- Fine set a 24-24 → nessuna chiusura finché non c'è scarto di 2; 5° set a 15.

---

### Task 1: Scaffold, rosa e foto
**Files:** Create `index.html`, `css/app.css`, `js/roster.js`, `assets/logo.png`, `assets/players/*.jpg`, `tools/convert_photos.py`, `manifest.webmanifest`
**Produces:** `DEFAULT_ROSTER: Player[]` con `Player = {id, first, last, number, role: 'P'|'O'|'C'|'L'|'LIB', teams: ('1D'|'U19')[], photo, alias?}`; Telegrafo alias "Jhonny".
- [ ] Script Python converte foto (incl. HEIC) → 320px JPG con nome `<id>.jpg`.
- [ ] Rosa (27 giocatori unici) come da spec; commit.

### Task 2: Reducer partita (`js/match.js`)
**Produces:** `newMatch(meta, lineup, liberos, firstServe) -> Match`; `addEvent(match, ev) -> Match`; `undo(match)`;
`derive(match) -> {sets:[{us,them,winner}], score:{us,them}, setNo, serving:'us'|'them', court:[pid x6 pos1..6], onCourt:[pid x6], liberoIn:{pos,replaced}|null, finished}`;
`zoneFor(role, pos) -> 1..6`. Eventi: `touch{pid,skill,grade}`, `point{side}`, `sub{out,in}`, `libero{pid}` (cambio libero attivo), `liberoToggle`, `setStart{lineup,firstServe}`.
- [ ] Test: rotazione su side-out; nessuna rotazione su break; libero auto per centrale in 5/6/1 tranne centrale in 1 al servizio; fine set 25 / 15 con scarto 2; undo; i 5 casi di Review Focus; touch registra `zone` e `pos` correnti.
- [ ] Implementa fino a verde; commit.

### Task 3: Metriche e heatmap (`js/metrics.js`, `js/heatmap.js`)
**Produces:** `SKILLS` (ordine voti per fondamentale), `tally(events, filter) -> {[pid]:{[skill]:{[grade]:n,tot}}}`,
`pct(skill, counts) -> {perf?, pos?, eff?, kill?, ace?}`, `teamSummary(match)`; `zoneRates(events, skill, gradesNum, prior k=5) -> {[zone]:{x,n,rate,smoothed}}`, `renderHeatmap(el, rates, opts)`.
- [ ] Test con i numeri SGR: Tambone ric 6/4/4/1/0 → perf .40 pos .667 eff .60; De Palma att 17/24/11/5/1 → eff .19; Spizzico pal 33/56/32/0/1 → eff .262; Serviddio dif 2/2/2/2/2 → eff 0; heatmap 5/10 > 5/30 dopo smoothing.
- [ ] Implementa; commit.

### Task 4: Store + setup (`js/store.js`, `js/views/setup.js`)
- [ ] localStorage: `amas.roster`, `amas.current`, `amas.history`; ripresa partita in corso.
- [ ] Wizard: dati partita → convocati (filtro 1D/U19) → sestetto su campo + liberi → chi batte.

### Task 5: Live (`js/views/live.js`)
- [ ] Campo, panchina liberi, tabellone, pannello giocatore (fondamentali → tile voto con contatore +/−), sostituisci ordinato per ruolo, annulla, fine set/nuovo set.

### Task 6: Report, export, archivio (`js/views/report.js`, `js/export.js`, `js/views/archive.js`, `data/matches/index.json`)
- [ ] Report con tabelle come PDF + percentuali + heatmap con filtri; export xlsx + json; archivio da `data/matches`, import locale, vista stagione.

### Task 7: PWA + deploy
- [ ] `sw.js` precache, manifest, icone; prova in browser (Chrome) di una partita simulata con refresh; push su GitHub e Pages.
