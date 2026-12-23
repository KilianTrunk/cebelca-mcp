# Čebelca BIZ MCP

Lokalni strežnik MCP za branje izdanih računov, njihovih postavk, partnerjev in šifranta storitev v [Čebelci BIZ](https://www.cebelca.biz/). Deluje prek standardnega vhoda in izhoda (stdio). Vsak uporabnik ga poveže s svojim API ključem.

## Hitra namestitev za Codex

Potrebuješ Node.js 22 ali novejši, npm, Python 3, Codex in API ključ za svoje podjetje v Čebelci. V terminalu na macOS ali Linuxu zaženi

```sh
git clone https://github.com/KilianTrunk/cebelca-mcp.git
cd cebelca-mcp
npm ci
python3 setup.py
```

Ključ vpiši ob skritem pozivu v terminalu. Skripta preveri branje partnerjev, shrani ključ v `~/.config/cebelca-mcp/api-key` z dovoljenji `600` in registrira `cebelca-readonly` v Codexu. Ponovni zagon skripte po uspešnem preverjanju zamenja ključ in registracijo. Mapa projekta mora ostati na mestu, saj Codex uporablja absolutno pot.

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
    "cebelca-readonly": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/cebelca-mcp/src/server.mjs"],
      "env": {
        "CEBELCA_API_KEY_FILE": "/absolute/path/to/api-key"
      }
    }
  }
}
```

## Orodja

| Orodje | Vsebina |
| --- | --- |
| `cebelca_invoices` | Glave izdanih računov z internim `id` in številko `title`. |
| `cebelca_invoice_items` | Postavke računov, povezane prek `id_invoice_sent`. |
| `cebelca_partners` | Podatki o partnerjih. |
| `cebelca_services` | Šifrant artiklov in storitev. Za zgodovinske cene uporabi postavke računa. |

Vsa orodja sprejmejo `query` (iskanje brez razlikovanja velikosti črk po zapisu), `equals` (ujemanje vseh podanih polj), `offset` (od 0) in `limit` (1–200, privzeto 50).

Primer z izmišljenimi podatki. Najprej pokliči `cebelca_invoices` z argumenti

```json
{ "equals": { "title": "2025-03" } }
```

Če ima najdeni račun interni `id` 42, pokliči `cebelca_invoice_items` z argumenti

```json
{ "equals": { "id_invoice_sent": 42 } }
```

Odgovor vsebuje `records`, število prebranih zapisov `fetched_count`, število zadetkov `matched_count` in `next_offset`. Do vrednosti `null` ponavljaj isti filter z novim `offset`. Vsak klic znova pridobi celoten odgovor API-ja in ga filtrira lokalno. Velikost strani omejuje tudi število bajtov. Med branjem se podatki lahko spremenijo.

## Varnost in omejitve

Strežnik dovoljuje samo [poizvedbe select-all](https://github.com/InvoiceFox/InvoiceFox-client-bash/blob/master/invf-inv-list) na štirih vnaprej določenih virih Čebelce. API uporablja HTTP POST s praznim telesom. Preusmeritve so blokirane. Pravice ključa v Čebelci so lahko širše od zmožnosti tega strežnika.

Ključ hrani zunaj projekta in klepeta. Rezultate prejme tvoj odjemalec MCP, ki jih lahko pošlje ponudniku modela. Besedila na računih obravnavaj kot podatke. Za preverjanje dejanskih plačil potrebuješ tudi evidenco nakazil. Zadnja stran potrjuje le konec odgovora API-ja.

## Preverjanje in vzdrževanje

- `npm test` zažene lokalne teste brez ključa, vključno s povezavo prek stdio.
- `npm run check` preveri dostop do Čebelce brez izpisa podatkov strank. Pri HTTP 401 preveri ključ in omogočen API dostop.
- Če skripta ne najde Node ali Codexa, preveri `node --version` in `codex --version` v istem terminalu. Po premiku projekta ali zamenjavi poti do Node ponovi namestitev.
- Za posodobitev zaženi `git pull --ff-only`, nato `npm ci` in znova zaženi odjemalca.
- `codex mcp remove cebelca-readonly` odstrani registracijo. Datoteko s ključem izbriši posebej, če je več ne potrebuješ.
