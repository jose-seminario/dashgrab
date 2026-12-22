// Runs inside the active Instagram or Facebook tab via chrome.scripting.executeScript
(function () {
  "use strict";

  var host = (location.hostname || "").toLowerCase();
  var platform =
    host === "instagram.com" || host.endsWith(".instagram.com")
      ? "instagram"
      : host === "facebook.com" ||
        host.endsWith(".facebook.com") ||
        host === "fb.watch" ||
        host.endsWith(".fb.watch")
      ? "facebook"
      : "unsupported";

  if (platform === "unsupported") {
    return { platform: "unsupported", url: location.href, items: [] };
  }

  var videos = [];
  var photos = [];
  var seenUrls = new Set();
  var seenKeys = new Set();

  function unescapeRaw(str) {
    return str
      .replace(/\\u0026/g, "&")
      .replace(/\\u0025/g, "%")
      .replace(/\\u003[dD]/g, "=")
      .replace(/\\u002[fF]/g, "/")
      .replace(/\\\//g, "/");
  }

  function isValidMediaUrl(url) {
    if (!url || typeof url !== "string") return false;
    if (!url.startsWith("https://") && !url.startsWith("http://")) return false;
    if (url.startsWith("blob:") || url.startsWith("data:")) return false;
    var low = url.toLowerCase();
    // Skip partial byte-range chunks from MSE streams (cannot play standalone)
    if (low.includes("bytestart=") || low.includes("byteend=")) return false;
    // Skip tiny UI sprites/avatars
    if (low.includes("/rsrc.php/") || low.includes("emoji") || low.includes("s150x150") || low.includes("p50x50")) {
      return false;
    }
    return true;
  }

  function dedupeKey(url) {
    try {
      var u = new URL(url);
      return u.origin + u.pathname;
    } catch (e) {
      return url.split("?")[0];
    }
  }

  function guessExt(url, kind) {
    try {
      var p = new URL(url).pathname.toLowerCase();
      if (p.endsWith(".mp4")) return "mp4";
      if (p.endsWith(".webm")) return "webm";
      if (p.endsWith(".mov")) return "mov";
      if (p.endsWith(".png")) return "png";
      if (p.endsWith(".webp")) return "webp";
      if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "jpg";
    } catch (e) {}
    return kind === "video" ? "mp4" : "jpg";
  }

  function addItem(url, kind, quality, width, height) {
    var clean = unescapeRaw(url).trim();
    if (!isValidMediaUrl(clean)) return;
    if (seenUrls.has(clean)) return;

    var key = dedupeKey(clean);
    if (kind === "photo" && seenKeys.has(key)) return;

    seenUrls.add(clean);
    if (kind === "photo") seenKeys.add(key);

    var item = {
      url: clean,
      kind: kind,
      quality: quality || "",
      width: Number(width) || 0,
      height: Number(height) || 0,
      ext: guessExt(clean, kind)
    };

    if (kind === "video") videos.push(item);
    else photos.push(item);
  }

  // 1) Scan embedded JSON script blocks (works even when <video> uses blob: MSE)
  function walkJson(node, depth) {
    if (!node || depth > 24) return;
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) walkJson(node[i], depth + 1);
      return;
    }
    if (typeof node !== "object") return;

    // Instagram video_versions array -> take highest resolution entry
    if (Array.isArray(node.video_versions) && node.video_versions.length > 0) {
      var bestV = node.video_versions.reduce(function (acc, cur) {
        var areaCur = (cur.width || 0) * (cur.height || 0);
        var areaAcc = (acc.width || 0) * (acc.height || 0);
        return areaCur >= areaAcc ? cur : acc;
      });
      if (bestV && bestV.url) {
        addItem(bestV.url, "video", bestV.width >= 720 ? "HD" : "SD", bestV.width, bestV.height);
      }
    }

    // Instagram image_versions2 candidates -> take largest
    if (node.image_versions2 && Array.isArray(node.image_versions2.candidates) && node.image_versions2.candidates.length > 0) {
      var bestI = node.image_versions2.candidates.reduce(function (acc, cur) {
        var areaCur = (cur.width || 0) * (cur.height || 0);
        var areaAcc = (acc.width || 0) * (acc.height || 0);
        return areaCur >= areaAcc ? cur : acc;
      });
      if (bestI && bestI.url && (bestI.width || 0) >= 480) {
        addItem(bestI.url, "photo", "", bestI.width, bestI.height);
      }
    }

    // Direct known keys for Facebook & Instagram
    if (typeof node.browser_native_hd_url === "string") addItem(node.browser_native_hd_url, "video", "HD", 1080, 0);
    if (typeof node.playable_url_quality_hd === "string") addItem(node.playable_url_quality_hd, "video", "HD", 1080, 0);
    if (typeof node.browser_native_sd_url === "string") addItem(node.browser_native_sd_url, "video", "SD", 480, 0);
    if (typeof node.playable_url === "string") addItem(node.playable_url, "video", "SD", 480, 0);
    if (typeof node.video_url === "string") addItem(node.video_url, "video", "HD", 0, 0);
    if (typeof node.display_url === "string") addItem(node.display_url, "photo", "", 0, 0);

    var keys = Object.keys(node);
    for (var k = 0; k < keys.length; k++) {
      var val = node[keys[k]];
      if (val && typeof val === "object") {
        walkJson(val, depth + 1);
      }
    }
  }

  // Filter scripts referencing current post shortcode/id first when possible
  var shortcodeMatch = location.pathname.match(/\/(reel|reels|p|tv|videos|watch)\/([A-Za-z0-9_-]+)/);
  var currentCode = shortcodeMatch ? shortcodeMatch[2] : "";

  var jsonScripts = document.querySelectorAll('script[type="application/json"]');
  var prioritized = [];
  var others = [];

  for (var s = 0; s < jsonScripts.length; s++) {
    var txt = jsonScripts[s].textContent || "";
    if (!txt || txt.length > 2000000) continue;
    if (
      !txt.includes("video_versions") &&
      !txt.includes("playable_url") &&
      !txt.includes("browser_native_") &&
      !txt.includes("image_versions2") &&
      !txt.includes("video_url") &&
      !txt.includes("display_url")
    ) {
      continue;
    }
    if (currentCode && txt.includes(currentCode)) prioritized.push(txt);
    else others.push(txt);
  }

  var toScan = prioritized.length > 0 ? prioritized : others.slice(0, 6);
  for (var p = 0; p < toScan.length; p++) {
    try {
      walkJson(JSON.parse(toScan[p]), 0);
    } catch (e) {
      // Fallback regex extraction for direct HD/SD URLs
      var rx = /"(browser_native_hd_url|playable_url_quality_hd|browser_native_sd_url|playable_url|video_url)"\s*:\s*"(https?:[^"]+)"/g;
      var m;
      while ((m = rx.exec(toScan[p])) !== null) {
        var q = m[1].includes("hd") ? "HD" : "";
        addItem(m[2], "video", q, 0, 0);
      }
    }
  }

  // 2) Active <video> tags with direct HTTP(S) URLs
  var videoEls = document.querySelectorAll("video");
  for (var v = 0; v < videoEls.length; v++) {
    var el = videoEls[v];
    if (el.currentSrc && isValidMediaUrl(el.currentSrc)) {
      addItem(el.currentSrc, "video", "", el.videoWidth, el.videoHeight);
    }
    if (el.src && isValidMediaUrl(el.src)) {
      addItem(el.src, "video", "", el.videoWidth, el.videoHeight);
    }
    var sources = el.querySelectorAll("source");
    for (var so = 0; so < sources.length; so++) {
      if (sources[so].src) addItem(sources[so].src, "video", "", el.videoWidth, el.videoHeight);
    }
  }

  // 3) Performance entries for full mp4 fetches (excluding byte-range segments)
  try {
    var perf = performance.getEntriesByType("resource") || [];
    for (var r = perf.length - 1; r >= 0; r--) {
      var name = perf[r].name || "";
      var lowName = name.toLowerCase();
      if (
        (lowName.includes("cdninstagram.com") || lowName.includes("fbcdn.net")) &&
        lowName.includes(".mp4") &&
        !lowName.includes("bytestart") &&
        !lowName.includes("byteend")
      ) {
        addItem(name, "video", "", 0, 0);
      }
    }
  } catch (e) {}

  // 4) Open Graph meta tags
  var ogVideos = document.querySelectorAll('meta[property="og:video"], meta[property="og:video:secure_url"]');
  for (var ov = 0; ov < ogVideos.length; ov++) {
    addItem(ogVideos[ov].getAttribute("content"), "video", "", 0, 0);
  }

  // 5) Visible high-resolution images (carousels & photo posts)
  var imgEls = document.querySelectorAll("article img, main img, img");
  var candidateImgs = [];
  for (var im = 0; im < imgEls.length; im++) {
    var img = imgEls[im];
    var rect = img.getBoundingClientRect();
    var w = img.naturalWidth || 0;
    var h = img.naturalHeight || 0;
    if (w < 400 || h < 300) continue;
    if (rect.width < 160 || rect.height < 120) continue;
    var src = img.currentSrc || img.src || "";
    if (!isValidMediaUrl(src)) continue;
    var alt = (img.alt || "").toLowerCase();
    if (alt.includes("profile picture") || alt.includes("foto del perfil")) continue;
    candidateImgs.push({ url: src, width: w, height: h, area: w * h });
  }
  candidateImgs.sort(function (a, b) {
    return b.area - a.area;
  });
  for (var ci = 0; ci < candidateImgs.length; ci++) {
    addItem(candidateImgs[ci].url, "photo", "", candidateImgs[ci].width, candidateImgs[ci].height);
  }

  // 6) Fallback og:image if nothing else was found
  if (videos.length === 0 && photos.length === 0) {
    var ogImg = document.querySelector('meta[property="og:image"]');
    if (ogImg) addItem(ogImg.getAttribute("content"), "photo", "", 0, 0);
  }

  // Prefer HD videos first, then unique high-res photos
  videos.sort(function (a, b) {
    var scoreA = (a.quality === "HD" ? 1000000 : 0) + a.width * a.height;
    var scoreB = (b.quality === "HD" ? 1000000 : 0) + b.width * b.height;
    return scoreB - scoreA;
  });

  var combined = videos.slice(0, 8).concat(photos.slice(0, 16));
  return {
    platform: platform,
    url: location.href,
    items: combined
  };
})();
