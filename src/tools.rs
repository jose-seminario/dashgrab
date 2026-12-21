use serde::Serialize;
use std::process::Stdio;
use tokio::process::Command;

#[derive(Debug, Clone, Serialize)]
pub struct ToolsStatus {
    pub yt_dlp: bool,
    pub gallery_dl: bool,
    pub ffmpeg: bool,
}

async fn check_binary(name: &str, flag: &str) -> bool {
    Command::new(name)
        .arg(flag)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .await
        .map(|s| s.success())
        .unwrap_or(false)
}

pub async fn probe_tools() -> ToolsStatus {
    let (yt_dlp, gallery_dl, ffmpeg) = tokio::join!(
        check_binary("yt-dlp", "--version"),
        check_binary("gallery-dl", "--version"),
        check_binary("ffmpeg", "-version"),
    );

    ToolsStatus {
        yt_dlp,
        gallery_dl,
        ffmpeg,
    }
}
