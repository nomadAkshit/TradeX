const DESK_STORAGE_KEY = "tradex_desk_symbols";

export const getDeskSymbols = () => {
    try {
        const raw = localStorage.getItem(DESK_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.map((s) => String(s).toUpperCase()) : [];
    } catch {
        return [];
    }
};

export const addDeskSymbol = (symbol) => {
    const clean = String(symbol || "").trim().toUpperCase();
    if (!clean) return getDeskSymbols();
    const list = getDeskSymbols();
    if (!list.includes(clean)) {
        const next = [clean, ...list].slice(0, 12);
        localStorage.setItem(DESK_STORAGE_KEY, JSON.stringify(next));
        return next;
    }
    return list;
};

export const removeDeskSymbol = (symbol) => {
    const clean = String(symbol || "").trim().toUpperCase();
    const next = getDeskSymbols().filter((s) => s !== clean);
    localStorage.setItem(DESK_STORAGE_KEY, JSON.stringify(next));
    return next;
};
