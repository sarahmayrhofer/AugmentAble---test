# AugmentAble-Proxy (Cloudflare Worker)

Mit dem Proxy brauchen Testpersonen keinen eigenen HuggingFace-Key. Sie bekommen einen **Zugangscode**, und die Kosten trägt der Dienst. Der Proxy

- prüft den Zugangscode. Codes lassen sich einzeln sperren.
- begrenzt die echten Modellaufrufe: pro Code und Tag (`DAILY_LIMIT_PER_CODE`, Standard 200) und für den ganzen Dienst pro Monat (`MONTHLY_LIMIT`, Standard 20.000). Ist ein Limit erreicht, pausiert die Erweiterung die KI.
- liefert bereits beschriebene Bilder aus dem Cache. Gespeichert werden nur ein Hash und der Text, **keine Bilder**.
- leitet alles andere an das Modell weiter. Der API-Key liegt nur im Proxy.
- lässt sich mit einer einzigen Einstellung von HuggingFace auf Azure umstellen (`BACKEND`).

Test ohne Cloudflare: `npm run test:proxy` (13 Prüfungen, läuft auch bei jedem Push).

## Einmalig einrichten (etwa 15 Minuten)

Alle Befehle im Ordner `proxy/` ausführen:

```bash
cd proxy
npx wrangler login                                   # öffnet den Browser, dort bestätigen
npx wrangler d1 create augmentable                   # gibt eine database_id aus
#   → database_id in wrangler.toml eintragen
npx wrangler d1 execute augmentable --remote --file=schema.sql
npx wrangler secret put HF_API_KEY                   # HuggingFace-Key einfügen
npx wrangler secret put ADMIN_TOKEN                  # langes Zufallspasswort, nur für dich
npx wrangler deploy                                  # gibt die Adresse aus, z. B. https://augmentable-proxy.<name>.workers.dev
```

Danach die Adresse in `proxy/config.json` eintragen (`"url": "https://augmentable-proxy.<name>.workers.dev"`), dann `npm run build:extension` ausführen und committen. Die Erweiterung bietet anschließend „Zugangscode“ als Standard an.

Kurz prüfen: `https://augmentable-proxy.<name>.workers.dev/health` muss `{"ok":true,"backend":"hf"}` zeigen.

## Zugangscodes verwalten

Am einfachsten über den wrangler-Login (kein ADMIN_TOKEN nötig), im Hauptordner:

```bash
npm run code -- neu "Testperson 01"     # neuer Code
npm run code -- liste                   # alle Codes
npm run code -- sperren AA-XXXX-XXXX-XXXX
npm run code -- nutzung                 # Anfragen je Tag und Code
```

Alternativ über die Admin-Schnittstelle:

```bash
P=https://augmentable-proxy.<name>.workers.dev
T=<ADMIN_TOKEN>
curl -X POST $P/admin/codes -H "Authorization: Bearer $T" -d '{"label":"Testperson 01"}'      # neuer Code
curl -X POST $P/admin/codes/disable -H "Authorization: Bearer $T" -d '{"code":"AA-XXXX-XXXX-XXXX"}'
curl $P/admin/usage -H "Authorization: Bearer $T"                                                # Nutzung
```

In `label` nur ein Pseudonym eintragen, keine Namen oder E-Mail-Adressen.

## Auf Azure umstellen (Modell über das Azure-Guthaben)

1. Im Azure-Portal (Azure AI Foundry bzw. Azure OpenAI) ein bildfähiges Modell in einer EU-Region bereitstellen, z. B. Sweden Central.
2. In `wrangler.toml` setzen: `BACKEND = "azure"`, `AZURE_ENDPOINT = "https://<ressource>.openai.azure.com"`, `AZURE_DEPLOYMENT = "<Deployment-Name>"`.
3. `npx wrangler secret put AZURE_API_KEY`, danach `npx wrangler deploy`.

An der Erweiterung ändert sich dabei nichts. Vor einer Nutzerstudie das Azure-Modell einmal durch die Evaluation laufen lassen.

## Kosten

Für Tests reicht der kostenlose Cloudflare-Tarif (Workers und D1). Kosten entstehen nur durch die Modellaufrufe bei HuggingFace bzw. Azure. Zusätzlich empfohlen: bei HuggingFace bzw. Azure ein Ausgabenlimit oder eine Budgetwarnung setzen.
