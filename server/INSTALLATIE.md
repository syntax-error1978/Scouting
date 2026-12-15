# Scout-app op een nieuwe server installeren

Voor een Ubuntu-server met beheerdersrechten (`sudo`). De app bestaat uit drie delen:

| Deel | Wat doet het? | Plek op de server |
|---|---|---|
| App-bestanden | Wat je op je telefoon ziet | `/var/www/scouting` |
| PocketBase 0.40.6 | Database en accounts | `/opt/pocketbase` |
| Caddy | Website met https | `/etc/caddy/Caddyfile` |

Deze map bevat alleen de opzet. Tellingen, accounts en wachtwoorden staan **niet** in Git.

## Vooraf regelen

- Een webadres dat naar de nieuwe server wijst. In deze uitleg: `scouting.voorbeeld.nl`.
- Poort 80 en 443 open naar de server, zodat Caddy een https-certificaat kan ophalen.
- Een keuze: begin je **leeg**, of neem je de **bestaande gegevens** mee (stap 4)?

Voer alle commando's uit vanuit de hoofdmap van deze repository.

## 1. Programma's installeren

```bash
sudo apt update && sudo apt install caddy sqlite3 unzip wget
```

`sqlite3` is nodig om veilig een back-up te maken terwijl de database draait.

## 2. App-bestanden neerzetten

```bash
sudo mkdir -p /var/www/scouting
sudo cp index.html app.js sync.js style.css sw.js manifest.webmanifest /var/www/scouting/
sudo cp -r icons /var/www/scouting/
sudo chown -R caddy:caddy /var/www/scouting
```

Kopieer niet de hele repository: de map `.git` hoort niet op een website.

## 3. PocketBase installeren

Voor een gewone Intel/AMD-server:

```bash
wget https://github.com/pocketbase/pocketbase/releases/download/v0.40.6/pocketbase_0.40.6_linux_amd64.zip
sudo useradd --system --home-dir /opt/pocketbase --shell /usr/sbin/nologin pocketbase
sudo mkdir -p /opt/pocketbase
sudo unzip pocketbase_0.40.6_linux_amd64.zip pocketbase -d /opt/pocketbase
sudo cp -r server/pb_migrations /opt/pocketbase/
sudo chown -R pocketbase:pocketbase /opt/pocketbase
sudo chmod 750 /opt/pocketbase
sudo cp server/pocketbase.service /etc/systemd/system/
sudo systemctl daemon-reload
```

Start PocketBase nog niet.

## 4. Leeg beginnen of gegevens meenemen

**Leeg beginnen:** PocketBase bouwt de database zelf op met de bestanden in `pb_migrations`.
Maak alleen een beheerder aan (vul je eigen e-mailadres in):

```bash
read -rsp 'Nieuw beheerderswachtwoord: ' WW && echo && sudo -u pocketbase /opt/pocketbase/pocketbase superuser upsert jij@voorbeeld.nl "$WW"; unset WW
```

**Gegevens meenemen:** stop PocketBase op de oude server, kopieer de hele map
`/opt/pocketbase/pb_data` naar dezelfde plek op de nieuwe server en voer daar uit:

```bash
sudo chown -R pocketbase:pocketbase /opt/pocketbase/pb_data
```

Accounts en wachtwoorden verhuizen dan mee. Laat iedereen vooraf de app openen met internet,
zodat tellingen die nog op een telefoon wachten eerst worden verstuurd.

## 5. PocketBase starten

```bash
sudo systemctl enable --now pocketbase
curl http://127.0.0.1:8090/api/health
```

Het tweede commando hoort `API is healthy` te tonen.

## 6. Website instellen

Vervang in `server/Caddyfile` het adres `scouting.voorbeeld.nl` door het echte adres.
Let op: het volgende commando vervangt de bestaande Caddy-instellingen. Draaien er al andere
websites op deze server, voeg het blok dan toe aan het bestaande bestand.

```bash
sudo cp server/Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

De beheerpagina `/_/` werkt alleen vanaf het eigen netwerk. Controleer met een telefoon op mobiel
internet dat `/_/` van buiten een fout (404) geeft. Staat er een andere proxy vóór Caddy, dan
kan alles "van binnen" lijken en moet deze afscherming anders.

## 7. Accounts

Open `https://<jouw adres>/_/` vanaf het eigen netwerk:

1. Maak bij `locaties` een regel per locatie. (Neem je bestaande gegevens mee, dan staan ze er al.)
2. Maak bij `users` een account per gebruiker en kies bij **locatie** waar die persoon werkt.
3. Controleer dat de **Create rule** van `users` op slot staat ("Superusers only"). De bestanden in
   `pb_migrations` regelen dit al, zodat niet iedereen zelf een account kan aanmaken.

Iedereen op dezelfde locatie ziet en bewerkt dezelfde afdelingen en tellingen. Andere locaties zijn
afgeschermd door de server. Een account zonder locatie kan de app niet gebruiken. Alleen een
beheerder kan de locatie van een account wijzigen. Een login blijft 30 dagen geldig en wordt bij
elk gebruik verlengd.

## 8. Back-up

```bash
sudo install -m 755 server/pb-backup.sh /usr/local/bin/pb-backup.sh
sudo crontab -e
```

Voeg deze regel toe voor een back-up elke nacht om 03:00:

```
0 3 * * * /usr/local/bin/pb-backup.sh
```

De back-ups komen in `/root/backups` en blijven 30 dagen staan. Kopieer ze ook naar een ander
apparaat: gaat de schijf stuk, dan ben je anders ook de back-ups kwijt.

## 9. Later bijwerken

`server/update-scouting.sh` haalt de nieuwste app van GitHub en zet die op de website. Het script
verwacht een GitHub-sleutel in `~/.ssh/scouting_deploy_key`. Maak voor de nieuwe server een eigen
sleutel en zet een sleutel nooit in Git. De database wordt door dit script niet bijgewerkt.

## Controlelijst

- [ ] App opent en inloggen lukt
- [ ] Een testtelling staat na verversen nog in de app
- [ ] Een collega op dezelfde locatie ziet die telling, iemand van een andere locatie niet
- [ ] `/_/` geeft van buiten een 404
- [ ] `/.git/config` geeft een 404
- [ ] Zelf een account aanmaken van buiten lukt niet meer
- [ ] Er staat een back-up in `/root/backups` en terugzetten is een keer getest
