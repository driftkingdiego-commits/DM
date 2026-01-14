// seed.js — importa ./products.json para IndexedDB quando o DB estiver vazio
(async function () {
  async function seed() {
    try {
      if (!window.DM_STORE) return console.warn('seed.js: DM_STORE não disponível');
      const existing = await window.DM_STORE.getProducts();
      if (existing && existing.length > 0) {
        console.log('seed.js: DB já contém produtos — sem import.');
        return;
      }

      const res = await fetch('./products.json');
      if (!res.ok) {
        console.log('seed.js: products.json não encontrado (ok=' + res.ok + ').');
        return;
      }
      const list = await res.json();
      if (!Array.isArray(list) || list.length === 0) {
        console.log('seed.js: products.json vazio ou inválido.');
        return;
      }

      let imported = 0;
      for (const p of list) {
        const prod = {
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
          // prefere url se disponível; caso a exportação tenha dataURL em imageUrl, também funciona
          image: p.imageUrl && p.imageType === 'url' ? p.imageUrl : (p.imageUrl && p.imageType === 'idb' ? p.imageUrl : ''),
        };
        await window.DM_STORE.saveProduct(prod);
        imported++;
      }
      console.log('seed.js: importou', imported, 'produtos.');

      // se a página tiver uma função global para recarregar a listagem, chama-a
      if (typeof window.refreshProducts === 'function') {
        try { window.refreshProducts(); } catch (e) { /* ignore */ }
      }
    } catch (err) {
      console.error('seed.js error:', err);
    }
  }

  function whenReady(cb) {
    if (window.DM_STORE) return cb();
    const t = setInterval(() => { if (window.DM_STORE) { clearInterval(t); cb(); } }, 100);
    setTimeout(() => clearInterval(t), 5000);
  }

  whenReady(seed);
})();
