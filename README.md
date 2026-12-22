# DashGrab

Descargador web limpio, rápido, **sin anuncios ni rastreo**, hecho con **Rust (Axum)** + `yt-dlp` + `gallery-dl` + `ffmpeg`.

- **Un solo input**: detecta automáticamente YouTube, TikTok, Instagram, Facebook, X, Reddit, Pinterest, Threads, Twitch, SoundCloud, Vimeo y más.
- **2 botones**:
  - **Descargar video** → máxima calidad disponible (si el enlace es una foto baja directo; si son varias fotos/carrusel muestra todas las miniaturas abajo con botón individual y **Descargar todo (.zip)**).
  - **Descargar audio** → MP3 a 320 kbps con metadatos y portada.
- **ES / EN** y **modo claro (beige) / oscuro** con botón de Sol/Luna.
- **Ultra ligero**: pensado para bajos recursos y para correr dentro de los **512 MB de RAM** de **Render Free** (sin tarjeta de crédito).

---


## Estructura

```text
dashgrab/
├── Cargo.toml           # Dependencias Rust (axum, tokio, tower-http, zip)
├── Dockerfile           # Imagen Docker multi-etapa (Rust + yt-dlp + gallery-dl + ffmpeg)
├── render.yaml          # Configuración opcional para Render Free (512 MB RAM)
├── README.md            # Guía de despliegue gratuito en Render + GitHub Pages
├── src/
│   ├── main.rs          # Servidor HTTP, CORS, streaming y rutas de galería
│   ├── detect.rs        # Validación SSRF y detector automático de red social
│   ├── downloader.rs    # Orquestación de yt-dlp, gallery-dl, ffmpeg y ZIP
│   └── tools.rs         # Verificación de motores disponibles
└── public/
    ├── config.js        # URL opcional del backend (para GitHub/Cloudflare Pages)
    ├── favicon.svg      # Ícono personalizado DashGrab
    ├── index.html       # Interfaz mínima (1 input + 2 botones + galería + ES/EN)
    ├── styles.css       # Claro beige + Oscuro carbón + responsive móvil
    └── app.js           # Detección al instante, ping de encendido y descargas
```
