# Caddy UI - Schnellstart für Linux-Server

## Szenario: Caddy auf Linux installiert + Caddy UI in Docker

### Voraussetzungen

**WICHTIG - Folgendes MUSS installiert sein:**
- ✅ Docker 20.10+ installiert
- ✅ Docker Compose v2 installiert (`docker compose` - nicht `docker-compose`!)
- ✅ Caddy Server läuft auf dem Host

**Installation prüfen:**
```bash
docker --version          # Sollte Version anzeigen
docker compose version    # v2 - DAS sollte funktionieren!
# Falls nicht, siehe INSTALL_DOCKER.md
```

**Noch nicht installiert?** Siehe [INSTALL_DOCKER.md](../INSTALL_DOCKER.md)

**Hinweis**: Node.js ist NICHT erforderlich - alles läuft in Docker!

### 1. Caddy Admin API aktivieren

Bearbeiten Sie `/etc/caddy/Caddyfile` oder Ihre JSON-Config und fügen Sie hinzu:

```
{
  admin 0.0.0.0:2019
}

# Ihre bestehenden Domains...
```

Caddy neu starten:
```bash
sudo systemctl restart caddy
```

Testen:
```bash
curl http://localhost:2019/config/
```

### 2. Caddy UI installieren

```bash
# Repository klonen
git clone <repository-url>
cd caddy-ui

# Setup durchführen (erstellt .env und fragt nach Bearbeitung)
make setup

# Setzen Sie in .env:
# JWT_SECRET=ihr-sicheres-geheimnis-hier-ändern
# CADDY_ADMIN_URL=http://host.docker.internal:2019
# DEFAULT_ADMIN_PASSWORD=sicheres-passwort-hier
```

### 3. Starten

```bash
make start
```

**Alle verfügbaren Befehle:**
```bash
make help           # Zeigt alle Makefile-Befehle
make status         # Container-Status
make logs           # Logs anzeigen
make test-caddy     # Caddy-Verbindung testen
make backup         # Datenbank-Backup
```

### 4. Zugriff

- **UI**: http://ihr-server:5173
- **Login**: admin / (Ihr Passwort aus .env)

### 5. Erste Route erstellen

1. Klicken Sie auf "Add New Route"
2. Domain eingeben: `test.example.com`
3. Backend Host: `192.168.1.100` (oder Ihre Backend-IP)
4. Backend Port: `8080`
5. Transport: HTTP oder HTTPS auswählen
6. "Create Route" klicken

Die Route wird sofort an Caddy übertragen!

## Troubleshooting

### Caddy Verbindung fehlgeschlagen?

```bash
# 1. Caddy läuft?
sudo systemctl status caddy

# 2. Admin API erreichbar?
curl http://localhost:2019/config/

# 3. Aus Docker Container testen
docker exec -it caddy-ui-backend sh
wget -O- http://host.docker.internal:2019/config/

# 4. Docker Version prüfen (braucht 20.10+)
docker --version
```

### Bei Docker < 20.10

In `.env` ändern:
```env
CADDY_ADMIN_URL=http://172.17.0.1:2019
```

## Produktion

### Caddy UI selbst über Caddy hosten

Fügen Sie zu Ihrer Caddyfile hinzu:

```
caddy-ui.ihre-domain.de {
    reverse_proxy localhost:5173
}

caddy-ui-api.ihre-domain.de {
    reverse_proxy localhost:3000
}
```

### Ports absichern

In `docker-compose.yml` ändern:
```yaml
backend:
  ports:
    - "127.0.0.1:3000:3000"  # Nur localhost
frontend:
  ports:
    - "127.0.0.1:5173:80"    # Nur localhost
```

Jetzt ist die UI nur noch über Caddy erreichbar (HTTPS automatisch)!

## Support

- Vollständige Dokumentation: [README.md](README.md)
- Linux-Setup-Details: [LINUX_SETUP.md](LINUX_SETUP.md)
- Caddy Dokumentation: https://caddyserver.com/docs/
