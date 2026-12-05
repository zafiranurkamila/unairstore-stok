// Mencocokkan hasil scan dengan daftar barang.
// Yang dicek: barcode pabrik (kalau diisi) lalu kode barang (SKU) dari label QR.
export function findByCode(products, raw) {
  const code = String(raw ?? '').trim();
  if (!code) return null;
  const upper = code.toUpperCase();
  return (
    products.find((p) => p.barcode && p.barcode === code) ||
    products.find((p) => p.sku.toUpperCase() === upper) ||
    null
  );
}
