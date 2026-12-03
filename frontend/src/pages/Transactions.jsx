import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";

// Layout components
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";

// Reusable UI components
import SearchBar from "../components/SearchBar";
import FilterDropdown from "../components/FilterDropdown";
import EmptyState from "../components/EmptyState";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ErrorMessage from "../components/ErrorMessage";

// Real APIs
import { getTransactions } from "../api/transaction.api";

const Transactions = () => {
    const navigate = useNavigate();

    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("ALL");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 8;

    const typeOptions = [
        { value: "ALL", label: "All Transactions" },
        { value: "BUY", label: "Buy Orders" },
        { value: "SELL", label: "Sell Orders" },
        { value: "DEPOSIT", label: "Wallet Deposits" },
        { value: "WITHDRAWAL", label: "Wallet Withdrawals" },
    ];

    const fetchTransactionsData = async (isInitial = false) => {
        try {
            if (isInitial) setLoading(true);
            setError(null);

            const res = await getTransactions();
            const data = Array.isArray(res.data) ? res.data : [];
            setTransactions(data);

        } catch (err) {
            if (isInitial) {
                setError(err.response?.data?.message || err.message || "Failed to load transactions");
            }
        } finally {
            if (isInitial) setLoading(false);
        }
    };

    useEffect(() => {
        let isMounted = true;
        fetchTransactionsData(true);

        const interval = setInterval(() => {
            if (isMounted && !document.hidden) fetchTransactionsData(false);
        }, 15000);

        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, []);

    const filteredTransactions = useMemo(() => {
        return transactions.filter((tx) => {
            const term = search.toLowerCase().trim();
            const desc = (tx.description || "").toLowerCase();
            const type = (tx.transaction_type || "").toLowerCase();

            const matchesSearch = desc.includes(term) || type.includes(term);
            const matchesType = typeFilter === "ALL" || (tx.transaction_type || "").toUpperCase() === typeFilter;

            return matchesSearch && matchesType;
        });
    }, [transactions, search, typeFilter]);

    const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage);
    const paginatedTransactions = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return filteredTransactions.slice(start, start + itemsPerPage);
    }, [filteredTransactions, currentPage, itemsPerPage]);

    const handleExportCsv = () => {
        if (filteredTransactions.length === 0) return;

        const escapeCell = (val) => {
            const str = String(val ?? "");
            return `"${str.replace(/"/g, '""')}"`;
        };

        const headers = ["ID", "Type", "Amount (INR)", "Description", "Date"];
        const rows = filteredTransactions.map((tx) => [
            tx.id,
            tx.transaction_type,
            Number(tx.amount || 0).toFixed(2),
            tx.description || "",
            tx.created_at ? new Date(tx.created_at).toISOString() : ""
        ]);

        const csvContent = [
            headers.map(escapeCell).join(","),
            ...rows.map((r) => r.map(escapeCell).join(","))
        ].join("\n");

        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `tradex-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    if (loading) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        <LoadingSkeleton rows={6} cols={5} />
                    </section>
                </main>
            </div>
        );
    }

    if (error) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        <ErrorMessage message={error} onRetry={() => fetchTransactionsData(true)} />
                    </section>
                </main>
            </div>
        );
    }

    return (
        <div className="dashboard-layout">
            <Sidebar />

            <main className="dashboard-main">
                <Navbar />

                <section className="dashboard-content">
                    {/* Header */}
                    <div className="page-heading" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 15 }}>
                        <div>
                            <h1>Transaction Ledger</h1>
                            <p>Complete financial audit log of all debits, credits, and capital movements in your trading account.</p>
                        </div>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                            <button
                                className="empty-state-btn"
                                style={{ background: "#1e293b", border: "1px solid #334155" }}
                                onClick={handleExportCsv}
                                disabled={filteredTransactions.length === 0}
                            >
                                Export CSV ↓
                            </button>
                            <button
                                className="empty-state-btn"
                                style={{ background: "#2563eb" }}
                                onClick={() => navigate("/dashboard")}
                            >
                                Overview Dashboard →
                            </button>
                        </div>
                    </div>

                    {/* Filter and Search Bar */}
                    <div className="table-controls-row">
                        <div className="table-controls-left">
                            <SearchBar
                                value={search}
                                onChange={(val) => {
                                    setSearch(val);
                                    setCurrentPage(1);
                                }}
                                placeholder="Search by description or transaction type..."
                            />
                        </div>

                        <div className="table-controls-right">
                            <FilterDropdown
                                label="Filter by Type:"
                                options={typeOptions}
                                value={typeFilter}
                                onChange={(val) => {
                                    setTypeFilter(val);
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                    </div>

                    {/* Transactions Table Panel */}
                    <div className="dashboard-panel market-panel" style={{ marginTop: 0 }}>
                        {transactions.length === 0 ? (
                            <EmptyState
                                title="No transactions yet"
                                message="Your transaction ledger records all BUY and SELL capital flows once you execute orders."
                                actionText="Place First Trade"
                                onAction={() => navigate("/stocks")}
                            />
                        ) : filteredTransactions.length === 0 ? (
                            <EmptyState
                                title="No matching transactions"
                                message={`No records found matching "${search}".`}
                                actionText="Clear Filters"
                                onAction={() => {
                                    setSearch("");
                                    setTypeFilter("ALL");
                                }}
                            />
                        ) : (
                            <>
                                <div className="activity-table-wrapper">
                                    <table className="activity-table">
                                        <thead>
                                            <tr>
                                                <th>Type</th>
                                                <th>Description</th>
                                                <th>Amount</th>
                                                <th>Timestamp</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {paginatedTransactions.map((tx) => {
                                                const txType = (tx.transaction_type || "").toUpperCase();
                                                const isCredit = txType.includes("SELL") || txType.includes("CREDIT") || txType.includes("DEPOSIT");
                                                const amount = parseFloat(tx.amount) || 0;
                                                const formattedDate = tx.created_at
                                                    ? new Date(tx.created_at).toLocaleString("en-IN", {
                                                        year: "numeric",
                                                        month: "short",
                                                        day: "numeric",
                                                        hour: "2-digit",
                                                        minute: "2-digit"
                                                    })
                                                    : "—";

                                                return (
                                                    <tr key={tx.transaction_id}>
                                                        <td>
                                                            <span className={`transaction-type ${txType.toLowerCase()}`}>
                                                                {txType}
                                                            </span>
                                                        </td>
                                                        <td>{tx.description}</td>
                                                        <td style={{ color: isCredit ? "#4ade80" : "#f87171", fontWeight: 600 }}>
                                                            {isCredit ? "+" : "-"}₹{amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                        </td>
                                                        <td style={{ fontSize: 13, color: "#94a3b8" }}>{formattedDate}</td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Pagination */}
                                {totalPages > 1 && (
                                    <div className="pagination-container" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 0 0" }}>
                                        <span style={{ fontSize: 13, color: "#94a3b8" }}>
                                            Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredTransactions.length)} of {filteredTransactions.length} records
                                        </span>
                                        <div style={{ display: "flex", gap: 8 }}>
                                            <button
                                                className="back-button"
                                                disabled={currentPage === 1}
                                                onClick={() => setCurrentPage((p) => p - 1)}
                                            >
                                                Previous
                                            </button>
                                            <span style={{ padding: "8px 12px", fontSize: 13, color: "#e2e8f0" }}>
                                                {currentPage} / {totalPages}
                                            </span>
                                            <button
                                                className="back-button"
                                                disabled={currentPage >= totalPages}
                                                onClick={() => setCurrentPage((p) => p + 1)}
                                            >
                                                Next
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </section>
            </main>
        </div>
    );
};

export default Transactions;
