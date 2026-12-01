# Swaboga

Aplikasi pemantau kebutuhan kalori dan nutrisi harian berbasis mobile dengan pencatatan asupan makanan, estimasi gizi dari foto makanan, serta referensi komposisi pangan lokal Indonesia.

## Teknologi Utama

- **Framework:** React Native + Expo (SDK 58) dengan TypeScript (`.tsx`)
- **Navigasi:** Expo Router
- **Penyimpanan Lokal:** SQLite (rencana tahap berikutnya)

## Menjalankan Proyek Secara Lokal

1. Pastikan dependensi terpasang:

   ```bash
   npm install
   ```

2. Jalankan preview web di browser (tanpa perlu terhubung ke HP):

   ```bash
   npx expo start --web
   ```

3. Atau jalankan untuk perangkat HP melalui Expo Go:

   ```bash
   npx expo start
   ```

> **Catatan Windows PowerShell:** Jika `npx` atau `npm` terblokir kebijakan eksekusi skrip `.ps1`, jalankan menggunakan `npx.cmd` / `npm.cmd` atau gunakan Command Prompt (`cmd`).
