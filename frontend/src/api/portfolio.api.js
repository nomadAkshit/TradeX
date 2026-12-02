import api from "./axios";

export const getPortfolio = async () => {
    const response = await api.get("/portfolio");
    return response.data;
};