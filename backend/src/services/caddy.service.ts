import axios, { AxiosInstance } from 'axios';
import { CaddyConfig, CaddyRoute, CaddyHandler, ProxyRoute, ProxyRouteConfig } from '../types';

const CADDY_ADMIN_URL = process.env.CADDY_ADMIN_URL || 'http://localhost:2019';

export class CaddyService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: CADDY_ADMIN_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 10000,
    });
  }

  /**
   * Get current Caddy configuration
   */
  async getConfig(): Promise<CaddyConfig | null> {
    try {
      const response = await this.client.get('/config/');
      return response.data;
    } catch (error) {
      console.error('Failed to get Caddy config:', error);
      return null;
    }
  }

  /**
   * Generate full hostname from domain and subdomain
   */
  private getFullHost(domain: string, subdomain?: string): string {
    return subdomain ? `${subdomain}.${domain}` : domain;
  }

  /**
   * Build Caddy handler from proxy route config
   */
  private buildHandler(route: ProxyRoute, config: ProxyRouteConfig): CaddyHandler {
    const handler: CaddyHandler = {
      handler: 'reverse_proxy',
      upstreams: [
        {
          dial: `${route.backend_host}:${route.backend_port}`,
        },
      ],
    };

    // Configure transport (HTTP vs HTTPS)
    if (config.transport === 'https') {
      handler.transport = {
        protocol: 'https',
        tls: {},
      };

      if (config.tls_insecure_skip_verify) {
        handler.transport.tls!.insecure_skip_verify = true;
      }

      if (config.tls_server_name) {
        handler.transport.tls!.server_name = config.tls_server_name;
      }
    }

    // Configure headers
    const useDefaultHeaders = config.use_default_proxy_headers !== false; // default true
    const hasCustomHeaders = (config.headers_up && Object.keys(config.headers_up).length > 0) ||
                             (config.headers_down && Object.keys(config.headers_down).length > 0);

    if (useDefaultHeaders || hasCustomHeaders) {
      handler.headers = {};

      // Build request headers
      let requestHeaders: Record<string, string> = {};

      // Add default proxy headers if enabled
      if (useDefaultHeaders) {
        requestHeaders = {
          'X-Real-IP': '{http.request.remote.host}',
          'X-Forwarded-For': '{http.request.remote.host}',
          'X-Forwarded-Proto': '{http.request.scheme}',
          'X-Forwarded-Host': '{http.request.host}',
        };
      }

      // Merge with custom headers (custom headers override defaults)
      if (config.headers_up && Object.keys(config.headers_up).length > 0) {
        requestHeaders = { ...requestHeaders, ...config.headers_up };
      }

      // Set request headers if any
      if (Object.keys(requestHeaders).length > 0) {
        handler.headers.request = {
          set: Object.entries(requestHeaders).reduce((acc, [key, value]) => {
            acc[key] = [value];
            return acc;
          }, {} as Record<string, string[]>),
        };
      }

      // Set response headers if any
      if (config.headers_down && Object.keys(config.headers_down).length > 0) {
        handler.headers.response = {
          set: Object.entries(config.headers_down).reduce((acc, [key, value]) => {
            acc[key] = [value];
            return acc;
          }, {} as Record<string, string[]>),
        };
      }
    }

    // Configure health checks
    if (config.health_check?.enabled) {
      handler.health_checks = {
        active: {
          uri: config.health_check.path || '/health',
          interval: config.health_check.interval || '30s',
          timeout: config.health_check.timeout || '5s',
        },
      };
    }

    // Configure load balancing
    if (config.load_balancing?.policy) {
      handler.load_balancing = {
        selection_policy: {
          policy: config.load_balancing.policy,
        },
      };
    }

    return handler;
  }

  /**
   * Build Caddy route from proxy route
   */
  private buildRoute(route: ProxyRoute): CaddyRoute {
    const config: ProxyRouteConfig = JSON.parse(route.config_json);
    const fullHost = this.getFullHost(route.domain, route.subdomain);

    return {
      match: [
        {
          host: [fullHost],
        },
      ],
      handle: [this.buildHandler(route, config)],
    };
  }

  /**
   * Collect unique TLS certificates from routes
   */
  private collectTLSCertificates(routes: ProxyRoute[]): Array<{ certificate: string; key: string }> {
    const certificates = new Map<string, { certificate: string; key: string }>();

    routes.forEach((route) => {
      const config: ProxyRouteConfig = JSON.parse(route.config_json);

      // Only add if both cert and key are specified
      if (config.tls_cert && config.tls_key) {
        const key = `${config.tls_cert}:${config.tls_key}`;
        if (!certificates.has(key)) {
          certificates.set(key, {
            certificate: config.tls_cert,
            key: config.tls_key,
          });
        }
      }
    });

    return Array.from(certificates.values());
  }

  /**
   * Update Caddy configuration with all proxy routes
   */
  async updateConfig(routes: ProxyRoute[]): Promise<boolean> {
    try {
      // Build routes
      const caddyRoutes = routes.map((route) => this.buildRoute(route));

      // Collect TLS certificates
      const tlsCertificates = this.collectTLSCertificates(routes);

      // Build complete config
      const config: CaddyConfig = {
        admin: {
          listen: '0.0.0.0:2019',
        },
        apps: {
          http: {
            servers: {
              srv0: {
                listen: [':443', ':80'],
                routes: caddyRoutes,
              },
            },
          },
        },
      };

      // Add TLS certificates if any are configured
      if (tlsCertificates.length > 0) {
        config.apps.tls = {
          certificates: {
            load_files: tlsCertificates,
          },
        };
      }

      // Update Caddy config
      await this.client.post('/load', config);
      console.log('Caddy config updated successfully');
      return true;
    } catch (error) {
      console.error('Failed to update Caddy config:', error);
      return false;
    }
  }

  /**
   * Test connection to Caddy Admin API
   */
  async testConnection(): Promise<boolean> {
    try {
      const response = await this.client.get('/config/');
      return response.status === 200;
    } catch (error) {
      console.error('Caddy connection test failed:', error);
      return false;
    }
  }

  /**
   * Reload Caddy with current routes
   */
  async reloadConfig(routes: ProxyRoute[]): Promise<boolean> {
    return this.updateConfig(routes);
  }
}
