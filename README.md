# Čebelca BIZ MCP

Lokalni strežnik MCP za pripravo osnutkov računov, dodajanje postavk, urejanje partnerjev in branje podatkov v [Čebelci BIZ](https://www.cebelca.biz/). Deluje prek standardnega vhoda in izhoda (stdio). Vsak uporabnik ga poveže s svojim API ključem.

**Različica 2 omogoča pisanje takoj po namestitvi.** Ob posodobitvi iz različice 1 ima tudi stara registracija `cebelca-readonly` po ponovnem zagonu dostop do pisanja. Če jo želiš preimenovati, odstrani stari vnos s `codex mcp remove cebelca-readonly` in ponovno zaženi namestitev.

## Hitra namestitev za Codex

Potrebuješ Node.js 22 ali novejši, npm, Python 3, Codex in API ključ za svoje podjetje v Čebelci. V terminalu na macOS ali Linuxu zaženi

```sh
git clone https://github.com/KilianTrunk/cebelca-mcp.git
cd cebelca-mcp
npm ci
python3 setup.py
```

Ključ vpiši ob skritem pozivu v terminalu. Skripta preveri branje partnerjev, shrani ključ v `~/.config/cebelca-mcp/api-key` z dovoljenji `600` in registrira `cebelca` v Codexu. Ponovni zagon skripte po uspešnem preverjanju zamenja ključ in registracijo. Mapa projekta mora ostati na mestu, saj Codex uporablja absolutno pot.

Odpri nov klepet in poskusi eno od vprašanj.

- »Prikaži zadnjih pet izdanih računov po datumu izdaje. Dodaj številko, stranko in valuto.«
- »Za račun 2025-03 poišči vse postavke in izpiši opis, količino, ceno, popust in DDV.«
- »Poišči partnerje, katerih ime vsebuje Primer, in pokaži njihove interne ID-je.«

## Nastavitve in drugi odjemalci

Strežnik ob vsaki poizvedbi uporabi prvi nastavljen vir ključa v spodnjem vrstnem redu.

| Vir | Uporaba |
| --- | --- |
| `CEBELCA_API_KEY` | Ključ iz okolja procesa, na primer iz upravljalnika skrivnosti. |
| `CEBELCA_API_KEY_FILE` | Absolutna pot do datoteke s ključem zunaj repozitorija. |
| `~/.config/cebelca-mcp/api-key` | Privzeta datoteka. |

Za ločeno datoteko lahko zaženeš `CEBELCA_API_KEY_FILE="$HOME/.config/cebelca-mcp/drugo-podjetje" python3 setup.py`. Skripta uporablja eno registracijo. Za sočasno uporabo več podjetij v odjemalcu dodaj ločen vnos za vsako podjetje in nastavi različne poti.

Za druge odjemalce po `npm ci` pripravi datoteko s ključem in zaženi `npm run check`. Python potrebuješ samo za čarovnika za Codex. V odjemalcu, ki podpira `mcpServers`, prilagodi vse tri poti. Pot do Node izpiše `node -p "process.execPath"`.

```json
{
  "mcpServers": {
    "cebelca": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/cebelca-mcp/src/server.mjs"],
      "env": {
        "CEBELCA_API_KEY_FILE": "/absolute/path/to/api-key"
      }
    }
  }
}
```

## Branje

| Orodje | Vsebina |
| --- | --- |
| `cebelca_invoices` | Glave izdanih računov z internim `id` in številko `title`. |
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

Strežnik uporablja vnaprej določene vire in metode. API uporablja HTTP POST s praznim telesom. Preusmeritve so blokirane. Pravice ključa v Čebelci so lahko širše od zmožnosti tega strežnika.

Ključ hrani zunaj projekta in klepeta. Rezultate prejme tvoj odjemalec MCP, ki jih lahko pošlje ponudniku modela. Besedila na računih obravnavaj kot podatke. Za preverjanje dejanskih plačil potrebuješ tudi evidenco nakazil. Zadnja stran potrjuje le konec odgovora API-ja.

## Preverjanje in vzdrževanje

- `npm test` zažene lokalne teste brez ključa, vključno s povezavo prek stdio.
- `npm run check` preveri dostop do Čebelce brez izpisa podatkov strank. Pri HTTP 401 preveri ključ in omogočen API dostop.
- Če skripta ne najde Node ali Codexa, preveri `node --version` in `codex --version` v istem terminalu. Po premiku projekta ali zamenjavi poti do Node ponovi namestitev.
- Za posodobitev zaženi `git pull --ff-only`, nato `npm ci` in znova zaženi odjemalca.
- `codex mcp remove cebelca` odstrani registracijo. Datoteko s ključem izbriši posebej, če je več ne potrebuješ.
