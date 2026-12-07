import api from "./axios";

export const getAccount = async () => {
    const response = await api.get("/account");
    return response.data;
};

export const depositFunds = async (amount) => {
    const response = await api.post("/account/deposit", { amount });
    return response.data;
};

export const withdrawFunds = async (amount) => {
    const response = await api.post("/account/withdraw", { amount });
    return response.data;
};

export const resetAccount = async () => {
    const response = await api.post("/account/reset");
    return response.data;
};
