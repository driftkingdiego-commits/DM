(async function () {
  if (!window.DM_STORE) {
    alert("ERRO: storage.js não carregou.");
    return;
  }

  const grid = document.getElementById("grid");
  const searchEl = document.getElementById("search");
  const btnAdd = document.getElementById("btnAdd");

  const genderTabs = document.getElementById("genderTabs");
  const categoryTabs = document.getElementById("categoryTabs");
  const brandFilter = document.getElementById("brandFilter");

  let selectedGender = "masculino";
  let selectedCategory = "tenis";
  let selectedBrand = "";

  const ORIGIN = location.pathname.includes("nacionais") ? "BR" : "CN";

  function escapeHtml(str) {
    return (str ?? "").toString()
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  function matchesQuery(p, q, supplierName) {
    if (!q) return true;
    const t = `${p.name || ""} ${p.categoryTitle || ""} ${supplierName || ""}`.toLowerCase();
    return t.includes(q);
  }

  function openNewProduct() {
    const url = new URL("produto.html", location.href);
    url.searchParams.set("id", "novo");
    url.searchParams.set("origin", ORIGIN);
    url.searchParams.set("gender", selectedGender);
    url.searchParams.set("cat", selectedCategory);
    url.searchParams.set("brand", selectedBrand);
    location.href = url.toString();
  }

  async function draw() {
    const q = (searchEl?.value || "").toLowerCase();

    // ✅ IMPORTANTE: AGORA É COM await (IndexedDB)
    const products = await DM_STORE.getProducts();
    const suppliers = await DM_STORE.getSuppliers();
    const supMap = new Map(suppliers.map(s => [String(s.id), s]));

    const filtered = products
      .filter(p => (p.origin || "").toUpperCase() === ORIGIN)
      .filter(p => matchesQuery(p, q, supMap.get(String(p.supplierId))?.name))
      .filter(p => !selectedGender || (p.gender || "masculino") === selectedGender)
      .filter(p => {
        if (!selectedCategory) return true;
        const t = (p.categoryTitle || "").toLowerCase();
        return t.includes(selectedCategory);
      })
      .filter(p => !selectedBrand || (p.name || "").includes(selectedBrand));

    if (!filtered.length) {
      grid.innerHTML = `<div class="hint">Nenhum produto encontrado.</div>`;
      return;
    }

    grid.innerHTML = filtered.map(p => `
      <a class="item" href="produto.html?id=${encodeURIComponent(p.id)}">
        <img id="img-${p.id}">
        <div class="info">
          <div class="title">${escapeHtml(p.name)}</div>
          <div class="sub">${escapeHtml(p.categoryTitle || "")}</div>
          <div class="badge">${escapeHtml(p.price || "Valor a confirmar")}</div>
        </div>
      </a>
    `).join("");

    for (const p of filtered) {
      const img = document.getElementById(`img-${p.id}`);
      const src = await DM_STORE.resolveProductImageSrc(p);
      img.src = src || "";
    }
  }

  searchEl?.addEventListener("input", draw);

  genderTabs?.addEventListener("click", e => {
    if (!e.target.dataset.gender) return;
    selectedGender = e.target.dataset.gender;
    [...genderTabs.children].forEach(b =>
      b.classList.toggle("active", b.dataset.gender === selectedGender)
    );
    draw();
  });

  categoryTabs?.addEventListener("click", e => {
    if (!e.target.dataset.category) return;
    selectedCategory = e.target.dataset.category;
    [...categoryTabs.children].forEach(b =>
      b.classList.toggle("active", b.dataset.category === selectedCategory)
    );
    draw();
  });

  brandFilter?.addEventListener("change", e => {
    selectedBrand = e.target.value;
    draw();
  });

  btnAdd?.addEventListener("click", (e) => {
    e.preventDefault();
    openNewProduct();
  });

  await draw();
})();
