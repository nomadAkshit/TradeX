import { Link } from "react-router-dom";

const AuthSvgShowcase = ({ mode = "login" }) => {
    const isRegister = mode === "register";

    return (
        <div className="auth-showcase">
            <div className="auth-showcase-top">
                <Link to="/" className="home-logo">
                    Trade<span>X</span>
                </Link>
                <Link to="/" className="auth-back-home">
                    ← Back to Home
                </Link>
            </div>

            <div className="auth-svg-stage">
                <svg viewBox="0 0 520 460" className="auth-crazy-svg" aria-hidden="true">
                    <defs>
                        <radialGradient id="authHalo" cx="50%" cy="48%" r="50%">
                            <stop offset="0%" stopColor="#d4af37" stopOpacity="0.28" />
                            <stop offset="55%" stopColor="#3b82f6" stopOpacity="0.08" />
                            <stop offset="100%" stopColor="#07080c" stopOpacity="0" />
                        </radialGradient>
                        <linearGradient id="authGold" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#fff1b8" />
                            <stop offset="50%" stopColor="#d4af37" />
                            <stop offset="100%" stopColor="#8a6d1b" />
                        </linearGradient>
                        <linearGradient id="authEmerald" x1="0%" y1="100%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#10b981" />
                            <stop offset="100%" stopColor="#d4af37" />
                        </linearGradient>
                        <filter id="authGlow" x="-25%" y="-25%" width="150%" height="150%">
                            <feGaussianBlur stdDeviation="6" result="blur" />
                            <feComposite in="SourceGraphic" in2="blur" operator="over" />
                        </filter>
                    </defs>

                    {/* Ambient Halo */}
                    <circle cx="260" cy="220" r="210" fill="url(#authHalo)" />

                    {/* Rotating Orbital Rings */}
                    <circle
                        cx="260"
                        cy="220"
                        r="185"
                        fill="none"
                        stroke="rgba(212,175,55,0.2)"
                        strokeWidth="1.2"
                        strokeDasharray="10 8"
                        className="svg-orbit-slow"
                    />
                    <circle
                        cx="260"
                        cy="220"
                        r="142"
                        fill="none"
                        stroke="rgba(212,175,55,0.3)"
                        strokeWidth="1"
                        strokeDasharray="4 10"
                        className="svg-orbit-reverse"
                    />
                    <circle
                        cx="260"
                        cy="220"
                        r="96"
                        fill="none"
                        stroke="rgba(59,130,246,0.22)"
                        strokeWidth="1"
                    />

                    {/* Central Terminal Crest Card */}
                    <rect
                        x="72"
                        y="108"
                        width="376"
                        height="226"
                        rx="20"
                        fill="rgba(13,16,23,0.9)"
                        stroke="rgba(212,175,55,0.38)"
                        strokeWidth="1.5"
                    />

                    {/* Subtle Matrix Grid Inside Card */}
                    <g stroke="rgba(255,255,255,0.05)" strokeWidth="1">
                        <line x1="95" y1="158" x2="425" y2="158" />
                        <line x1="95" y1="208" x2="425" y2="208" />
                        <line x1="95" y1="258" x2="425" y2="258" />
                        <line x1="165" y1="125" x2="165" y2="305" />
                        <line x1="255" y1="125" x2="255" y2="305" />
                        <line x1="345" y1="125" x2="345" y2="305" />
                    </g>

                    {/* Animated Candlesticks */}
                    <g>
                        <line x1="120" y1="225" x2="120" y2="282" stroke="#22c55e" strokeWidth="2" />
                        <rect x="113" y="238" width="14" height="30" rx="2.5" fill="#22c55e" />

                        <line x1="160" y1="205" x2="160" y2="262" stroke="#ef4444" strokeWidth="2" />
                        <rect x="153" y="218" width="14" height="28" rx="2.5" fill="#ef4444" />

                        <line x1="200" y1="185" x2="200" y2="245" stroke="#22c55e" strokeWidth="2" />
                        <rect x="193" y="198" width="14" height="32" rx="2.5" fill="#22c55e" />

                        <line x1="240" y1="170" x2="240" y2="225" stroke="#22c55e" strokeWidth="2" />
                        <rect x="233" y="180" width="14" height="30" rx="2.5" fill="#22c55e" />

                        <line x1="280" y1="158" x2="280" y2="215" stroke="#ef4444" strokeWidth="2" />
                        <rect x="273" y="170" width="14" height="26" rx="2.5" fill="#ef4444" />

                        <line x1="320" y1="138" x2="320" y2="195" stroke="#22c55e" strokeWidth="2" />
                        <rect x="313" y="148" width="14" height="34" rx="2.5" fill="#22c55e" />

                        <line x1="360" y1="122" x2="360" y2="178" stroke="url(#authGold)" strokeWidth="2" />
                        <rect x="353" y="132" width="14" height="32" rx="2.5" fill="url(#authGold)" />

                        <line x1="400" y1="112" x2="400" y2="165" stroke="url(#authGold)" strokeWidth="2" />
                        <rect x="393" y="120" width="14" height="28" rx="2.5" fill="url(#authGold)" />
                    </g>

                    {/* Golden Signal Line */}
                    <path
                        d="M 102 276 Q 175 245, 225 210 T 335 158 T 418 124"
                        fill="none"
                        stroke="url(#authEmerald)"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        filter="url(#authGlow)"
                        className="svg-draw-line"
                    />

                    {/* Pulsing Constellation Nodes */}
                    <circle cx="102" cy="276" r="4.5" fill="#22c55e" />
                    <circle cx="225" cy="210" r="4.5" fill="#d4af37" />
                    <circle cx="335" cy="158" r="5" fill="#d4af37" />
                    <circle cx="418" cy="124" r="6.5" fill="#fff1b8" className="svg-pulse" />

                    {/* Top Floating Tag */}
                    <rect x="90" y="72" width="188" height="32" rx="16" fill="#0d1017" stroke="rgba(212,175,55,0.45)" />
                    <circle cx="108" cy="88" r="4" fill="#22c55e" className="svg-pulse" />
                    <text x="120" y="92" fill="#f8f6f0" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif">
                        {isRegister ? "₹10,00,000 CREDIT READY" : "LIVE YAHOO QUOTES"}
                    </text>

                    {/* Bottom Floating Tag */}
                    <rect x="260" y="346" width="196" height="36" rx="10" fill="#0d1017" stroke="rgba(212,175,55,0.45)" />
                    <text x="276" y="368" fill="#d4af37" fontSize="11.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                        5x INTRADAY • OCO BRACKET
                    </text>
                </svg>
            </div>

            <div className="auth-showcase-copy">
                <h2>
                    {isRegister
                        ? "Begin Your Private Trading Desk"
                        : "Welcome Back to the Terminal"}
                </h2>
                <p>
                    {isRegister
                        ? "Verify your email in one click and unlock ₹10,00,000 virtual capital, 5x Intraday MIS leverage, and institutional risk analytics."
                        : "Access live NSE/BSE & global equities, OCO bracket orders, real-time portfolio drawdown metrics, and instant price alerts."}
                </p>
            </div>
        </div>
    );
};

export default AuthSvgShowcase;
