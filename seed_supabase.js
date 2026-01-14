// seed_supabase.js
// Usage:
// 1) Install dependencies: npm install @supabase/supabase-js
// 2) Set env vars: SUPABASE_URL and SUPABASE_ANON_KEY (or the script will try to read storage.supabase.js)
// 3) Place products.json in the project root
// 4) Run: node seed_supabase.js

const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

function extractAnonKeyFromFile() {
  try {
    const src = fs.readFileSync(path.join(__dirname, 'storage.supabase.js'), 'utf8');
    const m = src.match(/SUPABASE_ANON_KEY\s*=\s*"([^"]+)"/);
    if (m) return m[1];
  } catch (e) {}
  return null;
}

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ixguqgayqdlvhrdrmrjj.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || extractAnonKeyFromFile();
const SUPABASE_BUCKET = process.env.SUPABASE_BUCKET || 'product-images';

if (!SUPABASE_ANON_KEY) {
  console.error('Missing SUPABASE_ANON_KEY. Set as env var or add to storage.supabase.js.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function parseDataURL(dataURL) {
  const m = dataURL.match(/^data:(.+);base64,(.+)$/);
  if (!m) return null;
  const mime = m[1];
  const b64 = m[2];
  const buffer = Buffer.from(b64, 'base64');
  return { mime, buffer };
}

async function uploadImageFromDataURL(productId, dataURL) {
  const parsed = parseDataURL(dataURL);
  if (!parsed) return null;
  const ext = parsed.mime.split('/')[1] || 'png';
  const filename = `images/${productId}.${ext}`;
  const { error, data } = await supabase.storage.from(SUPABASE_BUCKET).upload(filename, parsed.buffer, { upsert: true, contentType: parsed.mime });
  if (error) {
    console.error('upload error', productId, error.message || error);
    return null;
  }
  return data.path || filename;
}

async function seed() {
  const file = path.join(__dirname, 'products.json');
  if (!fs.existsSync(file)) {
    console.error('products.json not found in project root.');
    process.exit(1);
  }

  const raw = fs.readFileSync(file, 'utf8');
  let products = JSON.parse(raw || '[]');
  console.log('Loaded', products.length, 'products');

  let upserted = 0;
  for (const p of products) {
    // ensure supplier exists (at minimum id and name)
    if (p.supplierId) {
      const sup = { id: p.supplierId, name: p.supplierId, link: p.supplierHome || '', createdAt: p.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
      const { error: supErr } = await supabase.from('suppliers').upsert(sup);
      if (supErr) console.warn('supplier upsert error', supErr.message || supErr);
    }

    let imageId = p.imageId || '';
    let imageType = p.imageType || '';

    if ((p.imageType === 'data' || p.imageType === 'idb') && p.imageUrl && p.imageUrl.startsWith('data:')) {
      const pathUploaded = await uploadImageFromDataURL(p.id || (`p_${Date.now()}`), p.imageUrl).catch(e => { console.error(e); return null; });
      if (pathUploaded) { imageId = pathUploaded; imageType = 'supabase'; }
    }

    const productRow = {
      id: p.id,
      origin: p.origin,
      name: p.name,
      price: p.price,
      sizes: p.sizes,
      supplierId: p.supplierId,
      supplierHome: p.supplierHome,
      url: p.url,
      categoryTitle: p.categoryTitle,
      desc: p.desc,
      imageType: imageType,
      imageUrl: p.imageUrl && p.imageUrl.startsWith('http') ? p.imageUrl : '',
      imageId: imageId,
      createdAt: p.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const { error } = await supabase.from('products').upsert(productRow);
    if (error) {
      console.error('product upsert error', p.id, error.message || error);
    } else upserted++;
  }

  console.log('Seed complete — upserted', upserted, 'products');
}

seed().catch(e=>{ console.error(e); process.exit(1); });
