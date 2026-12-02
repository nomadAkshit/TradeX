import {
    createContext,
    useContext,
    useState,
    useEffect
} from "react";

import { getUserProfile, logoutUser } from "../api/auth.api";

// Creates a shared authentication context
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {

    // Stores the currently authenticated user
    const [user, setUser] = useState(null);

    // Tracks whether the initial session check is running
    const [loading, setLoading] = useState(true);


    // Restore the login session using the HttpOnly cookie
    useEffect(() => {

        const restoreSession = async () => {

            try {
                // Browser automatically sends the HttpOnly cookie
                const result = await getUserProfile();

                // Backend returns { success: true, data: { user } }
                const profile = result.data?.user;

                if (!profile) {
                    throw new Error("User profile not found");
                }

                setUser(profile);

            } catch (error) {

                // No valid session or expired cookie
                setUser(null);

                console.error(
                    "Session restoration failed:",
                    error.response?.data?.message || error.message
                );

            } finally {
                setLoading(false);
            }
        };

        restoreSession();

        // If any protected request returns 401 (expired/missing cookie), clear stale user state
        const handleUnauthorized = () => {
            setUser(null);
        };
        window.addEventListener("tradex:unauthorized", handleUnauthorized);
        return () => window.removeEventListener("tradex:unauthorized", handleUnauthorized);

    }, []);


    // Called after successful login — stores user data in React state
    // The JWT is NOT stored in React or localStorage — it stays in the HttpOnly cookie
    const login = (userData) => {
        setUser(userData);
    };


    // Clears the frontend state AND the backend cookie
    const logout = async () => {
        try {
            await logoutUser(); // POST /api/auth/logout — clears the HttpOnly cookie
        } catch (error) {
            console.error("Logout request failed:", error.message);
        }
        setUser(null);
    };


    return (
        <AuthContext.Provider
            value={{
                user,
                login,
                logout,
                loading,

                // Authentication depends on the verified user profile
                isAuthenticated: Boolean(user)
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};


// Custom hook for accessing authentication context
export const useAuth = () => {
    return useContext(AuthContext);
};
