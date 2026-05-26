/**
 * API service wrapper around axios.
 *
 *  - Adds Authorization header from a configurable token getter.
 *  - Centralizes the success/failure response shape used by @yourorg/backend-core.
 *  - Configurable onUnauthorized hook (redirect to login, refresh token, etc.).
 *
 * Usage:
 *   import { createApiClient } from '@yourorg/frontend-core';
 *
 *   const api = createApiClient({
 *     baseURL: '/api',
 *     getToken: () => localStorage.getItem('token'),
 *     onUnauthorized: () => { window.location.href = '/login'; },
 *   });
 *
 *   const users = await api.get('/users');         // returns response.data.data
 *   const created = await api.post('/users', body);
 */

import axios from 'axios';

/**
 * @param {Object} config
 * @param {string} config.baseURL
 * @param {Function} [config.getToken]            - returns token string or null
 * @param {Function} [config.onUnauthorized]      - called on 401
 * @param {number} [config.timeout=30000]
 * @param {Object} [config.headers]               - default headers
 * @param {Function} [config.transformResponse]   - custom success-data extractor
 *
 * @returns Object with get/post/put/patch/delete + raw axios instance
 */
export function createApiClient(config = {}) {
  const {
    baseURL = '/api',
    getToken,
    onUnauthorized,
    timeout = 30000,
    headers = {},
    transformResponse,
  } = config;

  const instance = axios.create({
    baseURL,
    timeout,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

  // Attach token
  instance.interceptors.request.use((cfg) => {
    if (typeof getToken === 'function') {
      const token = getToken();
      if (token) cfg.headers.Authorization = `Bearer ${token}`;
    }
    return cfg;
  });

  // Handle 401 + normalize errors
  instance.interceptors.response.use(
    (resp) => resp,
    (err) => {
      if (err.response?.status === 401 && typeof onUnauthorized === 'function') {
        onUnauthorized(err);
      }
      // Normalize an ApiError so callers see consistent fields
      const apiError = new Error(
        err.response?.data?.error?.message || err.message || 'Request failed'
      );
      apiError.name = 'ApiError';
      apiError.status = err.response?.status;
      apiError.code = err.response?.data?.error?.code;
      apiError.details = err.response?.data?.error?.details;
      apiError.originalError = err;
      return Promise.reject(apiError);
    }
  );

  // Default extractor: backend-core returns { success: true, data: ... }
  const extract = transformResponse || ((resp) => {
    const body = resp.data;
    if (body && typeof body === 'object' && 'success' in body) {
      return body.data;
    }
    return body;
  });

  const wrap = (method) => async (url, ...rest) => {
    const resp = await instance[method](url, ...rest);
    return extract(resp);
  };

  return {
    raw: instance,
    get:    wrap('get'),
    delete: wrap('delete'),
    post:   wrap('post'),
    put:    wrap('put'),
    patch:  wrap('patch'),

    /**
     * Returns the full response envelope (incl. meta/pagination), not just `.data`.
     * Useful when you need pagination metadata.
     */
    async getEnvelope(url, options) {
      const resp = await instance.get(url, options);
      return resp.data;
    },
  };
}

export default createApiClient;
