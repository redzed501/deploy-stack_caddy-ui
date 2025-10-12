import Database, { Database as DatabaseType, Statement } from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcrypt';

const DB_PATH = process.env.DB_PATH || './data/caddy-ui.db';
const dbDir = path.dirname(DB_PATH);

// Ensure database directory exists
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Initialize database
export const db: DatabaseType = new Database(DB_PATH);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Initialize database schema immediately
function initDatabaseSchema() {
  // Create users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create proxy_routes table
  db.exec(`
    CREATE TABLE IF NOT EXISTS proxy_routes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      domain TEXT NOT NULL,
      subdomain TEXT,
      backend_host TEXT NOT NULL,
      backend_port INTEGER NOT NULL,
      config_json TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(domain, subdomain)
    )
  `);

  // Create index for faster lookups
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_domain_subdomain
    ON proxy_routes(domain, subdomain)
  `);
}

// Run schema initialization before creating prepared statements
initDatabaseSchema();

// Create default admin user if not exists
function createDefaultAdminSync() {
  const defaultUsername = process.env.DEFAULT_ADMIN_USERNAME || 'admin';
  const defaultPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';

  // Check if admin user already exists
  const checkStmt = db.prepare('SELECT COUNT(*) as count FROM users WHERE username = ?');
  const result = checkStmt.get(defaultUsername) as { count: number };

  if (result.count === 0) {
    // Create admin user
    const passwordHash = bcrypt.hashSync(defaultPassword, 10);
    const insertStmt = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)');
    insertStmt.run(defaultUsername, passwordHash);
    console.log(`✅ Default admin user created: ${defaultUsername}`);
    console.log(`⚠️  Please change the default password after first login!`);
  } else {
    console.log(`ℹ️  Admin user '${defaultUsername}' already exists`);
  }
}

// Create admin user after schema initialization
createDefaultAdminSync();

// Export for backwards compatibility
export function initDatabase() {
  console.log('Database initialized successfully');
}

// Prepared statements for users
export const userStatements: {
  create: Statement;
  findByUsername: Statement;
  findById: Statement;
} = {
  create: db.prepare(`
    INSERT INTO users (username, password_hash)
    VALUES (?, ?)
  `),
  findByUsername: db.prepare(`
    SELECT * FROM users WHERE username = ?
  `),
  findById: db.prepare(`
    SELECT * FROM users WHERE id = ?
  `),
};

// Prepared statements for proxy_routes
export const routeStatements: {
  create: Statement;
  findAll: Statement;
  findById: Statement;
  update: Statement;
  delete: Statement;
} = {
  create: db.prepare(`
    INSERT INTO proxy_routes (domain, subdomain, backend_host, backend_port, config_json)
    VALUES (?, ?, ?, ?, ?)
  `),
  findAll: db.prepare(`
    SELECT * FROM proxy_routes ORDER BY created_at DESC
  `),
  findById: db.prepare(`
    SELECT * FROM proxy_routes WHERE id = ?
  `),
  update: db.prepare(`
    UPDATE proxy_routes
    SET domain = ?, subdomain = ?, backend_host = ?, backend_port = ?,
        config_json = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `),
  delete: db.prepare(`
    DELETE FROM proxy_routes WHERE id = ?
  `),
};

// Graceful shutdown
process.on('exit', () => db.close());
process.on('SIGINT', () => {
  db.close();
  process.exit(0);
});
