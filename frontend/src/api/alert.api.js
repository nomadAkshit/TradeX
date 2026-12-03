import api from "./axios";

export const getAlerts = async () => {
    const response = await api.get("/alerts");
    return response.data;
};

export const createPriceAlert = async ({ stockId, targetPrice, condition }) => {
    const response = await api.post("/alerts", { stockId, targetPrice, condition });
    return response.data;
};

export const cancelPriceAlert = async (id) => {
    const response = await api.delete(`/alerts/${id}`);
    return response.data;
};

export const getNotifications = async () => {
    const response = await api.get("/alerts/notifications");
    return response.data;
};

export const markNotificationsRead = async () => {
    const response = await api.post("/alerts/notifications/read");
    return response.data;
};
