import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { routesAPI, certificatesAPI } from '../services/api';
import { Layout } from '../components/Layout';
import { ProxyRoute, ProxyRouteInput, ProxyRouteConfig } from '../types';

interface FormData {
  domain: string;
  subdomain: string;
  backend_host: string;
  backend_port: number;
  transport: 'http' | 'https';
  tls_insecure_skip_verify: boolean;
  tls_server_name: string;
  websocket_enabled: boolean;
  // Frontend TLS certificate
  use_custom_cert: boolean;
  certificate_basename: string;
  // Advanced options
  use_default_proxy_headers: boolean;
  enable_headers: boolean;
  headers_up: string;
  headers_down: string;
  enable_health_check: boolean;
  health_check_path: string;
  health_check_interval: string;
  health_check_timeout: string;
  enable_load_balancing: boolean;
  load_balancing_policy: 'random' | 'round_robin' | 'least_conn';
}

export function RouteEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isEditMode = !!id;

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [error, setError] = useState<string>('');
  const [showNewDomainModal, setShowNewDomainModal] = useState(false);
  const [newDomainInput, setNewDomainInput] = useState('');
  const [isCustomDomain, setIsCustomDomain] = useState(false);

  const { register, handleSubmit, formState: { errors }, setValue, watch } = useForm<FormData>({
    defaultValues: {
      transport: 'http',
      tls_insecure_skip_verify: false,
      websocket_enabled: true,
      use_custom_cert: false,
      certificate_basename: '',
      use_default_proxy_headers: true,
      enable_headers: false,
      enable_health_check: false,
      enable_load_balancing: false,
      load_balancing_policy: 'round_robin',
      health_check_interval: '30s',
      health_check_timeout: '5s',
      health_check_path: '/health',
    },
  });

  const transport = watch('transport');
  const useCustomCert = watch('use_custom_cert');
  const enableHeaders = watch('enable_headers');
  const enableHealthCheck = watch('enable_health_check');
  const enableLoadBalancing = watch('enable_load_balancing');

  // Fetch all routes to get existing domains
  const { data: allRoutesData } = useQuery<ProxyRoute[]>({
    queryKey: ['routes'],
    queryFn: routesAPI.getAll,
  });

  // Extract unique full domains (domain + subdomain)
  const existingFullDomains = Array.from(
    new Set((allRoutesData || []).map((route) => {
      return route.subdomain ? `${route.subdomain}.${route.domain}` : route.domain;
    }))
  ).sort() as string[];

  // Fetch certificate pairs
  const { data: certificatePairs = [] } = useQuery({
    queryKey: ['certificates', 'pairs'],
    queryFn: certificatesAPI.getPairs,
  });

  // Fetch existing route if in edit mode
  const { data: existingRoute } = useQuery({
    queryKey: ['route', id],
    queryFn: () => routesAPI.getById(Number(id)),
    enabled: isEditMode,
  });

  // Auto-select certificate when domain changes
  const selectedDomain = watch('domain');
  const selectedSubdomain = watch('subdomain');

  useEffect(() => {
    if (selectedDomain && !isEditMode) {
      const fullDomain = selectedSubdomain ? `${selectedSubdomain}.${selectedDomain}` : selectedDomain;

      // Check if a certificate exists for this domain
      const matchingCert = certificatePairs.find((pair) =>
        pair.basename === fullDomain || pair.basename === selectedDomain
      );

      if (matchingCert && matchingCert.cert && matchingCert.key) {
        setValue('use_custom_cert', true);
        setValue('certificate_basename', matchingCert.basename);
      }
    }
  }, [selectedDomain, selectedSubdomain, certificatePairs, setValue, isEditMode]);

  // Populate form with existing data
  useEffect(() => {
    if (existingRoute) {
      const config: ProxyRouteConfig = JSON.parse(existingRoute.config_json);

      const fullDomain = existingRoute.subdomain
        ? `${existingRoute.subdomain}.${existingRoute.domain}`
        : existingRoute.domain;

      setValue('domain', existingRoute.domain);
      setValue('subdomain', existingRoute.subdomain || '');

      // Check if full domain exists in the dropdown
      if (!existingFullDomains.includes(fullDomain)) {
        setIsCustomDomain(true);
      }
      setValue('backend_host', existingRoute.backend_host);
      setValue('backend_port', existingRoute.backend_port);
      setValue('transport', config.transport);
      setValue('tls_insecure_skip_verify', config.tls_insecure_skip_verify || false);
      setValue('tls_server_name', config.tls_server_name || '');
      setValue('websocket_enabled', config.websocket_enabled);
      setValue('use_default_proxy_headers', config.use_default_proxy_headers !== false); // default true

      // Frontend TLS certificate
      if (config.tls_cert && config.tls_key) {
        setValue('use_custom_cert', true);
        // Extract basename from certificate path (e.g., /etc/caddy/certs/example.crt -> example)
        const certPath = config.tls_cert;
        const basename = certPath.split('/').pop()?.replace(/\.(crt|pem|cer)$/, '') || '';
        setValue('certificate_basename', basename);
      }

      // Advanced options
      if (config.headers_up && Object.keys(config.headers_up).length > 0) {
        setValue('enable_headers', true);
        setValue('headers_up', JSON.stringify(config.headers_up, null, 2));
      }
      if (config.headers_down && Object.keys(config.headers_down).length > 0) {
        setValue('enable_headers', true);
        setValue('headers_down', JSON.stringify(config.headers_down, null, 2));
      }

      if (config.health_check?.enabled) {
        setValue('enable_health_check', true);
        setValue('health_check_path', config.health_check.path || '/health');
        setValue('health_check_interval', config.health_check.interval || '30s');
        setValue('health_check_timeout', config.health_check.timeout || '5s');
        setShowAdvanced(true);
      }

      if (config.load_balancing?.policy) {
        setValue('enable_load_balancing', true);
        setValue('load_balancing_policy', config.load_balancing.policy);
        setShowAdvanced(true);
      }
    }
  }, [existingRoute, setValue, existingFullDomains]);

  // Handle existing domain selection
  const handleSelectExistingDomain = (fullDomain: string) => {
    const parts = fullDomain.split('.');
    if (parts.length > 2) {
      // Has subdomain: subdomain.domain.tld
      const subdomain = parts[0];
      const domain = parts.slice(1).join('.');
      setValue('domain', domain);
      setValue('subdomain', subdomain);
    } else {
      // No subdomain: domain.tld
      setValue('domain', fullDomain);
      setValue('subdomain', '');
    }
  };

  // Handle new domain submission
  const handleAddNewDomain = () => {
    if (newDomainInput.trim()) {
      const input = newDomainInput.trim();
      const parts = input.split('.');

      if (parts.length > 2) {
        // Has subdomain
        const subdomain = parts[0];
        const domain = parts.slice(1).join('.');
        setValue('domain', domain);
        setValue('subdomain', subdomain);
      } else {
        // No subdomain
        setValue('domain', input);
        setValue('subdomain', '');
      }

      setIsCustomDomain(true);
      setShowNewDomainModal(false);
      setNewDomainInput('');
    }
  };

  // Create/Update mutation
  const saveMutation = useMutation({
    mutationFn: (data: ProxyRouteInput) => {
      if (isEditMode) {
        return routesAPI.update(Number(id), data);
      } else {
        return routesAPI.create(data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      navigate('/');
    },
    onError: (err: any) => {
      setError(err.response?.data?.error || 'Failed to save route');
    },
  });

  const onSubmit = (data: FormData) => {
    setError('');

    // Parse headers if enabled
    let headers_up = {};
    let headers_down = {};

    if (data.enable_headers) {
      try {
        if (data.headers_up) {
          headers_up = JSON.parse(data.headers_up);
        }
        if (data.headers_down) {
          headers_down = JSON.parse(data.headers_down);
        }
      } catch (err) {
        setError('Invalid JSON format for headers');
        return;
      }
    }

    // Find selected certificate pair
    let tls_cert: string | undefined;
    let tls_key: string | undefined;

    if (data.use_custom_cert && data.certificate_basename) {
      const selectedPair = certificatePairs.find((pair) => pair.basename === data.certificate_basename);
      if (selectedPair && selectedPair.cert && selectedPair.key) {
        tls_cert = selectedPair.cert;
        tls_key = selectedPair.key;
      }
    }

    // Build config
    const config: ProxyRouteConfig = {
      transport: data.transport,
      tls_insecure_skip_verify: data.tls_insecure_skip_verify,
      tls_server_name: data.tls_server_name || undefined,
      tls_cert,
      tls_key,
      websocket_enabled: data.websocket_enabled,
      use_default_proxy_headers: data.use_default_proxy_headers,
      headers_up: data.enable_headers ? headers_up : undefined,
      headers_down: data.enable_headers ? headers_down : undefined,
      health_check: data.enable_health_check
        ? {
            enabled: true,
            path: data.health_check_path,
            interval: data.health_check_interval,
            timeout: data.health_check_timeout,
          }
        : undefined,
      load_balancing: data.enable_load_balancing
        ? {
            policy: data.load_balancing_policy,
          }
        : undefined,
    };

    const input: ProxyRouteInput = {
      domain: data.domain,
      subdomain: data.subdomain || undefined,
      backend_host: data.backend_host,
      backend_port: Number(data.backend_port),
      config,
    };

    saveMutation.mutate(input);
  };

  return (
    <Layout>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">
            {isEditMode ? 'Edit Route' : 'Create New Route'}
          </h1>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="bg-white shadow rounded-lg p-6 space-y-6">
          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-4">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          {/* Basic Configuration */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-gray-900">Basic Configuration</h2>

            {/* Domain */}
            <div>
              <label htmlFor="domain" className="block text-sm font-medium text-gray-700">
                Domain *
              </label>
              <div className="mt-1 flex gap-2">
                {isCustomDomain ? (
                  <input
                    id="domain"
                    type="text"
                    {...register('domain', { required: 'Domain is required' })}
                    className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                    placeholder="example.com"
                  />
                ) : (
                  <select
                    id="domain"
                    onChange={(e) => {
                      const fullDomain = e.target.value;
                      if (fullDomain) {
                        handleSelectExistingDomain(fullDomain);
                      }
                    }}
                    value={selectedSubdomain ? `${selectedSubdomain}.${selectedDomain}` : selectedDomain}
                    className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  >
                    <option value="">-- Select a domain --</option>
                    {existingFullDomains.map((fullDomain: string) => (
                      <option key={fullDomain} value={fullDomain}>
                        {fullDomain}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setShowNewDomainModal(true)}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 whitespace-nowrap"
                  title="Add new domain"
                >
                  + New
                </button>
              </div>
              {errors.domain && (
                <p className="mt-1 text-sm text-red-600">{errors.domain.message}</p>
              )}
              {isCustomDomain && existingFullDomains.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setIsCustomDomain(false);
                    setValue('domain', '');
                    setValue('subdomain', '');
                  }}
                  className="mt-2 text-sm text-indigo-600 hover:text-indigo-700"
                >
                  ← Back to existing domains
                </button>
              )}
            </div>

            {/* Subdomain - only show when using custom domain input */}
            {isCustomDomain && (
              <div>
                <label htmlFor="subdomain" className="block text-sm font-medium text-gray-700">
                  Subdomain (optional)
                </label>
                <input
                  id="subdomain"
                  type="text"
                  {...register('subdomain')}
                  className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="api"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Leave empty for root domain or specify subdomain (e.g., "api" for api.example.com)
                </p>
              </div>
            )}

            {/* Backend Host */}
            <div>
              <label htmlFor="backend_host" className="block text-sm font-medium text-gray-700">
                Backend Host *
              </label>
              <input
                id="backend_host"
                type="text"
                {...register('backend_host', { required: 'Backend host is required' })}
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="192.168.1.100 or backend.local"
              />
              {errors.backend_host && (
                <p className="mt-1 text-sm text-red-600">{errors.backend_host.message}</p>
              )}
            </div>

            {/* Backend Port */}
            <div>
              <label htmlFor="backend_port" className="block text-sm font-medium text-gray-700">
                Backend Port *
              </label>
              <input
                id="backend_port"
                type="number"
                {...register('backend_port', {
                  required: 'Backend port is required',
                  min: { value: 1, message: 'Port must be between 1 and 65535' },
                  max: { value: 65535, message: 'Port must be between 1 and 65535' },
                })}
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="8080"
              />
              {errors.backend_port && (
                <p className="mt-1 text-sm text-red-600">{errors.backend_port.message}</p>
              )}
            </div>
          </div>

          {/* Transport Configuration */}
          <div className="space-y-4 border-t pt-6">
            <h2 className="text-xl font-semibold text-gray-900">Transport Configuration</h2>

            {/* Transport Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Backend Protocol *
              </label>
              <div className="space-y-2">
                <label className="inline-flex items-center mr-6">
                  <input
                    type="radio"
                    value="http"
                    {...register('transport')}
                    className="form-radio h-4 w-4 text-indigo-600"
                  />
                  <span className="ml-2">HTTP (Port 80)</span>
                </label>
                <label className="inline-flex items-center">
                  <input
                    type="radio"
                    value="https"
                    {...register('transport')}
                    className="form-radio h-4 w-4 text-indigo-600"
                  />
                  <span className="ml-2">HTTPS (Port 443)</span>
                </label>
              </div>
            </div>

            {/* TLS Options (only for HTTPS) */}
            {transport === 'https' && (
              <div className="bg-gray-50 p-4 rounded-md space-y-3">
                <h3 className="text-sm font-medium text-gray-900">TLS Options</h3>

                <label className="flex items-center">
                  <input
                    type="checkbox"
                    {...register('tls_insecure_skip_verify')}
                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700">
                    Skip TLS certificate verification (insecure)
                  </span>
                </label>

                <div>
                  <label htmlFor="tls_server_name" className="block text-sm font-medium text-gray-700">
                    TLS Server Name (optional)
                  </label>
                  <input
                    id="tls_server_name"
                    type="text"
                    {...register('tls_server_name')}
                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                    placeholder="backend.example.com"
                  />
                </div>
              </div>
            )}

            {/* WebSocket */}
            <label className="flex items-center">
              <input
                type="checkbox"
                {...register('websocket_enabled')}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
              />
              <span className="ml-2 text-sm text-gray-700">
                Enable WebSocket support (recommended)
              </span>
            </label>
          </div>

          {/* Frontend TLS Certificate */}
          <div className="space-y-4 border-t pt-6">
            <h2 className="text-xl font-semibold text-gray-900">Frontend TLS Certificate</h2>
            <p className="text-sm text-gray-600">
              Configure custom SSL/TLS certificates for this domain. If not specified, Caddy will use automatic HTTPS.
            </p>

            <label className="flex items-center">
              <input
                type="checkbox"
                {...register('use_custom_cert')}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
              />
              <span className="ml-2 text-sm text-gray-700">
                Use custom certificate
              </span>
            </label>

            {useCustomCert && (
              <div className="bg-gray-50 p-4 rounded-md space-y-3">
                <div>
                  <label htmlFor="certificate_basename" className="block text-sm font-medium text-gray-700">
                    Select Certificate
                  </label>
                  <select
                    id="certificate_basename"
                    {...register('certificate_basename')}
                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  >
                    <option value="">-- Select a certificate --</option>
                    {certificatePairs
                      .filter((pair) => pair.cert && pair.key)
                      .map((pair) => (
                        <option key={pair.basename} value={pair.basename}>
                          {pair.basename}
                        </option>
                      ))}
                  </select>
                  <p className="mt-1 text-xs text-gray-500">
                    Certificates are loaded from {'{CADDY_CERTS_PATH}'} directory.
                    {certificatePairs.length === 0 && ' No certificate pairs found.'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Advanced Options */}
          <div className="border-t pt-6">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-indigo-600 hover:text-indigo-700 text-sm font-medium"
            >
              {showAdvanced ? '− Hide' : '+ Show'} Advanced Options
            </button>

            {showAdvanced && (
              <div className="mt-4 space-y-6">
                {/* Headers */}
                <div className="bg-gray-50 p-4 rounded-md space-y-3">
                  {/* Default Proxy Headers Toggle */}
                  <label className="flex items-start">
                    <input
                      type="checkbox"
                      {...register('use_default_proxy_headers')}
                      className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded mt-0.5"
                    />
                    <div className="ml-2">
                      <span className="text-sm font-medium text-gray-900">
                        Use default proxy headers (recommended)
                      </span>
                      <p className="text-xs text-gray-500 mt-1">
                        Automatically sets X-Real-IP, X-Forwarded-For, X-Forwarded-Proto, and X-Forwarded-Host
                      </p>
                    </div>
                  </label>

                  {/* Custom Headers Toggle */}
                  <label className="flex items-center border-t pt-3">
                    <input
                      type="checkbox"
                      {...register('enable_headers')}
                      className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                    />
                    <span className="ml-2 text-sm font-medium text-gray-900">
                      Custom Headers
                    </span>
                  </label>

                  {enableHeaders && (
                    <div className="space-y-3">
                      <div>
                        <label htmlFor="headers_up" className="block text-sm font-medium text-gray-700">
                          Request Headers (JSON)
                        </label>
                        <textarea
                          id="headers_up"
                          {...register('headers_up')}
                          rows={3}
                          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm font-mono"
                          placeholder='{"X-Custom-Header": "value"}'
                        />
                      </div>
                      <div>
                        <label htmlFor="headers_down" className="block text-sm font-medium text-gray-700">
                          Response Headers (JSON)
                        </label>
                        <textarea
                          id="headers_down"
                          {...register('headers_down')}
                          rows={3}
                          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm font-mono"
                          placeholder='{"X-Custom-Header": "value"}'
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Health Checks */}
                <div className="bg-gray-50 p-4 rounded-md space-y-3">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      {...register('enable_health_check')}
                      className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                    />
                    <span className="ml-2 text-sm font-medium text-gray-900">
                      Health Checks
                    </span>
                  </label>

                  {enableHealthCheck && (
                    <div className="grid grid-cols-1 gap-3">
                      <div>
                        <label htmlFor="health_check_path" className="block text-sm font-medium text-gray-700">
                          Health Check Path
                        </label>
                        <input
                          id="health_check_path"
                          type="text"
                          {...register('health_check_path')}
                          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="health_check_interval" className="block text-sm font-medium text-gray-700">
                            Interval
                          </label>
                          <input
                            id="health_check_interval"
                            type="text"
                            {...register('health_check_interval')}
                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                          />
                        </div>
                        <div>
                          <label htmlFor="health_check_timeout" className="block text-sm font-medium text-gray-700">
                            Timeout
                          </label>
                          <input
                            id="health_check_timeout"
                            type="text"
                            {...register('health_check_timeout')}
                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Load Balancing */}
                <div className="bg-gray-50 p-4 rounded-md space-y-3">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      {...register('enable_load_balancing')}
                      className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                    />
                    <span className="ml-2 text-sm font-medium text-gray-900">
                      Load Balancing
                    </span>
                  </label>

                  {enableLoadBalancing && (
                    <div>
                      <label htmlFor="load_balancing_policy" className="block text-sm font-medium text-gray-700">
                        Policy
                      </label>
                      <select
                        id="load_balancing_policy"
                        {...register('load_balancing_policy')}
                        className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      >
                        <option value="round_robin">Round Robin</option>
                        <option value="random">Random</option>
                        <option value="least_conn">Least Connections</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Form Actions */}
          <div className="flex justify-end space-x-3 pt-6 border-t">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-gray-400"
            >
              {saveMutation.isPending ? 'Saving...' : isEditMode ? 'Update Route' : 'Create Route'}
            </button>
          </div>
        </form>

        {/* New Domain Modal */}
        {showNewDomainModal && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Add New Domain</h3>
              <div className="space-y-4">
                <div>
                  <label htmlFor="new-domain-input" className="block text-sm font-medium text-gray-700">
                    Domain Name
                  </label>
                  <input
                    id="new-domain-input"
                    type="text"
                    value={newDomainInput}
                    onChange={(e) => setNewDomainInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddNewDomain();
                      }
                    }}
                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                    placeholder="example.com"
                    autoFocus
                  />
                </div>
                <div className="flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewDomainModal(false);
                      setNewDomainInput('');
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddNewDomain}
                    className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                  >
                    Add Domain
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
