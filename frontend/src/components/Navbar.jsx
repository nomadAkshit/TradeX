import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import MarketTickerBar from "./MarketTickerBar";

const Navbar = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleLogout = async () => {
        try {
            setLoading(true);
            setError("");

            await logout();
            navigate("/login", { replace: true });

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to logout. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <MarketTickerBar />
            <header className="navbar">
                <div className="navbar-user">
                    <h3>Trading Terminal</h3>
                    <p>Welcome back, {user?.name || "Trader"}</p>
                </div>

                <div className="navbar-actions">
                    <button
                        type="button"
                        className="back-button"
                        style={{ margin: 0 }}
                        onClick={() => navigate("/wallet")}
                    >
                        Wallet
                    </button>

                    <div className="user-avatar">
                        {user?.name?.charAt(0).toUpperCase() || "T"}
                    </div>

                    <span className="user-name">
                        {user?.name || "Trader"}
                    </span>

                    <button
                        className="logout-button"
                        onClick={handleLogout}
                        disabled={loading}
                    >
                        {loading ? "Logging out..." : "Logout"}
                    </button>
                </div>

                {error && <p className="error-message">{error}</p>}
            </header>
        </>
    );
};

export default Navbar;
