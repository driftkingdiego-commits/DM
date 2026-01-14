/* common.js — helpers usados pelo site todo */

function $(sel, root = document) {
  return root.querySelector(sel);
}

function safeText(v, fallback = "—") {
  const s = (v ?? "").toString().trim();
  return s ? s : fallback;
}

function priceOrConfirm(v) {
  const s = (v ?? "").toString().trim();
  return s ? s : "Valor a confirmar";
}

function sizesOrConfirm(v) {
  const s = (v ?? "").toString().trim();
  return s ? s : "Sob consulta";
}

function norm(s) {
  return (s ?? "").toString().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

function matchesSearch(item, q) {
  const qq = norm(q).trim();
  if (!qq) return true;

  const sup = getSupplierById(item._supplierId || item.supplierId);
  const hay = [
    item.name,
    item.desc,
    item._categoryTitle,
    item.categoryTitle,
    item.origin,
    sup?.name
  ].map(norm).join(" | ");

  return hay.includes(qq);
}

/* ---------- Suppliers ---------- */

function getBaseSuppliers() {
  // Se teu data.js usar outro nome, ajusta aqui.
  // Vou cobrir os mais comuns.
  const s1 = Array.isArray(window.DM_DATA?.suppliers) ? window.DM_DATA.suppliers : [];
  const s2 = Array.isArray(window.DM_DATA?.fornecedores) ? window.DM_DATA.fornecedores : [];
  const s3 = Array.isArray(window.DM_DATA?.vendors) ? window.DM_DATA.vendors : [];
  return [...s1, ...s2, ...s3].filter(Boolean);
}

function getStoredSuppliers() {
  return (window.DM_STORE?.getSuppliers?.() || []).filter(Boolean);
}

function getAllSuppliers() {
  const base = getBaseSuppliers();
  const store = getStoredSuppliers();

  // dedup por id (se existir) ou por nome
  const seen = new Set();
  const out = [];

  for (const s of [...store, ...base]) {
    const key = s?.id ? `id:${s.id}` : `n:${norm(s?.name)}`;
    if (!s || seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }

  return out;
}

function getSupplierById(id) {
  if (!id) return null;
  return getAllSuppliers().find(s => String(s.id) === String(id)) || null;
}

/* ---------- Categories / Items ---------- */

function getAllCategories() {
  return Array.isArray(window.DM_DATA?.categories) ? window.DM_DATA.categories : [];
}

function getStoredItems() {
  const list = (window.DM_STORE?.getProducts?.() || []).filter(Boolean);

  return list.map(p => ({
    _source: "store",
    _catId: null,
    _itemIndex: null,
    _supplierId: p.supplierId || "",
    _categoryTitle: p.categoryTitle || "Sem categoria",

    // campos padrão
    id: p.id,
    name: p.name || "Produto",
    desc: p.desc || "",
    sizes: p.sizes || "",
    price: p.price || "",
    url: p.url || "",
    image: p.image || "",

    origin: p.origin || "" // "BR" / "CN"
  }));
}

function getAllItemsFlat() {
  const cats = getAllCategories();

  const baseItems = cats.flatMap(cat => {
    const items = Array.isArray(cat.items) ? cat.items : [];
    return items.map((it, idx) => ({
      _source: "base",
      _catId: cat.id,
      _itemIndex: idx,
      _supplierId: cat.supplierId,
      _categoryTitle: cat.title,

      name: it.name || cat.title || "Produto",
      desc: it.desc || "",
      sizes: it.sizes || cat.sizes || "",
      price: it.price || cat.price || "",
      url: it.url || cat.url || "",
      image: it.image || cat.cover || "",
      origin: cat.origin || ""
    }));
  });

  return [...baseItems, ...getStoredItems()];
}

/* ---------- Product keys (produto.html) ---------- */
/*
  base:  b|<catId>|<idx>
  store: s|<id>
*/
function makeProductKey(catId, idxOrId) {
  // Se for store (id string), use s|
  if (typeof idxOrId === "string" && !catId) {
    return encodeURIComponent(`s|${idxOrId}`);
  }
  return encodeURIComponent(`b|${catId}|${idxOrId}`);
}

function parseProductKey(key) {
  try {
    const raw = decodeURIComponent(key || "");
    const parts = raw.split("|");
    if (parts[0] === "b") return { type: "base", a: parts[1], b: parts[2] };
    if (parts[0] === "s") return { type: "store", a: parts[1] };
  } catch (e) {}
  return { type: "invalid" };
}

/* ---------- Utils ---------- */

function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
