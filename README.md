# Stublekit

Real-time kinetic subtitle & broadcast overlay dengan gaya Neobrutalism untuk Chrome Live Mic, OBS Studio, Streamlabs, dan TikTok LIVE Studio.

## Fitur Utama
- Low-latency speech recognition (`START MIC`) + rekam audio & `.SRT` (`REC`).
- 24 animasi masuk kata bergaya kinetic/CapCut + 14 gaya teks + 5 transisi keluar halus.
- Auto-Translate realtime, Anti-Sleep WakeLock, dan Quick Preset 1-klik.
- Siap host online gratis di **GitHub Pages** (`?mode=overlay` & `?mode=overlay&bg=green`).

## Cara Online di GitHub Pages
1. Buat repository baru di GitHub (misal `stublekit`).
2. Jalankan perintah berikut di folder ini (atau klik dua kali `deploy-github-pages.bat`):
   ```bash
   git init
   git branch -M main
   git add -A
   git commit -m "Deploy Stublekit ke GitHub Pages"
   git remote add origin https://github.com/USERNAME/stublekit.git
   git push -u origin main
   ```
3. Buka **Settings -> Pages -> Build and deployment -> Source: GitHub Actions** di repository GitHub Anda. Workflow [deploy.yml](.github/workflows/deploy.yml) akan otomatis membuild dan menayangkan situs di `https://USERNAME.github.io/stublekit/`.

## Catatan Overlay di Hosting Statis (GitHub Pages)
- Karena GitHub Pages tidak menjalankan server backend, gunakan salah satu mode sinkronisasi berikut:
  1. **OBS Studio Custom Browser Dock + Browser Source**: tambahkan URL Stublekit utama sebagai Custom Browser Dock di OBS dan `?mode=overlay` sebagai Browser Source (origin sama = sinkron instan 0ms).
  2. **TikTok Hijau (Window Capture + Chroma Key)**: buka popup `?mode=overlay&bg=green` dari Chrome yang sama dan tangkap jendela popup tersebut di OBS / TikTok LIVE Studio.
