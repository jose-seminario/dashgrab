# Stage 1: compile lightweight Rust release binary
FROM rust:1-slim-bookworm AS builder

WORKDIR /app
COPY Cargo.toml ./
COPY src ./src

RUN cargo build --release

# Stage 2: minimal runtime with ffmpeg, yt-dlp and gallery-dl
FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    ffmpeg \
    python3 \
    python3-pip \
    && rm -rf /var/lib/apt/lists/*

# Install latest yt-dlp (with default extras for JS/challenge support) and gallery-dl
RUN pip3 install --no-cache-dir --break-system-packages -U \
    "yt-dlp[default]" \
    gallery-dl

# Hugging Face Spaces runs containers as uid 1000
RUN useradd -m -u 1000 user

WORKDIR /app
COPY --from=builder /app/target/release/dashgrab /app/dashgrab
COPY public /app/public

RUN mkdir -p /tmp/dashgrab && chown -R user:user /app /tmp/dashgrab

USER user
ENV HOME=/home/user
ENV PORT=7860
ENV DASHGRAB_TMP_DIR=/tmp/dashgrab
ENV MAX_CONCURRENT_DOWNLOADS=4
ENV MAX_FILESIZE=500M
ENV DOWNLOAD_TIMEOUT_SECS=180

EXPOSE 7860
CMD ["/app/dashgrab"]
