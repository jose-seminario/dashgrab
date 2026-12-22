use crate::detect::DetectionResult;
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::time::{Duration, SystemTime};
use tokio::process::Command;
use tokio::time::timeout;
use uuid::Uuid;
use zip::write::SimpleFileOptions;
use zip::CompressionMethod;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DownloadMode {
    Video,
    Audio,
}

#[derive(Debug)]
pub struct DownloadedAsset {
    pub job_dir: PathBuf,
    pub file_path: PathBuf,
    pub filename: String,
    pub content_type: String,
    pub kind: &'static str, // "video" | "audio" | "photo"
    pub platform: &'static str,
}

#[derive(Debug, Clone)]
pub struct GalleryFile {
    pub path: PathBuf,
    pub filename: String,
    pub content_type: String,
    pub kind: &'static str, // "photo" | "video"
    pub ext: String,
    pub size: u64,
}

#[derive(Debug, Clone)]
pub struct GallerySession {
    pub job_dir: PathBuf,
    pub platform: &'static str,
    pub items: Vec<GalleryFile>,
    pub created_at: SystemTime,
}

#[derive(Debug, Clone, Serialize)]
pub struct GalleryItemInfo {
    pub index: usize,
    pub kind: &'static str,
    pub ext: String,
    pub size: u64,
    pub filename: String,
    pub url: String,
}

#[derive(Debug)]
pub enum DownloadOutcome {
    Single(DownloadedAsset),
    Gallery {
        gallery_id: String,
        platform: &'static str,
        session: GallerySession,
        public_items: Vec<GalleryItemInfo>,
    },
}

#[derive(Debug)]
pub struct DownloadError {
    pub code: &'static str,
    pub detail: String,
}

impl DownloadError {
    fn new(code: &'static str, detail: impl Into<String>) -> Self {
        Self {
            code,
            detail: detail.into(),
        }
    }
}

pub struct DownloaderConfig {
    pub temp_root: PathBuf,
    pub max_filesize: String,
    pub timeout_secs: u64,
    pub max_gallery_items: usize,
}

impl DownloaderConfig {
    pub fn from_env() -> Self {
        let temp_root = std::env::var("DASHGRAB_TMP_DIR")
            .map(PathBuf::from)
            .unwrap_or_else(|_| std::env::temp_dir().join("dashgrab"));
        let max_filesize =
            std::env::var("MAX_FILESIZE").unwrap_or_else(|_| "500M".to_string());
        let timeout_secs = std::env::var("DOWNLOAD_TIMEOUT_SECS")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(180);
        let max_gallery_items = std::env::var("MAX_GALLERY_ITEMS")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(30);

        Self {
            temp_root,
            max_filesize,
            timeout_secs,
            max_gallery_items,
        }
    }
}

pub async fn run_download(
    url: &str,
    mode: DownloadMode,
    detected: &DetectionResult,
    cfg: &DownloaderConfig,
) -> Result<DownloadOutcome, DownloadError> {
    let job_id = Uuid::new_v4().to_string();
    let job_dir = cfg.temp_root.join(&job_id);
    tokio::fs::create_dir_all(&job_dir)
        .await
        .map_err(|e| DownloadError::new("server_error", format!("mkdir failed: {e}")))?;

    let result = match mode {
        DownloadMode::Audio => download_audio(url, &job_dir, detected, cfg)
            .await
            .map(DownloadOutcome::Single),
        DownloadMode::Video => download_video_or_photo(url, &job_id, &job_dir, detected, cfg).await,
    };

    if result.is_err() {
        let _ = tokio::fs::remove_dir_all(&job_dir).await;
    }

    result
}

pub async fn build_gallery_zip(session: &GallerySession) -> Result<(PathBuf, String), DownloadError> {
    let zip_name = format!("dashgrab-{}-fotos.zip", session.platform);
    let zip_path = session.job_dir.join(&zip_name);

    if tokio::fs::metadata(&zip_path)
        .await
        .map(|m| m.is_file() && m.len() > 0)
        .unwrap_or(false)
    {
        return Ok((zip_path, zip_name));
    }

    let zip_path_clone = zip_path.clone();
    let files_clone: Vec<(PathBuf, String)> = session
        .items
        .iter()
        .map(|item| (item.path.clone(), item.filename.clone()))
        .collect();

    tokio::task::spawn_blocking(move || -> std::io::Result<()> {
        let zip_file = std::fs::File::create(&zip_path_clone)?;
        let mut writer = zip::ZipWriter::new(zip_file);
        let options = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);

        for (path, entry_name) in files_clone {
            writer.start_file(&entry_name, options)?;
            let mut src = std::fs::File::open(path)?;
            std::io::copy(&mut src, &mut writer)?;
        }

        writer.finish()?;
        Ok(())
    })
    .await
    .map_err(|e| DownloadError::new("server_error", format!("zip task failed: {e}")))?
    .map_err(|e| DownloadError::new("server_error", format!("zip write failed: {e}")))?;

    Ok((zip_path, zip_name))
}

async fn download_audio(
    url: &str,
    job_dir: &Path,
    detected: &DetectionResult,
    cfg: &DownloaderConfig,
) -> Result<DownloadedAsset, DownloadError> {
    let output_tpl = job_dir.join("%(title).80s.%(ext)s");
    let tpl_str = output_tpl.to_string_lossy().to_string();

    // First try with embedded metadata + cover art thumbnail.
    let args_with_thumb = vec![
        "--no-playlist",
        "--no-warnings",
        "--no-progress",
        "--max-filesize",
        &cfg.max_filesize,
        "-f",
        "bestaudio/best",
        "-x",
        "--audio-format",
        "mp3",
        "--audio-quality",
        "320K",
        "--embed-metadata",
        "--embed-thumbnail",
        "--convert-thumbnails",
        "jpg",
        "-o",
        &tpl_str,
        "--",
        url,
    ];

    let first = run_command("yt-dlp", &args_with_thumb, cfg.timeout_secs).await;

    let file = match first {
        Ok(out) if out.success => {
            let found = find_largest_media_file(job_dir, &["mp3", "m4a", "opus", "wav"]).await;
            if found.is_none() {
                let combined = format!("{}\n{}", out.stderr, out.stdout);
                if combined.to_lowercase().contains("max-filesize") {
                    return Err(classify_error(&combined));
                }
            }
            found
        }
        Ok(out) => {
            let err_text = format!("{}\n{}", out.stderr, out.stdout);
            // Some platforms fail solely during thumbnail embedding/conversion; retry cleanly without thumbnail.
            if err_text.to_lowercase().contains("thumbnail")
                || err_text.to_lowercase().contains("embed")
            {
                clean_dir_contents(job_dir).await;
                let args_plain = vec![
                    "--no-playlist",
                    "--no-warnings",
                    "--no-progress",
                    "--max-filesize",
                    &cfg.max_filesize,
                    "-f",
                    "bestaudio/best",
                    "-x",
                    "--audio-format",
                    "mp3",
                    "--audio-quality",
                    "320K",
                    "--embed-metadata",
                    "-o",
                    &tpl_str,
                    "--",
                    url,
                ];
                let retry = run_command("yt-dlp", &args_plain, cfg.timeout_secs).await?;
                if !retry.success {
                    return Err(classify_error(&format!("{}\n{}", retry.stderr, retry.stdout)));
                }
                find_largest_media_file(job_dir, &["mp3", "m4a", "opus", "wav"]).await
            } else {
                return Err(classify_error(&err_text));
            }
        }
        Err(e) => return Err(e),
    };

    let file_path = file.ok_or_else(|| {
        DownloadError::new("no_audio", "No audio stream found for this link.")
    })?;

    let filename = build_clean_filename(&file_path, "dashgrab-audio", "mp3");
    let content_type = guess_mime(&file_path).to_string();

    Ok(DownloadedAsset {
        job_dir: job_dir.to_path_buf(),
        file_path,
        filename,
        content_type,
        kind: "audio",
        platform: detected.platform,
    })
}

async fn download_video_or_photo(
    url: &str,
    job_id: &str,
    job_dir: &Path,
    detected: &DetectionResult,
    cfg: &DownloaderConfig,
) -> Result<DownloadOutcome, DownloadError> {
    let output_tpl = job_dir.join("%(title).80s.%(ext)s");
    let tpl_str = output_tpl.to_string_lossy().to_string();

    let yt_args = vec![
        "--no-playlist",
        "--no-warnings",
        "--no-progress",
        "--max-filesize",
        &cfg.max_filesize,
        "-f",
        "bv*+ba/b",
        "--merge-output-format",
        "mp4",
        "-S",
        "res,fps,ext:mp4:m4a",
        "-o",
        &tpl_str,
        "--",
        url,
    ];

    let yt_res = run_command("yt-dlp", &yt_args, cfg.timeout_secs).await?;
    if yt_res.success {
        if let Some(file_path) =
            find_largest_media_file(job_dir, &["mp4", "mkv", "webm", "mov", "m4v"]).await
        {
            let filename = build_clean_filename(&file_path, "dashgrab-video", "mp4");
            let content_type = guess_mime(&file_path).to_string();
            return Ok(DownloadOutcome::Single(DownloadedAsset {
                job_dir: job_dir.to_path_buf(),
                file_path,
                filename,
                content_type,
                kind: "video",
                platform: detected.platform,
            }));
        }
    }

    // Fallback to gallery-dl when a post is a photo, carousel, or unsupported by yt-dlp.
    let combined_err = format!("{}\n{}", yt_res.stderr, yt_res.stdout);
    let yt_err = classify_error(&combined_err);
    if should_try_gallery_dl(detected, &combined_err) {
        clean_dir_contents(job_dir).await;
        match download_with_gallery_dl(url, job_id, job_dir, detected, cfg).await {
            Ok(outcome) => return Ok(outcome),
            Err(gdl_err) => {
                // Prefer the more specific yt-dlp error (e.g. bot_check or private_or_login).
                if matches!(yt_err.code, "bot_check" | "private_or_login" | "too_large") {
                    return Err(yt_err);
                }
                if !combined_err.trim().is_empty() && gdl_err.code == "not_found" {
                    return Err(yt_err);
                }
                return Err(gdl_err);
            }
        }
    }

    Err(yt_err)
}

fn should_try_gallery_dl(detected: &DetectionResult, stderr: &str) -> bool {
    let lower = stderr.to_lowercase();
    if lower.contains("file is larger than max-filesize") {
        return false;
    }
    if lower.contains("sign in to confirm")
        || lower.contains("not a bot")
        || lower.contains("private video")
    {
        return false;
    }
    detected.hint == "photo_possible"
        || lower.contains("no video")
        || lower.contains("unsupported url")
        || lower.contains("no formats")
        || lower.contains("only images")
}

async fn download_with_gallery_dl(
    url: &str,
    job_id: &str,
    job_dir: &Path,
    detected: &DetectionResult,
    cfg: &DownloaderConfig,
) -> Result<DownloadOutcome, DownloadError> {
    let gallery_dir = job_dir.join("gallery");
    tokio::fs::create_dir_all(&gallery_dir)
        .await
        .map_err(|e| DownloadError::new("server_error", format!("mkdir gallery failed: {e}")))?;

    let range_arg = format!("1-{}", cfg.max_gallery_items);
    let dest_str = gallery_dir.to_string_lossy().to_string();

    let args = vec![
        "--no-mtime",
        "--range",
        &range_arg,
        "--dest",
        &dest_str,
        "--",
        url,
    ];

    let out = run_command("gallery-dl", &args, cfg.timeout_secs).await?;
    let files = collect_files_recursive(&gallery_dir).await;

    if files.is_empty() {
        if !out.success {
            return Err(classify_error(&format!("{}\n{}", out.stderr, out.stdout)));
        }
        return Err(DownloadError::new(
            "not_found",
            "No downloadable media found at this link.",
        ));
    }

    if files.len() == 1 {
        let file_path = files[0].clone();
        let ext = file_path
            .extension()
            .and_then(|s| s.to_str())
            .unwrap_or("jpg");
        let kind = match ext.to_ascii_lowercase().as_str() {
            "mp4" | "webm" | "mov" | "mkv" | "m4v" => "video",
            _ => "photo",
        };
        let filename = build_clean_filename(
            &file_path,
            &format!("dashgrab-{}-{}", detected.platform, kind),
            ext,
        );
        let content_type = guess_mime(&file_path).to_string();
        return Ok(DownloadOutcome::Single(DownloadedAsset {
            job_dir: job_dir.to_path_buf(),
            file_path,
            filename,
            content_type,
            kind,
            platform: detected.platform,
        }));
    }

    // Multiple photos/videos (carousel) -> keep temporarily so user can preview and pick each or download all as ZIP.
    let mut items = Vec::with_capacity(files.len());
    let mut public_items = Vec::with_capacity(files.len());

    for (idx, path) in files.into_iter().enumerate() {
        let ext = path
            .extension()
            .and_then(|s| s.to_str())
            .unwrap_or("jpg")
            .to_ascii_lowercase();
        let kind = match ext.as_str() {
            "mp4" | "webm" | "mov" | "mkv" | "m4v" => "video",
            _ => "photo",
        };
        let size = tokio::fs::metadata(&path).await.map(|m| m.len()).unwrap_or(0);
        let filename = format!("dashgrab-{}-{:02}.{}", detected.platform, idx + 1, ext);
        let content_type = guess_mime(&path).to_string();

        items.push(GalleryFile {
            path,
            filename: filename.clone(),
            content_type,
            kind,
            ext: ext.clone(),
            size,
        });

        public_items.push(GalleryItemInfo {
            index: idx,
            kind,
            ext,
            size,
            filename,
            url: format!("/api/gallery/{job_id}/{idx}"),
        });
    }

    Ok(DownloadOutcome::Gallery {
        gallery_id: job_id.to_string(),
        platform: detected.platform,
        session: GallerySession {
            job_dir: job_dir.to_path_buf(),
            platform: detected.platform,
            items,
            created_at: SystemTime::now(),
        },
        public_items,
    })
}

struct CmdOutput {
    success: bool,
    stdout: String,
    stderr: String,
}

async fn run_command(bin: &str, args: &[&str], timeout_secs: u64) -> Result<CmdOutput, DownloadError> {
    let mut cmd = Command::new(bin);
    cmd.args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);

    let child = cmd
        .spawn()
        .map_err(|e| DownloadError::new("missing_tool", format!("Cannot spawn {bin}: {e}")))?;

    let result = timeout(Duration::from_secs(timeout_secs), child.wait_with_output()).await;
    match result {
        Ok(Ok(output)) => Ok(CmdOutput {
            success: output.status.success(),
            stdout: String::from_utf8_lossy(&output.stdout).to_string(),
            stderr: String::from_utf8_lossy(&output.stderr).to_string(),
        }),
        Ok(Err(e)) => Err(DownloadError::new("server_error", format!("{bin} failed: {e}"))),
        Err(_) => Err(DownloadError::new("timeout", format!("{bin} timed out"))),
    }
}

fn classify_error(stderr: &str) -> DownloadError {
    let lower = stderr.to_lowercase();
    let code = if lower.contains("429")
        || lower.contains("too many requests")
        || lower.contains("rate-limit")
        || lower.contains("rate limit")
    {
        "rate_limited"
    } else if lower.contains("sign in to confirm")
        || lower.contains("not a bot")
        || lower.contains("captcha")
        || lower.contains("challenge")
    {
        "bot_check"
    } else if lower.contains("private")
        || lower.contains("login required")
        || lower.contains("cookies")
        || lower.contains("age-restricted")
        || lower.contains("members-only")
    {
        "private_or_login"
    } else if lower.contains("file is larger than max-filesize") {
        "too_large"
    } else if lower.contains("unsupported url") {
        "unsupported"
    } else if lower.contains("404")
        || lower.contains("not found")
        || lower.contains("removed")
        || lower.contains("unavailable")
        || lower.contains("does not exist")
    {
        "not_found"
    } else {
        "download_failed"
    };

    // Keep detail concise for server logs only (never dumped raw to users).
    let snippet: String = stderr.chars().take(320).collect();
    DownloadError::new(code, snippet)
}

async fn find_largest_media_file(dir: &Path, preferred_exts: &[&str]) -> Option<PathBuf> {
    let mut entries = tokio::fs::read_dir(dir).await.ok()?;
    let mut best_preferred: Option<(u64, PathBuf)> = None;
    let mut best_any: Option<(u64, PathBuf)> = None;

    while let Ok(Some(entry)) = entries.next_entry().await {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let ext = path
            .extension()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        if ext == "part" || ext == "ytdl" || ext == "temp" || (ext == "jpg" && preferred_exts[0] == "mp3") {
            continue;
        }
        let size = entry.metadata().await.map(|m| m.len()).unwrap_or(0);
        if size == 0 {
            continue;
        }

        if preferred_exts.iter().any(|p| *p == ext) {
            if best_preferred.as_ref().map(|(s, _)| size > *s).unwrap_or(true) {
                best_preferred = Some((size, path.clone()));
            }
        }
        if best_any.as_ref().map(|(s, _)| size > *s).unwrap_or(true) {
            best_any = Some((size, path));
        }
    }

    best_preferred.or(best_any).map(|(_, p)| p)
}

async fn collect_files_recursive(dir: &Path) -> Vec<PathBuf> {
    let mut results = Vec::new();
    let mut stack = vec![dir.to_path_buf()];

    while let Some(current) = stack.pop() {
        let Ok(mut entries) = tokio::fs::read_dir(&current).await else {
            continue;
        };
        while let Ok(Some(entry)) = entries.next_entry().await {
            let path = entry.path();
            if path.is_dir() {
                stack.push(path);
            } else if path.is_file() {
                let ext = path
                    .extension()
                    .and_then(|s| s.to_str())
                    .unwrap_or("")
                    .to_ascii_lowercase();
                if matches!(ext.as_str(), "part" | "ytdl" | "temp" | "json") {
                    continue;
                }
                if entry.metadata().await.map(|m| m.len()).unwrap_or(0) > 0 {
                    results.push(path);
                }
            }
        }
    }

    results.sort();
    results
}

async fn clean_dir_contents(dir: &Path) {
    if let Ok(mut entries) = tokio::fs::read_dir(dir).await {
        while let Ok(Some(entry)) = entries.next_entry().await {
            let path = entry.path();
            if path.is_dir() {
                let _ = tokio::fs::remove_dir_all(&path).await;
            } else {
                let _ = tokio::fs::remove_file(&path).await;
            }
        }
    }
}

fn build_clean_filename(path: &Path, fallback_stem: &str, fallback_ext: &str) -> String {
    let stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or(fallback_stem);
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or(fallback_ext)
        .to_ascii_lowercase();

    let cleaned: String = stem
        .chars()
        .filter(|c| !matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') && !c.is_control())
        .collect();
    let trimmed = cleaned.trim().trim_matches('.').trim();
    let final_stem: String = if trimmed.is_empty() {
        fallback_stem.to_string()
    } else {
        trimmed.chars().take(80).collect()
    };

    format!("{final_stem}.{ext}")
}

fn guess_mime(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
        .as_str()
    {
        "mp4" | "m4v" => "video/mp4",
        "webm" => "video/webm",
        "mkv" => "video/x-matroska",
        "mov" => "video/quicktime",
        "mp3" => "audio/mpeg",
        "m4a" => "audio/mp4",
        "opus" => "audio/opus",
        "wav" => "audio/wav",
        "flac" => "audio/flac",
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "zip" => "application/zip",
        _ => "application/octet-stream",
    }
}
