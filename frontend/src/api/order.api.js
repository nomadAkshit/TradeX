import api from "./axios";

// Place a simulated BUY order
export const buyStock = async (orderData) => {
    const response = await api.post("/orders/buy", orderData);
    return response.data;
};

// Place a simulated SELL order
export const sellStock = async (orderData) => {
    const response = await api.post("/orders/sell", orderData);
    return response.data;
};

// Get all orders for the logged-in user
export const getOrders = async () => {
    const response = await api.get("/orders");
    return response.data;
};

// Get a single order by ID
export const getOrderById = async (orderId) => {
    const response = await api.get(`/orders/${orderId}`);
    return response.data;
};

// Cancel a pending order
export const cancelOrder = async (orderId) => {
    const response = await api.post(`/orders/${orderId}/cancel`);
    return response.data;
};
