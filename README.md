# Sistem Informasi Stok Unair Store

Website untuk mencatat dan memantau stok merchandise Unair Store secara digital, menggantikan pencatatan manual di kertas. Setiap perubahan stok (barang masuk, dipindah ke display, terjual, rusak) tercatat lengkap dengan nama staff dan waktunya, dan bisa diakses semua staff dari HP maupun laptop.

## Fitur

- **Login per staff** dengan dua peran: Admin dan Staff.
- **Dashboard**: total stok gudang dan display, barang yang menipis, transaksi dan penjualan hari ini, aktivitas terakhir.
- **Catat stok** dengan pratinjau stok sebelum disimpan:
  - Barang masuk (menambah stok gudang)
  - Gudang → Display
  - Display → Gudang
  - Terjual (mengurangi stok display)
  - Rusak/hilang (gudang atau display)
  - Stok opname, penyesuaian hasil hitung fisik (khusus admin, wajib diberi catatan)
- **Daftar barang**: stok gudang, display, dan total, status Aman/Menipis/Habis, pencarian dan filter kategori.
- **Riwayat stok**: filter per barang, jenis, staff, dan tanggal, lalu export ke Excel (CSV).
- **Kelola staff** (admin): tambah akun, ganti peran, nonaktifkan, reset password.
- Stok tidak bisa minus. Kalau dua staff input bersamaan, baris barang dikunci (*pessimistic lock*) supaya angkanya tetap benar.

## Arsitektur

```
[Browser / HP staff]
        │
        ▼
Frontend React (Vite)  ──── di-hosting di Vercel
        │  REST API + JWT
        ▼
Backend Java Spring Boot ── di-hosting di Render (Docker)
        │  JDBC
        ▼
PostgreSQL ──────────────── Supabase
```

| Folder | Isi |
|---|---|
| `backend/` | Spring Boot 3 (Java 17): Spring Web, Spring Data JPA, Spring Security + JWT |
| `frontend/` | React 18 + Vite + React Router |
| `database/schema.sql` | Struktur tabel `app_users`, `products`, `stock_movements` |
| `database/seed_katalog.sql` | 86 barang dari katalog Unair Store (stok awal 0) |

> Database Supabase sudah dibuat, dan `schema.sql` serta `seed_katalog.sql` sudah dijalankan di sana.

---

## Panduan deploy (semuanya gratis)

### 1. Supabase: ambil data koneksi database

1. Buka project **unairstore-stok** di [supabase.com/dashboard](https://supabase.com/dashboard).
2. Buka **Project Settings → Database → Reset database password**, lalu buat password baru dan simpan baik-baik.
3. Klik tombol **Connect** di atas, lalu pilih **Session pooler**. Jangan pilih "Direct connection", karena Render tidak mendukung IPv6.
4. Catat tiga nilai berikut:
   - `DB_URL` = `jdbc:postgresql://<host-pooler>:5432/postgres?sslmode=require`
     (contoh host: `aws-0-ap-southeast-1.pooler.supabase.com`)
   - `DB_USER` = `postgres.<project-ref>` (persis seperti yang tertulis di Supabase)
   - `DB_PASSWORD` = password dari langkah 2

### 2. Render: backend Spring Boot

1. Login ke [render.com](https://render.com) pakai GitHub.
2. Klik **New → Web Service**, lalu pilih repo `unairstore-stok`.
3. Isi pengaturannya:
   - **Root Directory**: `backend`
   - **Runtime / Language**: `Docker`
   - **Instance Type**: `Free`
   - **Health Check Path** (di Advanced): `/api/ping`
4. Isi **Environment Variables**:

   | Key | Isi |
   |---|---|
   | `DB_URL` | dari langkah 1 |
   | `DB_USER` | dari langkah 1 |
   | `DB_PASSWORD` | dari langkah 1 |
   | `JWT_SECRET` | teks acak minimal 32 karakter (bisa klik *Generate* di Render) |
   | `ADMIN_USERNAME` | username admin pertama, misalnya `admin` |
   | `ADMIN_PASSWORD` | password admin pertama (minimal 6 karakter) |
   | `ADMIN_FULL_NAME` | nama admin, misalnya `Admin Unair Store` |
   | `FRONTEND_URL` | isi nanti setelah langkah 3, misalnya `https://unairstore-stok.vercel.app` |

5. Klik **Deploy**. Build pertama memakan waktu sekitar 5–10 menit.
6. Kalau sudah, buka `https://<nama-service>.onrender.com/api/ping`. Seharusnya muncul `{"status":"ok",...}`.

> Akun admin hanya dibuat otomatis kalau tabel user masih kosong. Setelah login pertama kali, ganti password admin lewat menu **Akun saya**.

### 3. Vercel: frontend

1. Login ke [vercel.com](https://vercel.com) pakai GitHub, lalu klik **Add New → Project** dan pilih repo `unairstore-stok`.
2. Isi pengaturannya:
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Vite`
   - **Environment Variable**: `VITE_API_URL` = `https://<nama-service>.onrender.com` (tanpa `/` di akhir)
3. Klik **Deploy**. Nama link bisa diganti di **Settings → Domains**.
4. Kembali ke Render, isi `FRONTEND_URL` dengan link Vercel tadi, lalu tunggu Render redeploy.

### 4. UptimeRobot: supaya server tidak tidur

Server Render versi gratis tidur kalau 15 menit tidak diakses, dan Supabase versi gratis di-pause kalau 7 hari tidak ada aktivitas. Keduanya dicegah dengan ping rutin:

1. Daftar di [uptimerobot.com](https://uptimerobot.com) (gratis).
2. Klik **Add New Monitor** dan isi:
   - Type `HTTP(s)`
   - URL `https://<nama-service>.onrender.com/api/ping`
   - Interval **5 menit**
3. Endpoint `/api/ping` ikut membaca database, jadi Supabase juga dianggap aktif.

> Render gratis memberi 750 jam per bulan, cukup untuk satu server yang menyala 24 jam selama sebulan penuh.

---

## Menjalankan di komputer sendiri (opsional)

Backend (butuh Java 17 dan Maven):

```bash
cd backend
# isi environment variable yang sama seperti di Render, lalu:
mvn spring-boot:run
```

Frontend (butuh Node.js 18+):

```bash
cd frontend
npm install
echo VITE_API_URL=http://localhost:8080 > .env
npm run dev
```

Lalu atur `FRONTEND_URL=http://localhost:5173` di backend.

## Ringkasan API

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| POST | `/api/auth/login` | publik | Login, mendapat token JWT |
| GET | `/api/auth/me` | login | Data user yang sedang login |
| POST | `/api/auth/change-password` | login | Ganti password sendiri |
| GET | `/api/dashboard` | login | Ringkasan dashboard |
| GET | `/api/products` | login | Daftar barang dan stok |
| POST/PUT | `/api/products[/{id}]` | admin | Tambah/edit barang |
| PATCH | `/api/products/{id}/active` | admin | Aktif/nonaktifkan barang |
| POST | `/api/movements` | login | Catat perubahan stok |
| GET | `/api/movements` | login | Riwayat (filter dan halaman) |
| GET | `/api/movements/export` | login | Data untuk export CSV |
| GET/POST/PUT | `/api/users[/{id}]` | admin | Kelola akun staff |
| GET | `/api/ping` | publik | Cek server dan database (untuk UptimeRobot) |
