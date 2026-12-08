/*
 * World of Comfort landingsside.
 * Samtykke, Meta-pixel, UTM, formular og lead-event.
 *
 * Lead-eventet fyrer kun, når /api/lead har svaret, at leadet er gemt.
 * Pixel og Conversions API deler samme event_id, så Meta tæller leadet én gang.
 */
(function () {
  "use strict";

  var CONSENT_KEY = "woc_consent";
  var ATTR_KEY = "woc_attr";
  var body = document.body;
  var pixelId = body.getAttribute("data-pixel-id");
  var pixelLoaded = false;

  /* ---------- Samtykke ---------- */

  function getConsent() {
    try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; }
  }

  function setConsent(value) {
    try { localStorage.setItem(CONSENT_KEY, value); } catch (e) { /* privat tilstand */ }
  }

  function hasMarketingConsent() {
    return getConsent() === "granted";
  }

  var banner = document.getElementById("consent");

  function showBanner() { if (banner) banner.hidden = false; }
  function hideBanner() { if (banner) banner.hidden = true; }

  document.querySelectorAll("[data-consent]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var value = btn.getAttribute("data-consent");
      setConsent(value);
      hideBanner();
      if (value === "granted") {
        loadPixel();
      } else {
        clearMetaCookies();
      }
    });
  });

  document.querySelectorAll("[data-consent-open]").forEach(function (btn) {
    btn.addEventListener("click", showBanner);
  });

  function clearMetaCookies() {
    ["_fbp", "_fbc"].forEach(function (name) {
      document.cookie = name + "=; Max-Age=0; path=/";
      document.cookie = name + "=; Max-Age=0; path=/; domain=." + location.hostname.split(".").slice(-2).join(".");
    });
  }

  /* ---------- Meta-pixel, kun efter samtykke ---------- */

  function loadPixel() {
    if (pixelLoaded || !pixelId) return;
    pixelLoaded = true;
    /* Metas standardkode */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0";
      n.queue = []; t = b.createElement(e); t.async = !0;
      t.src = v; s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", pixelId);
    window.fbq("track", "PageView");
  }

  if (hasMarketingConsent()) {
    loadPixel();
  } else if (getConsent() === null) {
    showBanner();
  }

  /* ---------- UTM og kilde, så leadarket kan se, at leadet kom fra siden ---------- */

  function readAttribution() {
    var stored = {};
    try { stored = JSON.parse(sessionStorage.getItem(ATTR_KEY) || "{}"); } catch (e) { stored = {}; }
    var params = new URLSearchParams(location.search);
    var keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"];
    var fresh = {};
    keys.forEach(function (k) { if (params.get(k)) fresh[k] = params.get(k).slice(0, 200); });
    if (Object.keys(fresh).length) {
      fresh.landed_at = Date.now();
      stored = fresh;
      try { sessionStorage.setItem(ATTR_KEY, JSON.stringify(stored)); } catch (e) { /* ignorer */ }
    }
    return stored;
  }

  var attribution = readAttribution();

  function getCookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : "";
  }

  /* ---------- Fast knap på mobil ---------- */

  var sticky = document.getElementById("sticky-cta");
  var hero = document.querySelector(".hero");
  var formSection = document.getElementById("book");
  if (sticky && hero && formSection && "IntersectionObserver" in window) {
    var heroVisible = true;
    var formVisible = false;
    var update = function () {
      var show = !heroVisible && !formVisible;
      sticky.classList.toggle("show", show);
      sticky.setAttribute("aria-hidden", show ? "false" : "true");
      sticky.querySelector("a").tabIndex = show ? 0 : -1;
    };
    new IntersectionObserver(function (e) { heroVisible = e[0].isIntersecting; update(); }).observe(hero);
    new IntersectionObserver(function (e) { formVisible = e[0].isIntersecting; update(); }, { threshold: 0.05 }).observe(formSection);
  }

  /* ---------- Formular ---------- */

  var form = document.getElementById("lead-form");
  if (!form) return;

  var submitBtn = document.getElementById("submit");
  var formError = document.getElementById("form-error");
  var startedAt = Date.now();

  function normalizePhone(v) {
    var digits = (v || "").replace(/[^\d+]/g, "");
    if (digits.indexOf("+45") === 0) digits = digits.slice(3);
    else if (digits.indexOf("0045") === 0) digits = digits.slice(4);
    return digits.replace(/\D/g, "");
  }

  var messages = {
    timing: "Vælg, hvornår du gerne vil have en stol.",
    user: "Vælg, hvem der skal bruge stolen.",
    financing: "Vælg ja eller nej.",
    name: "Skriv dit navn.",
    phone: "Skriv et dansk telefonnummer med 8 cifre.",
    zip: "Skriv et postnummer med 4 cifre."
  };

  function setError(name, msg) {
    var el = form.querySelector('[data-error-for="' + name + '"]');
    if (el) el.textContent = msg || "";
    var input = form.querySelector('[name="' + name + '"]');
    if (input && input.type !== "radio") input.setAttribute("aria-invalid", msg ? "true" : "false");
  }

  function validate(data) {
    var ok = true;
    var firstBad = null;
    ["timing", "user", "financing"].forEach(function (k) {
      if (!data[k]) { setError(k, messages[k]); ok = false; firstBad = firstBad || k; } else setError(k, "");
    });
    if (!data.name || data.name.trim().length < 2) { setError("name", messages.name); ok = false; firstBad = firstBad || "name"; } else setError("name", "");
    if (!/^\d{8}$/.test(normalizePhone(data.phone))) { setError("phone", messages.phone); ok = false; firstBad = firstBad || "phone"; } else setError("phone", "");
    if (!/^\d{4}$/.test((data.zip || "").trim())) { setError("zip", messages.zip); ok = false; firstBad = firstBad || "zip"; } else setError("zip", "");
    if (firstBad) {
      var el = form.querySelector('[name="' + firstBad + '"]');
      if (el) el.focus();
    }
    return ok;
  }

  /*
   * Fejl ryddes, mens man skriver eller vælger, ikke når feltet mister fokus.
   * Ellers forsvinder fejlteksten i samme øjeblik, man trykker på knappen,
   * knappen hopper op, og trykket rammer ved siden af.
   */
  function clearOnInput(e) {
    if (e.target && e.target.name) setError(e.target.name, "");
  }
  form.addEventListener("input", clearOnInput);
  form.querySelectorAll('input[type="radio"]').forEach(function (r) {
    r.addEventListener("change", clearOnInput);
  });

  function newEventId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "lead-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    formError.hidden = true;

    var fd = new FormData(form);
    var data = {};
    fd.forEach(function (v, k) { data[k] = typeof v === "string" ? v.trim() : v; });

    if (!validate(data)) return;

    var consent = hasMarketingConsent();
    var eventId = newEventId();

    var payload = {
      timing: data.timing,
      user: data.user,
      financing: data.financing,
      name: data.name,
      phone: normalizePhone(data.phone),
      zip: data.zip,
      website: data.website || "",
      elapsed_ms: Date.now() - startedAt,
      page: body.getAttribute("data-page"),
      page_url: location.origin + location.pathname,
      attribution: attribution,
      consent_marketing: consent,
      event_id: eventId,
      fbp: consent ? getCookie("_fbp") : "",
      fbc: consent ? (getCookie("_fbc") || (attribution.fbclid ? "fb.1." + (attribution.landed_at || Date.now()) + "." + attribution.fbclid : "")) : ""
    };

    submitBtn.disabled = true;
    submitBtn.textContent = "Sender ...";

    fetch(form.getAttribute("action"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (json) {
          if (!res.ok || !json.ok) throw new Error(json.error || "save_failed");
          return json;
        });
      })
      .then(function (json) {
        /* Leadet er gemt. Først nu fyrer Lead i browseren, med samme event_id som serveren. */
        var go = function () { location.href = "/dk/tak/"; };
        if (consent && window.fbq && json.saved) {
          window.fbq("track", "Lead", { content_name: "Demo massagestol DK" }, { eventID: eventId });
          setTimeout(go, 500);
        } else {
          go();
        }
      })
      .catch(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = "Book en demo";
        formError.textContent = "Det gik ikke at sende formularen. Prøv igen, eller ring til os på 26 20 00 45.";
        formError.hidden = false;
        formError.scrollIntoView({ behavior: "smooth", block: "center" });
      });
  });
})();
