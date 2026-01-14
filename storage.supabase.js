// storage.supabase.js — DM_STORE backed by Supabase (Postgres + Storage)
// Configure the values below (paste your anon key into SUPABASE_ANON_KEY)
const SUPABASE_URL = "https://ixguqgayqdlvhrdrmrjj.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml4Z3VxZ2F5cWRsdmhyZHJtcmpqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgzNjE0OTksImV4cCI6MjA4MzkzNzQ5OX0.R_JG7V5prQzFfmt6RfEG5nwWEwf6lbMAZxIsyk4orfA";
const SUPABASE_BUCKET = "product-images";

(function () {
  if (!window.supabase || !window.supabase.createClient) {
    console.error('Supabase client not found. Include supabase-js before this script.');
    return;
  }

  const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  function uid(prefix = 'id') { return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,10)}`; }

  async function toBlobFromDataURL(dataURL) {
    const res = await fetch(dataURL);
    return await res.blob();
  }

  const DM_STORE = {
    uid,

    // ---- SUPPLIERS ----
    async getSuppliers() {
      const { data, error } = await supabaseClient.from('suppliers').select('*');
      if (error) throw error;
      return (data || []).sort((a,b)=> (a.name||'').localeCompare(b.name||''));
    },

    async saveSupplier(sup) {
      const now = new Date().toISOString();
      const supplier = {
        id: sup.id || uid('sup'),
        name: (sup.name||'').trim(),
        link: (sup.link||'').trim(),
        createdAt: sup.createdAt || now,
        updatedAt: now,
      };
      const { error } = await supabaseClient.from('suppliers').upsert(supplier);
      if (error) throw error;
      return supplier;
    },

    async deleteSupplier(id) {
      const { error } = await supabaseClient.from('suppliers').delete().eq('id', id);
      if (error) throw error;
      return true;
    },

    // ---- IMAGES via Supabase Storage ----
    async saveImageFromFile(file) {
      const path = `images/${uid('img')}_${(file.name||'file').replace(/\s+/g,'_')}`;
      const { data, error } = await supabaseClient.storage.from(SUPABASE_BUCKET).upload(path, file, { upsert: false });
      if (error) throw error;
      return data?.path || path;
    },

    async saveImageFromDataURL(dataURL) {
      const blob = await toBlobFromDataURL(dataURL);
      const path = `images/${uid('img')}.png`;
      const { data, error } = await supabaseClient.storage.from(SUPABASE_BUCKET).upload(path, blob, { upsert: false });
      if (error) throw error;
      return data?.path || path;
    },

    async getImageBlob(imagePath) {
      const { data, error } = await supabaseClient.storage.from(SUPABASE_BUCKET).download(imagePath);
      if (error) {
        console.warn('getImageBlob error', error);
        return null;
      }
      return data;
    },

    async deleteImage(imagePath) {
      const { error } = await supabaseClient.storage.from(SUPABASE_BUCKET).remove([imagePath]);
      if (error) throw error;
      return true;
    },

    // ---- PRODUCTS ----
    async getProducts() {
      const { data, error } = await supabaseClient.from('products').select('*').order('updatedAt', { ascending: false });
      if (error) throw error;
      return data || [];
    },

    async getProductById(id) {
      const { data, error } = await supabaseClient.from('products').select('*').eq('id', id).limit(1).single();
      if (error && error.code !== 'PGRST116') throw error;
      return data || null;
    },

    async saveProduct(prod) {
      const now = new Date().toISOString();
      const id = prod.id || uid('p');

      const existing = await this.getProductById(id);

      let imageType = existing?.imageType || 'none';
      let imageUrl = existing?.imageUrl || '';
      let imageId = existing?.imageId || '';

      if (prod.image instanceof File) {
        if (existing?.imageType === 'supabase' && existing.imageId) {
          await this.deleteImage(existing.imageId).catch(()=>{});
        }
        imageId = await this.saveImageFromFile(prod.image);
        imageType = 'supabase';
        imageUrl = '';
      } else {
        const img = (prod.image || '').toString().trim();
        if (img.startsWith('data:image/')) {
          if (existing?.imageType === 'supabase' && existing.imageId) {
            await this.deleteImage(existing.imageId).catch(()=>{});
          }
          imageId = await this.saveImageFromDataURL(img);
          imageType = 'supabase';
          imageUrl = '';
        } else if (img.startsWith('http://') || img.startsWith('https://')) {
          if (existing?.imageType === 'supabase' && existing.imageId) {
            await this.deleteImage(existing.imageId).catch(()=>{});
          }
          imageType = 'url';
          imageUrl = img;
          imageId = '';
        } else if (img === '') {
          // keep existing
        }
      }

      const product = {
        id,
        origin: (prod.origin || existing?.origin || '').toUpperCase(),
        name: (prod.name ?? existing?.name ?? '').toString().trim(),
        price: (prod.price ?? existing?.price ?? '').toString().trim(),
        sizes: (prod.sizes ?? existing?.sizes ?? '').toString().trim(),
        supplierId: (prod.supplierId ?? existing?.supplierId ?? '').toString().trim(),
        supplierHome: (prod.supplierHome ?? existing?.supplierHome ?? '').toString().trim(),
        url: (prod.url ?? existing?.url ?? '').toString().trim(),
        categoryTitle: (prod.categoryTitle ?? existing?.categoryTitle ?? '').toString().trim(),
        desc: (prod.desc ?? existing?.desc ?? '').toString().trim(),

        imageType,
        imageUrl,
        imageId,

        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      const { error } = await supabaseClient.from('products').upsert(product);
      if (error) throw error;
      return product;
    },

    async deleteProduct(id) {
      const p = await this.getProductById(id);
      if (p?.imageType === 'supabase' && p.imageId) {
        await this.deleteImage(p.imageId).catch(()=>{});
      }
      const { error } = await supabaseClient.from('products').delete().eq('id', id);
      if (error) throw error;
      return true;
    },

    async resolveProductImageSrc(product) {
      if (!product) return '';
      if (product.imageType === 'url') return product.imageUrl || '';
      if (product.imageType === 'supabase' && product.imageId) {
        const { data } = supabaseClient.storage.from(SUPABASE_BUCKET).getPublicUrl(product.imageId);
        return data?.publicUrl || '';
      }
      return '';
    },
  };

  window.DM_STORE = DM_STORE;
  console.log('storage.supabase.js OK — window.DM_STORE ready (supabase)');
})();
