# AkademikKu — Personal Academic Dashboard (Laptop & Android APK)

Aplikasi *Personal Academic Dashboard* 100% *offline* (*Local-First* berbasis IndexedDB) untuk memantau jadwal mata kuliah, perubahan jadwal mendadak (sementara maupun permanen), pelacak tugas beserta status pengerjaannya, notulensi harian per mata kuliah, serta pengingat otomatis **45 menit sebelum kelas dimulai** dan **mendekati deadline tugas**.

## Fitur Utama

1. **Dashboard Ringkasan & Countdown Kelas Berikutnya:**
   - Kartu sorotan kelas yang sedang berlangsung atau berikutnya lengkap dengan hitung mundur (*countdown*) dan peringatan visual otomatis saat memasuki **H-45 menit**.
   - Statistik tugas belum selesai vs. tugas sudah selesai beserta *progress bar*.
2. **Jadwal Mata Kuliah & Perubahan Mendadak:**
   - Mengatur jadwal rutin mingguan (Senin–Minggu) lengkap dengan ruang kelas dan nama dosen.
   - Mendukung **2 mode perubahan jadwal** saat klik **Ubah Jadwal**:
     - **Sekali Ini Saja (Sementara):** Menggeser jam/ruang/hari atau meliburkan kelas khusus pada tanggal tertentu saja, lalu minggu berikutnya otomatis kembali ke jadwal normal.
     - **Ubah Permanen:** Memperbarui jadwal rutin untuk seterusnya.
3. **Pelacak Tugas (*Task Tracker*):**
   - Mencatat tugas kuliah beserta mata kuliah, prioritas, dan tanggal/jam *deadline*.
   - Filter berdasarkan status (*Semua*, *Belum Selesai*, *Sudah Selesai*), mata kuliah, dan pencarian kata kunci.
4. **Notulensi Harian per Mata Kuliah:**
   - Mencatat ringkasan materi, poin penting dosen, dan tindak lanjut tiap pertemuan yang tertaut ke mata kuliah.
5. **Pengingat Otomatis Ganda (Laptop & APK):**
   - **Di Laptop:** Menggunakan *Web Notification API*, banner *in-app*, dan bunyi pengingat saat memasuki H-45 menit sebelum kelas (mengikuti jam terbaru jika ada jadwal pengganti) serta H-24 jam & H-2 jam sebelum *deadline* tugas.
   - **Di Android APK:** Otomatis terhubung ke `@capacitor/local-notifications` untuk menjadwalkan alarm notifikasi latar belakang sistem Android.
6. **Export & Import JSON:**
   - Memudahkan *backup* dan pemindahan seluruh data dari laptop ke HP Android saat APK sudah dipasang.

---

## Tahap 1: Menjalankan Langsung di Laptop (Tanpa Emulator)

Kamu bisa langsung memakai aplikasi ini di laptop Windows sekarang juga dengan salah satu cara berikut:

* **Cara A (Paling Cepat via VS Code Live Server):**
  1. Buka folder proyek `academic-dashboard-apk` di **VS Code**.
  2. Klik kanan pada file `www/index.html` lalu pilih **Open with Live Server**.
  3. Klik tombol **"Muat Data Contoh"** di menu **Backup & Alarm** jika ingin langsung mencoba seluruh fitur.

* **Cara B (Via Terminal Node.js):**
  ```bash
  npm start
  ```
  Lalu buka `http://localhost:3000` di browser.

---

## Tahap 2: Compile Menjadi File `.APK` Android (Via Capacitor)

Saat kamu sudah siap memindahkan aplikasi ini ke HP Android:

1. **Pastikan Prasyarat Terpasang di Laptop:**
   - **Node.js** (versi 18+)
   - **Android Studio** (beserta Android SDK & JDK 17)

2. **Install Dependensi & Tambahkan Platform Android:**
   Buka terminal di dalam folder `academic-dashboard-apk`, lalu jalankan:
   ```bash
   npm install
   npx cap add android
   npx cap sync android
   ```

3. **Tambahkan Izin Exact Alarm di AndroidManifest.xml (Direkomendasikan agar alarm H-45 tepat waktu):**
   Buka file `android/app/src/main/AndroidManifest.xml`, lalu tambahkan baris berikut di dalam tag `<manifest>`:
   ```xml
   <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
   <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />
   ```

4. **Build File APK:**
   - **Lewat Android Studio:** Jalankan `npx cap open android`, tunggu proses *Gradle Sync* selesai, lalu klik menu **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
   - **Lewat Terminal (Windows PowerShell/CMD):**
     ```bash
     cd android
     .\gradlew assembleDebug
     ```
   File `.apk` hasil build tersedia di:
   `android/app/build/outputs/apk/debug/app-debug.apk`

---

## Tahap 3: Memindahkan Data dari Laptop ke HP

1. Buka aplikasi di **laptop**, masuk ke menu **Backup & Alarm**, lalu klik **Export Semua Data (.JSON)**.
2. Kirim file `.json` tersebut ke HP (via WhatsApp, kabel USB, atau Google Drive).
3. Buka aplikasi **AkademikKu** di HP, masuk ke menu **Data**, lalu pilih **Import Data dari File (.JSON)**. Seluruh jadwal, tugas, dan notulensi akan langsung terpasang beserta jadwal alarm H-45 menitnya!
