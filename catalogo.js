const ALL_ITEMS = [
  ...DM_DATA.categories.flatMap(c => c.items || []),
  ...getStoredItems()
];
(function bootCatalog(){
  const params = new URLSearchParams(location.search);
  const preset = params.get("q") || "";

  const search = $("#search");
  const grid = $("#grid");
  const title = $("#title");

  search.value = preset;

  const allItems = getAllItemsFlat();

  function draw(){
    const q = search.value.trim();
    title.textContent = q ? `Catálogo — buscando: "${q}"` : "Catálogo — completo";

    const filtered = allItems.filter(it => matchesSearch(it, q));
    grid.innerHTML = filtered.map(it => {
      const sup = getSupplierById(it._supplierId);
      const img = it.image || "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520"><rect width="100%" height="100%" fill="#0b0710"/><text x="50" y="120" fill="#f5d98b" font-size="44" font-family="Arial" font-weight="900">${it.name}</text></svg>`);
      const key = makeProductKey(it._catId, it._itemIndex);

      return `
        <div class="item">
          <a href="produto.html?k=${key}" style="text-decoration:none;color:inherit">
            <img src="${img}" alt="${safeText(it.name)}">
            <div class="info">
              <div class="title">${safeText(it.name)}</div>
              <div class="sub">${safeText(it._categoryTitle)} • ${safeText(sup?.name,"—")}</div>
              <div class="badge">${priceOrConfirm(it.price)} • ${sizesOrConfirm(it.sizes)}</div>
            </div>
          </a>
        </div>
      `;
    }).join("");

    if(!filtered.length){
      grid.innerHTML = `<div class="hint">Nada encontrado.</div>`;
    }
  }

  search.addEventListener("input", draw);
  draw();
})();
