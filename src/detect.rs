use serde::Serialize;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};
use url::Url;

#[derive(Debug, Clone, Serialize)]
pub struct DetectionResult {
    pub valid: bool,
    pub platform: &'static str,
    pub label: &'static str,
    /// "video_audio" | "photo_possible" | "audio_only" | "unknown"
    pub hint: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<&'static str>,
}

pub fn validate_and_parse_url(raw: &str) -> Result<Url, &'static str> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("empty_url");
    }
    if trimmed.len() > 2048 || trimmed.chars().any(|c| c.is_control() || c.is_whitespace()) {
        return Err("invalid_url");
    }

    let candidate = if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        trimmed.to_string()
    } else if trimmed.contains('.') && !trimmed.contains(':') {
        format!("https://{trimmed}")
    } else {
        return Err("invalid_url");
    };

    let parsed = Url::parse(&candidate).map_err(|_| "invalid_url")?;
    match parsed.scheme() {
        "http" | "https" => {}
        _ => return Err("invalid_url"),
    }

    let host = parsed.host_str().ok_or("invalid_url")?.to_ascii_lowercase();
    if host.is_empty()
        || host == "localhost"
        || host.ends_with(".localhost")
        || host.ends_with(".local")
        || host.ends_with(".internal")
        || !host.contains('.')
    {
        return Err("invalid_url");
    }

    if let Ok(ip) = host.trim_matches(['[', ']']).parse::<IpAddr>() {
        if is_blocked_ip(ip) {
            return Err("invalid_url");
        }
    }

    Ok(parsed)
}

fn is_blocked_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => is_blocked_ipv4(v4),
        IpAddr::V6(v6) => is_blocked_ipv6(v6),
    }
}

fn is_blocked_ipv4(ip: Ipv4Addr) -> bool {
    let oct = ip.octets();
    let is_cgnat = oct[0] == 100 && (64..=127).contains(&oct[1]);
    ip.is_private()
        || ip.is_loopback()
        || ip.is_link_local()
        || ip.is_broadcast()
        || ip.is_documentation()
        || ip.is_unspecified()
        || ip.is_multicast()
        || is_cgnat
}

fn is_blocked_ipv6(ip: Ipv6Addr) -> bool {
    if let Some(mapped) = ip.to_ipv4_mapped() {
        return is_blocked_ipv4(mapped);
    }
    let seg0 = ip.segments()[0];
    let is_unique_local = (seg0 & 0xfe00) == 0xfc00;
    let is_link_local = (seg0 & 0xffc0) == 0xfe80;
    ip.is_loopback() || ip.is_unspecified() || ip.is_multicast() || is_unique_local || is_link_local
}

fn host_matches(host: &str, domain: &str) -> bool {
    host == domain || host.ends_with(&format!(".{domain}"))
}

pub fn detect_platform(raw: &str) -> DetectionResult {
    let parsed = match validate_and_parse_url(raw) {
        Ok(u) => u,
        Err(code) => {
            return DetectionResult {
                valid: false,
                platform: "unknown",
                label: "Enlace no válido",
                hint: "unknown",
                error: Some(code),
            }
        }
    };

    let host = parsed.host_str().unwrap_or("").to_ascii_lowercase();
    let path = parsed.path().to_ascii_lowercase();

    let (platform, label, hint) = if host_matches(&host, "youtube.com")
        || host_matches(&host, "youtu.be")
        || host_matches(&host, "youtube-nocookie.com")
    {
        if host_matches(&host, "music.youtube.com") {
            ("youtube", "YouTube Music", "audio_only")
        } else {
            ("youtube", "YouTube", "video_audio")
        }
    } else if host_matches(&host, "tiktok.com") || host_matches(&host, "vm.tiktok.com") {
        let hint = if path.contains("/photo/") {
            "photo_possible"
        } else {
            "video_audio"
        };
        ("tiktok", "TikTok", hint)
    } else if host_matches(&host, "instagram.com") || host_matches(&host, "instagr.am") {
        let hint = if path.contains("/p/") || path.contains("/stories/") {
            "photo_possible"
        } else {
            "video_audio"
        };
        ("instagram", "Instagram", hint)
    } else if host_matches(&host, "facebook.com")
        || host_matches(&host, "fb.watch")
        || host_matches(&host, "fb.com")
    {
        ("facebook", "Facebook", "photo_possible")
    } else if host_matches(&host, "x.com")
        || host_matches(&host, "twitter.com")
        || host_matches(&host, "t.co")
        || host_matches(&host, "fxtwitter.com")
        || host_matches(&host, "vxtwitter.com")
    {
        ("x", "X (Twitter)", "photo_possible")
    } else if host_matches(&host, "reddit.com")
        || host_matches(&host, "redd.it")
        || host_matches(&host, "v.redd.it")
        || host_matches(&host, "i.redd.it")
    {
        ("reddit", "Reddit", "photo_possible")
    } else if host_matches(&host, "pinterest.com") || host_matches(&host, "pin.it") {
        ("pinterest", "Pinterest", "photo_possible")
    } else if host_matches(&host, "threads.net") || host_matches(&host, "threads.com") {
        ("threads", "Threads", "photo_possible")
    } else if host_matches(&host, "twitch.tv") {
        ("twitch", "Twitch", "video_audio")
    } else if host_matches(&host, "soundcloud.com") || host_matches(&host, "on.soundcloud.com") {
        ("soundcloud", "SoundCloud", "audio_only")
    } else if host_matches(&host, "vimeo.com") {
        ("vimeo", "Vimeo", "video_audio")
    } else if host_matches(&host, "dailymotion.com") || host_matches(&host, "dai.ly") {
        ("dailymotion", "Dailymotion", "video_audio")
    } else if host_matches(&host, "bilibili.com") || host_matches(&host, "b23.tv") {
        ("bilibili", "Bilibili", "video_audio")
    } else if host_matches(&host, "bsky.app") {
        ("bluesky", "Bluesky", "photo_possible")
    } else if host_matches(&host, "tumblr.com") {
        ("tumblr", "Tumblr", "photo_possible")
    } else {
        ("web", "Web", "photo_possible")
    };

    DetectionResult {
        valid: true,
        platform,
        label,
        hint,
        error: None,
    }
}
