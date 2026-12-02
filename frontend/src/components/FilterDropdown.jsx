import React from "react";

const FilterDropdown = ({
    label,
    options,
    value,
    onChange,
}) => {
    return (
        <div className="filter-dropdown-wrapper">
            {label && <label className="filter-label">{label}</label>}
            <select
                className="filter-select"
                value={value}
                onChange={(e) => onChange(e.target.value)}
            >
                {options.map((opt) => {
                    const optValue = typeof opt === "object" ? opt.value : opt;
                    const optLabel = typeof opt === "object" ? opt.label : opt;
                    return (
                        <option key={optValue} value={optValue}>
                            {optLabel}
                        </option>
                    );
                })}
            </select>
        </div>
    );
};

export default FilterDropdown;
