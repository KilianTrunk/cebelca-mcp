# Čebelca BIZ MCP

Poveži [Čebelco BIZ](https://www.cebelca.biz/) z odjemalcem MCP. V klepetu lahko poiščeš račun, preveriš njegove postavke, urediš partnerja ali pripraviš osnutek. Račun pregledaš, izdaš in pošlješ v Čebelci.

**Strežnik omogoča tudi pisanje.** Vsak uporabnik uporabi svoj API ključ. Odjemalec mora znati zagnati lokalni proces prek `stdio`. Odjemalci, ki sprejemajo samo spletni URL, potrebujejo drugačen način povezave.

[Namestitev](#namestitev) · [Odjemalci](#odjemalci) · [Branje](#branje) · [Pisanje](#pisanje) · [Odpravljanje težav](#odpravljanje-težav)

## Namestitev

Potrebuješ Git, [Node.js](https://nodejs.org/) 22 ali novejši z npm in API ključ za svoje podjetje v Čebelci. Izberi stalno mesto za mapo projekta. V terminalu zaženi

```sh
git clone https://github.com/KilianTrunk/cebelca-mcp.git
cd cebelca-mcp
npm ci
```

Nato izberi **en ukaz** v tabeli. Ob prvem zagonu v terminal vnesi ključ. Vnos je skrit. Namestitev preveri branje partnerjev in shrani ključ v `~/.config/cebelca-mcp/api-key`. Ob naslednjem zagonu uporabi obstoječi ključ.

## Odjemalci

| Odjemalec | Ukaz v mapi projekta | Kam gre konfiguracija |
| --- | --- | --- |
| [Claude Desktop](https://modelcontextprotocol.io/docs/develop/connect-local-servers) | `npm run setup -- claude-desktop` | Settings → Developer → Edit Config → `claude_desktop_config.json` |
| [Claude Code](https://code.claude.com/docs/en/mcp) | `npm run setup -- claude-code` | Samodejna registracija prek CLI `claude` za uporabnika |
| [Cursor](https://cursor.com/docs/context/mcp) | `npm run setup -- cursor` | `~/.cursor/mcp.json` ali `.cursor/mcp.json` v projektu |
| [Codex](https://developers.openai.com/codex/mcp/) | `npm run setup -- codex` | Samodejna registracija prek CLI `codex` za uporabnika |
| [VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) | `npm run setup -- vscode` | Uporabniški `mcp.json` ali `.vscode/mcp.json` v projektu |
| [Gemini CLI](https://geminicli.com/docs/tools/mcp-server/) | `npm run setup -- gemini` | `~/.gemini/settings.json` |
| [OpenCode](https://opencode.ai/docs/mcp-servers/) | `npm run setup -- opencode` | `~/.config/opencode/opencode.json` ali projektni `opencode.json` |
| Drugi odjemalci z `mcpServers` | `npm run setup` | Nastavitve MCP v izbranem odjemalcu |
| Ročni vnos ukaza in argumentov | `npm run setup -- stdio` | Polja `command`, `args` in `env` |

**Pri izpisu JSON** kopiraj samo objekt od prvega `{` do zadnjega `}`. V prazno datoteko vstavi celoten objekt. Če že imaš druge strežnike, dodaj samo vnos `cebelca` v obstoječi `mcpServers`, `servers` ali `mcp`. Izpis vsebuje absolutne poti na tvojem računalniku. Uporabniško konfiguracijo hrani zunaj skupnega repozitorija.

**Pri samodejni registraciji** zaženi ukaz iz navadnega terminala z nameščenim CLI-jem. Registracija je na voljo v vseh projektih tega uporabnika. Če želiš urediti datoteko ročno, po preverjanju ključa uporabi `npm run --silent config -- codex` za TOML v `~/.codex/config.toml` ali `npm run --silent config -- claude-code` za projektni `.mcp.json`.

### Preveri povezavo

1. Zaženi `npm run check`. Uspeh potrdi dostop do partnerjev brez izpisa njihovih podatkov.
2. Znova zaženi odjemalca in preveri, da je strežnik omogočen. V terminalu lahko uporabiš `claude mcp get cebelca` ali `codex mcp get cebelca`.
3. V novem klepetu vprašaj »Uporabi cebelca_invoices z limit 1. Vrni samo število fetched_count.« S tem preveriš še povezavo med odjemalcem in strežnikom.

### Kako potuje zahteva

```mermaid
flowchart LR
    A["Odjemalec MCP"] <-->|"stdio · JSON-RPC"| B["Lokalni proces Node.js"]
    C["Datoteka s ključem ali okolje"] -->|"ključ"| B
    B -->|"HTTPS POST"| D["Čebelca BIZ API"]
    D -->|"JSON"| B
```

Odjemalec zažene strežnik sam. Za neposredno integracijo uporabi `node /absolutna/pot/do/cebelca-mcp/src/server.mjs`. Proces čaka na sporočila MCP. Standardni izhod je rezerviran za [sporočila protokola](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Za ročni zagon prek npm uporabi `npm run --silent start`.

## Ključi in več podjetij

Strežnik pri vsakem klicu izbere prvi nastavljeni vir.

| Prednost | Vir | Uporaba |
| --- | --- | --- |
| 1 | `CEBELCA_API_KEY` | Ključ, ki ga upravljalnik skrivnosti posreduje neposredno procesu strežnika. |
| 2 | `CEBELCA_API_KEY_FILE` | Absolutna pot do datoteke s ključem. |
| 3 | `~/.config/cebelca-mcp/api-key` | Privzeta datoteka v domači mapi uporabnika. |

Če uporabljaš upravljalnik skrivnosti, preskoči `setup`. Z `npm run --silent config -- stdio` pridobi ukaz in argumente ter poskrbi, da odjemalec procesu posreduje `CEBELCA_API_KEY`. Pri uporabi datotek odstrani to spremenljivko iz okolja, saj ima prednost pred vsemi datotekami.

Za dodatno podjetje na macOS ali Linuxu izberi novo datoteko in izpiši konfiguracijo.

```sh
CEBELCA_API_KEY_FILE="$HOME/.config/cebelca-mcp/drugo" npm run setup -- json
```

V izpisu preimenuj vnos `cebelca` v `cebelca-drugo` in ga dodaj poleg prvega. Pred pisanjem preveri, kateri strežnik je izbran. Pri preverjanju ali menjavi ključa za drugo podjetje uporabi enako spremenljivko pred ukazom.

- **Menjava ključa** — `npm run setup -- --rotate` zahteva nov ključ in po uspešnem branju zamenja izbrano datoteko. Na sistemih POSIX imajo nove datoteke dovoljenja `600`. Na Windows veljajo dovoljenja uporabniške mape.
- **Izpis brez povezave** — `npm run --silent config -- cursor` izpiše samo konfiguracijo. Namesto `cursor` lahko uporabiš katerokoli ime iz tabele. Ukaz deluje tudi brez ključa.
- **Pomoč** — `npm run setup -- --help` izpiše razpoložljive možnosti.

## Branje

| Orodje | Vsebina |
| --- | --- |
| `cebelca_invoices` | Glave osnutkov in izdanih računov z internim `id` in številko `title`. |
| `cebelca_invoice_items` | Postavke računov, povezane prek `id_invoice_sent`. |
| `cebelca_partners` | Podatki o partnerjih. |
| `cebelca_services` | Šifrant artiklov in storitev. Za zgodovinske cene uporabi postavke računa. |

Vsa štiri bralna orodja sprejmejo `query` (iskanje brez razlikovanja velikosti črk po zapisu), `equals` (ujemanje vseh podanih polj), `offset` (od 0) in `limit` (1–200, privzeto 50).

Primer z izmišljenimi podatki. Najprej pokliči `cebelca_invoices` z argumenti

```json
{ "equals": { "title": "2025-03" } }
```

Če ima najdeni račun interni `id` 42, pokliči `cebelca_invoice_items` z argumenti

```json
{ "equals": { "id_invoice_sent": 42 } }
```

Odgovor vsebuje `records`, število prebranih zapisov `fetched_count`, število zadetkov `matched_count` in `next_offset`. Do vrednosti `null` ponavljaj isti filter z novim `offset`. Vsak klic znova pridobi celoten odgovor API-ja in ga filtrira lokalno. Velikost strani omejuje tudi število bajtov. Med branjem se podatki lahko spremenijo.

## Pisanje

Vsak klic opravi en zapis in vrne interni `id`. Strežnik uporablja enak postopek kot [Čebelčin vtičnik za WooCommerce](https://github.com/InvoiceFox/CebelcaBIZ-WooCommerce/blob/HEAD/lib/invfoxapi.php). Izdajo in pošiljanje opraviš v Čebelci.

| Orodje | API | Namen |
| --- | --- | --- |
| `cebelca_assure_partner` | `partner/assure` | Poišče ali ustvari partnerja. Obvezno polje je `name`. |
| `cebelca_update_partner` | `partner/update-select` | Sprejme `id` in spremembe, npr. `{"id":7,"email":"info@example.org"}`. Prazen niz izbriše besedilo. |
| `cebelca_create_draft` | `invoice-sent/insert-smart-2` | Ustvari glavo osnutka brez številke. Za isti dokument vedno uporabi isti enolični `id_document_ext`. |
| `cebelca_add_invoice_item` | `invoice-sent-b/insert-into` | Preveri stanje osnutka in doda eno postavko. |

Primer za klepet po preverjanju partnerja in dogovorjene cene

> Za partnerja z internim ID 7 pripravi osnutek za januar 2026. Datum izdaje 1. 2. 2026, rok plačila 16. 2. 2026. Dodaj 3 ure svetovanja po 60 EUR brez DDV na uro, DDV 22 %. Nato preveri shranjene postavke.

Primer argumentov za `cebelca_create_draft` z izmišljenimi podatki

```json
{
  "id_partner": 7,
  "id_document_ext": "primer-2026-01-7",
  "date_sent": "2026-02-01",
  "date_served0": "2026-01-01",
  "date_served": "2026-01-31",
  "date_to_pay": "2026-02-16",
  "currency": "EUR"
}
```

Če je vrnjeni ID 42, so argumenti za `cebelca_add_invoice_item`

```json
{ "id_invoice_sent": 42, "title": "Svetovanje", "qty": 3, "mu": "ura", "price": 60, "vat": 22 }
```

Datume vnesi kot YYYY-MM-DD. Strežnik jih pošlje v obliki DD.MM.YYYY. Za opombe uporabi `pub_notes` in `pub_notes2`, za profil `id_profile`. Po zapisu preveri valuto in glavo v Čebelci.

Glava in postavke se shranjujejo ločeno. Če se povezava prekine, najprej preberi obstoječi osnutek in postavke. Dodaj samo manjkajoče vrstice, saj lahko ponovljen klic podvoji postavko. Med urejanjem partnerja ali dodajanjem postavk se izogibaj sočasnim spremembam v drugih odjemalcih. Preverjanje stanja in zapis sta ločena klica.

## Varnost in omejitve

Strežnik uporablja vnaprej določene vire in metode. Bralni klici uporabljajo HTTP POST s praznim telesom, pisalni pa podatke obrazca. Preusmeritve so blokirane. Pravice ključa v Čebelci so lahko širše od zmožnosti tega strežnika.

Ključ hrani zunaj projekta in klepeta. Rezultate prejme tvoj odjemalec MCP, ki jih lahko pošlje ponudniku modela. Besedila na računih obravnavaj kot podatke. Za preverjanje dejanskih plačil potrebuješ tudi evidenco nakazil. Zadnja stran potrjuje le konec odgovora API-ja.

## Odpravljanje težav

| Simptom | Kaj preveriti |
| --- | --- |
| HTTP 401 ali 403 pri preverjanju | Preveri API dostop podjetja in izbrani ključ. Za popravek shranjenega ključa uporabi `--rotate`. |
| Registracija ni uspela | Preveri `claude --version` ali `codex --version` in obstoječi vnos. Preverjeni ključ je že shranjen. Uporabi ročni izpis konfiguracije. |
| Odjemalec ne najde procesa | Po premiku mape ali menjavi različice Node znova ustvari konfiguracijo in posodobi vnos. |
| Strežnik se zažene, orodij ni | Preveri obliko JSON in ime korenskega polja. V odjemalcu omogoči strežnik in preveri dovoljenja projekta. |
| Napaka pri pisanju | Preveri osnutek in postavke v Čebelci pred ponovnim klicem. |
| Odgovor presega 20 MiB | Omejitev velja za celoten odgovor Čebelce pred lokalnim filtriranjem. Tudi pri manjšem `limit` API vrne vse zapise. |

## Vzdrževanje

Za posodobitev v mapi projekta zaženi `git pull --ff-only`, nato [`npm ci`](https://docs.npmjs.com/cli/v11/commands/npm-ci/) in znova zaženi odjemalca. Za odstranitev uporabi `codex mcp remove cebelca`, `claude mcp remove cebelca --scope user` ali odstrani ustrezni vnos iz konfiguracije. Če ključa ne uporablja noben drug odjemalec, lahko izbrišeš datoteko in prekličeš ključ v Čebelci.

Za razvoj zaženi `npm test` za lokalne teste brez API ključa in `npm audit` za pregled odvisnosti. Testi vključujejo povezavo MCP prek stdio, vhodne sheme, simulirane zapise, preverjanje ključa in konfiguracije odjemalcev. `npm run check` je ločen preizkus s pravim bralnim klicem.
