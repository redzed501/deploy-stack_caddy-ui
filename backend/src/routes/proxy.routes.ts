import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { routeStatements } from '../config/database';
import { ProxyRoute, ProxyRouteInput, ProxyRouteConfig } from '../types';
import { CaddyService } from '../services/caddy.service';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const caddyService = new CaddyService();

// All routes require authentication
router.use(authenticateToken);

/**
 * GET /api/routes
 * Get all proxy routes
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const routes = routeStatements.findAll.all() as ProxyRoute[];
    return res.json({ routes });
  } catch (error) {
    console.error('Failed to fetch routes:', error);
    return res.status(500).json({ error: 'Failed to fetch routes' });
  }
});

/**
 * GET /api/routes/:id
 * Get single proxy route by ID
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const route = routeStatements.findById.get(id) as ProxyRoute | undefined;

    if (!route) {
      return res.status(404).json({ error: 'Route not found' });
    }

    return res.json({ route });
  } catch (error) {
    console.error('Failed to fetch route:', error);
    return res.status(500).json({ error: 'Failed to fetch route' });
  }
});

/**
 * POST /api/routes
 * Create a new proxy route
 */
router.post(
  '/',
  [
    body('domain').trim().notEmpty().withMessage('Domain is required'),
    body('backend_host').trim().notEmpty().withMessage('Backend host is required'),
    body('backend_port').isInt({ min: 1, max: 65535 }).withMessage('Valid port is required'),
    body('config').isObject().withMessage('Config is required'),
    body('config.transport').isIn(['http', 'https']).withMessage('Transport must be http or https'),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const input: ProxyRouteInput = req.body;

    try {
      // Set default config values
      const config: ProxyRouteConfig = {
        transport: input.config.transport,
        tls_insecure_skip_verify: input.config.tls_insecure_skip_verify || false,
        tls_server_name: input.config.tls_server_name,
        tls_cert: input.config.tls_cert,
        tls_key: input.config.tls_key,
        websocket_enabled: input.config.websocket_enabled !== false, // default true
        use_default_proxy_headers: input.config.use_default_proxy_headers !== false, // default true
        headers_up: input.config.headers_up && Object.keys(input.config.headers_up).length > 0 ? input.config.headers_up : undefined,
        headers_down: input.config.headers_down && Object.keys(input.config.headers_down).length > 0 ? input.config.headers_down : undefined,
        health_check: input.config.health_check,
        load_balancing: input.config.load_balancing,
        timeouts: input.config.timeouts,
      };

      // Insert into database
      const result = routeStatements.create.run(
        input.domain,
        input.subdomain || null,
        input.backend_host,
        input.backend_port,
        JSON.stringify(config)
      );

      const newRoute = routeStatements.findById.get(result.lastInsertRowid) as ProxyRoute;

      // Update Caddy config
      const allRoutes = routeStatements.findAll.all() as ProxyRoute[];
      const updated = await caddyService.updateConfig(allRoutes);

      if (!updated) {
        return res.status(500).json({
          error: 'Route saved but failed to update Caddy config. Please check Caddy connection.',
          route: newRoute,
        });
      }

      return res.status(201).json({
        message: 'Route created successfully',
        route: newRoute,
      });
    } catch (error: any) {
      console.error('Failed to create route:', error);

      // Handle unique constraint violation
      if (error.code === 'SQLITE_CONSTRAINT' && error.message.includes('UNIQUE')) {
        return res.status(409).json({ error: 'Route with this domain and subdomain already exists' });
      }

      return res.status(500).json({ error: 'Failed to create route' });
    }
  }
);

/**
 * PUT /api/routes/:id
 * Update an existing proxy route
 */
router.put(
  '/:id',
  [
    body('domain').trim().notEmpty().withMessage('Domain is required'),
    body('backend_host').trim().notEmpty().withMessage('Backend host is required'),
    body('backend_port').isInt({ min: 1, max: 65535 }).withMessage('Valid port is required'),
    body('config').isObject().withMessage('Config is required'),
    body('config.transport').isIn(['http', 'https']).withMessage('Transport must be http or https'),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const input: ProxyRouteInput = req.body;

    try {
      // Check if route exists
      const existingRoute = routeStatements.findById.get(id) as ProxyRoute | undefined;
      if (!existingRoute) {
        return res.status(404).json({ error: 'Route not found' });
      }

      // Set config values
      const config: ProxyRouteConfig = {
        transport: input.config.transport,
        tls_insecure_skip_verify: input.config.tls_insecure_skip_verify || false,
        tls_server_name: input.config.tls_server_name,
        tls_cert: input.config.tls_cert,
        tls_key: input.config.tls_key,
        websocket_enabled: input.config.websocket_enabled !== false,
        use_default_proxy_headers: input.config.use_default_proxy_headers !== false, // default true
        headers_up: input.config.headers_up && Object.keys(input.config.headers_up).length > 0 ? input.config.headers_up : undefined,
        headers_down: input.config.headers_down && Object.keys(input.config.headers_down).length > 0 ? input.config.headers_down : undefined,
        health_check: input.config.health_check,
        load_balancing: input.config.load_balancing,
        timeouts: input.config.timeouts,
      };

      // Update in database
      routeStatements.update.run(
        input.domain,
        input.subdomain || null,
        input.backend_host,
        input.backend_port,
        JSON.stringify(config),
        id
      );

      const updatedRoute = routeStatements.findById.get(id) as ProxyRoute;

      // Update Caddy config
      const allRoutes = routeStatements.findAll.all() as ProxyRoute[];
      const updated = await caddyService.updateConfig(allRoutes);

      if (!updated) {
        return res.status(500).json({
          error: 'Route updated but failed to update Caddy config. Please check Caddy connection.',
          route: updatedRoute,
        });
      }

      return res.json({
        message: 'Route updated successfully',
        route: updatedRoute,
      });
    } catch (error: any) {
      console.error('Failed to update route:', error);

      if (error.code === 'SQLITE_CONSTRAINT' && error.message.includes('UNIQUE')) {
        return res.status(409).json({ error: 'Route with this domain and subdomain already exists' });
      }

      return res.status(500).json({ error: 'Failed to update route' });
    }
  }
);

/**
 * DELETE /api/routes/:id
 * Delete a proxy route
 */
router.delete('/:id', async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    // Check if route exists
    const existingRoute = routeStatements.findById.get(id) as ProxyRoute | undefined;
    if (!existingRoute) {
      return res.status(404).json({ error: 'Route not found' });
    }

    // Delete from database
    routeStatements.delete.run(id);

    // Update Caddy config
    const allRoutes = routeStatements.findAll.all() as ProxyRoute[];
    const updated = await caddyService.updateConfig(allRoutes);

    if (!updated) {
      return res.status(500).json({
        error: 'Route deleted but failed to update Caddy config. Please check Caddy connection.',
      });
    }

    return res.json({ message: 'Route deleted successfully' });
  } catch (error) {
    console.error('Failed to delete route:', error);
    return res.status(500).json({ error: 'Failed to delete route' });
  }
});

/**
 * POST /api/routes/reload
 * Manually reload Caddy configuration
 */
router.post('/reload', async (req: Request, res: Response) => {
  try {
    const allRoutes = routeStatements.findAll.all() as ProxyRoute[];
    const updated = await caddyService.reloadConfig(allRoutes);

    if (!updated) {
      return res.status(500).json({ error: 'Failed to reload Caddy config' });
    }

    return res.json({ message: 'Caddy config reloaded successfully' });
  } catch (error) {
    console.error('Failed to reload config:', error);
    return res.status(500).json({ error: 'Failed to reload config' });
  }
});

export default router;
