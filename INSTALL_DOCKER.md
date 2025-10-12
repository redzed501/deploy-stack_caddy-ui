# Docker & Docker Compose Installation

Diese Anleitung zeigt, wie Sie Docker und Docker Compose auf verschiedenen Linux-Distributionen installieren.

## Ubuntu / Debian

### Docker installieren

```bash
# System aktualisieren
sudo apt-get update

# Voraussetzungen installieren
sudo apt-get install -y \
    ca-certificates \
    curl \
    gnupg \
    lsb-release

# Docker GPG Key hinzufügen
sudo mkdir -p /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg

# Docker Repository hinzufügen
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# Docker installieren
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Docker starten
sudo systemctl start docker
sudo systemctl enable docker

# Aktuellen Benutzer zur docker-Gruppe hinzufügen
sudo usermod -aG docker $USER

# Abmelden und neu anmelden, damit Gruppenänderung wirksam wird
echo "Bitte melden Sie sich ab und wieder an, damit die Docker-Gruppe aktiviert wird!"
```

### Docker Compose installieren

**Docker Compose v2 (Plugin) - Empfohlen und aktuell:**
```bash
# Bereits installiert mit docker-compose-plugin
docker compose version
```

Falls noch nicht installiert, wird es mit dem `docker-compose-plugin` Paket installiert (siehe Docker Installation oben).

**Docker Compose v1 (Standalone) - Veraltet, nicht empfohlen:**
```bash
# HINWEIS: v1 ist veraltet! Verwenden Sie v2!
# Neueste Version herunterladen
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose

# Ausführbar machen
sudo chmod +x /usr/local/bin/docker-compose

# Version prüfen
docker-compose --version
```

**Wichtig**: Die aktuelle Version ist `docker compose` (mit Leerzeichen, als Plugin). Die alte Version `docker-compose` (mit Bindestrich) wird nicht mehr weiterentwickelt.

## CentOS / RHEL / Fedora

### Docker installieren

```bash
# Alte Versionen entfernen
sudo yum remove -y docker docker-client docker-client-latest docker-common docker-latest docker-latest-logrotate docker-logrotate docker-engine

# yum-utils installieren
sudo yum install -y yum-utils

# Docker Repository hinzufügen
sudo yum-config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo

# Docker installieren
sudo yum install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Docker starten
sudo systemctl start docker
sudo systemctl enable docker

# Aktuellen Benutzer zur docker-Gruppe hinzufügen
sudo usermod -aG docker $USER

echo "Bitte melden Sie sich ab und wieder an!"
```

## Installation prüfen

```bash
# Docker Version
docker --version

# Docker Compose Version
docker compose version

# Test: Hello World Container
docker run hello-world
```

Wenn der Hello World Container erfolgreich läuft, ist Docker korrekt installiert!

## Docker ohne sudo ausführen

Nach der Installation muss sich der Benutzer ab- und wieder anmelden, damit die Gruppenmitgliedschaft wirksam wird:

```bash
# Prüfen, ob Benutzer in docker-Gruppe ist
groups

# Sollte "docker" in der Liste enthalten
```

Falls Sie sich nicht ab-/anmelden können:
```bash
# Neue Shell mit docker-Gruppe starten
newgrp docker

# Jetzt sollte docker ohne sudo funktionieren
docker ps
```

## Docker-Daemon starten (falls nicht automatisch gestartet)

```bash
# Status prüfen
sudo systemctl status docker

# Starten
sudo systemctl start docker

# Automatisch beim Systemstart
sudo systemctl enable docker
```

## Firewall-Konfiguration (Optional)

Wenn Sie eine Firewall verwenden:

### UFW (Ubuntu)
```bash
# Docker ports (falls benötigt)
sudo ufw allow 2375/tcp  # Docker API (optional)
sudo ufw allow 2376/tcp  # Docker TLS (optional)
```

### firewalld (CentOS/RHEL)
```bash
# Docker zu trusted zone hinzufügen
sudo firewall-cmd --permanent --zone=trusted --add-interface=docker0
sudo firewall-cmd --reload
```

## Nächste Schritte

Nach erfolgreicher Docker-Installation können Sie Caddy UI installieren:

```bash
git clone https://github.com/ichbinder/caddy-ui.git
cd caddy-ui
make setup
make start
```

## Troubleshooting

### "permission denied" beim Docker-Befehl

```bash
# Prüfen, ob docker-Gruppe existiert
getent group docker

# Benutzer zur Gruppe hinzufügen
sudo usermod -aG docker $USER

# Abmelden und neu anmelden
exit
# Neu einloggen...

# Oder neue Shell mit Gruppe starten
newgrp docker
```

### Docker-Daemon startet nicht

```bash
# Logs überprüfen
sudo journalctl -u docker.service -n 50

# Docker neu starten
sudo systemctl restart docker
```

### "Cannot connect to Docker daemon"

```bash
# Prüfen, ob Docker läuft
sudo systemctl status docker

# Falls gestoppt, starten
sudo systemctl start docker
```

## Docker Compose v1 vs v2

**v2 (AKTUELL - verwenden Sie diese!)**: `docker compose` (mit Leerzeichen, als Plugin)
```bash
docker compose up -d
docker compose version
```

**v1 (VERALTET - nicht mehr empfohlen)**: `docker-compose` (mit Bindestrich, standalone)
```bash
docker-compose up -d
docker-compose --version
```

**Wichtig**:
- Docker Compose v2 ist seit 2020 die offizielle Version
- v2 ist als Docker CLI Plugin integriert
- v1 wird nicht mehr aktiv entwickelt
- Caddy UI funktioniert mit beiden, aber v2 ist empfohlen

**Migration von v1 zu v2**: Einfach v2 installieren (siehe oben), dann `docker compose` statt `docker-compose` verwenden.

## Deinstallation (falls nötig)

### Ubuntu/Debian
```bash
sudo apt-get purge -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo rm -rf /var/lib/docker
sudo rm -rf /var/lib/containerd
```

### CentOS/RHEL
```bash
sudo yum remove -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo rm -rf /var/lib/docker
sudo rm -rf /var/lib/containerd
```

## Weiterführende Links

- [Docker Dokumentation](https://docs.docker.com/)
- [Docker Compose Dokumentation](https://docs.docker.com/compose/)
- [Post-Installation Steps](https://docs.docker.com/engine/install/linux-postinstall/)
