# Riwayat versi

## 1.5.3

- Makanan yang saling menempel di piring, misalnya nasi dan tumis di atasnya, kini punya garis tepi masing-masing
- Pilihan nama makanan yang isinya sama tidak ditawarkan lagi
- Kalori makanan yang umum, seperti nasi putih, tahu goreng, dan rendang, kini dihitung dari data gizi Indonesia, jadi tidak lagi berubah-ubah untuk berat yang sama

## 1.5.2

- Pengguna baru kini diajak mencadangkan catatan dengan akun Google setelah mengisi profil, dan bisa memilih "Nanti saja"

## 1.5.1

- "Ganti" pada hasil foto kini melihat fotonya lagi dengan nama yang Anda tulis, jadi beratnya mengikuti foto dan bukan porsi umum
- Foto lebih jarang gagal dibaca saat Gemini sibuk atau kuota hariannya habis
- Tujuan di Riwayat kini mengikuti profil yang berlaku pada tanggal itu, dan tujuan yang pernah diisi sendiri untuk hari-hari lama dihapus

## 1.5.0

- Masuk dengan Google untuk mencadangkan catatan secara otomatis dan memulihkannya di HP baru
- Foto dan API key tidak ikut dicadangkan, dan cadangan bisa dihapus kapan saja di Pengaturan
- Kabar versi baru lewat notifikasi dan Beranda, bisa dimatikan di Pengaturan
- Target berat dan tujuan kini selalu sejalan: mengubah target berat langsung menyesuaikan tujuan dan target kalori, juga untuk profil lama yang belum cocok
- Defisit dan surplus kini dihitung dari berat badan dan kecepatan pilihan (Santai, Sedang, Cepat), lengkap dengan perkiraan tanggal target tercapai
- Berat yang dicatat rutin kini dibandingkan dengan perkiraan. Kalau meleset, Kaloop memberi tahu dan Anda memilih: ubah aktivitas, sesuaikan target kalori, atau biarkan
- Riwayat menilai tiap hari dengan tujuan dan target yang berlaku saat itu, bukan yang terbaru, dan tujuan hari-hari lama bisa diisi sendiri
- Detail tiap hari di Riwayat tampil lebih ringkas: cincin nutrisi, tujuan hari itu, dan gambar makanan per waktu makan

## 1.4.0

- Dengan API key Roboflow di Pengaturan, makanan di foto langsung ditandai garis tepi saat dihitung, lalu tiap makanan muncul sebagai potongan gambar di daftar
- Berat hampir semua makanan di piring kini ikut dihitung dari luasnya, dengan isi per cm² yang berbeda untuk 21 bentuk makanan
- Jarak kamera mengikuti kemiringan HP dan menyesuaikan cara Anda memotret
- Makanan yang sudah diaduk, seperti bubur ayam, dihitung sebagai satu makanan

## 1.3.0

- Berat nasi, bahan pokok lain, dan lauk hewani goreng kini ikut dihitung dari luasnya di foto, dengan piring makan sebagai pembanding ukuran
- Tanpa piring di foto, ukurannya diperkirakan dari kamera dan kemiringan HP
- Penghitungan luas memakai SAM 3 di Roboflow: isi API key gratisnya di Pengaturan, lalu foto juga dikirim ke sana. Tanpa key, berat memakai perkiraan AI seperti biasa

## 1.2.1

- AI foto kini membawa pustaka makanan Indonesia berisi contoh gizi dan berat porsi, juga saat Anda tidak mengetik keterangan
- Gizi hasil foto diperiksa menurut jenis makanan dan cara masaknya, dan yang tidak lazim diberi tanda "cek gizinya"

## 1.2.0

- Tampilan baru di semua layar, dengan tema terang dan gelap
- Cincin nutrisi di Beranda menjelaskan warna protein, karbo, dan lemak
- Jurnal makan harian ada di Beranda dan bisa langsung diubah
- Porsi hasil foto bisa disesuaikan per makanan atau sekaligus satu piring
- Analisis foto lebih jarang gagal, dan nama yang meragukan bisa diganti dengan satu ketukan
- Makanan yang terhapus bisa dipulihkan selama 6 detik
- Widget layar utama tetap memakai tampilan lama

## 1.1.0

- Ketuk widget untuk langsung membuka kamera
- Data gizi barcode yang kosong bisa diisi sekali lalu tersimpan
- Pengingat makan datang tepat waktu
- Widget kembali ke nol di hari baru
- Perbaikan pencatatan dan perhitungan kalori
