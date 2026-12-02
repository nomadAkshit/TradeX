import React from "react";

const SearchBar = ({
    value,
    onChange,
    placeholder = "Search stocks, symbols, companies...",
    onClear,
}) => {
    return (
        <div className="search-bar-wrapper">
            <span className="search-icon">🔍</span>
            <input
                type="text"
                className="search-input"
                placeholder={placeholder}
                value={value}
                onChange={(e) => onChange(e.target.value)}
            />
            {value && (
                <button
                    type="button"
                    className="search-clear-btn"
                    onClick={() => {
                        onChange("");
                        if (onClear) onClear();
                    }}
                    title="Clear search"
                >
                    ✕
                </button>
            )}
        </div>
    );
};

export default SearchBar;
