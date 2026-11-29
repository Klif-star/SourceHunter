SOURCEHUNTER v1.1 — siap deploy ke Vercel

STRUKTUR
  api/fetch.js     -> GET /api/fetch?url=...  (Vercel Function)
  api/ping.js      -> GET /api/ping           (Vercel Function)
  lib/fetcher.js   -> logika fetch + proteksi SSRF (dipakai api/* dan server.js)
  public/index.html-> frontend (file statis)
  vercel.json      -> konfigurasi Vercel
  server.js        -> server lokal opsional (npm start)

DEPLOY VIA GITHUB
  1. Upload isi folder ini ke repo GitHub baru (package.json harus di root repo).
  2. vercel.com/new -> Import repo tersebut.
  3. Framework Preset: Other. Build Command & Install Command: kosongkan.
     (Output Directory sudah diatur di vercel.json = public)
  4. Klik Deploy. Buka URL *.vercel.app yang diberikan.

DEPLOY VIA CLI (alternatif)
  npm i -g vercel  ->  vercel --prod

JALAN LOKAL (opsional): npm start  ->  http://127.0.0.1:3000

BATASAN VERCEL
  - Respons per file maks 4 MB (batas body Function ±4.5 MB).
  - Durasi Function maks 30 detik per request.
  - URL online bersifat publik; siapa pun yang tahu bisa memakainya sebagai
    pengambil website. Jika perlu, aktifkan Vercel Authentication di Settings.
