export interface User {
  id: number;
  username: string;
  created_at: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  message: string;
  token: string;
  user: User;
}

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
  transport: 'http' | 'https';
  tls_insecure_skip_verify?: boolean;
  tls_server_name?: string;
  tls_cert?: string;
  tls_key?: string;
  websocket_enabled: boolean;
  use_default_proxy_headers?: boolean;
  headers_up?: Record<string, string>;
  headers_down?: Record<string, string>;
  health_check?: {
    enabled: boolean;
    path?: string;
    interval?: string;
    timeout?: string;
  };
  load_balancing?: {
    policy?: 'random' | 'round_robin' | 'least_conn';
  };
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

export interface ProxyRouteWithConfig extends ProxyRoute {
  parsedConfig: ProxyRouteConfig;
}

export interface CertificateFile {
  name: string;
  type: 'cert' | 'key' | 'other';
  path: string;
}

export interface CertificatePair {
  basename: string;
  cert: string | null;
  key: string | null;
}
