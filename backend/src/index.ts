import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import { initDatabase } from './config/database';
import authRoutes from './routes/auth.routes';
import proxyRoutes from './routes/proxy.routes';
import certificateRoutes from './routes/certificate.routes';
import { CaddyService } from './services/caddy.service';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Trust proxy (nginx reverse proxy in frontend container)
app.set('trust proxy', true);

// Initialize database (also creates default admin user)
initDatabase();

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
app.use('/api/certificates', certificateRoutes);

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

// Sync Caddy configuration on startup
async function syncCaddyOnStartup() {
  console.log('🔄 Syncing Caddy configuration from database...');

  try {
    const caddyService = new CaddyService();

    // Wait a bit for Caddy to be ready
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Test Caddy connection
    const isConnected = await caddyService.testConnection();
    if (!isConnected) {
      console.warn('⚠️  Warning: Cannot reach Caddy Admin API. Routes will not be synced.');
      console.warn('   Make sure Caddy is running and accessible.');
      return;
    }

    // Load all routes from database and push to Caddy
    const { routeStatements } = await import('./config/database');
    const allRoutes = routeStatements.findAll.all() as any[];

    if (allRoutes.length === 0) {
      console.log('ℹ️  No routes found in database. Caddy will use minimal config.');
      return;
    }

    const updated = await caddyService.updateConfig(allRoutes);
    if (updated) {
      console.log(`✅ Successfully synced ${allRoutes.length} route(s) to Caddy`);
    } else {
      console.error('❌ Failed to sync routes to Caddy');
    }
  } catch (error) {
    console.error('❌ Error during Caddy sync:', error);
  }
}

// Start server
app.listen(PORT, () => {
  console.log(`\n🚀 Caddy UI Backend is running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🔧 Caddy status: http://localhost:${PORT}/api/caddy/status\n`);

  // Sync Caddy config after server starts
  syncCaddyOnStartup();
});
