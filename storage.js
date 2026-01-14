// Corrige produtos sem imagem no IndexedDB
window.addEventListener('DOMContentLoaded', async () => {
  if (!window.DM_STORE) return;
  const produtos = await window.DM_STORE.getProducts();
  let alterou = false;
  for (const p of produtos) {
    if (!p.image || p.image === '' || p.image === undefined) {
      p.image = 'img/placeholder.jpg';
      await window.DM_STORE.saveProduct(p);
      alterou = true;
    }
  }
  if (alterou) {
    console.log('Corrigidos produtos sem imagem. Recarregue a página para ver o efeito.');
  }
});
// storage.js — DM_STORE com IndexedDB (produtos, fornecedores e imagens)
// Suporta centenas/milhares de itens com fotos sem estourar localStorage.

// Restaura produtos do data.js para IndexedDB se o banco estiver vazio
(function () {
  async function restoreProductsIfEmpty() {
    if (!window.DM_DATA || !window.DM_DATA.nationals || !window.DM_DATA.imported) {
      console.warn('DM_DATA não carregado ou incompleto');
      return;
    }
    const existing = await window.DM_STORE.getProducts();
    console.log('Produtos no IndexedDB:', existing.length);
    if (existing && existing.length > 0) return;
    const all = [...window.DM_DATA.nationals, ...window.DM_DATA.imported];
    for (const prod of all) {
      // Adapta para o formato esperado pelo IndexedDB
      await window.DM_STORE.saveProduct({
        id: prod.id,
        origin: prod.supplierId === 'JU' ? 'BR' : 'CN',
        name: prod.name,
        price: prod.price,
        sizes: prod.sizes,
        supplierId: prod.supplierId,
        url: prod.link,
        categoryTitle: prod.category,
        desc: '',
        image: prod.image || '',
      });
      console.log('Produto restaurado:', prod.id, prod.name);
    }
    console.log('Produtos restaurados do data.js para IndexedDB');
  }
  const DB_NAME = "dm_imports_db_v1";
  const DB_VERSION = 1;

  const STORES = {
    products: "products",
    suppliers: "suppliers",
    images: "images",
  };

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = () => {
        const db = req.result;

        if (!db.objectStoreNames.contains(STORES.products)) {
          const s = db.createObjectStore(STORES.products, { keyPath: "id" });
          s.createIndex("origin", "origin", { unique: false });
          s.createIndex("createdAt", "createdAt", { unique: false });
          s.createIndex("updatedAt", "updatedAt", { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.suppliers)) {
          const s = db.createObjectStore(STORES.suppliers, { keyPath: "id" });
          s.createIndex("createdAt", "createdAt", { unique: false });
          s.createIndex("updatedAt", "updatedAt", { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.images)) {
          db.createObjectStore(STORES.images, { keyPath: "id" });
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function withTx(storeName, mode, fn) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);

      let out;
      Promise.resolve()
        .then(() => fn(store))
        .then((res) => (out = res))
        .catch(reject);

      tx.oncomplete = () => resolve(out);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async function getAll(storeName) {
    return withTx(storeName, "readonly", (store) => {
      return new Promise((resolve, reject) => {
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    });
  }

  async function put(storeName, value) {
    return withTx(storeName, "readwrite", (store) => {
      return new Promise((resolve, reject) => {
        const req = store.put(value);
        req.onsuccess = () => resolve(value);
        req.onerror = () => reject(req.error);
      });
    });
  }

  async function getOne(storeName, key) {
    return withTx(storeName, "readonly", (store) => {
      return new Promise((resolve, reject) => {
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    });
  }

  async function delOne(storeName, key) {
    return withTx(storeName, "readwrite", (store) => {
      return new Promise((resolve, reject) => {
        const req = store.delete(key);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    });
  }

  function dataURLToBlob(dataURL) {
    const [meta, b64] = dataURL.split(",");
    const mime = (meta.match(/data:(.*?);base64/) || [])[1] || "application/octet-stream";
    const bin = atob(b64);
    const len = bin.length;
    const arr = new Uint8Array(len);
    for (let i = 0; i < len; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  // ====== DM_STORE API ======
  const DM_STORE = {
    uid,

    // --------- SUPPLIERS ---------
    async getSuppliers() {
      const list = await getAll(STORES.suppliers);
      return list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    },

    async saveSupplier(sup) {
      const now = new Date().toISOString();
      const supplier = {
        id: sup.id || uid("sup"),
        name: (sup.name || "").trim(),
        link: (sup.link || "").trim(),
        createdAt: sup.createdAt || now,
        updatedAt: now,
      };
      await put(STORES.suppliers, supplier);
      return supplier;
    },

    async deleteSupplier(id) {
      await delOne(STORES.suppliers, id);
      return true;
    },

    // --------- IMAGES ---------
    async saveImageFromFile(file) {
      const id = uid("img");
      await put(STORES.images, { id, blob: file, type: file.type || "image/*" });
      return id;
    },

    async saveImageFromDataURL(dataURL) {
      const id = uid("img");
      const blob = dataURLToBlob(dataURL);
      await put(STORES.images, { id, blob, type: blob.type || "image/*" });
      return id;
    },

    async getImageBlob(imageId) {
      const rec = await getOne(STORES.images, imageId);
      return rec?.blob || null;
    },

    async deleteImage(imageId) {
      await delOne(STORES.images, imageId);
      return true;
    },

    // --------- PRODUCTS ---------
    async getProducts() {
      const list = await getAll(STORES.products);
      // mais novos primeiro
      return list.sort((a, b) => (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || ""));
    },

    async getProductById(id) {
      let prod = await getOne(STORES.products, id);
      console.log('[getProductById] Procurando produto', id, 'no IndexedDB:', prod);
      if (!prod && window.DM_DATA) {
        // Procura no data.js
        const all = [...(window.DM_DATA.nationals||[]), ...(window.DM_DATA.imported||[])];
        const found = all.find(p => String(p.id) === String(id));
        console.log('[getProductById] Produto encontrado no data.js:', found);
        if (found) {
          // Adapta e importa para o banco local
          await window.DM_STORE.saveProduct({
            id: found.id,
            origin: found.supplierId === 'JU' ? 'BR' : 'CN',
            name: found.name,
            price: found.price,
            sizes: found.sizes,
            supplierId: found.supplierId,
            url: found.link,
            categoryTitle: found.category,
            desc: '',
            image: found.image || '',
          });
          prod = await getOne(STORES.products, id);
          console.log('[getProductById] Produto restaurado e salvo no IndexedDB:', prod);
        }
      }
      return prod;
    },

    /**
     * saveProduct:
     * - cria ou atualiza (se vier prod.id)
     * - imagem pode ser:
     *    File -> salva blob no IDB e guarda imageId
     *    URL  -> guarda imageUrl
     *    ""   -> mantém imagem antiga se estiver editando (id existente)
     */
    async saveProduct(prod) {
      const now = new Date().toISOString();
      const id = prod.id || uid("p");

      // se for edição, pega o atual pra manter imagem quando necessário
      const existing = await this.getProductById(id);

      let imageType = existing?.imageType || "none";
      let imageUrl = existing?.imageUrl || "";
      let imageId = existing?.imageId || "";

      // imagem enviada explicitamente
      if (prod.image instanceof File) {
        // se tinha imagem antiga idb, apaga (evita lixo)
        if (existing?.imageType === "idb" && existing.imageId) {
          await this.deleteImage(existing.imageId);
        }
        imageId = await this.saveImageFromFile(prod.image);
        imageType = "idb";
        imageUrl = "";
      } else {
        const img = (prod.image || "").toString().trim();

        if (img.startsWith("data:image/")) {
          if (existing?.imageType === "idb" && existing.imageId) {
            await this.deleteImage(existing.imageId);
          }
          imageId = await this.saveImageFromDataURL(img);
          imageType = "idb";
          imageUrl = "";
        } else if (img.startsWith("http://") || img.startsWith("https://")) {
          // se tinha imagem idb antiga, apaga (evita lixo)
          if (existing?.imageType === "idb" && existing.imageId) {
            await this.deleteImage(existing.imageId);
          }
          imageType = "url";
          imageUrl = img;
          imageId = "";
        } else if (img === "") {
          // não mexe na imagem (mantém a antiga)
        }
      }

      const product = {
        id,
        origin: (prod.origin || existing?.origin || "").toUpperCase(), // BR / CN
        name: (prod.name ?? existing?.name ?? "").toString().trim(),
        price: (prod.price ?? existing?.price ?? "").toString().trim(),
        sizes: (prod.sizes ?? existing?.sizes ?? "").toString().trim(),
        supplierId: (prod.supplierId ?? existing?.supplierId ?? "").toString().trim(),
        supplierHome: (prod.supplierHome ?? existing?.supplierHome ?? "").toString().trim(),
        url: (prod.url ?? existing?.url ?? "").toString().trim(),
        categoryTitle: (prod.categoryTitle ?? existing?.categoryTitle ?? "").toString().trim(),
        desc: (prod.desc ?? existing?.desc ?? "").toString().trim(),

        imageType,
        imageUrl,
        imageId,

        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      await put(STORES.products, product);
      return product;
    },

    async deleteProduct(id) {
      const p = await this.getProductById(id);
      if (p?.imageType === "idb" && p.imageId) {
        await this.deleteImage(p.imageId);
      }
      await delOne(STORES.products, id);
      return true;
    },

    // resolve src para <img> (URL ou blob)
    async resolveProductImageSrc(product) {
      if (!product) return "";
      if (product.imageType === "url") return product.imageUrl || "";
      if (product.imageType === "idb" && product.imageId) {
        const blob = await this.getImageBlob(product.imageId);
        if (!blob) return "";
        return URL.createObjectURL(blob);
      }
      return "";
    },
  };


  window.DM_STORE = DM_STORE;
  // debug opcional
  console.log("storage.js OK — window.DM_STORE pronto");
  // Restaura produtos do data.js se necessário
  setTimeout(restoreProductsIfEmpty, 500);
})();


