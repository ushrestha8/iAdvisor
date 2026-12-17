// In production the Flask server serves this app and the API from one address,
// so a relative '/api' just works. In development Vite proxies '/api' to Flask
// (see vite.config.js). Set VITE_API_BASE_URL only if the API lives elsewhere.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
