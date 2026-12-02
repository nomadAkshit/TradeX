import axios from "axios";

const resolveBaseUrl = () => {
    const envUrl = import.meta.env.VITE_API_URL?.trim();
    if (envUrl) {
        const clean = envUrl.replace(/\/+$/, "");
        return clean.endsWith("/api") ? clean : `${clean}/api`;
    }
    return import.meta.env.PROD ? "/api" : "http://localhost:3000/api";
};

// Central Axios instance for all TradeX API requests
const api = axios.create({
    baseURL: resolveBaseUrl(),

    // Allows the browser to send and receive cookies
    withCredentials: true,

    headers: {
        "Content-Type": "application/json"
    }
});

// Sync frontend auth state whenever a protected API returns 401 (expired/missing cookie)
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const url = error.config?.url || "";
        const isAuthEndpoint =
            url.includes("/auth/login") ||
            url.includes("/auth/register") ||
            url.includes("/auth/verify-email") ||
            url.includes("/auth/resend-verification") ||
            url.includes("/auth/profile");

        if (status === 401 && !isAuthEndpoint) {
            window.dispatchEvent(new Event("tradex:unauthorized"));
        }
        return Promise.reject(error);
    }
);

export default api;
