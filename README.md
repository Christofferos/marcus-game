# En dag i Marcus liv

Ett kort spel i three.js om en dag i mattelärarens Marcus liv, i sex kapitel. Det tar 5–10 minuter att spela och går att spela på mobilen.

## Kom igång

Kräver Node 24.

```sh
npm install
npm run dev      # startar spelet på http://localhost:5173
npm run build    # bygger till dist/, som går att lägga på vilken statisk webbserver som helst
```

Det går att hoppa direkt till ett kapitel med `?kapitel=1` till `?kapitel=6` i adressen, även på den publicerade sidan. När spelet körs med `npm run dev` finns också `marcusDebug` i webbläsarens konsol, till exempel `marcusDebug.warp()` som flyttar Marcus till nästa mål.

## Var saker finns

| Sökväg                                         | Innehåll                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------ |
| `index.html`                                   | Sidan: spelets HUD, minispelens paneler och menyerna                           |
| `src/marcus.js`                                | Startpunkten: rummen, rollerna, minispelen och berättelsen kapitel för kapitel |
| `src/lines.js`                                 | Alla repliker och rösternas profiler                                           |
| `src/cast.js`, `src/scenes/`, `src/minigames/` | Personerna, rummen och minispelen                                              |
| `src/engine/`                                  | Motorn: rendering, HUD, styrning, kamera, kollisioner, ljud och personer       |
| `src/audio/voices.json`                        | Alla inspelade repliker som MP3 (base64)                                       |
| `src/audio/music.m4a`                          | Bakgrundsmusiken, gjord av `src/scripts/make-music.py`                         |
| `src/manus/`                                   | Röstmanus, en fil per person                                                   |

## Röster

Spelet hittar en inspelning via vem som säger repliken och dess exakta text. Ändrar du en replik i `src/lines.js` behöver den spelas in igen. Repliker utan inspelning får en genererad röst.

Skripten behöver `ffmpeg`. `--transcribe` behöver också `whisper-cpp`, med modellen `ggml-medium-q5_0.bin` i `~/.cache/whisper-cpp/`. Genererade röster behöver macOS och rösten Alva.

```sh
brew install ffmpeg whisper-cpp
```

1. **Manus:** kör `npm run manuscript` efter att du ändrat repliker. Varje person läser sin fil i `src/manus/`, i ordning.
2. **Import:** exportera inspelningen, till exempel från Röstmemon, och kör

   ```sh
   node src/scripts/import-voices.mjs <fil>... <röst> --transcribe
   ```

   Kommandot visar vilken bit som hamnat på vilken replik och skapar en sida där du kan lyssna på bitarna. Lägg till `--write` för att lägga in dem i spelet. Alla alternativ, som `--assign`, `--trim`, `--rounds` och `--actor`, beskrivs överst i skriptet.

3. **Det som saknas:** kör `npm run speech`. Då får de repliker som ingen har spelat in en genererad röst. En riktig inspelning ersätter den genererade.

När flera personer har spelat in samma roll (`--actor`) lottar spelet en av dem när sidan laddas.
