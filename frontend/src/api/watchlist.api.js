import api from "./axios";

export const getWatchlist = async (listNumber = null) => {
    const response = await api.get("/watchlist", {
        params: listNumber ? { list: listNumber } : {}
    });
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

export const removeFromWatchlist = async (stockId, listNumber = null) => {
    const response = await api.delete(`/watchlist/${stockId}`, {
        params: listNumber ? { list: listNumber } : {}
    });
    return response.data;
};
