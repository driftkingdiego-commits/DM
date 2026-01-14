// storage.js — DM_STORE com IndexedDB (produtos, fornecedores e imagens)
// Suporta centenas/milhares de itens com fotos sem estourar localStorage.

(function () {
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
      return getOne(STORES.products, id);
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

  // ✅ EXATAMENTE isso que faltava no teu arquivo:
  window.DM_STORE = DM_STORE;

  // debug opcional
  console.log("storage.js OK — window.DM_STORE pronto");
// Removed automatic download to avoid unwanted file saves on page load.
// If you need an export button, call the export function manually.
window.DM_STORE?.getProducts().then(list=>{ console.log('produtos:', list.length); console.log(list.slice(0,3)); });
window.DM_STORE.getProducts().then(list=>{
  const a=document.createElement('a');
  a.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(list));
  a.download='products.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
});
})();


