// Cookie consent for Google Analytics (Consent Mode v2). Every page sets, in its head, analytics_storage
// to "denied" unless the visitor accepted before (localStorage "cookie-consent"), and loads gtag.js. This
// script asks once, with Accept and Reject, keeps the answer and tells gtag. A "Cookie settings" button,
// added to the page's footer, asks again. The same file serves divengine.org and divengine.com. Nothing here sets a cookie by itself; until the visitor accepts,
// Google Analytics stores no cookie. No dependencies; the styles travel with the script so that every page
// gets the same notice whatever its stylesheet (a site can set the --cc-* colours). The notice speaks Dutch
// on pages whose <html lang> is nl, and links to the page's <link rel="privacy-policy"> when it has one.
(() => {
  const KEY = "cookie-consent";
  const TEXT = {
    en: {
      label: "Cookie consent",
      ask:
        "May we use Google Analytics cookies to count visits and see which pages are read? " +
        "Nothing is stored unless you accept, and you can change your mind under Cookie settings, at the foot of every page.",
      more: "Privacy statement",
      accept: "Accept",
      reject: "Reject",
      settings: "Cookie settings",
    },
    nl: {
      label: "Toestemming voor cookies",
      ask:
        "Mogen we cookies van Google Analytics gebruiken om bezoeken te tellen en te zien welke pagina's gelezen worden? " +
        "Er wordt niets opgeslagen tenzij u accepteert, en u kunt uw keuze wijzigen via Cookie-instellingen, onderaan elke pagina.",
      more: "Privacyverklaring",
      accept: "Accepteren",
      reject: "Weigeren",
      settings: "Cookie-instellingen",
    },
  };
  const t = TEXT[(document.documentElement.lang || "en").slice(0, 2).toLowerCase()] || TEXT.en;

  const read = () => {
    try {
      return window.localStorage.getItem(KEY);
    } catch (error) {
      return null;
    }
  };

  const save = (value) => {
    try {
      window.localStorage.setItem(KEY, value);
    } catch (error) {
      // Without storage the answer lasts for this page only.
    }
  };

  const tell = (granted) => {
    if (typeof window.gtag === "function") {
      window.gtag("consent", "update", { analytics_storage: granted ? "granted" : "denied" });
    }
  };

  const style = document.createElement("style");
  style.textContent = `
.cc-notice {
  position: fixed;
  z-index: 1000;
  left: 16px;
  right: 16px;
  bottom: 16px;
  max-width: 560px;
  margin: 0 auto;
  padding: 16px 18px;
  border-radius: 14px;
  border: 1px solid var(--cc-border, rgba(169, 183, 208, 0.35));
  background: var(--cc-bg, #0f1930);
  color: var(--cc-text, #e6ecf5);
  font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45);
}
.cc-notice p {
  margin: 0 0 12px;
}
.cc-notice a {
  color: inherit;
}
.cc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.cc-notice button,
.cc-settings {
  font: inherit;
  cursor: pointer;
}
.cc-notice button {
  min-height: 40px;
  padding: 8px 18px;
  border-radius: 999px;
  border: 1px solid rgba(169, 183, 208, 0.55);
  background: transparent;
  color: #ffffff;
  font-weight: 600;
}
.cc-notice .cc-accept {
  border-color: var(--cc-accent, #8fb4ff);
  background: var(--cc-accent, #8fb4ff);
  color: var(--cc-accent-text, #0b1426);
}
.cc-notice button:focus-visible,
.cc-settings:focus-visible {
  outline: 2px solid var(--cc-accent, #8fb4ff);
  outline-offset: 3px;
}
.cc-settings-wrap {
  margin: 16px;
  text-align: center;
}
.cc-settings {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  text-decoration: underline;
}
`;
  document.head.append(style);

  let notice = null;

  const close = () => {
    if (notice) {
      notice.remove();
      notice = null;
    }
  };

  const ask = (focus) => {
    if (notice) {
      return;
    }
    notice = document.createElement("div");
    notice.className = "cc-notice";
    notice.setAttribute("role", "region");
    notice.setAttribute("aria-label", t.label);
    const text = document.createElement("p");
    text.textContent = t.ask;
    const policy = document.querySelector('link[rel="privacy-policy"]');
    if (policy) {
      const link = document.createElement("a");
      link.href = policy.getAttribute("href");
      link.textContent = t.more;
      text.append(" ", link);
    }
    const actions = document.createElement("div");
    actions.className = "cc-actions";
    const accept = document.createElement("button");
    accept.type = "button";
    accept.className = "cc-accept";
    accept.textContent = t.accept;
    const reject = document.createElement("button");
    reject.type = "button";
    reject.textContent = t.reject;
    accept.addEventListener("click", () => {
      save("granted");
      tell(true);
      close();
    });
    reject.addEventListener("click", () => {
      save("denied");
      tell(false);
      close();
    });
    actions.append(accept, reject);
    notice.append(text, actions);
    document.body.append(notice);
    if (focus) {
      accept.focus();
    }
  };

  const start = () => {
    // The button goes into the footer's row of links when there is one, otherwise at the end of the page.
    const settings = document.createElement("button");
    settings.type = "button";
    settings.className = "cc-settings";
    settings.textContent = t.settings;
    settings.addEventListener("click", () => ask(true));
    const row = document.querySelector("footer .footer-links, footer .footer-bottom");
    if (row) {
      row.append(settings);
    } else {
      const wrap = document.createElement("p");
      wrap.className = "cc-settings-wrap";
      wrap.append(settings);
      (document.querySelector("footer") || document.body).append(wrap);
    }
    const answer = read();
    if (answer !== "granted" && answer !== "denied") {
      ask(false);
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && notice && notice.contains(document.activeElement)) {
      close();
    }
  });
})();
