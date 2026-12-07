import api from "./axios";

export const verifyEmailToken = async (token) => {
    const response = await api.get("/auth/verify-email", {
        params: { token }
    });
    return response.data;
};

export const resendVerificationEmail = async (email) => {
    const response = await api.post("/auth/resend-verification", { email });
    return response.data;
};

export const registerUser = async (userData) => {
    const response = await api.post("/auth/register", userData);
    return response.data;
};

export const loginUser = async (credentials) => {
    const response = await api.post("/auth/login", credentials);
    return response.data;
};

export const getUserProfile = async () => {
    const response = await api.get("/auth/profile");
    return response.data;
};

export const logoutUser = async () => {
    const response = await api.post("/auth/logout");
    return response.data;
};

export const requestPasswordReset = async (email) => {
    const response = await api.post("/auth/forgot-password", { email });
    return response.data;
};

export const resetPassword = async ({ token, password }) => {
    const response = await api.post("/auth/reset-password", { token, password });
    return response.data;
};

export const updateProfile = async (payload) => {
    const body = typeof payload === "string" ? { name: payload } : payload;
    const response = await api.put("/auth/profile", body);
    return response.data;
};

export const changePassword = async ({ currentPassword, newPassword }) => {
    const response = await api.post("/auth/change-password", { currentPassword, newPassword });
    return response.data;
};
