// User types
export interface User {
  id: number;
  username: string;
  password_hash: string;
  created_at: string;
}

export interface UserWithoutPassword {
  id: number;
  username: string;
  created_at: string;
}

// Proxy Route types
export interface ProxyRoute {
  id: number;
  domain: string;
  subdomain?: string;
  backend_host: string;
  backend_port: number;
  config_json: string;
  created_at: string;
  updated_at: string;
}

export interface ProxyRouteConfig {
  // Transport options
  transport: 'http' | 'https';
  tls_insecure_skip_verify?: boolean;
  tls_server_name?: string;

  // TLS Certificate (for frontend TLS termination)
  tls_cert?: string; // Path to certificate file (e.g., "example.com.crt")
  tls_key?: string;  // Path to key file (e.g., "example.com.key")

  // WebSocket support (always enabled by default)
  websocket_enabled: boolean;

  // Default proxy headers (X-Real-IP, X-Forwarded-For, etc.)
  use_default_proxy_headers?: boolean; // default true

  // Headers
  headers_up?: Record<string, string>;
  headers_down?: Record<string, string>;

  // Health checks
  health_check?: {
    enabled: boolean;
    path?: string;
    interval?: string;
    timeout?: string;
  };

  // Load balancing
  load_balancing?: {
    policy?: 'random' | 'round_robin' | 'least_conn';
  };

  // Timeouts
  timeouts?: {
    dial?: string;
    read?: string;
    write?: string;
  };
}

export interface ProxyRouteInput {
  domain: string;
  subdomain?: string;
  backend_host: string;
  backend_port: number;
  config: ProxyRouteConfig;
}

// JWT Payload
export interface JWTPayload {
  userId: number;
  username: string;
}

// Certificate types
export interface CertificateFile {
  name: string;
  type: 'cert' | 'key' | 'other';
  path: string;
}

// Caddy JSON Config types
export interface CaddyConfig {
  admin?: {
    listen: string;
  };
  apps: {
    http: {
      servers: {
        [key: string]: {
          listen: string[];
          routes: CaddyRoute[];
        };
      };
    };
    tls?: {
      certificates?: {
        load_files?: Array<{
          certificate: string;
          key: string;
        }>;
      };
    };
  };
}

export interface CaddyRoute {
  match?: Array<{
    host?: string[];
  }>;
  handle: CaddyHandler[];
}

export interface CaddyHandler {
  handler: string;
  upstreams?: Array<{
    dial: string;
  }>;
  transport?: {
    protocol: string;
    tls?: {
      insecure_skip_verify?: boolean;
      server_name?: string;
    };
  };
  headers?: {
    request?: {
      add?: Record<string, string[]>;
      set?: Record<string, string[]>;
      delete?: string[];
    };
    response?: {
      add?: Record<string, string[]>;
      set?: Record<string, string[]>;
      delete?: string[];
    };
  };
  health_checks?: {
    active?: {
      uri?: string;
      interval?: string;
      timeout?: string;
    };
  };
  load_balancing?: {
    selection_policy?: {
      policy?: string;
    };
  };
}
