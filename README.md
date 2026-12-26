# Gruzzolo (Capacitor)

App Android per le finanze personali, porting della versione Kotlin/Compose su **Capacitor 9 + React 19 + TypeScript (Vite)**.
I dati restano sul telefono (IndexedDB tramite Dexie), i grafici sono SVG disegnati a mano, senza librerie di grafici.

## Funzioni
- **Panoramica**: ciambella di uscite/entrate per categoria (tocca una fetta), saldo complessivo animato, pulsanti rapidi Entrata/Uscita.
- **Movimenti**: lista raggruppata per giorno con intestazioni fisse, scorri a sinistra per eliminare (con Annulla), tocca per modificare.
- **Note con autocompletamento**: scrivendo la nota di un'entrata o di un'uscita compaiono quelle già usate, con precedenza a quelle della categoria scelta.
- **Statistiche**: barre entrate/uscite (per giorno o per mese, in automatico), linea del saldo da esplorare trascinando, ripartizione per categoria, tasso di risparmio, spesa media giornaliera.
- **Categorie**: crea, modifica ed elimina con colore e icona; se la categoria ha movimenti scegli dove spostarli.
- **Filtri condivisi**: periodo (mese, anno, tutto, intervallo), tipo, categorie, conti, ricerca nelle note.
- **CSV Monefy**: import con anteprima e salto dei duplicati, export (foglio di condivisione Android), "Apri con Gruzzolo" dal file manager.

## Struttura
```
src/
  data/        model.ts, db.ts (Dexie), repo.ts, categoryStyle.ts
  csv/         monefy.ts (parser/writer CSV Monefy)
  logic/       dates.ts, filters.ts, compute.ts (fette, barre, saldo), suggest.ts (note già usate)
  native/      platform.ts (export/condivisione, "Apri con")
  ui/          store.tsx (stato condiviso), fmt.ts, icons.tsx, back.ts (tasto Indietro)
  ui/components common.tsx, charts.tsx, FilterSheet.tsx, NoteField.tsx
  ui/screens   Home, Transactions, Stats, Categories, Editors
android/       progetto nativo (MainActivity + OpenedFilePlugin.java per "Apri con")
tests/         test del parser CSV (vitest)
```

## Comandi
```powershell
npm install
npm run dev          # prova nel browser su http://localhost:5173
npm test             # test del parser CSV
npm run android      # build web + cap sync + apre Android Studio
```
In Android Studio: attendi il Gradle Sync, poi **Run** sul telefono o sull'emulatore.
Dopo ogni modifica al codice web: `npm run build; npx cap sync android`.

## Aggiornare l'app senza perdere i dati
Installa la nuova versione **sopra** a quella vecchia: i dati restano. Si perdono invece disinstallando l'app o cancellandone i dati.
- Compila sempre dallo stesso PC: la firma di debug è in `%USERPROFILE%\.android\debug.keystore` e cambia da un PC all'altro. Con una firma diversa Android rifiuta l'aggiornamento e Android Studio propone di disinstallare: **rispondi di no**.
- Non cambiare `appId` (`com.example.gruzzolo`), né `server.hostname`/`androidScheme` in `capacitor.config.ts`: per Android o per la WebView sarebbe un'altra app.
- Se cambia la struttura del database, aggiungi una nuova `this.version(n)` in `db.ts` senza toccare le precedenti.
- A ogni versione aumenta `versionCode` in `android/app/build.gradle`.
- L'export CSV contiene solo entrate e uscite: non i trasferimenti, i saldi iniziali, i colori e le icone.

## Note
- Gli importi sono centesimi interi: niente errori di arrotondamento.
- Regola Monefy: un solo punto seguito da esattamente 3 cifre è un separatore delle migliaia (`1.798` = 1798 €). L'export scrive gli importi senza separatore, quindi si reimporta senza ambiguità.
- I duplicati si confrontano solo con quanto è già nel database (multiinsieme): reimportare lo stesso file non duplica nulla, e due movimenti identici nello stesso file restano due.
- Android Studio è installato in `C:\Program Files\Android\AndroidStudio` (senza spazio), quindi `cap open` potrebbe non trovarlo. In quel caso imposta una volta:
  `setx CAPACITOR_ANDROID_STUDIO_PATH "C:\Program Files\Android\AndroidStudio\bin\studio64.exe"`
  oppure apri direttamente la cartella `android` da Android Studio.
