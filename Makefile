.PHONY: help setup install start stop restart logs logs-backend logs-frontend status clean backup restore migrate test-caddy health

# Farben für Output
GREEN  := \033[0;32m
YELLOW := \033[0;33m
RED    := \033[0;31m
NC     := \033[0m # No Color

# Docker Compose Command Detection (v2 bevorzugt, v1 als Fallback)
# Erst prüfen, ob docker compose (v2) verfügbar ist
DOCKER_COMPOSE := $(shell docker compose version >/dev/null 2>&1 && echo "docker compose" || echo "")
# Falls nicht, versuche docker-compose (v1)
ifeq ($(DOCKER_COMPOSE),)
	DOCKER_COMPOSE := $(shell command -v docker-compose 2> /dev/null)
endif
# Falls auch das nicht gefunden wurde, verwende docker compose und lasse es fehlschlagen
ifeq ($(DOCKER_COMPOSE),)
	DOCKER_COMPOSE := docker compose
endif

# Default Ziel
.DEFAULT_GOAL := help

## help: Zeigt diese Hilfe an
help:
	@echo "$(GREEN)Caddy UI - Makefile Befehle$(NC)"
	@echo ""
	@echo "$(YELLOW)Setup & Installation:$(NC)"
	@echo "  make setup          - Initiales Setup (erstellt .env, installiert Dependencies)"
	@echo "  make install        - Dependencies für Backend & Frontend installieren"
	@echo ""
	@echo "$(YELLOW)Docker Container:$(NC)"
	@echo "  make start          - Startet alle Container (docker-compose up -d)"
	@echo "  make stop           - Stoppt alle Container"
	@echo "  make restart        - Neustart aller Container"
	@echo "  make rebuild        - Neu bauen und starten"
	@echo "  make status         - Zeigt Status der Container"
	@echo ""
	@echo "$(YELLOW)Logs & Monitoring:$(NC)"
	@echo "  make logs           - Zeigt Logs aller Container"
	@echo "  make logs-backend   - Zeigt nur Backend Logs"
	@echo "  make logs-frontend  - Zeigt nur Frontend Logs"
	@echo "  make health         - Überprüft Health Status"
	@echo ""
	@echo "$(YELLOW)Entwicklung:$(NC)"
	@echo "  make dev-backend    - Startet Backend im Dev-Modus (lokal)"
	@echo "  make dev-frontend   - Startet Frontend im Dev-Modus (lokal)"
	@echo "  make migrate        - Führt Datenbank-Migration aus"
	@echo ""
	@echo "$(YELLOW)Wartung:$(NC)"
	@echo "  make backup         - Erstellt Backup der Datenbank"
	@echo "  make restore        - Stellt Backup wieder her (BACKUP_FILE=...)"
	@echo "  make clean          - Stoppt Container und entfernt Volumes"
	@echo "  make reset          - Kompletter Reset (Clean + Setup)"
	@echo ""
	@echo "$(YELLOW)Tests:$(NC)"
	@echo "  make test-caddy     - Testet Caddy Admin API Verbindung"
	@echo "  make test-connection - Testet Verbindung aus Backend Container"
	@echo ""

## setup: Initiales Setup
setup:
	@echo "$(GREEN)>>> Initiales Setup wird durchgeführt...$(NC)"
	@if [ ! -f .env ]; then \
		echo "$(YELLOW)>>> Erstelle .env Datei...$(NC)"; \
		cp .env.example .env; \
		echo "$(RED)>>> WICHTIG: Bearbeite .env und ändere JWT_SECRET und Passwörter!$(NC)"; \
		echo "$(YELLOW)>>> Editor öffnen? (y/n)$(NC)"; \
		read -r answer; \
		if [ "$$answer" = "y" ]; then \
			$${EDITOR:-nano} .env; \
		fi; \
	else \
		echo "$(YELLOW)>>> .env existiert bereits$(NC)"; \
	fi
	@if [ ! -f backend/.env ]; then \
		echo "$(YELLOW)>>> Erstelle backend/.env...$(NC)"; \
		cp backend/.env.example backend/.env; \
	fi
	@if [ ! -f frontend/.env ]; then \
		echo "$(YELLOW)>>> Erstelle frontend/.env...$(NC)"; \
		cp frontend/.env.example frontend/.env; \
	fi
	@echo "$(GREEN)>>> Setup abgeschlossen!$(NC)"
	@echo "$(YELLOW)>>> Nächster Schritt: make start$(NC)"

## install: Dependencies installieren (für lokale Entwicklung)
install:
	@echo "$(GREEN)>>> Installiere Backend Dependencies...$(NC)"
	cd backend && npm install
	@echo "$(GREEN)>>> Installiere Frontend Dependencies...$(NC)"
	cd frontend && npm install
	@echo "$(GREEN)>>> Installation abgeschlossen!$(NC)"

## start: Startet alle Container
start:
	@echo "$(GREEN)>>> Starte Caddy UI Container...$(NC)"
	@$(DOCKER_COMPOSE) up -d
	@echo "$(GREEN)>>> Container gestartet!$(NC)"
	@echo ""
	@echo "$(YELLOW)>>> Zugriff:$(NC)"
	@echo "  Frontend: http://localhost:5173"
	@echo "  Backend:  http://localhost:3001"
	@echo ""
	@echo "$(YELLOW)>>> Status überprüfen: make status$(NC)"
	@echo "$(YELLOW)>>> Logs anzeigen:     make logs$(NC)"

## stop: Stoppt alle Container
stop:
	@echo "$(YELLOW)>>> Stoppe Caddy UI Container...$(NC)"
	@$(DOCKER_COMPOSE) stop
	@echo "$(GREEN)>>> Container gestoppt!$(NC)"

## restart: Neustart aller Container
restart:
	@echo "$(YELLOW)>>> Starte Container neu...$(NC)"
	@$(DOCKER_COMPOSE) restart
	@echo "$(GREEN)>>> Container neu gestartet!$(NC)"

## rebuild: Neu bauen und starten (mit automatischer Speicherbereinigung)
rebuild:
	@echo "$(YELLOW)>>> Stoppe Container...$(NC)"
	@$(DOCKER_COMPOSE) down
	@echo "$(YELLOW)>>> Räume Docker auf (Images, Cache, Volumes)...$(NC)"
	@docker system prune -a --volumes -f
	@echo "$(GREEN)>>> Aufräumen abgeschlossen!$(NC)"
	@echo "$(GREEN)>>> Baue Container neu...$(NC)"
	@$(DOCKER_COMPOSE) build --no-cache
	@echo "$(GREEN)>>> Starte Container...$(NC)"
	@$(DOCKER_COMPOSE) up -d
	@echo "$(GREEN)>>> Rebuild abgeschlossen!$(NC)"

## status: Zeigt Status der Container
status:
	@echo "$(GREEN)>>> Container Status:$(NC)"
	@$(DOCKER_COMPOSE) ps
	@echo ""
	@echo "$(GREEN)>>> Docker Stats:$(NC)"
	@docker stats --no-stream caddy-ui-backend caddy-ui-frontend 2>/dev/null || true

## logs: Zeigt Logs aller Container
logs:
	@$(DOCKER_COMPOSE) logs -f

## logs-backend: Zeigt nur Backend Logs
logs-backend:
	@$(DOCKER_COMPOSE) logs -f backend

## logs-frontend: Zeigt nur Frontend Logs
logs-frontend:
	@$(DOCKER_COMPOSE) logs -f frontend

## health: Überprüft Health Status
health:
	@echo "$(GREEN)>>> Health Checks:$(NC)"
	@echo ""
	@echo -n "Backend:  "
	@curl -sf http://localhost:3001/health > /dev/null 2>&1 && echo "$(GREEN)✓ OK$(NC)" || echo "$(RED)✗ FEHLER$(NC)"
	@echo -n "Frontend: "
	@curl -sf http://localhost:5173 > /dev/null 2>&1 && echo "$(GREEN)✓ OK$(NC)" || echo "$(RED)✗ FEHLER$(NC)"
	@echo -n "Caddy:    "
	@curl -sf http://localhost:2019/config/ > /dev/null 2>&1 && echo "$(GREEN)✓ OK$(NC)" || echo "$(RED)✗ FEHLER (nicht erreichbar)$(NC)"

## migrate: Führt Datenbank-Migration aus
migrate:
	@echo "$(GREEN)>>> Führe Datenbank-Migration aus...$(NC)"
	@if [ -f backend/package.json ]; then \
		cd backend && npm run db:migrate; \
	else \
		echo "$(YELLOW)>>> Führe Migration im Container aus...$(NC)"; \
		docker exec -it caddy-ui-backend npm run db:migrate; \
	fi
	@echo "$(GREEN)>>> Migration abgeschlossen!$(NC)"

## backup: Erstellt Backup der Datenbank
backup:
	@echo "$(GREEN)>>> Erstelle Datenbank-Backup...$(NC)"
	@mkdir -p ./backups
	@BACKUP_FILE="./backups/caddy-ui-$$(date +%Y%m%d-%H%M%S).db"; \
	docker cp caddy-ui-backend:/app/data/caddy-ui.db "$$BACKUP_FILE" && \
	echo "$(GREEN)>>> Backup erstellt: $$BACKUP_FILE$(NC)" || \
	echo "$(RED)>>> Backup fehlgeschlagen!$(NC)"

## restore: Stellt Backup wieder her
restore:
	@if [ -z "$(BACKUP_FILE)" ]; then \
		echo "$(RED)>>> Fehler: BACKUP_FILE nicht angegeben$(NC)"; \
		echo "$(YELLOW)>>> Verwendung: make restore BACKUP_FILE=./backups/caddy-ui-20240112.db$(NC)"; \
		echo "$(YELLOW)>>> Verfügbare Backups:$(NC)"; \
		ls -lh ./backups/*.db 2>/dev/null || echo "Keine Backups gefunden"; \
		exit 1; \
	fi
	@echo "$(YELLOW)>>> Stelle Backup wieder her: $(BACKUP_FILE)$(NC)"
	@echo "$(RED)>>> WARNUNG: Dies überschreibt die aktuelle Datenbank!$(NC)"
	@echo -n "$(YELLOW)>>> Fortfahren? (yes/no): $(NC)"
	@read -r answer; \
	if [ "$$answer" = "yes" ]; then \
		docker cp "$(BACKUP_FILE)" caddy-ui-backend:/app/data/caddy-ui.db && \
		docker-compose restart backend && \
		echo "$(GREEN)>>> Backup wiederhergestellt!$(NC)"; \
	else \
		echo "$(YELLOW)>>> Abgebrochen$(NC)"; \
	fi

## dev-backend: Startet Backend im Dev-Modus
dev-backend:
	@echo "$(GREEN)>>> Starte Backend im Dev-Modus...$(NC)"
	@if [ ! -f backend/.env ]; then \
		echo "$(RED)>>> Fehler: backend/.env nicht gefunden$(NC)"; \
		echo "$(YELLOW)>>> Führe 'make setup' aus$(NC)"; \
		exit 1; \
	fi
	cd backend && npm run dev

## dev-frontend: Startet Frontend im Dev-Modus
dev-frontend:
	@echo "$(GREEN)>>> Starte Frontend im Dev-Modus...$(NC)"
	cd frontend && npm run dev

## test-caddy: Testet Caddy Admin API Verbindung
test-caddy:
	@echo "$(GREEN)>>> Teste Caddy Admin API Verbindung...$(NC)"
	@echo ""
	@echo "$(YELLOW)Test 1: Lokaler Zugriff$(NC)"
	@curl -sf http://localhost:2019/config/ > /dev/null 2>&1 && \
		echo "  $(GREEN)✓ localhost:2019 erreichbar$(NC)" || \
		echo "  $(RED)✗ localhost:2019 nicht erreichbar$(NC)"
	@echo ""
	@echo "$(YELLOW)Test 2: Docker Bridge IP (172.17.0.1)$(NC)"
	@curl -sf http://172.17.0.1:2019/config/ > /dev/null 2>&1 && \
		echo "  $(GREEN)✓ 172.17.0.1:2019 erreichbar$(NC)" || \
		echo "  $(RED)✗ 172.17.0.1:2019 nicht erreichbar$(NC)"
	@echo ""
	@echo "$(YELLOW)Test 3: Aus Backend Container$(NC)"
	@docker exec caddy-ui-backend wget -q -O- http://host.docker.internal:2019/config/ > /dev/null 2>&1 && \
		echo "  $(GREEN)✓ host.docker.internal:2019 erreichbar$(NC)" || \
		echo "  $(RED)✗ host.docker.internal:2019 nicht erreichbar$(NC)"

## test-connection: Testet Verbindung aus Backend Container
test-connection:
	@echo "$(GREEN)>>> Öffne Shell im Backend Container...$(NC)"
	@echo "$(YELLOW)>>> Teste Verbindung mit: wget -O- http://host.docker.internal:2019/config/$(NC)"
	@docker exec -it caddy-ui-backend sh

## clean: Stoppt Container und entfernt Volumes
clean:
	@echo "$(RED)>>> WARNUNG: Dies entfernt alle Container und Daten!$(NC)"
	@echo -n "$(YELLOW)>>> Fortfahren? (yes/no): $(NC)"
	@read -r answer; \
	if [ "$$answer" = "yes" ]; then \
		echo "$(YELLOW)>>> Stoppe und entferne Container...$(NC)"; \
		$(DOCKER_COMPOSE) down -v; \
		echo "$(GREEN)>>> Clean abgeschlossen!$(NC)"; \
	else \
		echo "$(YELLOW)>>> Abgebrochen$(NC)"; \
	fi

## reset: Kompletter Reset (Clean + Setup)
reset: clean setup
	@echo "$(GREEN)>>> Reset abgeschlossen!$(NC)"
	@echo "$(YELLOW)>>> Nächster Schritt: make start$(NC)"

## shell-backend: Öffnet Shell im Backend Container
shell-backend:
	@docker exec -it caddy-ui-backend sh

## shell-frontend: Öffnet Shell im Frontend Container
shell-frontend:
	@docker exec -it caddy-ui-frontend sh

## update: Aktualisiert Container auf neueste Version
update:
	@echo "$(GREEN)>>> Aktualisiere Container...$(NC)"
	@git pull
	@$(DOCKER_COMPOSE) down
	@$(DOCKER_COMPOSE) build --no-cache
	@$(DOCKER_COMPOSE) up -d
	@echo "$(GREEN)>>> Update abgeschlossen!$(NC)"

## info: Zeigt System-Informationen
info:
	@echo "$(GREEN)>>> System Informationen:$(NC)"
	@echo ""
	@echo "Docker Version:"
	@docker --version
	@echo ""
	@echo "Docker Compose Version:"
	@$(DOCKER_COMPOSE) version
	@echo ""
	@echo "Container:"
	@$(DOCKER_COMPOSE) ps
	@echo ""
	@echo "Volumes:"
	@docker volume ls | grep caddy-ui
	@echo ""
	@echo "Networks:"
	@docker network ls | grep caddy-ui
