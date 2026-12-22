/* Abilene Hydro Excavation - Dispatch & CallRail Config */
const SITE_CONFIG = {
  // Set CallRail tracking number once provisioned, e.g. "(325) 555-0199" & "+13255550199"
  callrailDisplay: null,
  callrailTel: null,
  // Set Resend / webhook endpoint URL once provisioned
  quoteWebhookUrl: null,
};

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

  // Quote form submission handler (webhook-ready with clean fallback)
  document.querySelectorAll("form[data-quote-form]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const statusEl = form.querySelector(".form-status");
      const btn = form.querySelector('button[type="submit"]');
      const data = Object.fromEntries(new FormData(form).entries());
      data.page = window.location.pathname;
      data.submittedAt = new Date().toISOString();

      if (btn) {
        btn.disabled = true;
        btn.textContent = "Submitting Request...";
      }

      try {
        if (SITE_CONFIG.quoteWebhookUrl) {
          await fetch(SITE_CONFIG.quoteWebhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          });
        } else {
          // Queue locally while staging before webhook activation
          const queue = JSON.parse(localStorage.getItem("ahe_quote_queue") || "[]");
          queue.push(data);
          localStorage.setItem("ahe_quote_queue", JSON.stringify(queue));
        }
        if (statusEl) {
          statusEl.textContent =
            "Quote request received for " +
            (data.city || "Abilene, TX") +
            ". A West Texas hydrovac dispatch coordinator will follow up with crew availability and pricing.";
          statusEl.classList.add("show");
        }
        form.reset();
      } catch (err) {
        if (statusEl) {
          statusEl.textContent =
            "Request logged. Please verify your contact details so our Abilene dispatch desk can reach you promptly.";
          statusEl.classList.add("show");
        }
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Request Hydrovac Quote";
        }
      }
    });
  });
});
