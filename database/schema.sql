-- =========================================================
-- Skema database Sistem Informasi Stok Unair Store
-- Dijalankan sekali di Supabase (SQL Editor)
-- =========================================================

-- Pengguna aplikasi (admin & staff)
create table if not exists app_users (
    id            bigserial primary key,
    username      varchar(50)  not null unique,
    full_name     varchar(100) not null,
    password_hash varchar(100) not null,
    role          varchar(10)  not null check (role in ('ADMIN', 'STAFF')),
    active        boolean      not null default true,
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

-- Riwayat setiap perubahan stok (pengganti catatan kertas)
create table if not exists stock_movements (
    id            bigserial primary key,
    product_id    bigint      not null references products(id),
    user_id       bigint      not null references app_users(id),
    type          varchar(20) not null check (type in
                  ('MASUK','PINDAH_DISPLAY','KEMBALI_GUDANG','TERJUAL',
                   'RUSAK_GUDANG','RUSAK_DISPLAY','STOK_OPNAME')),
    quantity      integer     not null check (quantity >= 0),
    gudang_after  integer     not null,
    display_after integer     not null,
    note          varchar(255),
    created_at    timestamptz not null default now()
);

create index if not exists idx_movements_product on stock_movements(product_id);
create index if not exists idx_movements_user    on stock_movements(user_id);
create index if not exists idx_movements_created on stock_movements(created_at desc);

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
