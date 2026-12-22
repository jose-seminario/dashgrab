(function () {
  "use strict";

  var COPY = {
    es: {
      scanning: "Escaneando pestaña…",
      rescan: "Reescanear",
      unsupported: "Abre una publicación, Reel o video de Instagram o Facebook y vuelve a pulsar el ícono de DashGrab.",
      noneFound: "No se detectó video ni foto todavía. Reproduce un segundo el video o recarga la página y pulsa Reescanear.",
      found: "{site} · {n} encontrados",
      foundOne: "{site} · 1 encontrado",
      dl: "Descargar",
      done: "Guardado",
      dlAll: "Descargar todo ({n})",
      video: "VIDEO",
      photo: "FOTO",
      foot: "Usa tu propia conexión · Sin anuncios"
    },
    en: {
      scanning: "Scanning tab…",
      rescan: "Rescan",
      unsupported: "Open an Instagram or Facebook post, Reel, or video and click the DashGrab icon again.",
      noneFound: "No video or photo found yet. Play the video for a second or refresh the page and click Rescan.",
      found: "{site} · {n} found",
      foundOne: "{site} · 1 found",
      dl: "Download",
      done: "Saved",
      dlAll: "Download all ({n})",
      video: "VIDEO",
      photo: "PHOTO",
      foot: "Uses your own connection · Ad-free"
    }
  };

  var state = {
    lang: "es",
    theme: "light",
    items: [],
    platform: ""
  };

  var els = {
    siteLabel: document.getElementById("site-label"),
    rescanBtn: document.getElementById("rescan-btn"),
    emptyMsg: document.getElementById("empty-msg"),
    resultsWrap: document.getElementById("results-wrap"),
    dlAllBtn: document.getElementById("dl-all-btn"),
    grid: document.getElementById("grid"),
    langToggle: document.getElementById("lang-toggle"),
    themeToggle: document.getElementById("theme-toggle"),
    footNote: document.getElementById("foot-note")
  };

  function t() {
    return COPY[state.lang];
  }

  function initPrefs() {
    try {
      var savedLang = localStorage.getItem("dashgrab-ext-lang");
      if (savedLang === "es" || savedLang === "en") state.lang = savedLang;
      else state.lang = (navigator.language || "es").toLowerCase().startsWith("es") ? "es" : "en";

      var savedTheme = localStorage.getItem("dashgrab-ext-theme");
      if (savedTheme === "dark" || savedTheme === "light") state.theme = savedTheme;
    } catch (e) {}
    applyTheme(state.theme);
    applyStaticCopy();
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem("dashgrab-ext-theme", theme); } catch (e) {}
  }

  function applyStaticCopy() {
    var d = t();
    els.langToggle.textContent = state.lang.toUpperCase();
    els.rescanBtn.textContent = d.rescan;
    els.footNote.textContent = d.foot;
  }

  function downloadFile(item, idx, btn) {
    var stamp = Date.now().toString().slice(-5);
    var site = state.platform || "media";
    var filename = "dashgrab-" + site + "-" + String(idx + 1).padStart(2, "0") + "-" + stamp + "." + (item.ext || (item.kind === "video" ? "mp4" : "jpg"));
    chrome.downloads.download({ url: item.url, filename: filename, saveAs: false }, function () {
      if (btn) {
        btn.classList.add("is-done");
        btn.textContent = t().done;
      }
    });
  }

  function renderResults(platform, items) {
    state.platform = platform;
    state.items = items || [];
    var d = t();

    if (platform === "unsupported") {
      els.siteLabel.textContent = "DashGrab";
      els.resultsWrap.hidden = true;
      els.emptyMsg.hidden = false;
      els.emptyMsg.textContent = d.unsupported;
      return;
    }

    var siteName = platform === "instagram" ? "Instagram" : "Facebook";
    if (state.items.length === 0) {
      els.siteLabel.textContent = siteName;
      els.resultsWrap.hidden = true;
      els.emptyMsg.hidden = false;
      els.emptyMsg.textContent = d.noneFound;
      return;
    }

    els.emptyMsg.hidden = true;
    els.resultsWrap.hidden = false;
    els.siteLabel.textContent =
      state.items.length === 1
        ? d.foundOne.replace("{site}", siteName)
        : d.found.replace("{site}", siteName).replace("{n}", String(state.items.length));

    if (state.items.length >= 2) {
      els.dlAllBtn.hidden = false;
      els.dlAllBtn.textContent = d.dlAll.replace("{n}", String(state.items.length));
    } else {
      els.dlAllBtn.hidden = true;
    }

    els.grid.innerHTML = "";
    state.items.forEach(function (item, idx) {
      var card = document.createElement("div");
      card.className = "card";

      var thumb = document.createElement("div");
      thumb.className = "thumb";

      if (item.kind === "video") {
        var vid = document.createElement("video");
        vid.src = item.url + "#t=0.1";
        vid.preload = "metadata";
        vid.muted = true;
        vid.playsInline = true;
        thumb.appendChild(vid);
      } else {
        var img = document.createElement("img");
        img.src = item.url;
        img.loading = "lazy";
        img.alt = String(idx + 1);
        thumb.appendChild(img);
      }

      var badge = document.createElement("span");
      badge.className = "badge";
      var label = item.kind === "video" ? d.video : d.photo;
      badge.textContent = item.quality ? label + " · " + item.quality : label;
      thumb.appendChild(badge);

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dl-btn";
      btn.textContent = d.dl;
      btn.addEventListener("click", function () {
        downloadFile(item, idx, btn);
      });

      card.appendChild(thumb);
      card.appendChild(btn);
      els.grid.appendChild(card);
    });
  }

  function scanActiveTab() {
    els.siteLabel.textContent = t().scanning;
    els.emptyMsg.hidden = true;
    els.resultsWrap.hidden = true;

    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var tab = tabs && tabs[0];
      if (!tab || !tab.id || !tab.url || (!tab.url.startsWith("http://") && !tab.url.startsWith("https://"))) {
        renderResults("unsupported", []);
        return;
      }

      chrome.scripting.executeScript(
        { target: { tabId: tab.id }, files: ["extractor.js"] },
        function (results) {
          if (chrome.runtime.lastError || !results || !results[0] || !results[0].result) {
            renderResults("unsupported", []);
            return;
          }
          var res = results[0].result;
          renderResults(res.platform || "unsupported", res.items || []);
        }
      );
    });
  }

  els.rescanBtn.addEventListener("click", scanActiveTab);

  els.dlAllBtn.addEventListener("click", function () {
    state.items.forEach(function (item, idx) {
      downloadFile(item, idx, null);
    });
  });

  els.langToggle.addEventListener("click", function () {
    state.lang = state.lang === "es" ? "en" : "es";
    try { localStorage.setItem("dashgrab-ext-lang", state.lang); } catch (e) {}
    applyStaticCopy();
    if (state.platform) renderResults(state.platform, state.items);
  });

  els.themeToggle.addEventListener("click", function () {
    applyTheme(state.theme === "dark" ? "light" : "dark");
  });

  initPrefs();
  scanActiveTab();
})();
