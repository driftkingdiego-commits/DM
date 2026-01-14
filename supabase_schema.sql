-- Supabase schema for DM Dashboard
-- Crie estas tabelas no SQL Editor do Supabase

-- suppliers table
CREATE TABLE IF NOT EXISTS suppliers (
  id text PRIMARY KEY,
  name text,
  link text,
  createdAt timestamptz,
  updatedAt timestamptz
);

-- products table
CREATE TABLE IF NOT EXISTS products (
  id text PRIMARY KEY,
  origin text,
  name text,
  price text,
  sizes text,
  supplierId text,
  supplierHome text,
  url text,
  categoryTitle text,
  desc text,
  imageType text,
  imageUrl text,
  imageId text,
  createdAt timestamptz,
  updatedAt timestamptz
);

-- Indexes to speed up queries
CREATE INDEX IF NOT EXISTS idx_products_updatedAt ON products (updatedAt);
CREATE INDEX IF NOT EXISTS idx_products_origin ON products (origin);
