import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";

import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import SearchBar from "../components/SearchBar";
import FilterDropdown from "../components/FilterDropdown";
import EmptyState from "../components/EmptyState";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ErrorMessage from "../components/ErrorMessage";

import { getOrders, cancelOrder } from "../api/order.api";

const Orders = () => {
    const navigate = useNavigate();

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [cancellingId, setCancellingId] = useState(null);

    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("ALL");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 8;

    const typeOptions = [
        { value: "ALL", label: "All Order Types" },
        { value: "BUY", label: "BUY Orders" },
        { value: "SELL", label: "SELL Orders" },
    ];

    const statusOptions = [
        { value: "ALL", label: "All Statuses" },
        { value: "EXECUTED", label: "Executed" },
        { value: "PENDING", label: "Pending" },
        { value: "CANCELLED", label: "Cancelled" },
        { value: "REJECTED", label: "Rejected" },
    ];

    const fetchOrdersData = async (isInitial = false) => {
        try {
            if (isInitial) setLoading(true);
            setError(null);

            const res = await getOrders();
            const data = Array.isArray(res.data) ? res.data : [];
            setOrders(data);
        } catch (err) {
            if (isInitial) {
                setError(err.response?.data?.message || err.message || "Failed to load orders");
            }
        } finally {
            if (isInitial) setLoading(false);
        }
    };

    useEffect(() => {
        let isMounted = true;
        fetchOrdersData(true);

        const interval = setInterval(() => {
            if (isMounted) fetchOrdersData(false);
        }, 15000);

        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, []);

    const handleCancelOrder = async (orderId) => {
        try {
            setCancellingId(orderId);
            await cancelOrder(orderId);
            await fetchOrdersData(false);
        } catch (err) {
            console.error("Cancel order failed:", err);
        } finally {
            setCancellingId(null);
        }
    };

    const filteredOrders = useMemo(() => {
        return orders.filter((ord) => {
            const term = search.toLowerCase().trim();
            const matchesSearch =
                (ord.symbol || "").toLowerCase().includes(term) ||
                (ord.company_name || "").toLowerCase().includes(term);

            const matchesType = typeFilter === "ALL" || (ord.order_type || "").toUpperCase() === typeFilter;
            const matchesStatus = statusFilter === "ALL" || (ord.status || "").toUpperCase() === statusFilter;

            return matchesSearch && matchesType && matchesStatus;
        });
    }, [orders, search, typeFilter, statusFilter]);

    const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);
    const paginatedOrders = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return filteredOrders.slice(start, start + itemsPerPage);
    }, [filteredOrders, currentPage, itemsPerPage]);

    if (loading) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        <LoadingSkeleton rows={6} cols={7} />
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
                        <ErrorMessage message={error} onRetry={() => fetchOrdersData(true)} />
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
                    <div className="page-heading" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 15 }}>
                        <div>
                            <h1>Order History</h1>
                            <p>Track Delivery & Intraday executions, active Limit & Stop-Loss triggers, and cancellations.</p>
                        </div>
                        <button
                            className="empty-state-btn"
                            onClick={() => navigate("/stocks")}
                        >
                            + Place New Order
                        </button>
                    </div>

                    <div className="table-controls-row">
                        <div className="table-controls-left">
                            <SearchBar
                                value={search}
                                onChange={(val) => {
                                    setSearch(val);
                                    setCurrentPage(1);
                                }}
                                placeholder="Search by stock symbol or company..."
                            />
                        </div>

                        <div className="table-controls-right" style={{ display: "flex", gap: 10 }}>
                            <FilterDropdown
                                label="Type:"
                                options={typeOptions}
                                value={typeFilter}
                                onChange={(val) => {
                                    setTypeFilter(val);
                                    setCurrentPage(1);
                                }}
                            />

                            <FilterDropdown
                                label="Status:"
                                options={statusOptions}
                                value={statusFilter}
                                onChange={(val) => {
                                    setStatusFilter(val);
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                    </div>

                    <div className="dashboard-panel market-panel" style={{ marginTop: 0 }}>
                        {orders.length === 0 ? (
                            <EmptyState
                                title="No orders placed yet"
                                message="Your order history will appear here once you execute your first simulated trade."
                                actionText="Trade Now"
                                onAction={() => navigate("/stocks")}
                            />
                        ) : filteredOrders.length === 0 ? (
                            <EmptyState
                                title="No matching orders"
                                message="No orders found matching your search or filters."
                                actionText="Reset Filters"
                                onAction={() => {
                                    setSearch("");
                                    setTypeFilter("ALL");
                                    setStatusFilter("ALL");
                                }}
                            />
                        ) : (
                            <>
                                <div className="activity-table-wrapper">
                                    <table className="activity-table">
                                        <thead>
                                            <tr>
                                                <th>Stock</th>
                                                <th>Type</th>
                                                <th>Product / Mode</th>
                                                <th>Qty</th>
                                                <th>Price / Trigger</th>
                                                <th>Status</th>
                                                <th>Date</th>
                                                <th style={{ textAlign: "right" }}>Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {paginatedOrders.map((ord) => {
                                                const price = parseFloat(ord.order_price || ord.limit_price || ord.stop_loss_price) || 0;
                                                const qty = parseInt(ord.quantity, 10) || 0;
                                                const isPending = (ord.status || "").toUpperCase() === "PENDING";
                                                const formattedDate = ord.created_at
                                                    ? new Date(ord.created_at).toLocaleString("en-IN", {
                                                        month: "short",
                                                        day: "numeric",
                                                        hour: "2-digit",
                                                        minute: "2-digit"
                                                    })
                                                    : "—";

                                                return (
                                                    <tr key={ord.order_id}>
                                                        <td>
                                                            <strong>{ord.symbol}</strong>
                                                            <div style={{ fontSize: 12, color: "#8b92a5" }}>
                                                                {ord.company_name}
                                                            </div>
                                                        </td>
                                                        <td>
                                                            <span className={`transaction-type ${(ord.order_type || "").toLowerCase()}`}>
                                                                {ord.order_type}
                                                            </span>
                                                        </td>
                                                        <td style={{ fontSize: 12, color: "#8b92a5" }}>
                                                            {ord.product_type || "DELIVERY"} • {ord.order_mode || "MARKET"}
                                                        </td>
                                                        <td><strong>{qty}</strong></td>
                                                        <td>
                                                            ₹{price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                        </td>
                                                        <td>
                                                            <span className={`status-pill status-${(ord.status || "").toLowerCase()}`}>
                                                                {ord.status}
                                                            </span>
                                                        </td>
                                                        <td style={{ fontSize: 12, color: "#8b92a5" }}>{formattedDate}</td>
                                                        <td style={{ textAlign: "right" }}>
                                                            {isPending ? (
                                                                <button
                                                                    type="button"
                                                                    className="back-button"
                                                                    style={{ margin: 0, padding: "4px 10px", fontSize: 12, color: "#f87171" }}
                                                                    disabled={cancellingId === ord.order_id}
                                                                    onClick={() => handleCancelOrder(ord.order_id)}
                                                                >
                                                                    {cancellingId === ord.order_id ? "..." : "Cancel"}
                                                                </button>
                                                            ) : "—"}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                {totalPages > 1 && (
                                    <div className="pagination-container">
                                        <span>
                                            Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredOrders.length)} of {filteredOrders.length} orders
                                        </span>
                                        <div className="pagination-controls">
                                            <button
                                                className="pagination-btn"
                                                disabled={currentPage === 1}
                                                onClick={() => setCurrentPage((p) => p - 1)}
                                            >
                                                Previous
                                            </button>
                                            <span>{currentPage} / {totalPages}</span>
                                            <button
                                                className="pagination-btn"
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

export default Orders;
