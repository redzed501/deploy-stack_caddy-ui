import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { routesAPI } from '../services/api';
import { Layout } from '../components/Layout';
import { ProxyRoute, ProxyRouteConfig } from '../types';

export function DashboardPage() {
  const queryClient = useQueryClient();

  // Fetch routes
  const { data: routes, isLoading, error } = useQuery({
    queryKey: ['routes'],
    queryFn: routesAPI.getAll,
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: routesAPI.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
    },
  });

  const handleDelete = (id: number) => {
    if (confirm('Are you sure you want to delete this route?')) {
      deleteMutation.mutate(id);
    }
  };

  const getFullHost = (route: ProxyRoute) => {
    return route.subdomain ? `${route.subdomain}.${route.domain}` : route.domain;
  };

  const getTransport = (route: ProxyRoute): string => {
    try {
      const config: ProxyRouteConfig = JSON.parse(route.config_json);
      return config.transport.toUpperCase();
    } catch {
      return 'HTTP';
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-gray-900">Proxy Routes</h1>
          <Link
            to="/routes/new"
            className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            Add New Route
          </Link>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="text-center py-12">
            <div className="text-lg text-gray-600">Loading routes...</div>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-md p-4">
            <p className="text-sm text-red-800">
              Failed to load routes. Please check if the backend is running.
            </p>
          </div>
        )}

        {/* Routes List */}
        {routes && routes.length === 0 && (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <p className="text-gray-500">No routes configured yet.</p>
            <Link
              to="/routes/new"
              className="mt-4 inline-block text-indigo-600 hover:text-indigo-700"
            >
              Create your first route
            </Link>
          </div>
        )}

        {routes && routes.length > 0 && (
          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            <ul className="divide-y divide-gray-200">
              {routes.map((route) => (
                <li key={route.id}>
                  <div className="px-4 py-4 sm:px-6 hover:bg-gray-50">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center">
                          <a
                            href={`https://${getFullHost(route)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-lg font-medium text-indigo-600 truncate hover:text-indigo-800 hover:underline"
                          >
                            {getFullHost(route)}
                          </a>
                          <span className="ml-2 px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                            {getTransport(route)}
                          </span>
                        </div>
                        <div className="mt-2 sm:flex sm:justify-between">
                          <div className="sm:flex">
                            <p className="flex items-center text-sm text-gray-500">
                              Backend: {route.backend_host}:{route.backend_port}
                            </p>
                          </div>
                          <div className="mt-2 flex items-center text-sm text-gray-500 sm:mt-0">
                            <p>
                              Updated: {new Date(route.updated_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="ml-4 flex space-x-2">
                        <Link
                          to={`/routes/${route.id}/edit`}
                          className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
                        >
                          Edit
                        </Link>
                        <button
                          onClick={() => handleDelete(route.id)}
                          disabled={deleteMutation.isPending}
                          className="px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700 disabled:bg-gray-400"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Layout>
  );
}
