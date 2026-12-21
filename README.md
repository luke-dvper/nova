# NOVA

App personale per imparare qualsiasi abilità: scrivi cosa vuoi saper fare e ottieni un percorso con feed, esempi, giochi, flashcard, sfida pratica, tutor, PDF e test finale con voto. Gira tutta sul telefono, senza server.

- **Come impari:** percorso veloce (3 o 4 stelle) o approfondito (fino a 14), tono informale o professionale, e se vuoi parti dai tuoi appunti.
- **Ripasso intelligente:** le domande che sbagli e le flashcard tornano al momento giusto, a intervalli crescenti.
- **Serie e gradi:** punti, giorni di fila e obiettivo giornaliero.
- **Metodi di studio seri:** appunti chiari per ogni tappa (Cosmo li modifica, li spiega in un altro modo o ne aggiunge, con annulla), slide da scorrere o stampare con le note del relatore, e "Spiega a Cosmo" (il metodo Feynman).
- **Correzione rapida:** le sfide e le risposte aperte vengono corrette in pochi secondi e ti mostrano come andava risposto.
- **Voce di Cosmo:** il feed si ascolta con la voce AI gratuita di Gemini; se non risponde, con la migliore voce italiana del telefono.
- **Dettatura vocale:** il microfono nei campi di testo scrive quello che dici.
- **Diploma stellare:** superato il test, salvi un'immagine da condividere.
- **Cinque temi** (Orbita, Nebulosa, Vuoto, Giorno, Carta), cielo con costellazioni vere e Cosmo, l'astronauta che ti accompagna. Piccoli suoni, spegnibili.

## Sul telefono (iPhone)
1. Apri l'indirizzo pubblicato con Safari, poi Condividi, **Aggiungi alla schermata Home**.
2. Apri NOVA dalla Home, Impostazioni, incolla una chiave gratuita: [Gemini](https://aistudio.google.com/apikey), [Groq](https://console.groq.com/keys) o [OpenRouter](https://openrouter.ai/settings/keys). Con più chiavi, quando una finisce il limite si passa all'altra.

Le chiavi restano solo sul telefono, mai in questo repository. Senza chiave puoi provare il percorso dimostrativo "Basi di Java".

## Sul PC
```
npm install
npm run dev      # anteprima su http://localhost:5173
npm test         # controlli sulla logica
npm run build    # versione pubblicabile in dist/
```

Ogni push su `main` ricostruisce e ripubblica il sito con GitHub Actions.

## Note
- I dati stanno in `localStorage`: esporta un backup da Impostazioni prima di cambiare telefono.
- Il sito va su un indirizzo dedicato dell'account: `localStorage` è condiviso da tutte le pagine dello stesso `utente.github.io`.
