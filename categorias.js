const params = new URLSearchParams(window.location.search);
const supplierId = params.get("supplier");

const categorias = ALL_CATEGORIES.filter(
  c => c.supplierId === supplierId
);
(function bootCategory(){
  const params = new URLSearchParams(location.search);
  const catId = params.get("id");

  const cat = getAllCategories().find(c => c.id === catId);
  if(!cat){
    $("#catTitle").textContent = "Categoria não encontrada";
    $("#grid").innerHTML = `<div class="hint">ID inválido.</div>`;
    return;
  }

  const sup = getSupplierById(cat.supplierId);

  $("#subtitle").textContent = safeText(cat.title);
  $("#catTitle").textContent = safeText(cat.title);
  $("#catMeta").textContent = `${safeText(cat.type)} • Fornecedor: ${safeText(sup?.name,"—")} • ${safeText(cat.origin)} • ${priceOrConfirm(cat.price)} • ${sizesOrConfirm(cat.sizes)}`;

  const items = (cat.items || []).map((it, idx) => ({
    ...it,
    _idx: idx
  }));

  const search = $("#search");
  const grid = $("#grid");

  function draw(){
    const q = search.value.trim();
    const filtered = items.filter(it => matchesSearch(it, q));

    grid.innerHTML = filtered.map(it => {
      const img = it.image || cat.cover || "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520"><rect width="100%" height="100%" fill="#0b0710"/><text x="50" y="120" fill="#f5d98b" font-size="44" font-family="Arial" font-weight="900">${it.name}</text></svg>`);
      const key = makeProductKey(cat.id, it._idx);

      return `
        <div class="item">
          <a href="produto.html?k=${key}" style="text-decoration:none;color:inherit">
            <img src="${img}" alt="${safeText(it.name)}">
            <div class="info">
              <div class="title">${safeText(it.name)}</div>
              <div class="sub">${safeText(sup?.name,"—")} • ${safeText(cat.title)}</div>
              <div class="badge">${priceOrConfirm(it.price || cat.price)} • ${sizesOrConfirm(it.sizes || cat.sizes)}</div>
            </div>
          </a>
        </div>
      `;
    }).join("");

    if(!filtered.length){
      grid.innerHTML = `<div class="hint">Sem itens (por enquanto). Em breve a gente coloca o botão “Adicionar produto”.</div>`;
    }
  }

  search.addEventListener("input", draw);
  draw();
})();
