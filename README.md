# WOC landingssider

Landingssider til World of Comfort, bygget af Hero Media. Målet er færre, men bedre leads på massagestolene end fra Metas leadformularer. Opgaven og al kundeviden ligger i Google Drive, ikke her.

## Indhold

| Sti | Hvad |
| --- | --- |
| `dk/` | Den danske side til Persona 1, massagestole. CTA "Book en demo" |
| `dk/tak/` | Takkesiden |
| `dk/assets/` | CSS, JS, Inter (OFL) og billeder |
| `api/lead.js` | Serverfunktion. Gemmer leadet og sender derefter Lead til Metas Conversions API |
| `docs/leadark-apps-script.gs` | Modtager til leadarket, hvis vi vælger det frem for LeadConnector |
| `vercel.json` | Hosting på Vercel. `/` sender videre til `/dk/` |

Siden er ren HTML, CSS og JS uden build. Den er `noindex`, fordi den kun skal have trafik fra annoncer.

## Sådan virker formularen og lead-eventet

1. Formularen sender til `/api/lead`.
2. Funktionen tjekker felterne, afviser spam (honeypot og under 3 sekunder) og sender leadet til `LEAD_WEBHOOK_URL`.
3. Først når modtageren har svaret ok, sendes `Lead` til Conversions API, og kun hvis besøgende har sagt ja til cookies.
4. Browseren fyrer `fbq('track', 'Lead')` med samme `event_id`, så Meta tæller leadet én gang, og sender videre til takkesiden.
5. Fejler gemningen, ser besøgende en fejlbesked med telefonnummeret, og der fyrer intet Lead.

Pixel og cookies sættes først, når besøgende har trykket "Ja tak" i banneret. UTM-parametre gemmes i sessionen og følger leadet som `utm_*`, og `kilde` er altid `landingsside`, så leadarket kan skille siden fra leadformularen.

## Miljøvariabler

Sættes i hostingen, aldrig i repoet. Se `.env.example`.

| Navn | Krævet | Hvad |
| --- | --- | --- |
| `LEAD_WEBHOOK_URL` | Ja | Hvor leadet gemmes |
| `LEAD_WEBHOOK_SECRET` | Nej | Sendes som `X-Webhook-Secret` |
| `META_PIXEL_ID` | Til CAPI | Dataset-ID |
| `META_CAPI_TOKEN` | Til CAPI | Adgangstoken fra Events Manager |
| `META_API_VERSION` | Nej | Graph API-version. Tjek den aktuelle |
| `META_TEST_EVENT_CODE` | Kun test | Fjernes, når siden går live |

## Test lokalt

```bash
npx vercel dev
```

## Før siden går live

Alt markeret med gul baggrund på siden (`<mark class="todo">`) skal være væk:

```bash
grep -rn 'class="todo"' dk/
```

- [ ] Sinan har godkendt teksten
- [ ] Rigtigt foto af stolen i en almindelig stue i toppen, i stedet for studiefotoet
- [ ] WOC har bekræftet det repræsentative eksempel: ÅOP, gebyrer, kreditgiver og kreditgodkendelse
- [ ] Prisen er tjekket på websitet samme dag
- [ ] Hvor hurtigt sælgerne ringer, står på takkesiden
- [ ] Hvor leadet lander er valgt og sat op (leadarket eller LeadConnector), og sælgerne ser det med det samme
- [ ] Underdomænet peger på hostingen (WOC opretter DNS-posten)
- [ ] Repoet er privat
- [ ] Cookietekst og link passer til underdomænet
- [ ] Testlead sendt fra telefonen med `META_TEST_EVENT_CODE`: én række i leadarket og ét Lead markeret Deduplicated i Events Manager, Test Events
- [ ] `META_TEST_EVENT_CODE` fjernet og testleadet slettet i leadarket

Arbejd på en branch og lav en pull request. `main` er det, der går live.
