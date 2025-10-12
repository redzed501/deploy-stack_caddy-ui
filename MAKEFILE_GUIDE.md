# Makefile Guide - Caddy UI

Das Makefile bietet praktische Befehle für die Verwaltung von Caddy UI. Alle Befehle werden mit `make <befehl>` ausgeführt.

## Übersicht aller Befehle

```bash
make help           # Zeigt Hilfe mit allen verfügbaren Befehlen
```

## Installation & Setup

### Initiales Setup
```bash
make setup
```
- Erstellt `.env` Datei aus `.env.example`
- Erstellt `backend/.env` und `frontend/.env`
- Fragt, ob Sie `.env` direkt bearbeiten möchten
- **Verwenden Sie dies für die erste Einrichtung**

### Dependencies installieren (für lokale Entwicklung)
```bash
make install
```
- Installiert NPM-Pakete für Backend und Frontend
- Nur nötig, wenn Sie lokal entwickeln möchten (nicht in Docker)

## Container-Verwaltung

### Starten
```bash
make start
```
- Startet alle Container mit `docker-compose up -d`
- Zeigt Zugriffs-URLs an
- Gibt Tipps für nächste Schritte

### Stoppen
```bash
make stop
```
- Stoppt alle laufenden Container
- Behält Volumes (Datenbank bleibt erhalten)

### Neustart
```bash
make restart
```
- Startet alle Container neu
- Behält Volumes

### Neu bauen & starten
```bash
make rebuild
```
- Stoppt Container
- Baut Images neu (ohne Cache)
- Startet Container neu
- **Verwenden Sie dies nach Code-Änderungen**

### Status anzeigen
```bash
make status
```
- Zeigt Status aller Container
- Zeigt CPU/RAM-Verbrauch

## Logs & Monitoring

### Alle Logs anzeigen
```bash
make logs
```
- Zeigt Live-Logs aller Container
- Drücken Sie `Ctrl+C` zum Beenden

### Backend Logs
```bash
make logs-backend
```
- Zeigt nur Backend-Logs

### Frontend Logs
```bash
make logs-frontend
```
- Zeigt nur Frontend-Logs

### Health Check
```bash
make health
```
- Überprüft Backend-Health (Port 3000)
- Überprüft Frontend-Health (Port 5173)
- Überprüft Caddy Admin API (Port 2019)
- Zeigt Status mit ✓ oder ✗

## Entwicklung

### Backend im Dev-Modus starten
```bash
make dev-backend
```
- Startet Backend lokal (nicht in Docker)
- Hot-Reload aktiviert
- Läuft auf Port 3000
- **Voraussetzung**: `make install` vorher ausführen

### Frontend im Dev-Modus starten
```bash
make dev-frontend
```
- Startet Frontend lokal (nicht in Docker)
- Hot-Reload aktiviert
- Läuft auf Port 5173
- **Voraussetzung**: `make install` vorher ausführen

### Datenbank-Migration
```bash
make migrate
```
- Führt Datenbank-Migration aus
- Erstellt Tabellen
- Erstellt Admin-Benutzer (falls nicht vorhanden)

## Wartung & Backup

### Backup erstellen
```bash
make backup
```
- Erstellt Backup der SQLite-Datenbank
- Speichert in `./backups/caddy-ui-YYYYMMDD-HHMMSS.db`
- Automatischer Timestamp im Dateinamen

### Backup wiederherstellen
```bash
make restore BACKUP_FILE=./backups/caddy-ui-20240112-143022.db
```
- Stellt angegebenes Backup wieder her
- **ACHTUNG**: Überschreibt aktuelle Datenbank!
- Sicherheitsabfrage vor dem Restore
- Startet Backend automatisch neu

### Verfügbare Backups anzeigen
```bash
ls -lh ./backups/
```

## Tests & Debugging

### Caddy-Verbindung testen
```bash
make test-caddy
```
Testet drei Verbindungswege:
1. Lokal: `localhost:2019`
2. Docker Bridge: `172.17.0.1:2019`
3. Aus Container: `host.docker.internal:2019`

Zeigt für jeden Test ✓ oder ✗.

### Shell im Backend-Container öffnen
```bash
make shell-backend
```
- Öffnet interaktive Shell im Backend-Container
- Nützlich für Debugging

### Verbindung aus Container testen
```bash
make test-connection
```
- Öffnet Shell im Backend-Container
- Gibt Hinweis, wie Caddy-Verbindung zu testen ist

### Shell im Frontend-Container öffnen
```bash
make shell-frontend
```
- Öffnet interaktive Shell im Frontend-Container

## Aufräumen & Reset

### Clean (Container und Volumes entfernen)
```bash
make clean
```
- **WARNUNG**: Entfernt alle Container UND Datenbank!
- Sicherheitsabfrage vor Ausführung
- Verwenden Sie `make backup` vorher!

### Kompletter Reset
```bash
make reset
```
- Führt `make clean` aus
- Führt `make setup` aus
- **Achtung**: Alle Daten gehen verloren!

## Zusätzliche Befehle

### Update (neue Version aus Git)
```bash
make update
```
- Zieht neuesten Code von Git
- Baut Container neu
- Startet Container neu
- **Wichtig**: `make backup` vorher ausführen!

### System-Informationen
```bash
make info
```
- Zeigt Docker-Version
- Zeigt Docker Compose-Version
- Zeigt Container-Status
- Zeigt Volumes
- Zeigt Networks

## Typische Workflows

### Erste Installation
```bash
make setup          # .env erstellen und bearbeiten
make start          # Container starten
make health         # Überprüfen, ob alles läuft
```

### Nach Code-Änderungen
```bash
make rebuild        # Neu bauen und starten
make logs-backend   # Logs überprüfen
```

### Tägliche Wartung
```bash
make status         # Status prüfen
make logs-backend   # Bei Problemen Logs ansehen
make health         # Health Check
```

### Backup-Routine
```bash
# Manuelles Backup
make backup

# Cron-Job für automatisches Backup (täglich 2 Uhr)
0 2 * * * cd /pfad/zu/caddy-ui && make backup
```

### Problem-Diagnose
```bash
make health         # Allgemeiner Health Check
make test-caddy     # Caddy-Verbindung testen
make logs-backend   # Backend-Logs prüfen
make status         # Container-Status
```

### Entwicklung (lokal)
```bash
make install        # Dependencies installieren
make dev-backend    # Terminal 1: Backend starten
make dev-frontend   # Terminal 2: Frontend starten
```

## Tipps & Tricks

### Automatisches Backup via Cron

**Crontab bearbeiten**:
```bash
crontab -e
```

**Tägliches Backup um 2 Uhr nachts**:
```cron
0 2 * * * cd /opt/caddy-ui && /usr/bin/make backup
```

**Wöchentliches Backup (Sonntag 3 Uhr)**:
```cron
0 3 * * 0 cd /opt/caddy-ui && /usr/bin/make backup
```

### Logs in Datei speichern

```bash
make logs > caddy-ui.log 2>&1
```

### Alte Backups automatisch löschen (älter als 30 Tage)

```bash
find ./backups -name "*.db" -mtime +30 -delete
```

Oder als Cron-Job:
```cron
0 3 * * * find /opt/caddy-ui/backups -name "*.db" -mtime +30 -delete
```

### Container-Ressourcen überwachen

```bash
# Einmalig
make status

# Kontinuierlich
watch -n 2 'docker stats --no-stream caddy-ui-backend caddy-ui-frontend'
```

### Schneller Health Check via Alias

Fügen Sie zu `~/.bashrc` oder `~/.zshrc` hinzu:
```bash
alias caddy-health='cd /opt/caddy-ui && make health'
alias caddy-logs='cd /opt/caddy-ui && make logs'
alias caddy-backup='cd /opt/caddy-ui && make backup'
```

## Fehlerbehebung

### "make: command not found"

Make ist nicht installiert:
```bash
# Ubuntu/Debian
sudo apt-get install make

# CentOS/RHEL
sudo yum install make
```

### Container starten nicht

```bash
make logs           # Fehler in Logs suchen
docker-compose ps   # Container-Status prüfen
make health         # Health Check
```

### Caddy-Verbindung fehlgeschlagen

```bash
make test-caddy                 # Verbindung testen
sudo systemctl status caddy     # Caddy-Status prüfen
curl http://localhost:2019/config/  # Manuell testen
```

### Datenbank beschädigt

```bash
make restore BACKUP_FILE=./backups/letztes-gutes-backup.db
```

### Port bereits belegt

Wenn Port 3000 oder 5173 bereits verwendet wird:

1. Anderen Dienst stoppen
2. Oder Port in `docker-compose.yml` ändern:
```yaml
ports:
  - "3001:3000"  # Externes Port 3001, intern 3000
```

## Siehe auch

- [README.md](README.md) - Hauptdokumentation
- [QUICKSTART.md](QUICKSTART.md) - Schnellstart-Anleitung
- [LINUX_SETUP.md](LINUX_SETUP.md) - Linux-spezifisches Setup
