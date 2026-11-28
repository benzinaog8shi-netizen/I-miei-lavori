# La mia scheda

Web app per creare e usare la propria scheda di allenamento in palestra. Funziona da telefono e da computer, si installa sulla schermata Home come un'app e funziona anche senza connessione.

## Cosa fa

- **Oggi**: apre il prossimo allenamento della rotazione (A → B → C → … → di nuovo A). Per ogni serie scrivi kg e ripetizioni e tocca ✓: la serie si salva e parte il timer di recupero di quell'esercizio.
- **Esercizi a tempo** (plank, cardio, riscaldamento): tocca ▶ AVVIA, parte il conto alla rovescia e alla fine il recupero.
- **Superserie**: collega due o più esercizi; il recupero parte solo alla fine del giro.
- **Scheda**: riepilogo dei giorni, aggiunta e modifica di esercizi e giorni, tempi di recupero personalizzati, archivio delle schede vecchie.
- **Progressi**: carico massimo per esercizio con grafico, record personali, allenamenti a settimana, peso corporeo, storico completo.
- I numeri dell'ultima volta compaiono già nei campi; quando superi il tuo massimo l'app te lo segnala.

## Dove finiscono i dati

Tutto resta **nel browser del dispositivo** (localStorage): niente account, niente server. Dalla sezione Scheda puoi:

- **Esportare** un backup (file `.json`) e reimportarlo su un altro telefono
- **Condividere** una scheda vuota con qualcun altro, che la importa e ci registra i suoi progressi

Cancellare i dati del browser cancella anche i dati dell'app: esporta un backup ogni tanto.

## Installarla sul telefono

- **iPhone (Safari)**: apri il link → tasto Condividi → *Aggiungi alla schermata Home*
- **Android (Chrome)**: apri il link → menu ⋮ → *Installa app* (o *Aggiungi a schermata Home*)

## Pubblicarla con GitHub Pages

1. Nel repository vai su **Settings → Pages**
2. In *Build and deployment* scegli **Deploy from a branch**, branch `main`, cartella `/ (root)` e salva
3. Dopo un paio di minuti l'app è online su
   `https://<nome-utente>.github.io/<nome-repository>/scheda-palestra/`

## Aggiornare l'app

Dopo aver modificato i file, apri `sw.js` e cambia `VERSION` (es. da `'v1'` a `'v2'`): così i telefoni che l'hanno installata scaricano la versione nuova.

## File

| File | A cosa serve |
| --- | --- |
| `index.html` | struttura della pagina |
| `style.css` | grafica |
| `app.js` | tutta la logica (schede, timer, progressi, salvataggio) |
| `manifest.webmanifest` | nome, colori e icone per l'installazione |
| `sw.js` | funzionamento offline |
| `icons/` | icone dell'app |

Nessuna libreria esterna, nessuna compilazione: sono file statici.
