# AMAS Scout — design

## Intento
Webapp per AMAS Volley Bari (Prima Divisione M, con convocati Under 19) per fare lo scout
della partita a bordo campo da telefono/tablet, al posto delle tabelle compilate a mano
(PDF "Scout AMAS - SGR/Terlizzi/Ruvo/Trani"). A fine partita: tabelle ordinate con metriche
già calcolate e un archivio consultabile delle partite con heatmap per zona.

## Obiettivi
- Inserimento rapidissimo: tocco giocatore → fondamentale → voto (contatore con + / −).
- Zero perdita dati: ricaricare/chiudere la pagina non perde nulla.
- Funziona offline in palestra (PWA), ospitata su GitHub Pages (PietroDeGiglio).
- Export Excel con le stesse tabelle e percentuali dei PDF + file JSON per l'archivio.
- Archivio partite + vista stagione + heatmap pesate.

## Non-obiettivi
- Nessun backend, login o sincronizzazione tra dispositivi (uno scout = un dispositivo).
- Nessun tracciamento della traiettoria della palla (zona = posizione del giocatore).
- Niente scout dell'avversario.

## Anti-obiettivi (fallimento anche se "funziona")
- Più di 3 tocchi per registrare un'azione.
- Dati persi per refresh, crash o batteria.
- Percentuali che non coincidono con quelle dei PDF storici.

## Approcci considerati
1. **Sito statico vanilla (HTML/CSS/JS moduli, nessuna build) + localStorage + service worker** — scelto.
   Nessuna dipendenza da toolchain, si pubblica così com'è su Pages, gira offline.
2. React/Vite: più comodo per UI complesse, ma richiede build e workflow di deploy; vantaggio non necessario.
3. Backend (Firebase/Supabase) per sync e archivio automatico: più potente ma introduce account,
   rete obbligatoria in palestra e costi/manutenzione. Scartato: l'archivio passa da me (commit del JSON).
La scelta tecnica è stata delegata a Claude; la zona automatica da rotazione (vs tocco su mini-campo) l'ha scelta Pietro.

## Rosa (da foto + scout storici)
Prima Divisione: Spizzico Nicolò 22 P · De Palma Davide 27 O · Del Basso Donato 24 O · Portino Davide 7 C ·
Vasco Federico 17 C · De Giglio Pietro 12 C · Saracino Domenico 5 L · Serviddio Matteo 4 L ·
Le Grazie Francesco 8 L · Telegrafo Daniele 16 L ("Jhonny" negli scout) · Tambone Luca 6 Lib · Marino Marco Leonardo 1 Lib.
Under 19: Ancona Vincenzo 13 P · Costante Nicolò 19 P · De Martino Andrea 44 O · Girone Vito 10 O ·
Sette Claudio 3 C · Ceglie Galileo 2 C · Bardi Luigi 11 C · Bellomo Matteo 21 C · Sette Andrea 7 L ·
Piccinno Federico 37 L · Fiore Paolo 33 L · Erbi Lorenzo 14 Lib · Sblendorio Mattia 38 Lib
(+ Telegrafo e Del Basso presenti in entrambe). Foto convertite (anche HEIC) e ridotte a ~320px.
Rosa modificabile dall'app (aggiungi/modifica giocatore) e salvata in locale.

## Flusso
1. **Nuova partita**: avversario, data, casa/trasferta, campionato. Chi batte per primo.
2. **Convocati**: griglia foto filtrabile 1ª Div / U19, max 14.
3. **Sestetto**: assegna i 6 alle posizioni 1–6; scegli libero/i (0, 1 o 2).
4. **Live**:
   - Campo con 6 card giocatore (foto, numero, ruolo) nelle posizioni correnti.
   - Panchina liberi sempre visibile a lato del campo; con doppio libero si sceglie quello attivo con un tocco.
   - Tabellone: punteggio set, set vinti, chi batte; pulsanti grandi "PUNTO AMAS" / "PUNTO AVV".
   - Tocco su giocatore → pannello: 6 fondamentali → voti del fondamentale come tile grandi,
     ognuna con contatore, "+" e "−" (tap sulla tile = +1). Vibrazione al tocco.
   - Pannello giocatore ha anche "Sostituisci": lista convocati in panchina ordinata per stesso ruolo,
     poi ruoli affini, poi resto. Conteggio sostituzioni per set (max 6, solo avviso).
   - "Annulla ultima azione" globale.
5. **Fine set** automatica a 25 (15 al 5°) con 2 di scarto, con conferma; nuovo set chiede chi batte e
   permette di cambiare sestetto (precompilato con quello finale/iniziale).
6. **Fine partita**: report con tabelle, percentuali, heatmap; export Excel + JSON.

## Voti (identici ai PDF)
- Battuta: ACE, +, −, ERR
- Ricezione: ++, +, −, SLASH, ERR
- Attacco: ++, +, −, −−, ERR
- Palleggio: ++, +, −, −−, ERR
- Difesa: ++, +, −, ERR, SLASH
- Muro: ++, +, −, ERR
Le legende dei PDF sono mostrate come tooltip/aiuto.

## Rotazione e zone (decise da Pietro)
- Rotazione: al cambio palla a nostro favore (punto AMAS mentre batteva l'avversario) si ruota in senso orario.
- Libero: entra automaticamente al posto del centrale in seconda linea (pos. 5, 6, 1), tranne quando quel
  centrale è in 1 e batte AMAS. Override manuale sempre possibile; auto-libero disattivabile.
- Zona di ogni azione = ruolo + linea al momento del tocco:
  Palleggiatore/Opposto 2 (avanti) / 1 (dietro) · Centrale 3 / 5 · Laterale 4 / 6 · Libero 5.
  Battuta sempre zona 1 (esclusa dalle heatmap).

## Persistenza
Event log append-only (tocchi, punti, sostituzioni, cambi libero, fine set) salvato in localStorage
a ogni azione; contatori e punteggio derivati dal log. Partita in corso ripresa all'apertura.
Partite concluse restano anche in locale (storico locale) finché non le si elimina.

## Metriche (verificate sui PDF)
- Ricezione: %PERF = ++/tot · %POS = (++ + +)/tot · %EFF = (++ + + − SLASH − ERR)/tot
- Attacco: %KILL = ++/tot · %EFF = (++ − −− − ERR)/tot
- Palleggio: %KILL = ++/tot · %POS = (++ + +)/tot · %EFF = (++ − −− − ERR)/tot
- Difesa: %PERF = ++/tot · %POS = (++ + +)/tot · %EFF = (++ + + − ERR − SLASH)/tot
- Muro (call di Claude, assente nei PDF): %PUNTO = ++/tot · %EFF = (++ + + − ERR)/tot
- Battuta (call di Claude): %ACE · %POS = (ACE + +)/tot · %EFF = (ACE + + − ERR)/tot
- Squadra: punti per fondamentale, errori regalati, punti da errori avversari (punti AMAS senza ++/ACE nel rally),
  side-out % e break-point % (dal log rally), parziali per set.
- Valori negativi mostrati come numero negativo (i PDF scrivevano "<0").

## Heatmap
Campo 3×2 per la nostra metà, zone 1–6. Mappe: Attacco punti (++), Attacco errori (ERR + −−),
Difesa punti subiti (ERR + SLASH), Ricezione errori (ERR + SLASH), Ricezione perfetta (++), Muro punti (++).
Peso: tasso per zona = eventi/palloni della zona, stabilizzato con media bayesiana verso la media squadra
(k = 5 palloni): (x + k·p)/(n + k). Così 5 errori su 10 pesano più di 5 su 30, e una zona con 2 palloni non
domina. Colore = tasso stabilizzato; in ogni zona n. eventi / palloni e %. Filtri: giocatore, set, partita/stagione.

## Export
- Excel (.xlsx, SheetJS incluso nel sito): foglio per fondamentale come i PDF (giocatori × voti + TOT),
  fogli percentuali, riepilogo set, log azioni.
- JSON partita completo (`amas-<data>-<avversario>.json`) da mandare a Claude per l'archivio.

## Archivio
`data/matches/*.json` + `data/matches/index.json` nel repo. Pagina Archivio: lista partite con risultato;
scheda partita = stesso report del fine partita. Vista Stagione: aggregato di tutte le partite con heatmap.
Anche import locale di un JSON per vederlo senza pubblicarlo.

## Stile
Colori del logo: rosso AMAS (#E1262D), blu AMAS (#1D3A8F), su fondo blu notte; bianco per il testo.
Display font condensato e corsivo-sportivo (come le lettere del logo), self-hosted per l'offline.
Mobile-first, pensata anche per tablet orizzontale. Niente firme in corsivo decorativo.

## Lasciato al builder
Microcopy, animazioni, icone dei fondamentali, layout esatto delle schermate dentro i vincoli sopra.
