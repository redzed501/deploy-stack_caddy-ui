import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import { initDatabase } from './config/database';
import authRoutes from './routes/auth.routes';
import proxyRoutes from './routes/proxy.routes';
import { CaddyService } from './services/caddy.service';
import { AuthService } from './services/auth.service';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize database
initDatabase();

// Create default admin user if it doesn't exist
async function createDefaultAdmin() {
  const defaultUsername = process.env.DEFAULT_ADMIN_USERNAME || 'admin';
  const defaultPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';

  try {
    // Try to create the admin user (will fail silently if username already exists)
    await AuthService.createUser(defaultUsername, defaultPassword);
    console.log(`✅ Default admin user created: ${defaultUsername}`);
    console.log(`⚠️  Please change the default password after first login!`);
  } catch (error: any) {
    // User already exists or other error - that's OK
    if (error.code === 'SQLITE_CONSTRAINT') {
      console.log(`ℹ️  Admin user '${defaultUsername}' already exists`);
    }
  }
}

// Create admin user after database is initialized
createDefaultAdmin();

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/api', limiter);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/routes', proxyRoutes);

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Caddy connection test endpoint
app.get('/api/caddy/status', async (req: Request, res: Response) => {
  const caddyService = new CaddyService();
  const isConnected = await caddyService.testConnection();

  if (isConnected) {
    return res.json({ status: 'connected', message: 'Caddy Admin API is reachable' });
  } else {
    return res.status(503).json({ status: 'disconnected', message: 'Cannot reach Caddy Admin API' });
  }
});

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Error handler
app.use((err: any, req: Request, res: Response, next: any) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🚀 Caddy UI Backend is running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🔧 Caddy status: http://localhost:${PORT}/api/caddy/status\n`);
});
