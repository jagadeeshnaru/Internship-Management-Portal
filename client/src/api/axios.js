import axios from "axios";

const trimTrailingSlash = (value) => value.replace(/\/+$/, "");

export const API_BASE_URL = trimTrailingSlash(import.meta.env.VITE_API_URL || "/api");

export const getAssetUrl = (path) => {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;

  const assetBaseUrl = trimTrailingSlash(
    import.meta.env.VITE_ASSET_URL || API_BASE_URL.replace(/\/api$/, "")
  );
  const assetPath = path.startsWith("/") ? path : `/${path}`;

  return `${assetBaseUrl}${assetPath}`;
};

const api = axios.create({
  baseURL: API_BASE_URL
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("mindmerge_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;
