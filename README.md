# DashGrab

Descargador web limpio, rápido, **sin anuncios ni rastreo**, hecho con **Rust (Axum)** + `yt-dlp` + `gallery-dl` + `ffmpeg`.

- **Un solo input**: detecta automáticamente YouTube, TikTok, Instagram, Facebook, X, Reddit, Pinterest, Threads, Twitch, SoundCloud, Vimeo y más.
- **2 botones**:
  - **Descargar video** → máxima calidad disponible (si el enlace es una foto baja directo; si son varias fotos/carrusel muestra todas las miniaturas abajo con botón individual y **Descargar todo (.zip)**).
  - **Descargar audio** → MP3 a 320 kbps con metadatos y portada.
- **ES / EN** y **modo claro (beige) / oscuro** con botón de Sol/Luna.
- **Ultra ligero**: pensado para bajos recursos y para correr dentro de los **512 MB de RAM** de **Render Free** (sin tarjeta de crédito).

---

## Cómo publicarlo gratis (\$0) en Render Free (PC apagada 24/7)

1. Sube este repositorio completo a **GitHub** (público, llamado `dashgrab`).
2. Entra a [render.com](https://render.com) e inicia sesión con GitHub.
3. Pulsa **New + → Web Service** (o **Blueprint** para leer `render.yaml` automáticamente):
   - Conecta tu repositorio `dashgrab`.
   - **Language / Runtime**: **Docker**.
   - **Instance Type**: **Free (\$0/mo)**.
   - Pulsa **Create Web Service**.
4. Render compilará Rust e instalará `yt-dlp`, `gallery-dl` y `ffmpeg` automáticamente (tarda unos 4–6 minutos la primera vez).
5. Tu app quedará en línea en `https://TU-SERVICIO.onrender.com`.

> **Tip para pantalla instantánea mientras Render despierta:**
> Render Free se duerme tras 15 minutos sin uso (~50 s en despertar). Si quieres que tus seguidores vean tu pantalla beige/oscura **al instante** con el aviso *"Despertando el servidor gratuito…"*, activa **GitHub Pages** o sube la carpeta `public/` a **Cloudflare Pages** y pon tu URL de Render en `public/config.js`:
> ```js
> window.DASHGRAB_API_BASE = "https://TU-SERVICIO.onrender.com";
> ```

---

## Notas honestas sobre uso en nube gratuita

- Algunas redes (principalmente **YouTube** o **Instagram**) a veces piden verificación anti-bot a servidores en la nube. Si ocurre, DashGrab lo informa de forma transparente en pantalla (sin errores falsos ni anuncios).
- **TikTok, X, Reddit, Pinterest, Vimeo, SoundCloud**, etc. suelen funcionar con normalidad.
- Los archivos temporales de descargas individuales se eliminan inmediatamente al terminar el streaming; las galerías/carruseles expiran a los **15 minutos**.
- Variables de entorno (preconfiguradas para Render Free en `render.yaml`):
  - `MAX_CONCURRENT_DOWNLOADS=2`
  - `MAX_FILESIZE=250M`
  - `DOWNLOAD_TIMEOUT_SECS=180`
  - `MAX_GALLERY_ITEMS=20`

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
