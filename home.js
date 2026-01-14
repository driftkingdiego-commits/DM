// home.js — Dashboard
// - Vitrine (fila maior) mudando a cada 8 segundos
// - Seed por hora (não fica totalmente aleatório)
// - Globo com 2 pontos (BR e CN) clicáveis
// - Stats e Destaques

(function () {
  const elVitrine = document.getElementById("supplierList"); // container da vitrine
  const elStatSup = document.getElementById("statSuppliers");
  const elStatCats = document.getElementById("statCats");
  const elSearch = document.getElementById("searchHome");
  const elHighlights = document.getElementById("highlights");

  if (!window.DM_STORE) {
    if (elVitrine) elVitrine.innerHTML = `<div class="hint">ERRO: storage.js não carregou (DM_STORE).</div>`;
    return;
  }

  // ---------- helpers ----------
  function escapeHtml(str) {
    return (str ?? "").toString()
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function hourKeyNow() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}-${hh}`;
  }

  // hash simples pra “aleatório estável por hora”
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0);
  }

  function defaultThumb() {
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96">
        <rect width="100%" height="100%" fill="#0b0710"/>
      </svg>`
    );
  }

  // ---------- estado do carrossel ----------
  let lastHourKey = null;
  let carouselOffset = 0;

  // ---------- vitrine maior ----------
  async function renderVitrine(products) {
    if (!elVitrine) return;

    if (!products.length) {
      elVitrine.innerHTML = `<div class="hint">Sem produtos ainda. Adicione em Nacionais/Importados.</div>`;
      return;
    }

    // seed por hora + offset que muda a cada 8s
    const key = hourKeyNow();
    const h = hashStr(key);
    const baseStart = h % products.length;
    const start = (baseStart + carouselOffset) % products.length;

    const TAKE = Math.min(6, products.length); // quantos aparecem na fila
    const chosen = [];
    for (let i = 0; i < TAKE; i++) chosen.push(products[(start + i) % products.length]);

    // maior: thumb 96px + título maior
    elVitrine.innerHTML = chosen.map(p => `
      <a href="produto.html?id=${encodeURIComponent(p.id)}"
         class="supplierCard"
         style="display:flex;gap:14px;align-items:center;text-decoration:none;color:inherit;margin-bottom:12px;padding:12px">
        <img data-img="${escapeHtml(p.id)}"
             alt="${escapeHtml(p.name || "Produto")}"
             style="width:96px;height:96px;object-fit:cover;border-radius:16px;flex:0 0 96px" />
        <div style="min-width:0">
          <div style="font-weight:900;font-size:18px;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
            ${escapeHtml(p.name || "Produto")}
          </div>
          <div style="opacity:.85;margin-top:6px;font-size:14px">
            ${(p.origin || "").toUpperCase() === "BR" ? "BR" : "CN"} • ${escapeHtml(p.categoryTitle || "Sem categoria")}
          </div>
          <div class="badge" style="margin-top:10px;display:inline-block;font-size:14px;padding:6px 10px">
            ${escapeHtml(p.price || "Valor a confirmar")}
          </div>
        </div>
      </a>
    `).join("");

    // imagens async (IDB/url)
    for (const p of chosen) {
      const imgEl = elVitrine.querySelector(`img[data-img="${CSS.escape(p.id)}"]`);
      if (!imgEl) continue;
      const src = await window.DM_STORE.resolveProductImageSrc(p);
      imgEl.src = src || defaultThumb();
    }
  }

  // ---------- stats + destaques ----------
  async function renderStats(products, suppliers) {
    if (elStatSup) elStatSup.textContent = String(suppliers.length);

    const cats = new Set(products.map(p => (p.categoryTitle || "").trim()).filter(Boolean));
    if (elStatCats) elStatCats.textContent = String(cats.size);
  }

  async function renderHighlights(products) {
    if (!elHighlights) return;

    const count = new Map();
    for (const p of products) {
      const c = (p.categoryTitle || "").trim();
      if (!c) continue;
      count.set(c, (count.get(c) || 0) + 1);
    }

    const top = [...count.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    elHighlights.innerHTML = top.map(([cat, n]) => `
      <a class="item" href="catalogo.html?q=${encodeURIComponent(cat)}" style="text-decoration:none;color:inherit">
        <div class="info">
          <div class="title">${escapeHtml(cat)}</div>
          <div class="sub">${n} itens</div>
        </div>
      </a>
    `).join("");

    if (!top.length) elHighlights.innerHTML = `<div class="hint">Sem categorias ainda (adicione produtos).</div>`;
  }

  // ---------- busca rápida ----------
  function bindSearch() {
    if (!elSearch) return;
    elSearch.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const q = (elSearch.value || "").trim();
        location.href = `catalogo.html?q=${encodeURIComponent(q)}`;
      }
    });
  }

  // ---------- globo com pontos ----------
  function initGlobe() {
    const wrap = document.getElementById("globe");
    if (!wrap) {
      console.error("[Globo] Elemento #globe não encontrado no DOM.");
      return;
    }

    if (typeof Globe !== "function") {
      console.error("[Globo] Globe.gl não carregou. Confere os scripts do globo no index.html.");
      return;
    }

    console.log("[Globo] Iniciando globo...");
    const points = [
      {
        id: "BR",
        label: "BR • Nacionais",
        lat: -14.2350,
        lng: -51.9253,
        size: 0.9,
        url: "nacionais.html"
      },
      {
        id: "CN",
        label: "CN • Importados",
        lat: 35.8617,
        lng: 104.1954,
        size: 0.9,
        url: "importados.html"
      }
    ];

    try {
      const g = Globe()(wrap)
        .globeImageUrl("//unpkg.com/three-globe/example/img/earth-blue-marble.jpg")
        .backgroundColor("rgba(0,0,0,0)")
        .pointsData(points)
        .pointLat(d => d.lat)
        .pointLng(d => d.lng)
        .pointAltitude(0.02)
        .pointRadius(d => d.size || 0.8)
        .pointLabel(d => d.label)
        .onPointClick(d => {
          if (d?.url) location.href = d.url;
        });

      g.pointOfView({ lat: -14.2350, lng: -51.9253, altitude: 2.1 }, 1200);
      g.controls().autoRotate = true;
      g.controls().autoRotateSpeed = 0.45;
      console.log("[Globo] Globo iniciado com sucesso.");
    } catch (e) {
      console.error("[Globo] Erro ao iniciar o globo:", e);
    }
  }

  // ---------- controla virada da hora ----------
  async function tickHour(products) {
    const k = hourKeyNow();
    if (k !== lastHourKey) {
      lastHourKey = k;
      carouselOffset = 0; // reseta quando vira a hora
      await renderVitrine(products);
    }
  }

  async function boot() {
    const [products, suppliers] = await Promise.all([
      window.DM_STORE.getProducts(),
      window.DM_STORE.getSuppliers()
    ]);

    await renderStats(products, suppliers);
    await renderHighlights(products);
    await renderVitrine(products);
    bindSearch();
    initGlobe();

    // ✅ carrossel: avança a cada 8 segundos
    setInterval(async () => {
      if (!products.length) return;
      carouselOffset = (carouselOffset + 1) % products.length;
      await renderVitrine(products);
    }, 8000);

    // garante que ao virar a hora reseta o seed/ordem
    setInterval(() => tickHour(products), 30000);
  }

  boot();
})();
