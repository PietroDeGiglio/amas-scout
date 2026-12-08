# AMAS Scout

Webapp per fare lo scout delle partite di AMAS Volley Bari dal telefono, a bordo campo.

- **Live:** sestetto in campo con le foto. Tocchi un giocatore, scegli il fondamentale e il voto, e i contatori + / − si aggiornano. I liberi sono sempre a lato del campo, e le sostituzioni propongono prima lo stesso ruolo.
- **Rotazioni automatiche** dal punteggio. Il libero entra da solo al posto dei centrali in seconda linea.
- **Nessun dato perso:** ogni tocco viene salvato subito nel browser. Funziona anche offline una volta aperta.
- **Report:** tabelle e percentuali come gli scout storici (%PERF, %POS, %EFF, %KILL), side-out e break-point, mappe per zona pesate sui palloni giocati.
- **Export:** Excel con un foglio per fondamentale, e file `.json` della partita.

## Archiviare una partita
1. A fine gara, dal report: **File partita per l'archivio (.json)**.
2. Mandalo a Claude, che esegue `python -I tools/add_match.py <file.json>`, poi commit e push.
3. La partita compare in **Archivio**, e la **Stagione** somma tutte le partite.

## Sviluppo
- Test: `npm test` (Node 18+).
- Dopo aver cambiato un file dell'app: `python -I tools/gensw.py` (aggiorna la cache offline), poi commit.
- Foto nuove: `python -I tools/convert_photos.py <cartella foto> assets/players`.
