import api from "./axios";

export const getWatchlist = async () => {
    const response = await api.get("/watchlist");
    return response.data;
};

export const addToWatchlist = async (stockIdOrPayload) => {
    const payload =
        typeof stockIdOrPayload === "object" && stockIdOrPayload !== null
            ? stockIdOrPayload
            : { stockId: stockIdOrPayload };
    const response = await api.post("/watchlist", payload);
    return response.data;
};

export const removeFromWatchlist = async (stockId) => {
    const response = await api.delete(`/watchlist/${stockId}`);
    return response.data;
};
