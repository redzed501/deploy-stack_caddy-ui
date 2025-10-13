# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Caddy UI is a modern web-based management interface for Caddy reverse proxy server. It provides a graphical interface to configure domains, subdomains, and backend routes without manually editing JSON or Caddyfile configurations.

**Tech Stack:**
- **Backend**: Node.js + Express + TypeScript
- **Frontend**: React + Vite + TypeScript + TailwindCSS
- **Database**: SQLite (better-sqlite3)
- **Auth**: JWT with bcrypt
- **Deployment**: Docker Compose

## Common Development Commands

### Docker Operations (Production/Testing)
```bash
# Setup and start (recommended first run)
make setup          # Creates .env files, prompts for configuration
make start          # Start all containers

# Container management
make stop           # Stop containers
make restart        # Restart containers
make rebuild        # Rebuild and restart (after code changes)

# Monitoring
make logs           # All container logs
make logs-backend   # Backend only
make logs-frontend  # Frontend only
make status         # Container status
make health         # Health check all services

# Testing
make test-caddy     # Test Caddy Admin API connectivity
```

### Local Development
```bash
# Backend (requires Node.js 20+)
cd backend
npm install
npm run dev         # Starts on http://localhost:3000
npm run build       # TypeScript compilation
npm run db:migrate  # Run database migrations

# Frontend (requires Node.js 20+)
cd frontend
npm install
npm run dev         # Starts on http://localhost:5173
npm run build       # Production build
```

### Database Operations
```bash
make migrate        # Run database migrations
make backup         # Create database backup
make restore BACKUP_FILE=./backups/file.db  # Restore from backup
```

## Architecture & Code Structure

### Backend Architecture (`backend/src/`)

**Core Entry Point**: `index.ts`
- Express server setup with CORS, rate limiting, and middleware
- Health check endpoint: `/health`
- Caddy status endpoint: `/api/caddy/status`

**Key Services** (`services/`):
- **`caddy.service.ts`**: Core integration with Caddy Admin API
  - Builds Caddy JSON configuration from database routes
  - Handles HTTP/HTTPS transport configuration
  - Manages TLS certificates, headers, health checks, load balancing
  - Key method: `updateConfig(routes)` - Generates and pushes full Caddy config via `/load` endpoint
  - Communicates with Caddy via HTTP API (default: `http://localhost:2019`)

- **`auth.service.ts`**: User authentication logic (bcrypt + JWT)
- **`certificate.service.ts`**: TLS certificate file management

**Database Layer** (`config/`):
- **`database.ts`**: SQLite initialization with better-sqlite3
  - Creates schema: `users` and `proxy_routes` tables
  - Prepared statements for performance
  - Auto-creates default admin user on first run
  - Database path: `./data/caddy-ui.db` (configurable via `DB_PATH`)

**API Routes** (`routes/`):
- **`auth.routes.ts`**: `/api/auth/login` - JWT authentication
- **`proxy.routes.ts`**: CRUD operations for reverse proxy routes
  - GET/POST `/api/routes` - List and create routes
  - GET/PUT/DELETE `/api/routes/:id` - Individual route operations
  - POST `/api/routes/reload` - Force Caddy config reload
  - **Important**: Every route modification automatically triggers `CaddyService.updateConfig()`
- **`certificate.routes.ts`**: List and manage TLS certificate files

**Type Definitions** (`types/index.ts`):
- **`ProxyRoute`**: Database model for reverse proxy routes
- **`ProxyRouteConfig`**: JSON configuration stored in `config_json` field
  - Transport settings (HTTP/HTTPS, TLS options)
  - Headers (request/response)
  - Health checks, load balancing, timeouts
  - TLS certificate paths
- **`CaddyConfig`**: Caddy JSON API structure

### Frontend Architecture (`frontend/src/`)

**Entry Point**: `main.tsx` → `App.tsx`
- React Router setup with protected routes
- AuthProvider wraps entire app

**Pages** (`pages/`):
- **`LoginPage.tsx`**: JWT authentication form
- **`DashboardPage.tsx`**: List all reverse proxy routes
- **`RouteEditorPage.tsx`**: Create/edit individual routes with advanced options

**Context** (`context/`):
- **`AuthContext.tsx`**: Global authentication state management
  - Stores JWT token in localStorage
  - Provides login/logout functions
  - Auto-loads user from token on mount

**Components** (`components/`):
- **`Layout.tsx`**: App shell with navigation
- **`ProtectedRoute.tsx`**: Route guard component

**API Client** (`services/api.ts`):
- Axios instance with JWT token injection
- Endpoints for auth, routes, certificates, Caddy status

### Caddy Integration Flow

1. User creates/updates route in frontend
2. Frontend sends request to backend API
3. Backend stores route in SQLite database
4. Backend calls `CaddyService.updateConfig(allRoutes)`
5. `CaddyService` builds complete Caddy JSON config from all routes
6. Config posted to Caddy Admin API `/load` endpoint (atomic replacement)
7. Caddy instantly applies new configuration without restart

**Key Design**: Caddy config is **regenerated from scratch** on every change (not incremental updates). This ensures consistency and simplifies error recovery.

### Configuration & Environment

**Backend Environment Variables** (`.env`):
- `JWT_SECRET`: JWT signing key (change in production!)
- `CADDY_ADMIN_URL`: Caddy Admin API URL
  - Docker: `http://host.docker.internal:2019` (when Caddy on host)
  - Docker: `http://caddy:2019` (when Caddy in same network)
  - Local dev: `http://localhost:2019`
- `DB_PATH`: SQLite database location (default: `./data/caddy-ui.db`)
- `CERTS_PATH`: TLS certificate directory (default: `/etc/caddy/certs`)
- `DEFAULT_ADMIN_USERNAME`, `DEFAULT_ADMIN_PASSWORD`: Initial admin user

**Frontend Environment Variables**:
- `VITE_API_URL`: Backend API URL (default: `http://localhost:3000`)

### Docker Setup

**docker-compose.yml** defines three services:
1. **backend**: Node.js Express server (port 3001→3000)
2. **frontend**: Nginx serving React build (port 5173→80)
3. **caddy**: Caddy server itself (ports 80, 443, 2019)

**Important Docker Networking**:
- Backend uses `extra_hosts: host.docker.internal:host-gateway` to access Caddy on host machine
- All services in `caddy-ui-network` bridge network
- Backend volume: `./backend-data` for persistent SQLite database
- Caddy volumes: `./caddy-data`, `./caddy-config`, `./certs`

## Critical Implementation Details

### Route Configuration Generation
When working on `backend/src/services/caddy.service.ts`:
- The `buildRoute()` method converts database `ProxyRoute` to Caddy JSON format
- Transport protocol (`http` vs `https`): Controls backend connection, not frontend
  - `transport: 'https'` creates TLS connection to backend
  - `tls_insecure_skip_verify` bypasses cert validation for self-signed certs
- Headers: Default proxy headers (X-Real-IP, X-Forwarded-For, etc.) are added unless `use_default_proxy_headers: false`
- Health checks and load balancing are optional features

### Database Schema
**`proxy_routes` table structure**:
- `id`: Auto-increment primary key
- `domain`, `subdomain`: Unique constraint on combination
- `backend_host`, `backend_port`: Upstream target
- `config_json`: TEXT field storing JSON string of `ProxyRouteConfig`
- `created_at`, `updated_at`: Timestamps

### Authentication Flow
1. User submits credentials to `/api/auth/login`
2. Backend validates with bcrypt against `users` table
3. JWT token generated with 24h expiry (configurable)
4. Frontend stores token in localStorage
5. All API requests include `Authorization: Bearer <token>` header
6. Backend middleware (`auth.ts`) validates JWT on protected routes

### Testing Caddy Connectivity
The backend provides multiple debugging tools:
- `/api/caddy/status` endpoint tests Caddy API reachability
- `make test-caddy` runs connectivity tests from different network perspectives
- Common issues: Firewall blocking port 2019, incorrect `CADDY_ADMIN_URL`, Caddy not running

## Development Workflow Tips

- **Backend changes**: Use `npm run dev` (ts-node-dev auto-reloads) or `make rebuild` for Docker
- **Frontend changes**: Use `npm run dev` (Vite HMR) or rebuild container
- **Database changes**: Update `database.ts` schema, create migration in `migrate.ts`, run `make migrate`
- **Type changes**: Update both `backend/src/types/index.ts` AND `frontend/src/types/index.ts` to keep in sync
- **Testing Caddy integration**: Use `curl http://localhost:2019/config/` to inspect current Caddy config

## Troubleshooting Common Issues

### Caddy Connection Failed
- Check `CADDY_ADMIN_URL` in backend `.env`
- Verify Caddy is running: `curl http://localhost:2019/config/`
- Docker: Ensure `host.docker.internal` resolves (requires Docker 20.10+ on Linux)
- Fallback: Try `http://172.17.0.1:2019` for Docker bridge IP

### Routes Not Applying
- Check backend logs: `make logs-backend`
- Manually test Caddy API: `curl -X POST http://localhost:2019/load -d @config.json`
- Verify backend can reach Caddy: `make test-connection`

### Database Issues
- Migrations not applied: `make migrate`
- Corrupt database: Restore from backup with `make restore`
- Schema changes: Update `database.ts` and create new migration

### Login Failures
- Check default credentials in `.env` (`DEFAULT_ADMIN_USERNAME`, `DEFAULT_ADMIN_PASSWORD`)
- Database not initialized: Restart backend container
- JWT secret mismatch: Recreate `.env` from `.env.example`

## Important File Locations

- **Backend main**: `backend/src/index.ts`
- **Caddy service**: `backend/src/services/caddy.service.ts` (core integration logic)
- **Database schema**: `backend/src/config/database.ts`
- **Frontend routes**: `frontend/src/App.tsx`
- **Route editor**: `frontend/src/pages/RouteEditorPage.tsx`
- **Type definitions**: `backend/src/types/index.ts`, `frontend/src/types/index.ts`
- **Docker config**: `docker-compose.yml`
- **Environment template**: `.env.example`
