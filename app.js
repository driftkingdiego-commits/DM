// DM Imports Dashboard - SPA simples com localStorage
// Rotas: #home, #nacionais, #importados, #fornecedores, #add, #product?id=...

const LS_PRODUCTS = "dm_products_v1";
const LS_SUPPLIERS = "dm_suppliers_v1";

// ---------- Storage helpers ----------
function loadProducts() {
  try { return JSON.parse(localStorage.getItem(LS_PRODUCTS)) ?? []; }
  catch { return []; }
}
function saveProducts(products) {
  localStorage.setItem(LS_PRODUCTS, JSON.stringify(products));
}
function loadSuppliers() {
  try { return JSON.parse(localStorage.getItem(LS_SUPPLIERS)) ?? []; }
  catch { return []; }
}
function saveSuppliers(suppliers) {
  localStorage.setItem(LS_SUPPLIERS, JSON.stringify(suppliers));
}

// ---------- Seed inicial ----------
function ensureSeed() {
  const suppliers = loadSuppliers();
  if (suppliers.length === 0) {
    saveSuppliers([
      { id: crypto.randomUUID(), name: "Ju Folheados", link: "" },
      { id: crypto.randomUUID(), name: "Fornecedor X", link: "" }
    ]);
  }
}

// ---------- Router ----------
function getRoute() {
  const hash = (location.hash || "#home").slice(1);
  const [routeRaw, queryString] = hash.split("?");
  const route = (routeRaw || "home").trim();
  const params = new URLSearchParams(queryString || "");
  return { route, params };
}

function go(route) {
  location.hash = `#${route}`;
}

// ---------- Utils ----------
function formatBRL(valueStr) {
  const cleaned = (valueStr || "").toString().trim().replace(/\./g, "").replace(",", ".");
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return valueStr;
  return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function escapeHtml(str) {
  return (str ?? "").toString()
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
function escapeAttr(str) {
  return escapeHtml(str).replaceAll("`", "&#096;");
}

// ---------- Boot (só depois do DOM pronto) ----------
document.addEventListener("DOMContentLoaded", () => {
  ensureSeed();

  // ---------- DOM ----------
  const views = [...document.querySelectorAll(".view")];

  const statNac = document.getElementById("statNac");
  const statImp = document.getElementById("statImp");
  const statForn = document.getElementById("statForn");

  const listNacionais = document.getElementById("listNacionais");
  const listImportados = document.getElementById("listImportados");

  const searchNac = document.getElementById("searchNac");
  const searchImp = document.getElementById("searchImp");

  const supplierList = document.getElementById("supplierList");
  const supplierForm = document.getElementById("supplierForm");
  const supplierName = document.getElementById("supplierName");
  const supplierLink = document.getElementById("supplierLink");
  const supplierMsg = document.getElementById("supplierMsg");

  const productForm = document.getElementById("productForm");
  const categoryEl = document.getElementById("category");
  const nameEl = document.getElementById("name");
  const priceEl = document.getElementById("price");
  const supplierEl = document.getElementById("supplier");
  const supplierUrlEl = document.getElementById("supplierUrl");
  const imageEl = document.getElementById("image");
  const previewImg = document.getElementById("previewImg");
  const formMsg = document.getElementById("formMsg");
  const resetBtn = document.getElementById("resetBtn");

  const productDetail = document.getElementById("productDetail");
  const backBtn = document.getElementById("backBtn");

  // ---- Aliases de rota (SEM mexer no layout)
  // Se teu HTML tiver data-view="adicionar" ou "addProduct", ainda vai abrir.
  const ROUTE_ALIASES = {
    add: ["add", "adicionar", "adicionar-produto", "addProduct", "addproduto", "add-produto"],
    fornecedores: ["fornecedores", "suppliers", "supplier", "fornecedor"],
    nacionais: ["nacionais", "national", "nacional"],
    importados: ["importados", "imports", "importado"],
    home: ["home", "inicio", "início", ""],
    product: ["product", "produto", "detalhe", "details"]
  };

  function normalizeRoute(route) {
    const r = (route || "home").toLowerCase();
    for (const [key, aliases] of Object.entries(ROUTE_ALIASES)) {
      if (aliases.map(a => a.toLowerCase()).includes(r)) return key;
    }
    return route; // fallback
  }

  function setActiveView(routeRaw) {
    const route = normalizeRoute(routeRaw);

    // tenta casar direto com data-view
    let matched = false;
    views.forEach(v => {
      const isOn = (v.dataset.view || "").toLowerCase() === route.toLowerCase();
      v.classList.toggle("active", isOn);
      if (isOn) matched = true;
    });

    // se não achou, tenta casar com ALIASES (data-view diferente do route)
    if (!matched) {
      const candidates = (ROUTE_ALIASES[route] || []).map(x => x.toLowerCase());
      views.forEach(v => {
        const dv = (v.dataset.view || "").toLowerCase();
        const isOn = candidates.includes(dv);
        v.classList.toggle("active", isOn);
        if (isOn) matched = true;
      });
    }

    // se ainda não achou, deixa um log bem direto
    if (!matched) {
      console.warn(`Não achei nenhuma .view com data-view="${routeRaw}" (ou aliases). Checa seu HTML.`, {
        routeRaw,
        normalized: route,
        availableDataViews: views.map(v => v.dataset.view)
      });
    }

    // marca tab active sem travar
    document.querySelectorAll(".tab").forEach(btn => {
      btn.classList.toggle("active", (btn.dataset.route || "").toLowerCase() === route.toLowerCase());
    });
  }

  // ---------- Render ----------
  function renderStats() {
    const products = loadProducts();
    const suppliers = loadSuppliers();
    if (statNac) statNac.textContent = products.filter(p => p.category === "nacionais").length;
    if (statImp) statImp.textContent = products.filter(p => p.category === "importados").length;
    if (statForn) statForn.textContent = suppliers.length;
  }

  function renderSuppliers() {
    const suppliers = loadSuppliers();

    if (supplierList) {
      supplierList.innerHTML = suppliers.map(s => `
        <div class="supplierCard">
          <div>
            <div class="supplierName">${escapeHtml(s.name)}</div>
            <div class="supplierLink">
              ${s.link
                ? `<a href="${escapeAttr(s.link)}" target="_blank" rel="noopener">Abrir link</a>`
                : `<span class="muted small">Sem link</span>`
              }
            </div>
          </div>
          <button class="btn" data-del-supplier="${s.id}">Remover</button>
        </div>
      `).join("");
    }

    // Atualiza select do formulário de produto (se existir nessa página)
    if (supplierEl) {
      supplierEl.innerHTML = suppliers
        .map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`)
        .join("");
    }
  }

  function renderList(category, container, searchValue) {
    if (!container) return;

    const products = loadProducts().filter(p => p.category === category);
    const q = (searchValue || "").trim().toLowerCase();
    const filtered = q ? products.filter(p =>
      (p.name || "").toLowerCase().includes(q) ||
      (p.supplierName || "").toLowerCase().includes(q)
    ) : products;

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="card" style="grid-column:1/-1">
          <h2>Nada por aqui ainda</h2>
          <p class="muted">Adicione produtos e eles vão aparecer nesta lista.</p>
          <button class="btn primary" data-route="add">+ Adicionar Produto</button>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(p => `
      <div class="item" data-open-product="${p.id}">
        <div class="itemImg">
          ${p.imageData ? `<img src="${p.imageData}" alt="${escapeAttr(p.name)}" />` : `<span class="muted small">Sem imagem</span>`}
        </div>
        <div class="itemName">${escapeHtml(p.name)}</div>
        <div class="itemMeta">
          <span>${escapeHtml(p.supplierName || "—")}</span>
          <span>•</span>
          <span>${escapeHtml(formatBRL(p.price))}</span>
        </div>
      </div>
    `).join("");
  }

  function renderProductDetail(productId) {
    if (!productDetail) return;

    const products = loadProducts();
    const p = products.find(x => x.id === productId);
    if (!p) {
      productDetail.innerHTML = `
        <div class="muted">Produto não encontrado.</div>
        <div style="margin-top:10px">
          <button class="btn" data-route="home">Voltar ao início</button>
        </div>
      `;
      return;
    }

    productDetail.innerHTML = `
      <div class="detailImg">
        ${p.imageData ? `<img src="${p.imageData}" alt="${escapeAttr(p.name)}" />` : `<div style="height:100%;display:grid;place-items:center" class="muted">Sem imagem</div>`}
      </div>
      <div class="kv">
        <h2 style="margin:0">${escapeHtml(p.name)}</h2>

        <div class="detailLine">
          <div class="k">Categoria</div>
          <div class="v">${p.category === "nacionais" ? "Nacionais" : "Importados"}</div>
        </div>

        <div class="detailLine">
          <div class="k">Fornecedor</div>
          <div class="v">${escapeHtml(p.supplierName || "—")}</div>
        </div>

        <div class="detailLine">
          <div class="k">Valor</div>
          <div class="v">${escapeHtml(formatBRL(p.price))}</div>
        </div>

        <div class="detailLine link">
          <div class="k">Link do fornecedor</div>
          <div class="v">
            ${p.supplierUrl ? `<a href="${escapeAttr(p.supplierUrl)}" target="_blank" rel="noopener">Abrir link</a>` : `<span class="muted">Sem link</span>`}
          </div>
        </div>

        <div class="row" style="margin-top:14px">
          <button class="btn" data-del-product="${p.id}">Excluir produto</button>
        </div>
      </div>
    `;
  }

  function render() {
    const { route: routeRaw, params } = getRoute();
    const route = normalizeRoute(routeRaw);

    if (route === "product") {
      setActiveView("product");
      renderStats();
      renderSuppliers();
      renderProductDetail(params.get("id"));
      return;
    }

    setActiveView(routeRaw);
    renderStats();
    renderSuppliers();

    if (route === "nacionais") renderList("nacionais", listNacionais, searchNac?.value);
    if (route === "importados") renderList("importados", listImportados, searchImp?.value);
  }

  // ---------- Navegação ----------
  window.addEventListener("hashchange", render);

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-route]");
    if (!btn) return;
    const r = btn.dataset.route;
    go(r);
  });

  // ---------- Busca ----------
  if (searchNac) searchNac.addEventListener("input", () => render());
  if (searchImp) searchImp.addEventListener("input", () => render());

  // ---------- Imagem preview (NÃO quebra se não existir) ----------
  if (imageEl && previewImg && formMsg) {
    imageEl.addEventListener("change", async () => {
      formMsg.textContent = "";
      const file = imageEl.files?.[0];
      if (!file) {
        previewImg.style.display = "none";
        previewImg.src = "";
        return;
      }
      const data = await fileToDataURL(file);
      previewImg.src = data;
      previewImg.style.display = "block";
    });
  }

  function clearProductForm() {
    if (nameEl) nameEl.value = "";
    if (priceEl) priceEl.value = "";
    if (supplierUrlEl) supplierUrlEl.value = "";
    if (imageEl) imageEl.value = "";
    if (previewImg) {
      previewImg.src = "";
      previewImg.style.display = "none";
    }
  }

  // ---------- Form: produto (NÃO quebra se não existir) ----------
  if (productForm && categoryEl && nameEl && priceEl && supplierEl && supplierUrlEl && formMsg) {
    productForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      formMsg.textContent = "";

      const category = categoryEl.value;
      const name = nameEl.value.trim();
      const price = priceEl.value.trim();
      const supplierId = supplierEl.value;
      const supplierUrl = supplierUrlEl.value.trim();

      if (!name || !price || !supplierId) {
        formMsg.textContent = "Preenche nome, valor e fornecedor.";
        formMsg.style.color = "var(--danger)";
        return;
      }

      const suppliers = loadSuppliers();
      const supplierObj = suppliers.find(s => s.id === supplierId);
      const supplierNameStr = supplierObj?.name || "";

      let imageData = "";
      const file = imageEl?.files?.[0];
      if (file) imageData = await fileToDataURL(file);

      const products = loadProducts();
      const newProduct = {
        id: crypto.randomUUID(),
        category,
        name,
        price,
        supplierId,
        supplierName: supplierNameStr,
        supplierUrl,
        imageData,
        createdAt: new Date().toISOString()
      };

      products.unshift(newProduct);
      saveProducts(products);

      formMsg.textContent = "Produto salvo com sucesso.";
      formMsg.style.color = "var(--ok)";

      clearProductForm();
      go(`${category}`);
    });
  } else {
    console.warn("Form de produto não inicializado: algum ID não existe (productForm/category/name/price/supplier/supplierUrl/formMsg).");
  }

  // ---------- Form: fornecedor (NÃO quebra se não existir) ----------
  if (supplierForm && supplierName && supplierLink && supplierMsg) {
    supplierForm.addEventListener("submit", (e) => {
      e.preventDefault();
      supplierMsg.textContent = "";

      const name = supplierName.value.trim();
      const link = supplierLink.value.trim();

      if (!name) {
        supplierMsg.textContent = "Nome do fornecedor é obrigatório.";
        supplierMsg.style.color = "var(--danger)";
        return;
      }

      const suppliers = loadSuppliers();
      const exists = suppliers.some(s => s.name.toLowerCase() === name.toLowerCase());
      if (exists) {
        supplierMsg.textContent = "Esse fornecedor já existe.";
        supplierMsg.style.color = "var(--danger)";
        return;
      }

      suppliers.unshift({ id: crypto.randomUUID(), name, link });
      saveSuppliers(suppliers);

      supplierName.value = "";
      supplierLink.value = "";

      supplierMsg.textContent = "Fornecedor salvo.";
      supplierMsg.style.color = "var(--ok)";

      renderSuppliers();
      renderStats();
    });
  }

  // ---------- Clicks: abrir produto / deletar ----------
  document.addEventListener("click", (e) => {
    const open = e.target.closest("[data-open-product]");
    if (open) {
      const id = open.getAttribute("data-open-product");
      location.hash = `#product?id=${encodeURIComponent(id)}`;
      return;
    }

    const delP = e.target.closest("[data-del-product]");
    if (delP) {
      const id = delP.getAttribute("data-del-product");
      const products = loadProducts().filter(p => p.id !== id);
      saveProducts(products);
      go("home");
      return;
    }

    const delS = e.target.closest("[data-del-supplier]");
    if (delS) {
      const id = delS.getAttribute("data-del-supplier");
      const products = loadProducts();
      if (products.some(p => p.supplierId === id)) {
        if (supplierMsg) {
          supplierMsg.textContent = "Não dá pra remover: existe produto usando esse fornecedor.";
          supplierMsg.style.color = "var(--danger)";
        }
        return;
      }
      const suppliers = loadSuppliers().filter(s => s.id !== id);
      saveSuppliers(suppliers);
      renderSuppliers();
      renderStats();
    }
  });

  if (backBtn) backBtn.addEventListener("click", () => history.back());

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      clearProductForm();
      if (formMsg) formMsg.textContent = "";
    });
  }

  // ---------- Boot ----------
  render();
});
// ===== FIX HARDCORE: garante que o botão "Adicionar Produto" navegue pra #add =====
document.addEventListener("DOMContentLoaded", () => {
  // 1) Logger de clique (pra você ver se o click está sendo capturado)
  document.addEventListener("click", (e) => {
    const el = e.target;
    // Mostra no console o elemento clicado (ajuda MUITO quando tem overlay)
    // (Você pode apagar depois)
    console.log("[CLICK]", el.tagName, el.id || "", el.className || "", (el.textContent || "").trim().slice(0, 80));
  }, true); // capture=true pega antes de qualquer coisa

  // 2) Intercepta cliques no item de menu pelo TEXTO (sem precisar de data-route)
  document.addEventListener("click", (e) => {
    const clickable = e.target.closest("button, a, div, li, span");
    if (!clickable) return;

    const txt = (clickable.textContent || "").trim().toLowerCase();

    // Variações comuns
    const isAdd =
      txt === "adicionar produto" ||
      txt === "+ adicionar produto" ||
      txt.includes("adicionar produto") ||
      (txt.includes("adicionar") && txt.includes("produto"));

    if (!isAdd) return;

    e.preventDefault();
    e.stopPropagation();

    // força a rota
    if (location.hash !== "#add") location.hash = "#add";

    // força o render mesmo se o hash for igual
    window.dispatchEvent(new HashChangeEvent("hashchange"));

    console.log("✅ Navegando para #add (Adicionar Produto)");
  }, true);
});
