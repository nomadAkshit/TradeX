import React from "react";

const Pagination = ({
    currentPage,
    totalPages,
    onPageChange,
    totalItems = null,
    itemsPerPage = null,
}) => {
    if (totalPages <= 1) return null;

    return (
        <div className="pagination-container">
            {totalItems !== null && (
                <div className="pagination-info">
                    Showing {Math.min((currentPage - 1) * itemsPerPage + 1, totalItems)} -{" "}
                    {Math.min(currentPage * itemsPerPage, totalItems)} of {totalItems} items
                </div>
            )}

            <div className="pagination-controls">
                <button
                    type="button"
                    className="pagination-btn"
                    disabled={currentPage <= 1}
                    onClick={() => onPageChange(currentPage - 1)}
                >
                    ◀ Prev
                </button>

                <div className="pagination-pages">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                        <button
                            key={page}
                            type="button"
                            className={`pagination-number ${page === currentPage ? "active" : ""}`}
                            onClick={() => onPageChange(page)}
                        >
                            {page}
                        </button>
                    ))}
                </div>

                <button
                    type="button"
                    className="pagination-btn"
                    disabled={currentPage >= totalPages}
                    onClick={() => onPageChange(currentPage + 1)}
                >
                    Next ▶
                </button>
            </div>
        </div>
    );
};

export default Pagination;
