-- =========================================================
-- Skema database Sistem Informasi Stok Unair Store
-- Dijalankan sekali di Supabase (SQL Editor)
-- =========================================================

-- Toko Unair Store. Tiap toko punya gudang dan display sendiri.
create table if not exists stores (
    id         bigserial primary key,
    code       varchar(20)  not null unique,
    name       varchar(100) not null,
    sort_order integer      not null default 0,
    active     boolean      not null default true
);
insert into stores (code, name, sort_order) values
  ('PUSAT', 'Gudang Pusat (Plaza)', 0), ('ASEEC', 'ASEEC Tower', 1), ('PLAZA', 'Plaza', 2), ('REKTORAT', 'Rektorat', 3), ('FKG', 'FKG', 4)
on conflict (code) do nothing;

-- Pengguna aplikasi (admin & staff)
create table if not exists app_users (
    id            bigserial primary key,
    username      varchar(50)  not null unique,
    full_name     varchar(100) not null,
    password_hash varchar(100) not null,
    role          varchar(10)  not null check (role in ('ADMIN', 'STAFF')),
    active        boolean      not null default true,
    store_id      bigint       references stores(id),  -- toko staff (admin boleh kosong)
    created_at    timestamptz  not null default now()
);

-- Master barang + posisi stok terkini (gudang & display)
create table if not exists products (
    id            bigserial primary key,
    sku           varchar(40)   not null unique,
    name          varchar(150)  not null,
    category      varchar(60)   not null,
    price         numeric(12,0) not null default 0 check (price >= 0),
    min_stock     integer       not null default 5 check (min_stock >= 0),
    stock_gudang  integer       not null default 0 check (stock_gudang >= 0),
    stock_display integer       not null default 0 check (stock_display >= 0),
    active        boolean       not null default true,
    image_url     varchar(500),
    barcode       varchar(64),   -- barcode pabrik (opsional), untuk fitur scan
    created_at    timestamptz   not null default now(),
    updated_at    timestamptz   not null default now()
);

create unique index if not exists products_barcode_key on products (barcode) where barcode is not null;

-- Stok tiap barang di tiap toko. Kolom stok di products = total semua toko.
create table if not exists store_stock (
    id            bigserial primary key,
    product_id    bigint  not null references products(id),
    store_id      bigint  not null references stores(id),
    stock_gudang  integer not null default 0 check (stock_gudang >= 0),
    stock_display integer not null default 0 check (stock_display >= 0),
    unique (product_id, store_id)
);

-- Riwayat setiap perubahan stok (pengganti catatan kertas)
create table if not exists stock_movements (
    id            bigserial primary key,
    product_id    bigint      not null references products(id),
    user_id       bigint      not null references app_users(id),
    store_id      bigint      not null references stores(id),     -- toko tempat transaksi
    type          varchar(20) not null check (type in
                  ('MASUK','PINDAH_DISPLAY','KEMBALI_GUDANG','TERJUAL',
                   'RUSAK_GUDANG','RUSAK_DISPLAY','STOK_OPNAME','KOREKSI',
                   'TRANSFER_KELUAR','TRANSFER_MASUK','PESANAN')),
    quantity      integer     not null check (quantity >= 0),
    gudang_after  integer     not null,
    display_after integer     not null,
    note          varchar(255),
    corrected     boolean     not null default false,          -- transaksi ini sudah dikoreksi
    corrects_id   bigint      references stock_movements(id),  -- diisi pada baris KOREKSI
    has_photo     boolean     not null default false,          -- ada bukti foto (mis. foto nota barang masuk)
    created_at    timestamptz not null default now()
);

create index if not exists idx_movements_product on stock_movements(product_id);
create index if not exists idx_movements_user    on stock_movements(user_id);
create index if not exists idx_movements_store   on stock_movements(store_id);
create index if not exists idx_movements_created on stock_movements(created_at desc);

-- Bukti foto transaksi (opsional), mis. foto nota saat barang masuk
create table if not exists movement_photos (
    movement_id  bigint primary key references stock_movements(id) on delete cascade,
    content_type varchar(50) not null,
    data         bytea       not null,
    created_at   timestamptz not null default now()
);
alter table movement_photos enable row level security;

-- Permintaan koreksi transaksi dari staff, menunggu izin admin
create table if not exists movement_corrections (
    id            bigserial primary key,
    movement_id   bigint       not null references stock_movements(id),
    requested_by  bigint       not null references app_users(id),
    new_quantity  integer      not null check (new_quantity >= 0),  -- 0 = transaksi dibatalkan
    reason        varchar(255) not null,
    status        varchar(10)  not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED')),
    reviewed_by   bigint       references app_users(id),
    review_note   varchar(255),
    created_at    timestamptz  not null default now(),
    reviewed_at   timestamptz
);
create unique index if not exists uq_correction_pending on movement_corrections(movement_id) where status = 'PENDING';
create index if not exists idx_corrections_status on movement_corrections(status);
alter table movement_corrections enable row level security;

-- Tabel hanya diakses lewat backend Spring Boot (role postgres).
-- RLS diaktifkan tanpa policy supaya API publik Supabase tidak bisa membaca/mengubah data.
-- Foto barang hasil upload admin (foto bawaan katalog ada di frontend/public/products)
create table if not exists product_images (
    product_id   bigint primary key references products(id) on delete cascade,
    content_type varchar(50) not null,
    data         bytea       not null,
    updated_at   timestamptz not null default now()
);

alter table app_users       enable row level security;
alter table products        enable row level security;
alter table stock_movements enable row level security;
alter table product_images  enable row level security;
alter table stores          enable row level security;
alter table store_stock     enable row level security;
