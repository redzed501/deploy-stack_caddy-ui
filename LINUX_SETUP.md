# Linux-Server Setup Guide

Diese Anleitung erklärt das Setup, wenn Caddy direkt auf dem Linux-Server installiert ist und Caddy UI in Docker läuft.

## Voraussetzungen

**WICHTIG - Diese Software MUSS installiert sein:**

- ✅ Linux-Server (Ubuntu, Debian, CentOS, etc.)
- ✅ Caddy bereits installiert und läuft als systemd-Service
- ✅ **Docker 20.10+ installiert**
- ✅ **Docker Compose v2 installiert** (als Plugin, nicht standalone!)

**Installation prüfen:**
```bash
docker --version
docker compose version    # v2 - DAS ist die aktuelle Version!
```

**Falls `docker compose` nicht funktioniert, ist v2 nicht installiert!**
Siehe [INSTALL_DOCKER.md](INSTALL_DOCKER.md) für Installation.

**Docker noch nicht installiert?**
Siehe [INSTALL_DOCKER.md](INSTALL_DOCKER.md) für vollständige Installationsanleitung.

**Wichtig**: Node.js wird NICHT auf dem Server benötigt! Das Backend läuft komplett in Docker-Containern.

## 1. Caddy Admin API Konfiguration

### Admin API überprüfen

Standardmäßig läuft die Caddy Admin API auf `localhost:2019`. Testen Sie:

```bash
curl http://localhost:2019/config/
```

Wenn Sie eine JSON-Antwort erhalten, ist die Admin API aktiv.

### Admin API für Docker zugänglich machen

**Option A: Admin API auf allen Interfaces binden (Empfohlen für Test/Entwicklung)**

Editieren Sie Ihre Caddy-Konfiguration:

```json
{
  "admin": {
    "listen": "0.0.0.0:2019"
  },
  "apps": {
    // Ihre bestehende Konfiguration
  }
}
```

Oder bei Caddyfile:

```
{
  admin 0.0.0.0:2019
}

# Ihre Domains und Routes
```

**ACHTUNG**: Dies macht die Admin API für alle Netzwerk-Interfaces zugänglich. In Produktion sollten Sie Firewall-Regeln verwenden, um den Zugriff zu beschränken!

**Option B: Admin API nur für Docker Bridge zugänglich (Sicherer)**

1. Finden Sie die Docker Bridge IP:
```bash
docker network inspect bridge | grep Gateway
# Normalerweise: 172.17.0.1
```

2. Binden Sie Caddy Admin API an localhost und Docker Bridge:
```json
{
  "admin": {
    "listen": "172.17.0.1:2019"
  }
}
```

### Caddy neu starten

```bash
sudo systemctl restart caddy
```

## 2. Firewall-Konfiguration (Produktion)

Wenn Sie Port 2019 für alle Interfaces geöffnet haben, schützen Sie ihn mit UFW:

```bash
# Port 2019 nur für localhost und Docker erlauben
sudo ufw allow from 172.17.0.0/16 to any port 2019
sudo ufw deny 2019

# Oder alternativ: Komplett blockieren außer localhost
sudo ufw deny 2019
```

## 3. Docker Compose Konfiguration

Die `docker-compose.yml` ist bereits korrekt konfiguriert mit:

```yaml
backend:
  extra_hosts:
    - "host.docker.internal:host-gateway"
  environment:
    - CADDY_ADMIN_URL=http://host.docker.internal:2019
```

Dies funktioniert mit **Docker 20.10+** auf Linux.

### Fallback für ältere Docker-Versionen

Wenn Sie Docker < 20.10 verwenden:

1. Entfernen Sie `extra_hosts` aus `docker-compose.yml`
2. Setzen Sie in `.env`:
```env
CADDY_ADMIN_URL=http://172.17.0.1:2019
```

## 4. Deployment

```bash
# .env Datei erstellen
cp .env.example .env
nano .env  # JWT_SECRET und Passwort ändern!

# Caddy UI starten
docker-compose up -d

# Logs überprüfen
docker-compose logs -f backend
```

## 5. Verbindung testen

### Aus dem Backend-Container testen

```bash
# In den Backend-Container einsteigen
docker exec -it caddy-ui-backend sh

# Caddy API testen
wget -O- http://host.docker.internal:2019/config/

# Sollte JSON-Konfiguration ausgeben
```

### Aus der UI testen

1. Öffnen Sie http://your-server-ip:5173
2. Login mit admin/admin123
3. Überprüfen Sie im Browser-Console oder Backend-Logs, ob Caddy erreichbar ist

## 6. Troubleshooting

### Problem: "Failed to connect to Caddy Admin API"

**Lösung 1**: Überprüfen Sie, ob Caddy läuft
```bash
sudo systemctl status caddy
curl http://localhost:2019/config/
```

**Lösung 2**: Überprüfen Sie Docker Bridge IP
```bash
docker network inspect bridge | grep Gateway
# Verwenden Sie diese IP in CADDY_ADMIN_URL
```

**Lösung 3**: Testen Sie Verbindung aus Container
```bash
docker exec -it caddy-ui-backend sh
ping host.docker.internal
wget -O- http://host.docker.internal:2019/config/
```

**Lösung 4**: Admin API Binding überprüfen
```bash
# Überprüfen Sie, auf welchem Interface Caddy lauscht
sudo netstat -tlnp | grep 2019
# oder
sudo ss -tlnp | grep 2019
```

### Problem: Connection refused on port 2019

Caddy Admin API ist nicht erreichbar. Prüfen Sie:

1. Caddy läuft: `sudo systemctl status caddy`
2. Admin API ist aktiviert (siehe Schritt 1)
3. Firewall blockiert nicht: `sudo ufw status`

### Problem: Permission denied

Der Backend-Container hat keine Berechtigung, auf die Admin API zuzugreifen:

```bash
# Stellen Sie sicher, dass Caddy auf 0.0.0.0:2019 oder 172.17.0.1:2019 lauscht
# Nicht nur auf 127.0.0.1:2019
```

## 7. Produktions-Setup

### Reverse Proxy für Caddy UI

Lassen Sie Caddy selbst die Caddy UI hosten:

**Caddyfile**:
```
# Caddy UI Frontend
caddy-ui.example.com {
    reverse_proxy localhost:5173
}

# Caddy UI Backend API
caddy-ui-api.example.com {
    reverse_proxy localhost:3000
}
```

Dann können Sie Port 5173 und 3000 von außen schließen:

```yaml
# docker-compose.yml
services:
  backend:
    ports:
      - "127.0.0.1:3000:3000"  # Nur localhost
  frontend:
    ports:
      - "127.0.0.1:5173:80"    # Nur localhost
```

### Backup der Datenbank

Die SQLite-Datenbank liegt in einem Docker Volume:

```bash
# Backup erstellen
docker cp caddy-ui-backend:/app/data/caddy-ui.db ./backup-$(date +%Y%m%d).db

# Oder Volume direkt sichern
docker run --rm -v caddy-ui_backend-data:/data -v $(pwd):/backup alpine tar czf /backup/caddy-ui-data-$(date +%Y%m%d).tar.gz /data
```

### Automatisches Backup

Erstellen Sie ein Cron-Job:

```bash
sudo crontab -e
```

```cron
# Täglich um 2 Uhr morgens
0 2 * * * docker cp caddy-ui-backend:/app/data/caddy-ui.db /backups/caddy-ui-$(date +\%Y\%m\%d).db
```

## 8. Monitoring

### Container-Status überwachen

```bash
# Container Health Checks
docker ps

# Backend-Logs
docker-compose logs -f backend

# Caddy-Logs (systemd)
sudo journalctl -u caddy -f
```

### Systemd Service für Caddy UI (Optional)

Erstellen Sie `/etc/systemd/system/caddy-ui.service`:

```ini
[Unit]
Description=Caddy UI Docker Compose
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/opt/caddy-ui
ExecStart=/usr/bin/docker-compose up -d
ExecStop=/usr/bin/docker-compose down
TimeoutStartSec=0

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable caddy-ui
sudo systemctl start caddy-ui
```

## Zusammenfassung

✅ Caddy läuft direkt auf Linux (systemd)
✅ Caddy Admin API auf Port 2019 zugänglich
✅ Docker Compose nutzt `host.docker.internal` via `extra_hosts`
✅ Caddy UI Backend kann mit Caddy kommunizieren
✅ Frontend auf Port 5173, Backend auf Port 3000

Bei Fragen oder Problemen, siehe Troubleshooting-Abschnitt oder GitHub Issues.
