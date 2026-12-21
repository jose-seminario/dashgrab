mod detect;
mod downloader;
mod tools;

use axum::body::Body;
use axum::extract::{Path as AxumPath, Query, State};
use axum::http::{header, HeaderName, HeaderValue, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use bytes::Bytes;
use detect::{detect_platform, validate_and_parse_url, DetectionResult};
use downloader::{
    build_gallery_zip, run_download, DownloadMode, DownloadOutcome, DownloaderConfig,
    GalleryItemInfo, GallerySession,
};
use futures_core::Stream;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::net::SocketAddr;
use std::path::PathBuf;
use std::pin::Pin;
use std::sync::Arc;
use std::task::{Context, Poll};
use std::time::{Duration, SystemTime};
use tokio::sync::{RwLock, Semaphore};
use tokio_util::io::ReaderStream;
use tools::{probe_tools, ToolsStatus};
use tower_http::cors::{Any, CorsLayer};
use tower_http::services::{ServeDir, ServeFile};
use uuid::Uuid;

const GALLERY_TTL_SECS: u64 = 900; // 15 minutes
const MAX_ACTIVE_GALLERIES: usize = 24;

#[derive(Clone)]
struct AppState {
    config: Arc<DownloaderConfig>,
    semaphore: Arc<Semaphore>,
    max_concurrent: usize,
    tools: Arc<ToolsStatus>,
    galleries: Arc<RwLock<HashMap<String, GallerySession>>>,
}

#[derive(Serialize)]
struct HealthResponse {
    ok: bool,
    tools: ToolsStatus,
    busy: usize,
    max_concurrent: usize,
}

#[derive(Deserialize)]
struct DetectQuery {
    url: String,
}

#[derive(Deserialize)]
struct DownloadRequest {
    url: String,
    mode: String,
}

#[derive(Deserialize)]
struct GalleryItemQuery {
    dl: Option<String>,
}

#[derive(Serialize)]
struct GalleryResponse {
    kind: &'static str,
    gallery_id: String,
    platform: &'static str,
    items: Vec<GalleryItemInfo>,
}

#[derive(Serialize)]
struct ErrorResponse {
    error: &'static str,
}

/// Streams file bytes to the client and deletes the job temp directory as soon as the stream ends or drops.
struct CleanupStream {
    inner: ReaderStream<tokio::fs::File>,
    job_dir: PathBuf,
}

impl Stream for CleanupStream {
    type Item = Result<Bytes, std::io::Error>;

    fn poll_next(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Option<Self::Item>> {
        Pin::new(&mut self.inner).poll_next(cx)
    }
}

impl Drop for CleanupStream {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.job_dir);
    }
}

#[tokio::main]
async fn main() {
    let config = Arc::new(DownloaderConfig::from_env());
    let _ = tokio::fs::create_dir_all(&config.temp_root).await;

    let max_concurrent = std::env::var("MAX_CONCURRENT_DOWNLOADS")
        .ok()
        .and_then(|v| v.parse().ok())
        .filter(|&v| v > 0)
        .unwrap_or(4);

    let tools = Arc::new(probe_tools().await);
    println!(
        "DashGrab tools -> yt-dlp: {}, gallery-dl: {}, ffmpeg: {}",
        tools.yt_dlp, tools.gallery_dl, tools.ffmpeg
    );

    let galleries: Arc<RwLock<HashMap<String, GallerySession>>> =
        Arc::new(RwLock::new(HashMap::new()));

    // Background reaper for expired galleries (15 min) and orphaned temp directories (30 min).
    let reaper_dir = config.temp_root.clone();
    let reaper_galleries = galleries.clone();
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_secs(300));
        loop {
            interval.tick().await;
            let active_dirs = prune_expired_galleries(&reaper_galleries).await;
            cleanup_stale_dirs(&reaper_dir, Duration::from_secs(1800), &active_dirs);
        }
    });

    let state = AppState {
        config,
        semaphore: Arc::new(Semaphore::new(max_concurrent)),
        max_concurrent,
        tools,
        galleries,
    };

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
        .allow_headers([header::CONTENT_TYPE])
        .expose_headers([
            header::CONTENT_DISPOSITION,
            HeaderName::from_static("x-dashgrab-platform"),
            HeaderName::from_static("x-dashgrab-kind"),
        ]);

    let static_service =
        ServeDir::new("public").not_found_service(ServeFile::new("public/index.html"));

    let app = Router::new()
        .route("/api/health", get(health_handler))
        .route("/api/detect", get(detect_handler))
        .route("/api/download", post(download_handler))
        .route("/api/gallery/:id/zip", get(gallery_zip_handler))
        .route("/api/gallery/:id/:index", get(gallery_item_handler))
        .fallback_service(static_service)
        .layer(cors)
        .with_state(state);

    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(7860);

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    println!("DashGrab listening on http://{addr}");

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind server port");
    axum::serve(listener, app).await.expect("Server crashed");
}

async fn health_handler(State(state): State<AppState>) -> Json<HealthResponse> {
    let available = state.semaphore.available_permits();
    let busy = state.max_concurrent.saturating_sub(available);

    Json(HealthResponse {
        ok: true,
        tools: (*state.tools).clone(),
        busy,
        max_concurrent: state.max_concurrent,
    })
}

async fn detect_handler(Query(query): Query<DetectQuery>) -> Json<DetectionResult> {
    Json(detect_platform(&query.url))
}

async fn download_handler(
    State(state): State<AppState>,
    Json(payload): Json<DownloadRequest>,
) -> Response {
    let parsed_url = match validate_and_parse_url(&payload.url) {
        Ok(u) => u.to_string(),
        Err(code) => return json_error(StatusCode::BAD_REQUEST, code),
    };

    let mode = match payload.mode.trim().to_ascii_lowercase().as_str() {
        "video" | "photo" => DownloadMode::Video,
        "audio" | "mp3" => DownloadMode::Audio,
        _ => return json_error(StatusCode::BAD_REQUEST, "invalid_mode"),
    };

    let detected = detect_platform(&parsed_url);

    let permit = match state.semaphore.clone().try_acquire_owned() {
        Ok(p) => p,
        Err(_) => return json_error(StatusCode::TOO_MANY_REQUESTS, "server_busy"),
    };

    let outcome = match run_download(&parsed_url, mode, &detected, &state.config).await {
        Ok(o) => o,
        Err(err) => {
            eprintln!("[download error] {} ({}): {}", err.code, detected.platform, err.detail);
            let status = match err.code {
                "bot_check" | "private_or_login" => StatusCode::FORBIDDEN,
                "not_found" | "no_audio" => StatusCode::NOT_FOUND,
                "too_large" => StatusCode::PAYLOAD_TOO_LARGE,
                "timeout" => StatusCode::GATEWAY_TIMEOUT,
                "unsupported" => StatusCode::BAD_REQUEST,
                _ => StatusCode::BAD_GATEWAY,
            };
            drop(permit);
            return json_error(status, err.code);
        }
    };

    drop(permit);

    match outcome {
        DownloadOutcome::Single(asset) => {
            let file = match tokio::fs::File::open(&asset.file_path).await {
                Ok(f) => f,
                Err(_) => {
                    let _ = tokio::fs::remove_dir_all(&asset.job_dir).await;
                    return json_error(StatusCode::INTERNAL_SERVER_ERROR, "server_error");
                }
            };

            let file_len = file.metadata().await.ok().map(|m| m.len());
            let stream = CleanupStream {
                inner: ReaderStream::new(file),
                job_dir: asset.job_dir,
            };

            let content_disposition = build_content_disposition(&asset.filename, "attachment");
            let mut builder = Response::builder()
                .status(StatusCode::OK)
                .header(
                    header::CONTENT_TYPE,
                    HeaderValue::from_str(&asset.content_type)
                        .unwrap_or_else(|_| HeaderValue::from_static("application/octet-stream")),
                )
                .header(
                    header::CONTENT_DISPOSITION,
                    HeaderValue::from_str(&content_disposition)
                        .unwrap_or_else(|_| {
                            HeaderValue::from_static("attachment; filename=\"dashgrab-file\"")
                        }),
                )
                .header(
                    HeaderName::from_static("x-dashgrab-platform"),
                    HeaderValue::from_static(asset.platform),
                )
                .header(
                    HeaderName::from_static("x-dashgrab-kind"),
                    HeaderValue::from_static(asset.kind),
                )
                .header(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));

            if let Some(len) = file_len {
                builder = builder.header(header::CONTENT_LENGTH, len.to_string());
            }

            builder
                .body(Body::from_stream(stream))
                .unwrap_or_else(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "server_error"))
        }
        DownloadOutcome::Gallery {
            gallery_id,
            platform,
            session,
            public_items,
        } => {
            store_gallery(&state.galleries, gallery_id.clone(), session).await;
            (
                StatusCode::OK,
                Json(GalleryResponse {
                    kind: "gallery",
                    gallery_id,
                    platform,
                    items: public_items,
                }),
            )
                .into_response()
        }
    }
}

async fn gallery_item_handler(
    State(state): State<AppState>,
    AxumPath((id, index)): AxumPath<(String, usize)>,
    Query(query): Query<GalleryItemQuery>,
) -> Response {
    if Uuid::parse_str(&id).is_err() {
        return json_error(StatusCode::BAD_REQUEST, "invalid_id");
    }

    let item = {
        let map = state.galleries.read().await;
        map.get(&id).and_then(|s| s.items.get(index).cloned())
    };

    let Some(item) = item else {
        return json_error(StatusCode::NOT_FOUND, "gallery_expired");
    };

    let file = match tokio::fs::File::open(&item.path).await {
        Ok(f) => f,
        Err(_) => return json_error(StatusCode::NOT_FOUND, "gallery_expired"),
    };

    let is_download = query.dl.as_deref() == Some("1");
    let disposition_kind = if is_download { "attachment" } else { "inline" };
    let content_disposition = build_content_disposition(&item.filename, disposition_kind);
    let cache_ctrl = if is_download {
        "no-store"
    } else {
        "private, max-age=300"
    };

    let mut builder = Response::builder()
        .status(StatusCode::OK)
        .header(
            header::CONTENT_TYPE,
            HeaderValue::from_str(&item.content_type)
                .unwrap_or_else(|_| HeaderValue::from_static("application/octet-stream")),
        )
        .header(
            header::CONTENT_DISPOSITION,
            HeaderValue::from_str(&content_disposition)
                .unwrap_or_else(|_| HeaderValue::from_static("inline")),
        )
        .header(header::CACHE_CONTROL, HeaderValue::from_static(cache_ctrl))
        .header(
            HeaderName::from_static("x-dashgrab-kind"),
            HeaderValue::from_static(item.kind),
        );

    if item.size > 0 {
        builder = builder.header(header::CONTENT_LENGTH, item.size.to_string());
    }

    builder
        .body(Body::from_stream(ReaderStream::new(file)))
        .unwrap_or_else(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "server_error"))
}

async fn gallery_zip_handler(
    State(state): State<AppState>,
    AxumPath(id): AxumPath<String>,
) -> Response {
    if Uuid::parse_str(&id).is_err() {
        return json_error(StatusCode::BAD_REQUEST, "invalid_id");
    }

    let session = {
        let map = state.galleries.read().await;
        map.get(&id).cloned()
    };

    let Some(session) = session else {
        return json_error(StatusCode::NOT_FOUND, "gallery_expired");
    };

    let (zip_path, zip_name) = match build_gallery_zip(&session).await {
        Ok(z) => z,
        Err(err) => {
            eprintln!("[zip error] {}: {}", id, err.detail);
            return json_error(StatusCode::INTERNAL_SERVER_ERROR, "server_error");
        }
    };

    let file = match tokio::fs::File::open(&zip_path).await {
        Ok(f) => f,
        Err(_) => return json_error(StatusCode::INTERNAL_SERVER_ERROR, "server_error"),
    };

    let file_len = file.metadata().await.ok().map(|m| m.len());
    let content_disposition = build_content_disposition(&zip_name, "attachment");

    let mut builder = Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, HeaderValue::from_static("application/zip"))
        .header(
            header::CONTENT_DISPOSITION,
            HeaderValue::from_str(&content_disposition)
                .unwrap_or_else(|_| HeaderValue::from_static("attachment; filename=\"dashgrab.zip\"")),
        )
        .header(header::CACHE_CONTROL, HeaderValue::from_static("no-store"))
        .header(
            HeaderName::from_static("x-dashgrab-platform"),
            HeaderValue::from_static(session.platform),
        )
        .header(
            HeaderName::from_static("x-dashgrab-kind"),
            HeaderValue::from_static("gallery"),
        );

    if let Some(len) = file_len {
        builder = builder.header(header::CONTENT_LENGTH, len.to_string());
    }

    builder
        .body(Body::from_stream(ReaderStream::new(file)))
        .unwrap_or_else(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "server_error"))
}

async fn store_gallery(
    galleries: &Arc<RwLock<HashMap<String, GallerySession>>>,
    id: String,
    session: GallerySession,
) {
    let mut dirs_to_remove = Vec::new();
    {
        let mut map = galleries.write().await;
        let now = SystemTime::now();
        let ttl = Duration::from_secs(GALLERY_TTL_SECS);

        map.retain(|_, s| {
            let expired = now
                .duration_since(s.created_at)
                .map(|age| age > ttl)
                .unwrap_or(false);
            if expired {
                dirs_to_remove.push(s.job_dir.clone());
                false
            } else {
                true
            }
        });

        while map.len() >= MAX_ACTIVE_GALLERIES {
            let oldest_key = map
                .iter()
                .min_by_key(|(_, s)| s.created_at)
                .map(|(k, _)| k.clone());
            if let Some(k) = oldest_key {
                if let Some(removed) = map.remove(&k) {
                    dirs_to_remove.push(removed.job_dir);
                }
            } else {
                break;
            }
        }

        map.insert(id, session);
    }

    for dir in dirs_to_remove {
        let _ = tokio::fs::remove_dir_all(dir).await;
    }
}

async fn prune_expired_galleries(
    galleries: &Arc<RwLock<HashMap<String, GallerySession>>>,
) -> Vec<PathBuf> {
    let mut dirs_to_remove = Vec::new();
    let active_dirs;
    {
        let mut map = galleries.write().await;
        let now = SystemTime::now();
        let ttl = Duration::from_secs(GALLERY_TTL_SECS);

        map.retain(|_, s| {
            let expired = now
                .duration_since(s.created_at)
                .map(|age| age > ttl)
                .unwrap_or(false);
            if expired {
                dirs_to_remove.push(s.job_dir.clone());
                false
            } else {
                true
            }
        });

        active_dirs = map.values().map(|s| s.job_dir.clone()).collect();
    }

    for dir in dirs_to_remove {
        let _ = tokio::fs::remove_dir_all(dir).await;
    }

    active_dirs
}

fn json_error(status: StatusCode, code: &'static str) -> Response {
    (status, Json(ErrorResponse { error: code })).into_response()
}

fn build_content_disposition(filename: &str, mode: &str) -> String {
    let ascii_fallback: String = filename
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_' | ' ') {
                c
            } else {
                '_'
            }
        })
        .collect();
    let encoded = percent_encode_utf8(filename);
    format!("{mode}; filename=\"{ascii_fallback}\"; filename*=UTF-8''{encoded}")
}

fn percent_encode_utf8(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for byte in input.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~') {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

fn cleanup_stale_dirs(root: &PathBuf, max_age: Duration, active_dirs: &[PathBuf]) {
    let Ok(entries) = std::fs::read_dir(root) else {
        return;
    };
    let now = SystemTime::now();
    for entry in entries.flatten() {
        let path = entry.path();
        if active_dirs.iter().any(|active| active == &path) {
            continue;
        }
        let Ok(meta) = entry.metadata() else {
            continue;
        };
        let Ok(modified) = meta.modified() else {
            continue;
        };
        if let Ok(age) = now.duration_since(modified) {
            if age > max_age {
                let _ = if path.is_dir() {
                    std::fs::remove_dir_all(&path)
                } else {
                    std::fs::remove_file(&path)
                };
            }
        }
    }
}
