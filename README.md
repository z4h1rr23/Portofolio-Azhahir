# Portfolio Azhahir (Vercel)

Struktur: `public/` (situs statis) + `api/contact.js` (backend serverless) + `schema.sql` (database).

## Setup
1. Taruh folder `assets/` lu (zahir.jpeg, sertifikat-gemini.png) ke `public/assets/`.
2. Push ke GitHub, import ke Vercel.
3. Di dashboard Vercel: Storage -> buat **Neon Postgres** dan **Blob**. Env `DATABASE_URL` dan `BLOB_READ_WRITE_TOKEN` terisi otomatis.
4. Tambah env `IP_SALT` (string acak). Jalankan isi `schema.sql` di SQL editor Neon sekali saja.
5. Deploy. Pesan masuk ada di tabel `messages`.

## Catatan keamanan
- Query pakai parameter (aman dari SQL injection). Origin dicek (CSRF). Honeypot + batas 5 pesan/jam/IP.
- Tipe file divalidasi dari isi file, bukan ekstensi. Maks 4 MB.
- Blob dibuat `public` dengan nama acak: siapa pun yang tahu URL-nya bisa membuka file.
