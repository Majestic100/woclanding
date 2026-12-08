/*
 * POST /api/lead
 *
 * 1. Tjekker formularen.
 * 2. Gemmer leadet der, hvor sælgerne ser det (LEAD_WEBHOOK_URL, fx leadarket eller LeadConnector).
 * 3. Først når leadet er gemt, sendes Lead til Metas Conversions API, og kun hvis besøgende har sagt ja til cookies.
 * 4. Svarer { ok: true, saved: true }, så browseren kan fyre Lead med samme event_id.
 *
 * Alle nøgler ligger i hostingens miljøvariabler. Se README.md og .env.example.
 */
"use strict";

const crypto = require("crypto");

const TIMING = ["inden-for-1-maaned", "inden-for-3-maaneder", "bare-nysgerrig"];
const USER = ["mig-selv", "os-to", "en-anden-i-familien"];
const FINANCING = ["ja", "nej"];

function sha256(value) {
  return crypto.createHash("sha256").update(String(value).trim().toLowerCase()).digest("hex");
}

function clean(value, max) {
  return String(value == null ? "" : value).replace(/[\u0000-\u001f]/g, "").trim().slice(0, max || 200);
}

function splitName(full) {
  const parts = clean(full, 80).split(/\s+/).filter(Boolean);
  return { first: parts[0] || "", last: parts.length > 1 ? parts[parts.length - 1] : "" };
}

function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (fwd) return String(fwd).split(",")[0].trim();
  return (req.socket && req.socket.remoteAddress) || "";
}

async function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function validate(body) {
  const errors = [];
  const phone = clean(body.phone, 20).replace(/\D/g, "");
  const zip = clean(body.zip, 4);
  const name = clean(body.name, 80);
  if (!TIMING.includes(body.timing)) errors.push("timing");
  if (!USER.includes(body.user)) errors.push("user");
  if (!FINANCING.includes(body.financing)) errors.push("financing");
  if (name.length < 2) errors.push("name");
  if (!/^\d{8}$/.test(phone)) errors.push("phone");
  if (!/^\d{4}$/.test(zip)) errors.push("zip");
  return { errors, phone, zip, name };
}

async function saveLead(lead) {
  const url = process.env.LEAD_WEBHOOK_URL;
  if (!url) throw new Error("LEAD_WEBHOOK_URL mangler");
  const headers = { "Content-Type": "application/json" };
  if (process.env.LEAD_WEBHOOK_SECRET) headers["X-Webhook-Secret"] = process.env.LEAD_WEBHOOK_SECRET;
  const res = await withTimeout(
    fetch(url, { method: "POST", headers, body: JSON.stringify(lead), redirect: "follow" }),
    8000
  );
  if (!res.ok) throw new Error("webhook svarede " + res.status);
  // Apps Script svarer altid 200, så et svar med { ok: false } tæller også som en fejl.
  const text = await res.text().catch(() => "");
  try {
    const json = JSON.parse(text);
    if (json && json.ok === false) throw new Error("webhook afviste leadet: " + (json.error || "ukendt"));
  } catch (err) {
    if (err instanceof SyntaxError) return; // Ikke JSON, fx LeadConnector. 2xx er nok.
    throw err;
  }
}

async function sendCapiLead({ eventId, eventSourceUrl, phone, zip, name, fbp, fbc, ip, ua }) {
  const pixelId = process.env.META_PIXEL_ID;
  const token = process.env.META_CAPI_TOKEN;
  if (!pixelId || !token) return { skipped: "mangler META_PIXEL_ID eller META_CAPI_TOKEN" };

  const version = process.env.META_API_VERSION || "v23.0";
  const { first, last } = splitName(name);
  const userData = {
    ph: [sha256("45" + phone)],
    zp: [sha256(zip)],
    country: [sha256("dk")],
    client_ip_address: ip || undefined,
    client_user_agent: ua || undefined
  };
  if (first) userData.fn = [sha256(first)];
  if (last) userData.ln = [sha256(last)];
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;

  const body = {
    data: [
      {
        event_name: "Lead",
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        action_source: "website",
        event_source_url: eventSourceUrl,
        user_data: userData,
        custom_data: { content_name: "Demo massagestol DK" }
      }
    ]
  };
  if (process.env.META_TEST_EVENT_CODE) body.test_event_code = process.env.META_TEST_EVENT_CODE;

  const url = "https://graph.facebook.com/" + version + "/" + pixelId + "/events?access_token=" + encodeURIComponent(token);
  const res = await withTimeout(
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    4000
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error("CAPI " + res.status + " " + JSON.stringify(json.error || json).slice(0, 300));
  return json;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch (e) { body = null; }
  }
  if (!body || typeof body !== "object") {
    return res.status(400).json({ ok: false, error: "bad_request" });
  }

  // Spam: honeypot udfyldt eller formularen sendt på under 3 sekunder.
  // Svar ok, men gem intet og send intet Lead.
  if (clean(body.website) !== "" || Number(body.elapsed_ms) < 3000) {
    return res.status(200).json({ ok: true, saved: false });
  }

  const { errors, phone, zip, name } = validate(body);
  if (errors.length) {
    return res.status(422).json({ ok: false, error: "invalid", fields: errors });
  }

  const eventId = /^[A-Za-z0-9-]{8,64}$/.test(String(body.event_id || "")) ? body.event_id : crypto.randomUUID();
  const attr = body.attribution && typeof body.attribution === "object" ? body.attribution : {};
  const consent = body.consent_marketing === true;

  const lead = {
    tidspunkt: new Date().toISOString(),
    kilde: "landingsside",
    side: clean(body.page, 60),
    side_url: clean(body.page_url, 300),
    navn: name,
    telefon: "+45" + phone,
    postnummer: zip,
    hvornaar: body.timing,
    hvem: body.user,
    delbetaling: body.financing,
    utm_source: clean(attr.utm_source),
    utm_medium: clean(attr.utm_medium),
    utm_campaign: clean(attr.utm_campaign),
    utm_content: clean(attr.utm_content),
    utm_term: clean(attr.utm_term),
    samtykke_marketing: consent ? "ja" : "nej",
    event_id: eventId
  };

  try {
    await saveLead(lead);
  } catch (err) {
    console.error("Lead blev ikke gemt:", err.message);
    return res.status(502).json({ ok: false, error: "save_failed" });
  }

  // Leadet er gemt. Send Lead til Meta, hvis der er samtykke. En fejl her må ikke koste leadet.
  if (consent) {
    try {
      await sendCapiLead({
        eventId,
        eventSourceUrl: lead.side_url,
        phone,
        zip,
        name,
        fbp: clean(body.fbp, 120),
        fbc: clean(body.fbc, 300),
        ip: clientIp(req),
        ua: clean(req.headers["user-agent"], 400)
      });
    } catch (err) {
      console.error("CAPI fejlede:", err.message);
    }
  }

  return res.status(200).json({ ok: true, saved: true, event_id: eventId });
};
