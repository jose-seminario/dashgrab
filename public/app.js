(function () {
  "use strict";

  var API_BASE = (window.DASHGRAB_API_BASE || "").replace(/\/+$/, "");

  var I18N = {
    es: {
      pageTitle: "DashGrab",
      headline: "Videos, fotos y audio en máxima calidad.",
      subtitle: "Sin anuncios, sin ventanas emergentes, sin rastreo.",
      supportedLine: "Compatible en web: TikTok · YouTube · X · Reddit · Pinterest · Twitch · SoundCloud · Vimeo",
      sitesList: "TikTok · YouTube · X · Reddit · Pinterest · Twitch · SoundCloud · Vimeo · Bluesky",
      urlLabel: "Enlace del video, foto o audio",
      placeholder: "Pega un enlace de TikTok, YouTube, X, Reddit, Pinterest…",
      paste: "Pegar",
      clear: "Limpiar",
      videoTitle: "Descargar video",
      videoMeta: "o foto / carrusel · máx. calidad",
      audioTitle: "Descargar audio",
      audioMeta: "MP3 · 320 kbps",
      themeLabel: "Cambiar a modo oscuro",
      themeLabelDark: "Cambiar a modo claro",
      footnote: "Libre de anuncios · Código abierto",
      serverChecking: "Conectando",
      serverWaking: "Encendiendo",
      serverReady: "Listo",
      serverOffline: "Sin respuesta",
      wakeBanner:
        "Despertando el servidor gratuito… puede tardar entre 30 y 60 segundos la primera vez. Puedes ir pegando tu enlace.",
      waitingWake: "Esperando a que encienda el servidor…",
      detectedSuffix: "detectado",
      hintVideoAudio: "video o audio en máxima calidad",
      hintPhoto: "video, foto o carrusel en máxima calidad",
      hintAudioOnly: "audio en máxima calidad",
      hintUseExt: "para IG y Facebook usa la extensión gratuita de abajo",
      invalidUrl: "Ese enlace no parece válido. Revisa que empiece por https://",
      emptyUrl: "Pega primero un enlace para descargar.",
      workingVideo: "Extrayendo en máxima calidad…",
      workingAudio: "Convirtiendo audio a MP3 320 kbps…",
      doneVideo: "Descarga lista (video).",
      donePhoto: "Descarga lista (foto).",
      doneGallery: "Descarga lista (carrusel en ZIP).",
      doneGalleryReady: "Elige qué archivo bajar o descarga todo junto.",
      doneAudio: "Descarga lista (MP3 320 kbps).",
      galleryCount: "{n} elementos encontrados",
      galleryDownloadAll: "Descargar todo (.zip)",
      galleryPreparingZip: "Preparando ZIP…",
      galleryDownloadItem: "Descargar",
      galleryDownloading: "Bajando…",
      galleryVideoTag: "VIDEO",
      extDownload: "Descargar extensión",
      extNote: "solo para IG y Facebook · PC",
      extGuide: "Guía de instalación",
      errors: {
        empty_url: "Pega primero un enlace.",
        invalid_url: "El enlace no es válido.",
        invalid_mode: "Opción de descarga no válida.",
        server_busy: "El servidor está atendiendo otras descargas. Intenta en unos segundos.",
        gallery_expired: "Esta galería expiró por tiempo. Vuelve a pulsar Descargar video.",
        rate_limited:
          "Esta red social limitó temporalmente la IP compartida del servidor gratuito (error 429). Para Instagram o Facebook usa la extensión gratuita aquí abajo.",
        bot_check:
          "Esta red social pidió verificación anti-bot al servidor gratuito. Suele pasar con YouTube o Instagram en la nube; TikTok, X y Reddit suelen ir normal.",
        private_or_login:
          "Esta publicación es privada, requiere iniciar sesión o tiene restricción de edad.",
        too_large: "El archivo supera el tamaño máximo permitido por el servidor gratuito (250 MB).",
        timeout: "La descarga tardó demasiado y se canceló. Intenta de nuevo.",
        unsupported: "Este enlace todavía no es compatible.",
        not_found: "No se encontró el contenido. Puede que haya sido eliminado o el enlace sea incorrecto.",
        no_audio: "No se encontró pista de audio en este enlace.",
        missing_tool: "Falta una herramienta en el servidor para procesar este enlace.",
        network_error: "No se pudo conectar con el servidor. Espera unos segundos e inténtalo de nuevo.",
        download_failed: "No se pudo descargar este enlace. Verifica que sea público e intenta otra vez.",
        server_error: "Hubo un problema interno en el servidor. Intenta de nuevo."
      }
    },
    en: {
      pageTitle: "DashGrab",
      headline: "Videos, photos & audio in max quality.",
      subtitle: "No ads, no pop-ups, no tracking.",
      supportedLine: "Supported on web: TikTok · YouTube · X · Reddit · Pinterest · Twitch · SoundCloud · Vimeo",
      sitesList: "TikTok · YouTube · X · Reddit · Pinterest · Twitch · SoundCloud · Vimeo · Bluesky",
      urlLabel: "Video, photo or audio link",
      placeholder: "Paste a link from TikTok, YouTube, X, Reddit, Pinterest…",
      paste: "Paste",
      clear: "Clear",
      videoTitle: "Download video",
      videoMeta: "or photo / carousel · max quality",
      audioTitle: "Download audio",
      audioMeta: "MP3 · 320 kbps",
      themeLabel: "Switch to dark mode",
      themeLabelDark: "Switch to light mode",
      footnote: "Ad-free · Open source",
      serverChecking: "Connecting",
      serverWaking: "Waking up",
      serverReady: "Ready",
      serverOffline: "Unreachable",
      wakeBanner:
        "Waking up the free server… the first visit can take 30–60 seconds. Feel free to paste your link already.",
      waitingWake: "Waiting for the server to wake up…",
      detectedSuffix: "detected",
      hintVideoAudio: "video or audio in max quality",
      hintPhoto: "video, photo or carousel in max quality",
      hintAudioOnly: "audio in max quality",
      hintUseExt: "for IG & Facebook, use the free extension below",
      invalidUrl: "That link does not look valid. Make sure it starts with https://",
      emptyUrl: "Paste a link first.",
      workingVideo: "Extracting in max quality…",
      workingAudio: "Converting audio to MP3 320 kbps…",
      doneVideo: "Download started (video).",
      donePhoto: "Download started (photo).",
      doneGallery: "Download started (ZIP gallery).",
      doneGalleryReady: "Pick any item below or download all at once.",
      doneAudio: "Download started (MP3 320 kbps).",
      galleryCount: "{n} items found",
      galleryDownloadAll: "Download all (.zip)",
      galleryPreparingZip: "Building ZIP…",
      galleryDownloadItem: "Download",
      galleryDownloading: "Saving…",
      galleryVideoTag: "VIDEO",
      extDownload: "Download extension",
      extNote: "IG & Facebook only · PC",
      extGuide: "Install guide",
      errors: {
        empty_url: "Paste a link first.",
        invalid_url: "Invalid link.",
        invalid_mode: "Invalid download mode.",
        server_busy: "The server is busy with other downloads. Try again in a few seconds.",
        gallery_expired: "This gallery expired. Click Download video again.",
        rate_limited:
          "This network temporarily rate-limited the free server's shared IP (HTTP 429). For Instagram or Facebook, use the free extension below.",
        bot_check:
          "This network asked the free cloud server for an anti-bot check. This happens sometimes on YouTube or Instagram; TikTok, X and Reddit usually work fine.",
        private_or_login:
          "This post is private, requires login, or is age-restricted.",
        too_large: "This file exceeds the free server limit (250 MB).",
        timeout: "The download took too long and timed out. Please try again.",
        unsupported: "This link is not supported yet.",
        not_found: "Media not found. It may have been deleted or the link is wrong.",
        no_audio: "No audio stream was found for this link.",
        missing_tool: "A required tool is missing on the server.",
        network_error: "Could not reach the server. Wait a few seconds and try again.",
        download_failed: "Could not download this link. Make sure it is public and try again.",
        server_error: "Something went wrong on the server. Please try again."
      }
    }
  };

  var ICONS = {
    youtube:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9.5l5 2.5-5 2.5v-5z" fill="currentColor" stroke="none"/></svg>',
    tiktok:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4v11.5a3.5 3.5 0 1 1-3-3.46"/><path d="M14 4c.6 2.6 2.5 4.5 5 4.8"/></svg>',
    instagram:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
    facebook:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V21"/><path d="M6 12h8"/></svg>',
    x:
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4l16 16M20 4L4 20"/></svg>',
    reddit:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="13" r="6"/><circle cx="9.8" cy="12.5" r="0.9" fill="currentColor" stroke="none"/><circle cx="14.2" cy="12.5" r="0.9" fill="currentColor" stroke="none"/><path d="M12 7l1.5-3.5L17 4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pinterest:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M10.5 18l2-8"/><path d="M9.5 12a3 3 0 1 1 5.5 1.5c-.6 1.2-2 1.7-3.2 1"/></svg>',
    audio:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    web:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>',
    warn:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.2v.1"/></svg>'
  };

  var state = {
    lang: "es",
    theme: document.documentElement.getAttribute("data-theme") || "light",
    server: "checking", // checking | waking | ready | offline
    busy: false,
    timerId: null,
    startedAt: 0,
    gallery: null
  };

  var els = {
    headline: document.getElementById("headline"),
    subtitle: document.getElementById("subtitle"),
    supportedLine: document.getElementById("supported-line"),
    sitesList: document.getElementById("sites-list"),
    urlLabel: document.getElementById("url-label"),
    input: document.getElementById("url-input"),
    inputAction: document.getElementById("input-action-btn"),
    detectedLine: document.getElementById("detected-line"),
    platformIcon: document.getElementById("platform-icon"),
    platformName: document.getElementById("platform-name"),
    platformHint: document.getElementById("platform-hint"),
    btnVideo: document.getElementById("btn-video"),
    btnAudio: document.getElementById("btn-audio"),
    btnVideoTitle: document.getElementById("btn-video-title"),
    btnVideoMeta: document.getElementById("btn-video-meta"),
    btnAudioTitle: document.getElementById("btn-audio-title"),
    btnAudioMeta: document.getElementById("btn-audio-meta"),
    feedback: document.getElementById("feedback"),
    feedbackText: document.getElementById("feedback-text"),
    feedbackMeta: document.getElementById("feedback-meta"),
    serverPill: document.getElementById("server-pill"),
    serverPillText: document.getElementById("server-pill-text"),
    wakeNotice: document.getElementById("wake-notice"),
    wakeNoticeText: document.getElementById("wake-notice-text"),
    themeToggle: document.getElementById("theme-toggle"),
    metaTheme: document.getElementById("meta-theme-color"),
    footnote: document.getElementById("footnote"),
    gallerySection: document.getElementById("gallery-section"),
    galleryCount: document.getElementById("gallery-count"),
    galleryAllBtn: document.getElementById("gallery-all-btn"),
    galleryAllText: document.getElementById("gallery-all-text"),
    galleryGrid: document.getElementById("gallery-grid"),
    extDownloadText: document.getElementById("ext-download-text"),
    extNote: document.getElementById("ext-note"),
    extGuideText: document.getElementById("ext-guide-text"),
    langBtns: document.querySelectorAll(".lang-btn"),
    form: document.getElementById("grab-form")
  };

  function t() {
    return I18N[state.lang];
  }

  function loadInitialLang() {
    try {
      var saved = localStorage.getItem("dashgrab-lang");
      if (saved === "es" || saved === "en") return saved;
    } catch (e) {}
    var nav = (navigator.language || "es").toLowerCase();
    return nav.startsWith("es") ? "es" : "en";
  }

  function applyLang(lang) {
    state.lang = lang;
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("dashgrab-lang", lang);
    } catch (e) {}

    var d = t();
    els.headline.textContent = d.headline;
    els.subtitle.textContent = d.subtitle;
    if (els.supportedLine) els.supportedLine.textContent = d.supportedLine;
    if (els.sitesList) els.sitesList.textContent = d.sitesList;
    els.urlLabel.textContent = d.urlLabel;
    els.input.placeholder = d.placeholder;
    els.btnVideoTitle.textContent = d.videoTitle;
    els.btnVideoMeta.textContent = d.videoMeta;
    els.btnAudioTitle.textContent = d.audioTitle;
    els.btnAudioMeta.textContent = d.audioMeta;
    els.wakeNoticeText.textContent = d.wakeBanner;
    els.footnote.textContent = d.footnote;
    if (els.extDownloadText) els.extDownloadText.textContent = d.extDownload;
    if (els.extNote) els.extNote.textContent = d.extNote;
    if (els.extGuideText) els.extGuideText.textContent = d.extGuide;

    els.langBtns.forEach(function (btn) {
      var active = btn.getAttribute("data-lang") === lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    updateThemeLabel();
    updateInputAction();
    updateServerUI();
    updateDetection();
    if (state.gallery) {
      renderGallery(state.gallery);
    }
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    if (els.metaTheme) {
      els.metaTheme.setAttribute("content", theme === "dark" ? "#121110" : "#F3EFE6");
    }
    try {
      localStorage.setItem("dashgrab-theme", theme);
    } catch (e) {}
    updateThemeLabel();
  }

  function updateThemeLabel() {
    var d = t();
    var label = state.theme === "dark" ? d.themeLabelDark : d.themeLabel;
    els.themeToggle.setAttribute("aria-label", label);
    els.themeToggle.setAttribute("title", label);
  }

  function updateInputAction() {
    var d = t();
    els.inputAction.textContent = els.input.value.trim() ? d.clear : d.paste;
  }

  function updateServerUI() {
    var d = t();
    els.serverPill.setAttribute("data-state", state.server);
    if (state.server === "ready") {
      els.serverPillText.textContent = d.serverReady;
      els.wakeNotice.hidden = true;
    } else if (state.server === "waking") {
      els.serverPillText.textContent = d.serverWaking;
      els.wakeNotice.hidden = false;
    } else if (state.server === "offline") {
      els.serverPillText.textContent = d.serverOffline;
      els.wakeNotice.hidden = false;
    } else {
      els.serverPillText.textContent = d.serverChecking;
      els.wakeNotice.hidden = true;
    }
  }

  // Instant client-side platform detection (mirrors src/detect.rs)
  function hostMatches(host, domain) {
    return host === domain || host.endsWith("." + domain);
  }

  function detectClient(raw) {
    var trimmed = raw.trim();
    if (!trimmed) return null;

    var candidate =
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? trimmed
        : trimmed.includes(".") && !trimmed.includes(":")
        ? "https://" + trimmed
        : null;

    if (!candidate) return { valid: false };

    var parsed;
    try {
      parsed = new URL(candidate);
    } catch (e) {
      return { valid: false };
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false };
    }

    var host = parsed.hostname.toLowerCase();
    var path = parsed.pathname.toLowerCase();
    if (!host || !host.includes(".") || host === "localhost") {
      return { valid: false };
    }

    var platform = "web";
    var label = "Web";
    var hint = "photo_possible";

    if (hostMatches(host, "youtube.com") || hostMatches(host, "youtu.be") || hostMatches(host, "youtube-nocookie.com")) {
      platform = "youtube";
      label = hostMatches(host, "music.youtube.com") ? "YouTube Music" : "YouTube";
      hint = hostMatches(host, "music.youtube.com") ? "audio_only" : "video_audio";
    } else if (hostMatches(host, "tiktok.com") || hostMatches(host, "vm.tiktok.com")) {
      platform = "tiktok";
      label = "TikTok";
      hint = path.includes("/photo/") ? "photo_possible" : "video_audio";
    } else if (hostMatches(host, "instagram.com") || hostMatches(host, "instagr.am")) {
      platform = "instagram";
      label = "Instagram";
      hint = path.includes("/p/") || path.includes("/stories/") ? "photo_possible" : "video_audio";
    } else if (hostMatches(host, "facebook.com") || hostMatches(host, "fb.watch") || hostMatches(host, "fb.com")) {
      platform = "facebook";
      label = "Facebook";
      hint = "photo_possible";
    } else if (hostMatches(host, "x.com") || hostMatches(host, "twitter.com") || hostMatches(host, "t.co") || hostMatches(host, "fxtwitter.com") || hostMatches(host, "vxtwitter.com")) {
      platform = "x";
      label = "X (Twitter)";
      hint = "photo_possible";
    } else if (hostMatches(host, "reddit.com") || hostMatches(host, "redd.it") || hostMatches(host, "v.redd.it") || hostMatches(host, "i.redd.it")) {
      platform = "reddit";
      label = "Reddit";
      hint = "photo_possible";
    } else if (hostMatches(host, "pinterest.com") || hostMatches(host, "pin.it")) {
      platform = "pinterest";
      label = "Pinterest";
      hint = "photo_possible";
    } else if (hostMatches(host, "threads.net") || hostMatches(host, "threads.com")) {
      platform = "threads";
      label = "Threads";
      hint = "photo_possible";
    } else if (hostMatches(host, "twitch.tv")) {
      platform = "twitch";
      label = "Twitch";
      hint = "video_audio";
    } else if (hostMatches(host, "soundcloud.com") || hostMatches(host, "on.soundcloud.com")) {
      platform = "soundcloud";
      label = "SoundCloud";
      hint = "audio_only";
    } else if (hostMatches(host, "vimeo.com")) {
      platform = "vimeo";
      label = "Vimeo";
      hint = "video_audio";
    } else if (hostMatches(host, "dailymotion.com") || hostMatches(host, "dai.ly")) {
      platform = "dailymotion";
      label = "Dailymotion";
      hint = "video_audio";
    } else if (hostMatches(host, "bilibili.com") || hostMatches(host, "b23.tv")) {
      platform = "bilibili";
      label = "Bilibili";
      hint = "video_audio";
    } else if (hostMatches(host, "bsky.app")) {
      platform = "bluesky";
      label = "Bluesky";
      hint = "photo_possible";
    } else if (hostMatches(host, "tumblr.com")) {
      platform = "tumblr";
      label = "Tumblr";
      hint = "photo_possible";
    }

    return { valid: true, platform: platform, label: label, hint: hint, url: parsed.toString() };
  }

  function updateDetection() {
    var d = t();
    var res = detectClient(els.input.value);
    if (!res) {
      els.detectedLine.hidden = true;
      els.detectedLine.classList.remove("is-invalid");
      return;
    }

    els.detectedLine.hidden = false;
    if (!res.valid) {
      els.detectedLine.classList.add("is-invalid");
      els.platformIcon.innerHTML = ICONS.warn;
      els.platformName.textContent = d.invalidUrl;
      els.platformHint.textContent = "";
      var sep = els.detectedLine.querySelector(".platform-sep");
      if (sep) sep.hidden = true;
      return;
    }

    els.detectedLine.classList.remove("is-invalid");
    var sepEl = els.detectedLine.querySelector(".platform-sep");
    if (sepEl) sepEl.hidden = false;

    var iconKey =
      res.platform === "soundcloud"
        ? "audio"
        : ICONS[res.platform]
        ? res.platform
        : "web";

    els.platformIcon.innerHTML = ICONS[iconKey];
    els.platformName.textContent = res.label + " " + d.detectedSuffix;

    if (res.platform === "instagram" || res.platform === "facebook" || res.platform === "threads") {
      els.platformHint.textContent = d.hintUseExt;
    } else if (res.hint === "audio_only") {
      els.platformHint.textContent = d.hintAudioOnly;
    } else if (res.hint === "photo_possible") {
      els.platformHint.textContent = d.hintPhoto;
    } else {
      els.platformHint.textContent = d.hintVideoAudio;
    }
  }

  function setFeedback(tone, text, meta) {
    els.feedback.hidden = false;
    els.feedback.setAttribute("data-tone", tone);
    els.feedbackText.textContent = text;
    els.feedbackMeta.textContent = meta || "";
  }

  function hideFeedback() {
    els.feedback.hidden = true;
    els.feedbackText.textContent = "";
    els.feedbackMeta.textContent = "";
  }

  function startTimer() {
    stopTimer();
    state.startedAt = Date.now();
    state.timerId = window.setInterval(function () {
      var secs = Math.floor((Date.now() - state.startedAt) / 1000);
      els.feedbackMeta.textContent = secs + "s";
    }, 500);
  }

  function stopTimer() {
    if (state.timerId) {
      window.clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function setBusy(busy, activeMode) {
    state.busy = busy;
    els.btnVideo.disabled = busy;
    els.btnAudio.disabled = busy;
    els.btnVideo.classList.toggle("is-loading", busy && activeMode === "video");
    els.btnAudio.classList.toggle("is-loading", busy && activeMode === "audio");
  }

  function extractFilename(disposition, fallback) {
    if (!disposition) return fallback;
    var utf8Match = disposition.match(/filename\*=UTF-8''([^;\n]+)/i);
    if (utf8Match && utf8Match[1]) {
      try {
        return decodeURIComponent(utf8Match[1].trim());
      } catch (e) {}
    }
    var asciiMatch = disposition.match(/filename="([^"]+)"/i);
    if (asciiMatch && asciiMatch[1]) {
      return asciiMatch[1].trim();
    }
    return fallback;
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return "";
    if (bytes < 1024 * 1024) {
      return (bytes / 1024).toFixed(0) + " KB";
    }
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function hideGallery() {
    state.gallery = null;
    els.gallerySection.hidden = true;
    els.galleryGrid.innerHTML = "";
    els.galleryAllBtn.disabled = false;
  }

  function renderGallery(galleryData) {
    state.gallery = galleryData;
    var d = t();
    var items = galleryData.items || [];
    els.galleryCount.textContent = d.galleryCount.replace("{n}", String(items.length));
    els.galleryAllText.textContent = d.galleryDownloadAll;
    els.galleryAllBtn.disabled = false;
    els.galleryGrid.innerHTML = "";

    items.forEach(function (item, idx) {
      var card = document.createElement("div");
      card.className = "gallery-item";

      var thumb = document.createElement("div");
      thumb.className = "gallery-thumb";

      var mediaUrl = API_BASE + item.url;
      if (item.kind === "video") {
        var vid = document.createElement("video");
        vid.src = mediaUrl + "#t=0.1";
        vid.preload = "metadata";
        vid.muted = true;
        vid.playsInline = true;
        thumb.appendChild(vid);

        var badge = document.createElement("span");
        badge.className = "gallery-badge";
        badge.textContent = d.galleryVideoTag;
        thumb.appendChild(badge);
      } else {
        var img = document.createElement("img");
        img.src = mediaUrl;
        img.loading = "lazy";
        img.alt = String(idx + 1).padStart(2, "0");
        thumb.appendChild(img);
      }

      var bar = document.createElement("div");
      bar.className = "gallery-item-bar";

      var indexLabel = document.createElement("span");
      indexLabel.className = "gallery-item-index";
      indexLabel.textContent = String(idx + 1).padStart(2, "0") + (item.ext ? " · " + item.ext.toUpperCase() : "");

      var dlBtn = document.createElement("button");
      dlBtn.type = "button";
      dlBtn.className = "gallery-item-dl";
      dlBtn.textContent = d.galleryDownloadItem;
      dlBtn.addEventListener("click", function () {
        downloadGallerySingle(mediaUrl + "?dl=1", item.filename, dlBtn);
      });

      bar.appendChild(indexLabel);
      bar.appendChild(dlBtn);
      card.appendChild(thumb);
      card.appendChild(bar);
      els.galleryGrid.appendChild(card);
    });

    els.gallerySection.hidden = false;
  }

  async function downloadGallerySingle(url, fallbackName, btn) {
    var d = t();
    btn.disabled = true;
    btn.textContent = d.galleryDownloading;

    try {
      var res = await fetch(url);
      if (!res.ok) {
        var code = "download_failed";
        try {
          var ej = await res.json();
          if (ej && ej.error) code = ej.error;
        } catch (e) {}
        setFeedback("error", d.errors[code] || d.errors.download_failed, "");
        return;
      }

      var filename = extractFilename(res.headers.get("Content-Disposition"), fallbackName);
      var blob = await res.blob();
      triggerBlobDownload(blob, filename);
    } catch (e) {
      setFeedback("error", d.errors.network_error, "");
    } finally {
      btn.disabled = false;
      btn.textContent = d.galleryDownloadItem;
    }
  }

  async function downloadGalleryZip() {
    if (!state.gallery) return;
    var d = t();
    var zipUrl = API_BASE + "/api/gallery/" + state.gallery.gallery_id + "/zip";
    els.galleryAllBtn.disabled = true;
    els.galleryAllText.textContent = d.galleryPreparingZip;

    try {
      var res = await fetch(zipUrl);
      if (!res.ok) {
        var code = "download_failed";
        try {
          var ej = await res.json();
          if (ej && ej.error) code = ej.error;
        } catch (e) {}
        setFeedback("error", d.errors[code] || d.errors.download_failed, "");
        return;
      }

      var fallback = "dashgrab-" + (state.gallery.platform || "fotos") + "-fotos.zip";
      var filename = extractFilename(res.headers.get("Content-Disposition"), fallback);
      var blob = await res.blob();
      triggerBlobDownload(blob, filename);
      setFeedback("success", d.doneGallery, filename + (blob.size ? " · " + formatBytes(blob.size) : ""));
    } catch (e) {
      setFeedback("error", d.errors.network_error, "");
    } finally {
      els.galleryAllBtn.disabled = false;
      els.galleryAllText.textContent = d.galleryDownloadAll;
    }
  }

  function triggerBlobDownload(blob, filename) {
    var blobUrl = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(blobUrl);
    }, 15000);
  }

  async function handleDownload(mode) {
    if (state.busy) return;
    var d = t();
    var raw = els.input.value.trim();

    if (!raw) {
      setFeedback("error", d.emptyUrl, "");
      els.input.focus();
      return;
    }

    var detected = detectClient(raw);
    if (!detected || !detected.valid) {
      setFeedback("error", d.invalidUrl, "");
      els.input.focus();
      return;
    }

    hideGallery();
    setBusy(true, mode);
    var statusText =
      state.server === "waking" || state.server === "offline"
        ? d.waitingWake
        : mode === "audio"
        ? d.workingAudio
        : d.workingVideo;

    setFeedback("info", statusText, "0s");
    startTimer();

    try {
      var res = await fetch(API_BASE + "/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: detected.url, mode: mode })
      });

      if (!res.ok) {
        var code = "download_failed";
        try {
          var errJson = await res.json();
          if (errJson && errJson.error) code = errJson.error;
        } catch (e) {}
        var msg = d.errors[code] || d.errors.download_failed;
        stopTimer();
        setFeedback("error", msg, "");
        return;
      }

      // Server responded cleanly -> ensure pill reflects ready
      if (state.server !== "ready") {
        state.server = "ready";
        updateServerUI();
      }

      var contentType = (res.headers.get("Content-Type") || "").toLowerCase();
      if (contentType.includes("application/json")) {
        var data = await res.json();
        stopTimer();
        if (data && data.kind === "gallery" && Array.isArray(data.items) && data.items.length > 0) {
          setFeedback("success", d.doneGalleryReady, "");
          renderGallery(data);
        } else {
          setFeedback("error", d.errors.download_failed, "");
        }
        return;
      }

      var kind = (res.headers.get("X-DashGrab-Kind") || mode).toLowerCase();
      var fallbackName =
        kind === "audio"
          ? "dashgrab-audio.mp3"
          : kind === "gallery"
          ? "dashgrab-fotos.zip"
          : kind === "photo"
          ? "dashgrab-foto.jpg"
          : "dashgrab-video.mp4";
      var filename = extractFilename(res.headers.get("Content-Disposition"), fallbackName);

      var blob = await res.blob();
      triggerBlobDownload(blob, filename);

      stopTimer();
      var doneText =
        kind === "audio"
          ? d.doneAudio
          : kind === "gallery"
          ? d.doneGallery
          : kind === "photo"
          ? d.donePhoto
          : d.doneVideo;
      var sizeText = formatBytes(blob.size);
      var meta = sizeText ? filename + " · " + sizeText : filename;
      setFeedback("success", doneText, meta);
    } catch (e) {
      stopTimer();
      setFeedback("error", d.errors.network_error, "");
    } finally {
      setBusy(false, null);
    }
  }

  // Wake-up ping so followers see a calm, honest status while HF Space boots
  var healthAttempts = 0;
  var wakingTimer = window.setTimeout(function () {
    if (state.server === "checking") {
      state.server = "waking";
      updateServerUI();
    }
  }, 1800);

  async function pingServer() {
    healthAttempts += 1;
    var controller = new AbortController();
    var abortTimer = window.setTimeout(function () {
      controller.abort();
    }, 10000);

    try {
      var res = await fetch(API_BASE + "/api/health", {
        method: "GET",
        cache: "no-store",
        signal: controller.signal
      });
      window.clearTimeout(abortTimer);
      if (res.ok) {
        window.clearTimeout(wakingTimer);
        state.server = "ready";
        updateServerUI();
        return;
      }
    } catch (e) {
      window.clearTimeout(abortTimer);
    }

    if (healthAttempts < 20) {
      state.server = "waking";
      updateServerUI();
      window.setTimeout(pingServer, 4000);
    } else {
      state.server = "offline";
      updateServerUI();
    }
  }

  // Wire events
  els.input.addEventListener("input", function () {
    updateInputAction();
    updateDetection();
    hideGallery();
    if (!els.feedback.hidden && els.feedback.getAttribute("data-tone") === "error") {
      hideFeedback();
    }
  });

  els.input.addEventListener("paste", function () {
    window.setTimeout(function () {
      updateInputAction();
      updateDetection();
    }, 0);
  });

  els.inputAction.addEventListener("click", async function () {
    if (els.input.value.trim()) {
      els.input.value = "";
      updateInputAction();
      updateDetection();
      hideGallery();
      hideFeedback();
      els.input.focus();
      return;
    }
    try {
      var text = await navigator.clipboard.readText();
      if (text) {
        els.input.value = text.trim();
        updateInputAction();
        updateDetection();
        hideFeedback();
      }
    } catch (e) {
      els.input.focus();
    }
  });

  els.galleryAllBtn.addEventListener("click", function () {
    downloadGalleryZip();
  });

  els.btnVideo.addEventListener("click", function () {
    handleDownload("video");
  });

  els.btnAudio.addEventListener("click", function () {
    handleDownload("audio");
  });

  els.form.addEventListener("submit", function (e) {
    e.preventDefault();
    handleDownload("video");
  });

  els.themeToggle.addEventListener("click", function () {
    applyTheme(state.theme === "dark" ? "light" : "dark");
  });

  els.langBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var lang = btn.getAttribute("data-lang");
      if (lang === "es" || lang === "en") applyLang(lang);
    });
  });

  applyLang(loadInitialLang());
  pingServer();
})();
