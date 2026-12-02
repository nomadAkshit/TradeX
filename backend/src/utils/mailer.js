const nodemailer = require("nodemailer");

const isSmtpConfigured = () =>
    Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

const createTransporter = () => {
    const pass = String(process.env.SMTP_PASS || "").replace(/\s+/g, "");
    return nodemailer.createTransport({
        host: process.env.SMTP_HOST || "smtp.gmail.com",
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
            user: String(process.env.SMTP_USER || "").trim(),
            pass
        }
    });
};

const sendMail = async ({ to, subject, html, text }) => {
    if (!isSmtpConfigured()) {
        const error = new Error(
            "Email service is not configured. Please add SMTP_USER and SMTP_PASS (Gmail App Password) in backend/.env"
        );
        error.statusCode = 503;
        throw error;
    }

    const transporter = createTransporter();
    await transporter.sendMail({
        from: process.env.SMTP_FROM || `"TradeX" <${process.env.SMTP_USER}>`,
        to,
        subject,
        text,
        html
    });

    return { sent: true };
};

module.exports = {
    sendMail,
    isSmtpConfigured
};
