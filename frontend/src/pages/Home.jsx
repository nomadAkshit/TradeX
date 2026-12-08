import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getMarketIndices } from "../api/market.api";

const Home = () => {
    const { user } = useAuth();
    const [indices, setIndices] = useState([]);

    useEffect(() => {
        getMarketIndices()
            .then((res) => {
                if (Array.isArray(res?.data)) setIndices(res.data);
            })
            .catch(() => {});
    }, []);

    const features = [
        {
            icon: "⚡",
            title: "Live NSE, BSE & Global Quotes",
            desc: "Real-time Yahoo Finance price feeds across Indian blue-chips, global tech leaders, Sensex, Nifty 50, Gold, Silver, and Bitcoin."
        },
        {
            icon: "🎯",
            title: "Pro Order & 5x Intraday Engine",
            desc: "Execute Delivery (CNC) or Intraday (MIS 5x leverage) trades with Market, Limit, Stop-Loss, and Bracket (OCO) matching."
        },
        {
            icon: "📊",
            title: "Institutional Portfolio Analytics",
            desc: "Track live equity curves, sector allocation donut charts, Sharpe ratio, maximum drawdown, and win/loss performance."
        },
        {
            icon: "🔔",
            title: "Smart Price & P&L Alerts",
            desc: "Automated target-price alerts, profit/loss threshold warnings, order fill notifications, and live market news in your terminal bell."
        },
        {
            icon: "🏛️",
            title: "Atomic Wallet & Audit Ledger",
            desc: "Start with ₹10,00,000 virtual capital, manage deposits/withdrawals, and export your full trade & ledger history to CSV."
        },
        {
            icon: "🛡️",
            title: "Private-Banking Security",
            desc: "Protected with HttpOnly JWT cookies, email verification links, password reset flows, and customizable trader risk settings."
        }
    ];

    return (
        <div className="luxury-home">
            {/* Top Navigation */}
            <header className="home-nav">
                <Link to="/" className="home-logo">
                    Trade<span>X</span>
                </Link>

                <nav className="home-nav-links">
                    <a href="#features">Capabilities</a>
                    <a href="#workflow">How It Works</a>
                </nav>

                <div className="home-nav-actions">
                    {user ? (
                        <Link to="/dashboard" className="home-btn-gold">
                            Open Terminal →
                        </Link>
                    ) : (
                        <>
                            <Link to="/login" className="home-btn-ghost">
                                Sign In
                            </Link>
                            <Link to="/register" className="home-btn-gold">
                                Create Free Account
                            </Link>
                        </>
                    )}
                </div>
            </header>

            {/* Hero Section */}
            <section className="home-hero">
                <div className="home-hero-copy">
                    <span className="home-badge">PRIVATE WEALTH PAPER TRADING TERMINAL</span>
                    <h1>
                        Master the Markets with <span>Institutional</span> Precision.
                    </h1>
                    <p>
                        Trade live NSE, BSE, and global equities risk-free with ₹10,00,000 virtual capital.
                        Experience real-time Yahoo Finance execution, 5x Intraday MIS leverage, OCO Bracket orders,
                        and institutional portfolio analytics in one obsidian-gold terminal.
                    </p>

                    <div className="home-hero-ctas">
                        {user ? (
                            <Link to="/dashboard" className="home-btn-gold home-btn-lg">
                                Enter Trading Terminal →
                            </Link>
                        ) : (
                            <>
                                <Link to="/register" className="home-btn-gold home-btn-lg">
                                    Start with ₹10,00,000 Free →
                                </Link>
                                <Link to="/login" className="home-btn-ghost home-btn-lg">
                                    Sign In to Account
                                </Link>
                            </>
                        )}
                    </div>

                    <div className="home-hero-metrics">
                        <div>
                            <strong>₹10,00,000</strong>
                            <span>Virtual Capital</span>
                        </div>
                        <div>
                            <strong>5x MIS</strong>
                            <span>Intraday Leverage</span>
                        </div>
                        <div>
                            <strong>125+</strong>
                            <span>Live Equities</span>
                        </div>
                        <div>
                            <strong>OCO</strong>
                            <span>Bracket Engine</span>
                        </div>
                    </div>
                </div>

                {/* Bespoke Animated Luxury SVG Artwork */}
                <div className="home-hero-visual">
                    <svg viewBox="0 0 560 440" className="luxury-hero-svg" aria-hidden="true">
                        <defs>
                            <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#f3e5ab" />
                                <stop offset="50%" stopColor="#d4af37" />
                                <stop offset="100%" stopColor="#8a6d1b" />
                            </linearGradient>
                            <linearGradient id="areaGold" x1="0%" y1="0%" x2="0%" y2="100%">
                                <stop offset="0%" stopColor="#d4af37" stopOpacity="0.32" />
                                <stop offset="100%" stopColor="#d4af37" stopOpacity="0.0" />
                            </linearGradient>
                            <filter id="goldGlow" x="-20%" y="-20%" width="140%" height="140%">
                                <feGaussianBlur stdDeviation="5" result="blur" />
                                <feComposite in="SourceGraphic" in2="blur" operator="over" />
                            </filter>
                        </defs>

                        {/* Outer Glass Card */}
                        <rect x="20" y="20" width="520" height="400" rx="22" fill="#0d1017" stroke="rgba(212,175,55,0.3)" strokeWidth="1.5" />

                        {/* Subtle Grid */}
                        <g stroke="rgba(212,175,55,0.08)" strokeWidth="1">
                            <line x1="50" y1="90" x2="510" y2="90" />
                            <line x1="50" y1="160" x2="510" y2="160" />
                            <line x1="50" y1="230" x2="510" y2="230" />
                            <line x1="50" y1="300" x2="510" y2="300" />
                            <line x1="140" y1="60" x2="140" y2="350" />
                            <line x1="260" y1="60" x2="260" y2="350" />
                            <line x1="380" y1="60" x2="380" y2="350" />
                        </g>

                        {/* Header Pill */}
                        <circle cx="58" cy="54" r="5" fill="#22c55e" className="svg-pulse" />
                        <text x="74" y="59" fill="#f8f6f0" fontSize="13" fontWeight="700" fontFamily="Inter, sans-serif">
                            NIFTY 50 • LIVE EXECUTION
                        </text>
                        <text x="415" y="59" fill="#d4af37" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                            +2.48% ▲
                        </text>

                        {/* Candlesticks */}
                        <g strokeWidth="2">
                            <line x1="85" y1="240" x2="85" y2="310" stroke="#22c55e" />
                            <rect x="77" y="255" width="16" height="40" rx="3" fill="#22c55e" />

                            <line x1="135" y1="220" x2="135" y2="290" stroke="#ef4444" />
                            <rect x="127" y="235" width="16" height="35" rx="3" fill="#ef4444" />

                            <line x1="185" y1="190" x2="185" y2="265" stroke="#22c55e" />
                            <rect x="177" y="205" width="16" height="42" rx="3" fill="#22c55e" />

                            <line x1="235" y1="175" x2="235" y2="240" stroke="#22c55e" />
                            <rect x="227" y="185" width="16" height="38" rx="3" fill="#22c55e" />

                            <line x1="285" y1="160" x2="285" y2="225" stroke="#ef4444" />
                            <rect x="277" y="175" width="16" height="30" rx="3" fill="#ef4444" />

                            <line x1="335" y1="125" x2="335" y2="205" stroke="#22c55e" />
                            <rect x="327" y="140" width="16" height="46" rx="3" fill="#22c55e" />

                            <line x1="385" y1="110" x2="385" y2="180" stroke="#22c55e" />
                            <rect x="377" y="122" width="16" height="40" rx="3" fill="#22c55e" />

                            <line x1="435" y1="90" x2="435" y2="155" stroke="url(#goldGrad)" />
                            <rect x="427" y="100" width="16" height="38" rx="3" fill="url(#goldGrad)" />
                        </g>

                        {/* Sweeping Gold Equity Curve */}
                        <path
                            d="M 65 295 C 130 270, 175 235, 235 205 C 295 175, 345 155, 435 112 L 495 92 L 495 340 L 65 340 Z"
                            fill="url(#areaGold)"
                        />
                        <path
                            d="M 65 295 C 130 270, 175 235, 235 205 C 295 175, 345 155, 435 112 L 495 92"
                            fill="none"
                            stroke="url(#goldGrad)"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            filter="url(#goldGlow)"
                            className="svg-draw-line"
                        />
                        <circle cx="495" cy="92" r="6" fill="#d4af37" className="svg-pulse" />

                        {/* Bottom Glass KPI Strip */}
                        <rect x="48" y="346" width="142" height="50" rx="10" fill="rgba(255,255,255,0.03)" stroke="rgba(212,175,55,0.2)" />
                        <text x="62" y="366" fill="#9ca3af" fontSize="10" fontFamily="Inter, sans-serif">PORTFOLIO VALUE</text>
                        <text x="62" y="384" fill="#f8f6f0" fontSize="14" fontWeight="700" fontFamily="JetBrains Mono, monospace">₹12,48,920</text>

                        <rect x="208" y="346" width="142" height="50" rx="10" fill="rgba(255,255,255,0.03)" stroke="rgba(212,175,55,0.2)" />
                        <text x="222" y="366" fill="#9ca3af" fontSize="10" fontFamily="Inter, sans-serif">SHARPE RATIO</text>
                        <text x="222" y="384" fill="#d4af37" fontSize="14" fontWeight="700" fontFamily="JetBrains Mono, monospace">2.14 α</text>

                        <rect x="368" y="346" width="142" height="50" rx="10" fill="rgba(255,255,255,0.03)" stroke="rgba(212,175,55,0.2)" />
                        <text x="382" y="366" fill="#9ca3af" fontSize="10" fontFamily="Inter, sans-serif">NET P&amp;L</text>
                        <text x="382" y="384" fill="#22c55e" fontSize="14" fontWeight="700" fontFamily="JetBrains Mono, monospace">+24.89%</text>
                    </svg>
                </div>
            </section>

            {/* Live Market Pulse Strip */}
            {indices.length > 0 && (
                <div className="home-ticker-strip">
                    {indices.map((idx) => {
                        const up = Number(idx.change_percent) >= 0;
                        return (
                            <div key={idx.symbol} className="home-ticker-item">
                                <span className="home-ticker-label">{idx.label}</span>
                                <strong className="mono-num">
                                    {idx.currency === "USD" ? "$" : "₹"}
                                    {Number(idx.price).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </strong>
                                <span style={{ color: up ? "#10b981" : "#f43f5e", fontSize: 12, fontWeight: 700 }}>
                                    {up ? "▲ +" : "▼ "}{Number(idx.change_percent).toFixed(2)}%
                                </span>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Capabilities Grid */}
            <section id="features" className="home-section">
                <div className="home-section-head">
                    <span className="home-badge">ARCHITECTURE &amp; CAPABILITIES</span>
                    <h2>Everything You Need for Realistic Paper Trading</h2>
                    <p>Built on PostgreSQL ACID transactions, Yahoo Finance live data, and an institutional risk engine.</p>
                </div>

                <div className="home-features-grid">
                    {features.map((f) => (
                        <div key={f.title} className="home-feature-card">
                            <div className="home-feature-icon">{f.icon}</div>
                            <h3>{f.title}</h3>
                            <p>{f.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* How It Works */}
            <section id="workflow" className="home-section">
                <div className="home-section-head">
                    <span className="home-badge">GETTING STARTED</span>
                    <h2>From Sign-Up to Live Execution in 60 Seconds</h2>
                </div>

                <div className="home-steps-grid">
                    <div className="home-step-card">
                        <span className="home-step-num">01</span>
                        <h3>Create &amp; Verify Account</h3>
                        <p>Register with your email, click the Gmail verification link, and receive ₹10,00,000 virtual capital automatically.</p>
                    </div>
                    <div className="home-step-card">
                        <span className="home-step-num">02</span>
                        <h3>Place Delivery or 5x Intraday Orders</h3>
                        <p>Analyze live charts with SMA overlays, fundamentals, and news — then confirm orders in the sliding execution ticket.</p>
                    </div>
                    <div className="home-step-card">
                        <span className="home-step-num">03</span>
                        <h3>Monitor Analytics &amp; Alerts</h3>
                        <p>Track Sharpe ratio, max drawdown, sector allocation, and receive instant price &amp; P&amp;L notifications.</p>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="home-footer">
                <div>
                    <span className="home-logo">Trade<span>X</span></span>
                    <p>Private Wealth &amp; Paper Trading Platform</p>
                </div>
                <div className="home-footer-links">
                    <Link to="/login">Sign In</Link>
                    <Link to="/register">Create Account</Link>
                </div>
            </footer>
        </div>
    );
};

export default Home;
