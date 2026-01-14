
import { getProductById as getProductByIdFirebase, addProduct as addProductFirebase, updateProduct as updateProductFirebase } from './firebaseProducts.js';

(async function () {
  const $ = (sel) => document.querySelector(sel);

  if (!window.DM_STORE) {
    console.error("ERRO: DM_STORE não carregou. Confere storage.js antes.");
    return;
  }

  const params = new URLSearchParams(location.search);
  const id = params.get("id");

  function show(el, on) { if (el) el.style.display = on ? "" : "none"; }

  function esc(str) {
    return (str ?? "").toString()
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function placeholderSvg(title) {
    const t = esc(title || "Produto");
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="900" height="520">
        <rect width="100%" height="100%" fill="#0b0710"/>
        <text x="50" y="140" fill="#f5d98b" font-size="44" font-family="Arial" font-weight="900">${t}</text>
        <text x="50" y="200" fill="#d0c7b2" font-size="18" font-family="Arial">Sem imagem</text>
      </svg>
    `);
  }

  let editingId = null;

  async function openForm(mode, product) {
    const viewWrap = $("#viewWrap");
    const newWrap = $("#newWrap");
    show(viewWrap, false);
    show(newWrap, true);

    $("#newTitle").textContent = (mode === "edit") ? "EDITAR PRODUTO" : "NOVO PRODUTO";
    const hint = $("#newHint"); if (hint) hint.textContent = "";

    const allowedCats = ["tenis","roupas","conjuntos","acessorios","perfumes"];

    const origin = (product?.origin || params.get("origin") || "BR").toUpperCase();
    const gender = (product?.gender || params.get("gender") || "masculino").toLowerCase();
    const cat = (product?.categoryTitle || params.get("cat") || "tenis").toLowerCase();

    $("#f_origin").value = (origin === "CN" ? "CN" : "BR");
    $("#f_gender").value = (gender === "feminino" ? "feminino" : "masculino");
    $("#f_cat").value = allowedCats.includes(cat) ? cat : "tenis";

    const name = product?.name || "";
    const parts = name.split("—").map(s => s.trim());
    if (parts.length >= 2) {
      $("#f_brand").value = parts[0];
      $("#f_name").value = parts.slice(1).join(" — ");
    } else {
      $("#f_brand").value = params.get("brand") || "";
      $("#f_name").value = name;
    }

    $("#f_price").value = product?.price || "";
    $("#f_sizes").value = product?.sizes || "";
    $("#f_supplierId").value = product?.supplierId || "";
    $("#f_url").value = product?.url || "";
    $("#f_desc").value = product?.desc || "";

    // se já tinha imagem URL guardada
    $("#f_imageUrl").value = product?.image || "";

    const backHref = (origin === "CN") ? "importados.html" : "nacionais.html";
    $("#newBack").href = backHref;
    $("#btnCancelNew").onclick = () => (location.href = backHref);

    const btnSave = $("#btnSaveNew");
    if (btnSave) btnSave.onclick = async () => {
      try {
        const prod = {
          origin: $("#f_origin")?.value || '',
          gender: $("#f_gender")?.value || '',
          categoryTitle: $("#f_cat")?.value || '',
          supplierId: $("#f_supplierId")?.value?.trim() || '',
          price: $("#f_price")?.value?.trim() || '',
          sizes: $("#f_sizes")?.value?.trim() || '',
          url: $("#f_url")?.value?.trim() || '',
          desc: $("#f_desc")?.value?.trim() || '',
        };

        const brand = $("#f_brand")?.value?.trim() || '';
        const baseName = $("#f_name")?.value?.trim() || '';
        if (!baseName) {
          if (hint) hint.textContent = "Preencha pelo menos o nome do produto.";
          return;
        }
        prod.name = brand ? `${brand} — ${baseName}` : baseName;

        // Imagem: pega URL do campo
        const file = $("#f_imageFile")?.files?.[0];
        let imageUrl = $("#f_imageUrl")?.value?.trim() || '';
        prod.image = imageUrl;

        // Salva sempre no Firebase (Firestore + Storage)
        const saved = await addProductFirebase(prod, file);
        location.href = `produto.html?id=${saved.id}`;
      } catch (e) {
        console.error(e);
        if (hint) hint.textContent = "Erro ao salvar. Abre o console (F12).";
      }
    };
  }

  async function openView(productId) {
    // Busca sempre do Firebase
    let p = await getProductByIdFirebase(productId);

    if (!p) {
      editingId = null;
      await openForm("new", null);
      return;
    }

    const viewWrap = $("#viewWrap");
    const newWrap = $("#newWrap");
    show(newWrap, false);
    show(viewWrap, true);

    $("#subtitle").textContent = p.name || "Produto";
    $("#name").textContent = p.name || "Produto";
    $("#price").textContent = p.price || "Valor a confirmar";
    $("#sizes").textContent = p.sizes || "Sob consulta";
    $("#desc").textContent = p.desc || "";

    // fornecedor (async)
    let supName = "—";
    try {
      const sups = await DM_STORE.getSuppliers();
      const sup = sups.find(s => String(s.id) === String(p.supplierId));
      if (sup?.name) supName = sup.name;
    } catch {}

    $("#meta").textContent = `Fornecedor: ${supName} • Origem: ${p.origin || "—"} • Categoria: ${p.categoryTitle || "—"}`;

    const imgEl = $("#img");
    if (imgEl) {
      let src = '';
      if (p.image && typeof p.image === 'string' && p.image.trim()) {
        src = p.image;
      } else if (p.imageType === 'idb' && p.imageId) {
        src = await DM_STORE.resolveProductImageSrc(p);
      }
      if (!src) src = 'img/placeholder.jpg';
      imgEl.onerror = () => (imgEl.src = placeholderSvg(p.name || "Produto"));
      console.log('[Produto] Exibindo imagem:', src);
      imgEl.src = src;
    }

    const link = $("#link");
    const url = (p.url || "").trim();
    if (url) {
      link.href = url;
      link.textContent = "Abrir link";
      link.style.opacity = "1";
      link.style.pointerEvents = "auto";
    } else {
      link.href = "#";
      link.textContent = "Sem link";
      link.style.opacity = "0.6";
      link.style.pointerEvents = "none";
    }

    $("#backCat").href = (String(p.origin).toUpperCase() === "CN") ? "importados.html" : "nacionais.html";

    // ✅ editar / excluir
    $("#btnEdit").onclick = async () => {
      editingId = p.id;
      await openForm("edit", p);
    };

    $("#btnDelete").onclick = async () => {
      const ok = confirm("Tem certeza que quer excluir este produto?");
      if (!ok) return;

      await DM_STORE.deleteProduct(p.id);
      location.href = (String(p.origin).toUpperCase() === "CN") ? "importados.html" : "nacionais.html";
    };
  }

  if (!id || id === "novo") {
    editingId = null;
    await openForm("new", null);
  } else {
    await openView(id);
  }
})();
