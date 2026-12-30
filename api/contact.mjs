// The contact form on /support: checks what comes in and mails it to our own IONOS mailbox. Nothing is stored here.
// Env: MAIL_USER (the full address of the mailbox) and MAIL_PASSWORD (its password), set in Vercel.
import nodemailer from "nodemailer";

const SITE = "Loon Rush";
const TO = "support@rtgg-devs.com";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  let body;
  try { body = req.body ?? {}; } catch { return res.status(400).json({ error: "json" }); }

  const text = (value) => (typeof value === "string" ? value.trim() : "");
  const name = text(body.name).replace(/\s+/g, " "), email = text(body.email), message = text(body.message);
  // People never see this field, bots fill it in. They get a yes, so they don't try again.
  if (text(body.website)) return res.status(200).json({ ok: true });
  if (name.length > 100 || email.length > 254 || !/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(email) || !message || message.length > 5000) {
    return res.status(400).json({ error: "input" });
  }

  const { MAIL_USER: user, MAIL_PASSWORD: pass } = process.env;
  if (!user || !pass) {
    console.error("contact: MAIL_USER or MAIL_PASSWORD is missing");
    return res.status(503).json({ error: "setup" });
  }
  // shortcut: no limit per visitor, mail only ever goes to ourselves; add a Vercel Firewall rule for /api/contact if it gets spammed.
  try {
    await nodemailer.createTransport({
      host: "smtp.ionos.de", port: 465, secure: true, auth: { user, pass },
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 8000,
    }).sendMail({
      from: { name: `${SITE} Website`, address: user },
      to: TO,
      replyTo: { name, address: email },
      subject: `${SITE}: Nachricht von ${name || email}`,
      text: `${message}\n\n--\n${name || "(ohne Namen)"}\n${email}`,
    });
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("contact", error.code, error.message);
    return res.status(502).json({ error: "mail" });
  }
}
