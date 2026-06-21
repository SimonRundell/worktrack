/**
 * Shared axios instance for talking to the PHP REST API.
 *
 * The base URL is set at start-up from /.config.json. A request interceptor
 * attaches the Bearer token; a response interceptor clears the session on 401.
 */

import axios from 'axios';

/** localStorage key holding the current session token. */
export const TOKEN_KEY = 'wt_token';

/** Shared axios instance. Base URL is filled in by configureApi(). */
const api = axios.create();

/**
 * Sets the API base URL (called once after configuration is loaded).
 *
 * @param {string} baseUrl Absolute URL of the API root, e.g. http://localhost/worktrack/api
 * @returns {void}
 */
export function configureApi(baseUrl) {
  api.defaults.baseURL = baseUrl;
}

// Attach the Bearer token to every request if one is stored.
api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    cfg.headers.Authorization = `Bearer ${token}`;
  }
  return cfg;
});

// On an expired/invalid session, drop the token so the app returns to login.
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  },
);

export default api;
