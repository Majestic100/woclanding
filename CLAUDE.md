# WOC landingssider

Landingssider til World of Comfort (worldofcomfort.eu), bygget af Hero Media. Siderne skal give bedre leads på massagestolene end Metas leadformularer.

## Før du laver noget

- Brug skillet `client-context` med kunden World of Comfort. Det læser Client Context, Personaer og Brand Guide i WOC's Context-mappe i Google Drive. Tekst, påstande, farver, fonte og billeder kommer derfra, ikke fra hukommelsen eller nettet.
- Opgaven står i Google Doc'et "Opgave I Landingssider til leads I World of Comfort" i WOC's Content Folder.
- Brug `cro` til opbygning og formular, `copywriting` til teksten, `conversion-tracking` til pixel og lead-event, `ab-testing` til at læse testen.

## Regler

- Intet internt om kunden i repoet: ingen noter, tal, leads, kundedata, Drive-links eller citater, der ikke må bruges. Det hører til i Drive.
- Ingen hemmeligheder i koden: tokens til Conversions API, webhooks og nøgler ligger i hostingens miljøvariabler. `.env` committes aldrig.
- Én mappe pr. side, fx `dk/` og `se/`.
- Påstande følger Påstande og regler i Client Context. Nævner en side 0 % rente, skal ÅOP og et repræsentativt eksempel stå på siden.
- Billeder: WOC's egne produktfotos. AI-personer kun som Brand Guiden tillader, og aldrig ved et citat eller en anmeldelse.
- Lead-eventet i Meta fyrer først, når formularen er sendt og gemt. Test med et testlead, før en side går live.
- Ingen tankestreger i teksten.
- Arbejd på en branch og lav en pull request. `main` er det, der går live.
