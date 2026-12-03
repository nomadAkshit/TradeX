import api from "./axios";

export const getPortfolio = async () => {
    const response = await api.get("/portfolio");
    return response.data;
};

export const getPortfolioAnalytics = async () => {
    const response = await api.get("/portfolio/analytics");
    return response.data;
};