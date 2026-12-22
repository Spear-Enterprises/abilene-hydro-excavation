/* Abilene Hydro Excavation - Dispatch & CallRail Config */
const SITE_CONFIG = {
  // Set CallRail tracking number once provisioned, e.g. "(325) 555-0199" & "+13255550199"
  callrailDisplay: null,
  callrailTel: null,
  // Free quote-form email delivery through FormSubmit. No API key or secret is needed.
  formEndpoint: "https://formsubmit.co/ajax/BrittanyJSpear@icloud.com",
  siteDomain: "abilenehydroexcavation.com",
  siteName: "Abilene Hydro Excavation",
  leadStoreKey: "ahe_quote_queue",
};

function aheShowStatus(statusEl, kind, message) {
  if (!statusEl) return;
  statusEl.textContent = message;
  statusEl.classList.add("show");
  if (kind === "err") {
    statusEl.style.background = "#fdecea";
    statusEl.style.color = "#7f1d1d";
    statusEl.style.borderColor = "#f2b8b5";
  } else {
    statusEl.style.background = "";
    statusEl.style.color = "";
    statusEl.style.borderColor = "";
  }
}

function aheValidate(form) {
  let ok = true;
  let firstBad = null;
  form.querySelectorAll("input, select, textarea").forEach((f) => {
    if (f.type === "hidden" || f.name === "company_website") return;
    const v = (f.value || "").trim();
    let bad = false;
    if (f.hasAttribute("required") && !v) bad = true;
    else if (f.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) bad = true;
    else if (f.type === "tel" && v && v.replace(/\D/g, "").length < 10) bad = true;
    f.style.borderColor = bad ? "#b3261e" : "";
    f.setAttribute("aria-invalid", bad ? "true" : "false");
    if (bad && !firstBad) firstBad = f;
    if (bad) ok = false;
  });
  if (firstBad) firstBad.focus();
  return ok;
}

function aheSaveLocal(lead) {
  try {
    const queue = JSON.parse(localStorage.getItem(SITE_CONFIG.leadStoreKey) || "[]");
    queue.push(lead);
    localStorage.setItem(SITE_CONFIG.leadStoreKey, JSON.stringify(queue));
  } catch (e) {
    /* storage unavailable */
  }
}

document.addEventListener("DOMContentLoaded", () => {
  // Mobile nav toggle
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.querySelector(".nav-links");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  // CallRail one-line swap for all click-to-call slots
  if (SITE_CONFIG.callrailDisplay && SITE_CONFIG.callrailTel) {
    document.querySelectorAll("[data-callrail-slot]").forEach((el) => {
      el.textContent = "Call Dispatch: " + SITE_CONFIG.callrailDisplay;
      if (el.tagName === "A") {
        el.setAttribute("href", "tel:" + SITE_CONFIG.callrailTel);
      }
    });
  }

  // Quote form submission handler (FormSubmit email delivery with local backup)
  document.querySelectorAll("form[data-quote-form]").forEach((form) => {
    form.addEventListener("input", (e) => {
      if (e.target && e.target.getAttribute && e.target.getAttribute("aria-invalid") === "true") {
        e.target.style.borderColor = "";
        e.target.setAttribute("aria-invalid", "false");
      }
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const statusEl = form.querySelector(".form-status");
      const btn = form.querySelector('button[type="submit"]');

      // Honeypot: silently ignore bots
      const hp = form.querySelector('[name="company_website"]');
      if (hp && hp.value) return;

      if (!aheValidate(form)) {
        aheShowStatus(statusEl, "err", "Please check the highlighted fields. Your name, a 10-digit phone number, a valid email, the service, and the jobsite city are required.");
        return;
      }

      const data = {};
      new FormData(form).forEach((value, key) => {
        if (key !== "company_website") data[key] = String(value).trim();
      });
      const now = new Date();
      data.lead_id = "AHE-" + now.getTime().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
      data.submitted_at = now.toISOString();
      data.submitted_at_local = now.toLocaleString("en-US", { timeZone: "America/Chicago" }) + " CT";
      data.page = window.location.pathname;
      data.page_url = window.location.href;
      data.site_domain = SITE_CONFIG.siteDomain;
      data.referrer = document.referrer || "";

      const payload = Object.assign({}, data, {
        _subject: "New Quote Request - " + SITE_CONFIG.siteName + " (" + data.lead_id + ")",
        _template: "table",
        _captcha: "false",
      });
      if (data.email) payload._replyto = data.email;

      const originalLabel = btn ? btn.textContent : "";
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Sending...";
      }

      try {
        const res = await fetch(SITE_CONFIG.formEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        let body = {};
        try { body = await res.json(); } catch (parseErr) { body = {}; }
        if (body && String(body.success) === "false") throw new Error("FormSubmit declined the submission");
        data.delivery = "sent";
        aheSaveLocal(data);
        form.reset();
        aheShowStatus(
          statusEl,
          "ok",
          "Thank you. Your quote request (" + data.lead_id + ") for " + (data.city || "Abilene, TX") +
            " was received on " + data.submitted_at_local +
            ". A West Texas hydrovac dispatch coordinator will follow up with crew availability and pricing."
        );
      } catch (err) {
        data.delivery = "failed_saved_locally";
        aheSaveLocal(data);
        aheShowStatus(
          statusEl,
          "err",
          "We could not send your request right now. Your details were saved on this device. Please try again in a few minutes."
        );
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = originalLabel || "Request Hydrovac Quote";
        }
      }
    });
  });
});
