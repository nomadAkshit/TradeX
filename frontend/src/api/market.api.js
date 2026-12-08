import api from "./axios";

export const getMarketPrices = async () => {
    const response = await api.get("/market");
    return response.data;
};

export const getLiveYahooStocks = async (query = "") => {
    const response = await api.get("/market/live", {
        params: query ? { q: query } : {}
    });
    return response.data;
};

export const getMarketIndices = async () => {
    const response = await api.get("/market/indices");
    return response.data;
};

export const getMarketNews = async () => {
    const response = await api.get("/market/news");
    return response.data;
};

export const getMarketPriceByStockId = async (stockId) => {
    const response = await api.get(`/market/${stockId}`);
    return response.data;
};

export const getStockPriceHistory = async (stockId, timeframe = "1D") => {
    const response = await api.get(`/market/${stockId}/history`, {
        params: { timeframe }
    });
    return response.data;
};

export const getStockInsights = async (stockId) => {
    const response = await api.get(`/market/${stockId}/insights`);
    return response.data;
};
