export const isNotificationSupported = () =>
    typeof window !== "undefined" && "Notification" in window;

export const getNotificationPermission = () =>
    isNotificationSupported() ? Notification.permission : "unsupported";

export const requestNotificationPermission = async () => {
    if (!isNotificationSupported()) return "unsupported";
    if (Notification.permission === "granted") return "granted";
    try {
        return await Notification.requestPermission();
    } catch (_) {
        return Notification.permission;
    }
};

export const sendBrowserNotification = (title, body, targetPath = "/dashboard") => {
    if (!isNotificationSupported() || Notification.permission !== "granted") return null;
    try {
        const notif = new Notification(title, {
            body,
            tag: `tradex-${Date.now()}`
        });
        notif.onclick = () => {
            window.focus();
            if (targetPath && window.location.pathname !== targetPath) {
                window.location.href = targetPath;
            }
            notif.close();
        };
        return notif;
    } catch (_) {
        return null;
    }
};
