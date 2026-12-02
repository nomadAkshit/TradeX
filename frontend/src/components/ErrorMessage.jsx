import React from "react";

const ErrorMessage = ({
    message,
    onRetry = null,
}) => {
    if (!message) return null;

    return (
        <div className="error-banner">
            <span className="error-icon">⚠️</span>
            <span className="error-text">{message}</span>
            {onRetry && (
                <button
                    type="button"
                    className="error-retry-btn"
                    onClick={onRetry}
                >
                    Retry
                </button>
            )}
        </div>
    );
};

export default ErrorMessage;
