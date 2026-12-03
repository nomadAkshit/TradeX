import api from "./axios";

export const getAllStocks = async () => {
    const response = await api.get("/stocks");
    return response.data;
};

export const discoverStocks = async (query) => {
    const response = await api.get("/stocks/discover", {
        params: { q: query }
    });
    return response.data;
};

export const importStock = async (symbol) => {
    const response = await api.post("/stocks/import", { symbol });
    return response.data;
};
