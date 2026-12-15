import React from "react";

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, errorMessage: "" };
    }

    static getDerivedStateFromError(error) {
        return {
            hasError: true,
            errorMessage: error?.message || "Unexpected rendering error"
        };
    }

    componentDidCatch(error, info) {
        console.error("TradeX UI ErrorBoundary caught:", error, info);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div
                    style={{
                        minHeight: "100vh",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        background: "#07090f",
                        color: "#F8FAFC",
                        padding: 24,
                        textAlign: "center"
                    }}
                >
                    <h2 style={{ marginBottom: 8 }}>Something went wrong loading this view</h2>
                    <p style={{ color: "#94A3B8", fontSize: 13, maxWidth: 460, marginBottom: 18 }}>
                        {this.state.errorMessage}
                    </p>
                    <div style={{ display: "flex", gap: 10 }}>
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            style={{
                                padding: "10px 18px",
                                borderRadius: 10,
                                border: "none",
                                background: "#3B82F6",
                                color: "#fff",
                                fontWeight: 700,
                                cursor: "pointer"
                            }}
                        >
                            Reload Page
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                this.setState({ hasError: false, errorMessage: "" });
                                window.location.href = "/dashboard";
                            }}
                            style={{
                                padding: "10px 18px",
                                borderRadius: 10,
                                border: "1px solid rgba(255,255,255,0.2)",
                                background: "rgba(255,255,255,0.06)",
                                color: "#fff",
                                fontWeight: 600,
                                cursor: "pointer"
                            }}
                        >
                            Back to Dashboard
                        </button>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

export default ErrorBoundary;
