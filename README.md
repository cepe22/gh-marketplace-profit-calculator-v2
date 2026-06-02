# GH Marketplace Profit Calculator 2.0

Web app React + TypeScript + Vite untuk simulasi profit 1 produk di Shopee dan TikTok Shop secara side-by-side.

## Fitur utama

- Input 1 produk untuk langsung dihitung di Shopee dan TikTok Shop
- Simple Mode dan Advanced Mode
- Fee Rules Engine yang bisa diedit dari UI dan tersimpan di localStorage
- Program fee Shopee: Gratis Ongkir XTRA, Promo XTRA, Promo XTRA+, Shopee Live XTRA, Pre-order Fee, biaya proses pesanan
- Program fee TikTok Shop: komisi dinamis kategori, logistics fee preset, Growth Xtra, return contribution, commission discount GMV Max/Growth Xtra
- Side-by-side comparison: profit, margin, status, BEP, target price
- Scenario simulator untuk voucher, ads, dan affiliate
- Export WhatsApp summary dan CSV
- Saved product simulations via localStorage
- Audit/Reconcile Mode untuk membandingkan estimasi vs settlement aktual marketplace

## Cara menjalankan lokal

```bash
npm install
npm run dev
```

## Build untuk Vercel

```bash
npm run build
```

Deploy ke Vercel seperti Vite React app biasa. Framework preset: `Vite`. Build command: `npm run build`. Output directory: `dist`.

## Catatan penting fee

Fee preset di versi ini adalah draft awal untuk simulasi dan harus divalidasi ulang dengan Seller Center masing-masing toko sebelum dipakai sebagai klaim akurasi final. Marketplace bisa mengubah biaya berdasarkan kategori detail, program campaign, tipe toko, dan settlement aktual.

File utama fee rules ada di:

```txt
src/feeRules.ts
```

Di UI, fee rules juga bisa diedit di halaman **Fee Rules** dan disimpan di browser/localStorage.
