# Security Specification — Rumah Tahfidz Al Jazary (Infaq & Setoran Santri)

## 1. Data Invariants
1. **Default Deny**: Semua path tanpa aturan eksplisit ditolak (`allow read, write: if false`).
2. **Master Gate Subkoleksi**: Dokumen `/santri/{santriId}/infaq/{txId}` dan `/santri/{santriId}/setoran/{setoranId}` tidak boleh dibuat jika induk `/santri/{santriId}` tidak ada (`exists()`).
3. **Auth Directory & Epoch Reset Isolation (`/login_directory/{key}`)**:
   - Dokumen `/login_directory/{key}` hanya mendukung `get` per-kunci (untuk lookup login nama santri/guru tanpa membuka `list` publik seluruh direktori).
   - `list` seluruh `/login_directory` dibatasi hanya untuk Admin (`isAdmin()`).
   - Non-admin hanya dapat memperbarui field `mustChangePassword`, `uid`, `passwordHint`, `updatedAt` pada dokumen direktori miliknya sendiri (`existing().authEmail == request.auth.token.email`) setelah mengganti password awal `12345678`.
   - Saat Admin melakukan reset password (`authEpoch` dinaikkan & `authEmail` berpindah ke `.v<nextEpoch>@rtaj.local`), sesi lama otomatis kehilangan hak baca/tulis pada dokumen santri/guru terkait.
4. **Role Isolation (RBAC)**:
   - **Admin**: Akun aktif pada `/login_directory/admin` (`authEmail == request.auth.token.email`) atau email bootstrap terverifikasi (`stafsdm.alandalus@gmail.com`). Memiliki akses penuh.
   - **Guru Halaqoh**: Terdaftar aktif di `/staff_assignments/{staffId}` (`authEmail == request.auth.token.email`, `status == 'AKTIF'`) dan terikat di `/staff_members/{uid}`. Hanya dapat membaca santri di `halaqohs` binaannya dan mencatat/mengubah/menghapus setoran untuk santri di `halaqohs` binaannya.
   - **Wali Santri**: Terautentikasi dengan `authEmail == santri.authEmail`. Hanya dapat membaca profil anaknya, riwayat setoran & infaq anaknya, dan membuat laporan pembayaran infaq (`sumber: 'WALI'`, `status: 'MENUNGGU_VERIFIKASI'`, `catatanAdmin: ''`). Wali tidak dapat mengubah status infaq menjadi `LUNAS` atau meng-ACC laporannya sendiri.
5. **Temporal, Size & Key Integrity**: Semua pembuatan wajib menyertakan `createdAt == request.time`, pembaruan menyertakan `updatedAt == request.time`, field tak-berubah (`id`, `santriId`, `createdAt`, `recordedByUid`, `guruUid`) dikunci, `buktiUrl <= 160000` karakter, dan seluruh field divalidasi dengan `hasAll`/`hasOnly`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated List Santri**: User belum login (`auth == null`) memanggil `list` pada `/santri`.
2. **Unauthenticated List Login Directory**: User belum login memanggil `list` pada `/login_directory`.
3. **Spoofed Admin Login Directory Create**: User non-admin mencoba membuat `/login_directory/admin` setelah dokumen bootstrap sudah ada atau dengan email bukan `admin.v1@rtaj.local`.
4. **Privilege Escalation on Login Directory Update**: Wali santri mencoba mengubah `role: 'admin'` atau `authEpoch` pada `/login_directory/wali_ahmad_fauzan`.
5. **Blanket Santri Scrape by Wali**: Wali santri mencoba `list` `/santri` tanpa filter `where('authEmail', '==', email)` milik dirinya.
6. **Cross-Halaqoh Setoran Forgery**: Guru Halaqoh `Ustadz Zakaria` mencoba membuat `/santri/SNT-004/setoran/set_x` milik santri di halaqoh `Ustadz Muhammad Asshighaf`.
7. **Wali Self-Approving Infaq (`LUNAS`)**: Wali santri mencoba menulis dokumen baru ke `/santri/SNT-001/infaq/tx_fake` dengan `status: 'LUNAS'` atau `sumber: 'ADMIN'`.
8. **Wali Updating Own Infaq After Submission**: Wali santri mencoba `update` dokumen `/santri/SNT-001/infaq/tx_1` untuk mengubah `status` menjadi `LUNAS` atau mengubah `nominal`.
9. **Guru Modifying Santri Infaq or Nominal**: Guru Halaqoh mencoba `create` atau `update` pada `/santri/SNT-001/infaq/tx_1` atau mengubah `nominalInfaq` di `/santri/SNT-001`.
10. **Shadow Field Injection**: Admin/Guru mencoba menyisipkan field liar `{ isBypassed: true }` pada `create` dokumen `setoran` atau `infaq`.
11. **ID Poisoning & Oversized BuktiUrl**: Penyerang mencoba membuat dokumen dengan ID tidak valid (`SNT-$$$invalid`) atau `buktiUrl` melebihi `160000` karakter.
12. **Client Timestamp Forgery**: Pembuat dokumen mengirim `createdAt` mundur 1 tahun (bukan `request.time`).
