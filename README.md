# Caddy UI - Grafische Verwaltungsoberfläche für Caddy Server

Eine moderne Web-Oberfläche zur Verwaltung von Caddy Reverse Proxy Konfigurationen. Mit Caddy UI können Sie Domains, Subdomains und deren Backend-Weiterleitungen grafisch verwalten, ohne direkt mit JSON oder Caddyfile arbeiten zu müssen.

## Dokumentation

- **[README.md](README.md)** (diese Datei) - Vollständige Dokumentation
- **[QUICKSTART.md](QUICKSTART.md)** - Schnellstart-Anleitung für sofortigen Start
- **[LINUX_SETUP.md](LINUX_SETUP.md)** - Detaillierte Anleitung für Linux-Server (Caddy auf Host)
- **[MAKEFILE_GUIDE.md](MAKEFILE_GUIDE.md)** - Komplette Makefile-Referenz mit allen Befehlen
- **[INSTALL_DOCKER.md](INSTALL_DOCKER.md)** - Docker & Docker Compose Installation

## Features

- **Benutzerauthentifizierung**: Sichere Login-Funktion mit JWT-Tokens
- **Route-Verwaltung**: Erstellen, Bearbeiten und Löschen von Reverse Proxy Routes
- **Domain & Subdomain Support**: Volle Unterstützung für Domains und Subdomains
- **Backend-Konfiguration**:
  - HTTP/HTTPS Backend-Protokoll
  - TLS/SSL-Optionen
  - SSL-Zertifikat-Validierung (Skip Verify)
  - Custom TLS Server Name
- **WebSocket-Unterstützung**: Automatische WebSocket-Weiterleitung
- **Erweiterte Optionen**:
  - Custom Request/Response Headers
  - Health Checks (Pfad, Interval, Timeout)
  - Load Balancing (Round Robin, Random, Least Connections)
- **Live-Synchronisation**: Änderungen werden sofort an Caddy übertragen
- **Modern Stack**: React, TypeScript, TailwindCSS, Node.js, Express

## Architektur

```
caddy-ui/
├── backend/          # Node.js + Express Backend
│   ├── src/
│   │   ├── config/       # Datenbank-Konfiguration
│   │   ├── middleware/   # Auth-Middleware
│   │   ├── routes/       # API Routes
│   │   ├── services/     # Business Logic (Caddy API, Auth)
│   │   └── types/        # TypeScript Types
│   └── Dockerfile
│
├── frontend/         # React + Vite Frontend
│   ├── src/
│   │   ├── components/   # React Components
│   │   ├── context/      # Auth Context
│   │   ├── pages/        # Seiten (Login, Dashboard, Editor)
│   │   ├── services/     # API Service
│   │   └── types/        # TypeScript Types
│   └── Dockerfile
│
└── docker-compose.yml
```

## Voraussetzungen

### Für Docker-Deployment (Empfohlen)
- **Docker** 20.10+ (**muss installiert sein!**)
- **Docker Compose** v2 (**muss installiert sein!**)
  - Modern: `docker compose` (v2 Plugin) - **empfohlen**
  - Legacy: `docker-compose` (v1 Standalone) - veraltet, funktioniert aber noch
- **Caddy Server** mit aktivierter Admin API (Port 2019)

**Hinweis**: Node.js wird NICHT auf dem Host benötigt - alles läuft in Docker!

> **Docker/Docker Compose noch nicht installiert?** Siehe [INSTALL_DOCKER.md](INSTALL_DOCKER.md) für Installationsanleitungen

**Installation prüfen:**
```bash
docker --version          # Muss funktionieren
docker compose version    # v2 (aktuell, empfohlen)
# Falls das nicht funktioniert:
docker-compose --version  # v1 (veraltet)
```

### Für lokale Entwicklung (Optional)
- **Node.js** 20+
- **npm** oder **yarn**

> **Wichtig für Linux-Server**: Wenn Caddy direkt auf Linux installiert ist (nicht in Docker), lesen Sie [LINUX_SETUP.md](LINUX_SETUP.md) für detaillierte Anweisungen zur Konfiguration der Admin API.

## Schnellstart mit Docker Compose

### 1. Repository klonen

```bash
git clone <repository-url>
cd caddy-ui
```

### 2. Setup & Start (mit Makefile)

Das Makefile erleichtert die Einrichtung erheblich:

```bash
# Initiales Setup (erstellt .env, fragt nach Bearbeitung)
make setup

# Container starten
make start
```

**Oder manuell ohne Makefile**:

```bash
cp .env.example .env
nano .env  # JWT_SECRET und Passwörter ändern!
docker-compose up -d
```

Bearbeiten Sie `.env` und passen Sie die Werte an:

```env
JWT_SECRET=ihr-sicheres-geheimnis-hier
CADDY_ADMIN_URL=http://host.docker.internal:2019
DEFAULT_ADMIN_USERNAME=admin
DEFAULT_ADMIN_PASSWORD=sicheres-passwort
```

**Wichtig**:
- Ändern Sie `JWT_SECRET` in Produktion!
- Ändern Sie `DEFAULT_ADMIN_PASSWORD`!
- **Caddy auf dem Host (Standard)**: `http://host.docker.internal:2019`
  - Funktioniert mit Docker 20.10+ auf Linux (dank `extra_hosts` in docker-compose.yml)
  - Bei älteren Docker-Versionen verwenden Sie: `http://172.17.0.1:2019`
- Wenn Caddy in Docker Compose läuft: `http://caddy:2019`

### 3. Weitere Makefile-Befehle

```bash
make help           # Zeigt alle verfügbaren Befehle
make status         # Status der Container
make logs           # Logs anzeigen
make health         # Health Check
make backup         # Datenbank-Backup erstellen
make test-caddy     # Caddy-Verbindung testen
```

> **Vollständige Makefile-Dokumentation**: Siehe [MAKEFILE_GUIDE.md](MAKEFILE_GUIDE.md) für alle Befehle, Workflows und Tipps

### 4. Zugriff auf die UI

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3000
- **Caddy Admin API**: http://localhost:2019 (falls in Docker Compose)

**Standard-Login**:
- Username: `admin`
- Password: `admin123` (oder Ihr konfigurierter Wert)

## Lokale Entwicklung

### Backend

```bash
cd backend

# Abhängigkeiten installieren
npm install

# Umgebungsvariablen konfigurieren
cp .env.example .env

# Datenbank initialisieren
npm run db:migrate

# Development Server starten
npm run dev
```

Backend läuft auf: http://localhost:3000

### Frontend

```bash
cd frontend

# Abhängigkeiten installieren
npm install

# Development Server starten
npm run dev
```

Frontend läuft auf: http://localhost:5173

## Konfiguration

### Backend Umgebungsvariablen

| Variable | Beschreibung | Standard |
|----------|--------------|----------|
| `PORT` | Backend Server Port | `3000` |
| `JWT_SECRET` | JWT Secret für Token-Signierung | `your-secret-key` |
| `JWT_EXPIRES_IN` | JWT Token Ablaufzeit | `24h` |
| `CADDY_ADMIN_URL` | Caddy Admin API URL | `http://localhost:2019` |
| `DB_PATH` | SQLite Datenbankpfad | `./data/caddy-ui.db` |
| `DEFAULT_ADMIN_USERNAME` | Initialer Admin Username | `admin` |
| `DEFAULT_ADMIN_PASSWORD` | Initialer Admin Passwort | `admin123` |

### Frontend Umgebungsvariablen

| Variable | Beschreibung | Standard |
|----------|--------------|----------|
| `VITE_API_URL` | Backend API URL | `http://localhost:3000` |

## API Dokumentation

### Authentication

**POST** `/api/auth/login`
```json
{
  "username": "admin",
  "password": "admin123"
}
```

**Response**:
```json
{
  "token": "jwt-token",
  "user": {
    "id": 1,
    "username": "admin"
  }
}
```

### Routes Management

**GET** `/api/routes` - Alle Routes abrufen

**GET** `/api/routes/:id` - Route nach ID abrufen

**POST** `/api/routes` - Neue Route erstellen
```json
{
  "domain": "example.com",
  "subdomain": "api",
  "backend_host": "192.168.1.100",
  "backend_port": 8080,
  "config": {
    "transport": "https",
    "tls_insecure_skip_verify": false,
    "websocket_enabled": true,
    "headers_up": {
      "X-Custom-Header": "value"
    },
    "health_check": {
      "enabled": true,
      "path": "/health",
      "interval": "30s",
      "timeout": "5s"
    }
  }
}
```

**PUT** `/api/routes/:id` - Route aktualisieren

**DELETE** `/api/routes/:id` - Route löschen

**POST** `/api/routes/reload` - Caddy Config neu laden

## Caddy-Konfiguration

### Caddy Admin API aktivieren

Die Caddy Admin API ist standardmäßig auf Port 2019 aktiviert. Stellen Sie sicher, dass Caddy läuft und die API erreichbar ist:

```bash
curl http://localhost:2019/config/
```

### Caddy mit Docker

Wenn Sie Caddy in Docker laufen lassen möchten, können Sie die auskommentierte Caddy-Service in `docker-compose.yml` aktivieren:

```yaml
caddy:
  image: caddy:latest
  ports:
    - "80:80"
    - "443:443"
    - "2019:2019"
  volumes:
    - caddy-data:/data
    - caddy-config:/config
  networks:
    - caddy-ui-network
```

## Konfigurations-Optionen im Detail

### Transport-Optionen

- **HTTP**: Unverschlüsselte Verbindung zum Backend (Port 80)
- **HTTPS**: Verschlüsselte Verbindung zum Backend (Port 443)
  - `tls_insecure_skip_verify`: SSL-Zertifikat ignorieren (für Self-Signed Certs)
  - `tls_server_name`: Custom Server Name für TLS-Validierung

### WebSocket-Support

WebSockets werden automatisch weitergeleitet, wenn aktiviert (Standard: aktiviert).

### Custom Headers

Fügen Sie beliebige Request- oder Response-Headers hinzu:
```json
{
  "headers_up": {
    "X-Forwarded-Proto": "https",
    "X-Custom-Auth": "token123"
  },
  "headers_down": {
    "X-API-Version": "1.0"
  }
}
```

### Health Checks

Überwachen Sie die Verfügbarkeit Ihrer Backends:
- **Path**: Endpoint für Health Check (z.B. `/health`, `/api/status`)
- **Interval**: Wie oft der Check durchgeführt wird (z.B. `30s`, `1m`)
- **Timeout**: Maximale Wartezeit für Antwort (z.B. `5s`, `10s`)

### Load Balancing

Verteilen Sie Traffic auf mehrere Backends:
- **round_robin**: Gleichmäßige Verteilung
- **random**: Zufällige Verteilung
- **least_conn**: Backend mit wenigsten aktiven Verbindungen

## Sicherheit

### Produktions-Checkliste

- [ ] `JWT_SECRET` geändert
- [ ] Standard-Admin-Passwort geändert
- [ ] HTTPS für Frontend aktiviert
- [ ] Rate Limiting konfiguriert
- [ ] Firewall-Regeln für Port 2019 (Caddy Admin API)
- [ ] Regelmäßige Backups der SQLite-Datenbank

### Caddy Admin API absichern

Die Caddy Admin API sollte nur von vertrauenswürdigen Quellen erreichbar sein. Konfigurieren Sie Firewall-Regeln oder binden Sie die API nur an localhost:

```json
{
  "admin": {
    "listen": "127.0.0.1:2019"
  }
}
```

## Troubleshooting

### Caddy Verbindung fehlgeschlagen

**Problem**: Backend kann nicht mit Caddy Admin API kommunizieren

**Lösung**:
1. Überprüfen Sie, ob Caddy läuft: `curl http://localhost:2019/config/`
2. Überprüfen Sie `CADDY_ADMIN_URL` in `.env`
3. Bei Docker: Verwenden Sie `http://host.docker.internal:2019` wenn Caddy auf Host läuft

### Login funktioniert nicht

**Problem**: "Invalid username or password"

**Lösung**:
1. Führen Sie Migration aus: `npm run db:migrate` (im Backend-Verzeichnis)
2. Überprüfen Sie Standard-Credentials in `.env`
3. Prüfen Sie Backend-Logs: `docker-compose logs backend`

### Routes werden nicht übernommen

**Problem**: Änderungen erscheinen nicht in Caddy

**Lösung**:
1. Überprüfen Sie Backend-Logs auf Fehler
2. Testen Sie Caddy API manuell: `curl -X POST http://localhost:2019/load -d @config.json`
3. Verwenden Sie "Reload Config" Button im UI

## Entwicklung & Beiträge

### Code-Struktur

**Backend**:
- `src/config/`: Datenbank-Setup & Migration
- `src/middleware/`: JWT Auth Middleware
- `src/routes/`: Express Routes (Auth, Proxy)
- `src/services/`: Business Logic (Caddy API Client, Auth Service)

**Frontend**:
- `src/components/`: Wiederverwendbare React-Komponenten
- `src/context/`: React Context (Auth)
- `src/pages/`: Haupt-Seiten (Login, Dashboard, Editor)
- `src/services/`: API Client

### Tests ausführen

```bash
# Backend
cd backend
npm test

# Frontend
cd frontend
npm test
```

## Lizenz

MIT License - Siehe LICENSE Datei

## Support

Bei Fragen oder Problemen:
- GitHub Issues: [Link zu Repository]
- Caddy Dokumentation: https://caddyserver.com/docs/

## Roadmap

- [ ] Multi-User Support mit Rollen
- [ ] SSL-Zertifikat-Verwaltung
- [ ] Logs & Monitoring Dashboard
- [ ] Import/Export von Konfigurationen
- [ ] Backup & Restore Funktionen
- [ ] Mehrsprachigkeit (i18n)
