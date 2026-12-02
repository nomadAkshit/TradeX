import React from "react";

const EmptyState = ({
    title = "No data found",
    message = "There are no records matching your criteria.",
    actionText = null,
    onAction = null,
    icon = "📂",
}) => {
    return (
        <div className="empty-state">
            <div className="empty-state-icon">{icon}</div>
            <h4 className="empty-state-title">{title}</h4>
            <p className="empty-state-message">{message}</p>
            {actionText && onAction && (
                <button
                    type="button"
                    className="empty-state-btn"
                    onClick={onAction}
                >
                    {actionText}
                </button>
            )}
        </div>
    );
};

export default EmptyState;
