// fornecedores.js — lista + busca + adicionar + editar + excluir (IndexedDB DM_STORE)

(async function bootFornecedores() {
  const btnAdd = document.getElementById("btnAddSupplier");
  const search = document.getElementById("search");
  const listEl = document.getElementById("suppliers");

  if (!listEl) return;

  if (!window.DM_STORE?.getSuppliers || !window.DM_STORE?.saveSupplier || !window.DM_STORE?.deleteSupplier) {
    listEl.innerHTML = `<div class="hint">ERRO: DM_STORE não carregou corretamente (storage.js).</div>`;
    return;
  }

  let editingSupplierId = null;

  // modal
  function ensureModal() {
    if (document.getElementById("addSupplierBackdrop")) return;

    const html = `
      <div id="addSupplierBackdrop" class="modalBackdrop" style="display:none">
        <div class="modal" role="dialog" aria-modal="true">
          <div class="modalHead">
            <h3 id="supTitle">Adicionar fornecedor</h3>
            <button class="modalClose" id="supClose">Fechar</button>
          </div>

          <form id="addSupplierForm">
            <div class="formGrid">
              <div class="field full">
                <label>Nome do fornecedor *</label>
                <input id="supName" required placeholder="Ex: Ju Folheados">
              </div>
              <div class="field full">
                <label>Link do fornecedor</label>
                <input id="supLink" placeholder="https://... (opcional)">
              </div>
            </div>

            <div class="actionsRow">
              <button type="button" class="btnGhost" id="supCancel">Cancelar</button>
              <button type="submit" class="btnGold">Salvar fornecedor</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML("beforeend", html);

    const backdrop = document.getElementById("addSupplierBackdrop");
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });

    document.getElementById("supClose").addEventListener("click", closeModal);
    document.getElementById("supCancel").addEventListener("click", closeModal);

    document.getElementById("addSupplierForm").addEventListener("submit", async (e) => {
      e.preventDefault();

      const nm = (document.getElementById("supName").value || "").trim();
      const lk = (document.getElementById("supLink").value || "").trim();
      if (!nm) return alert("Nome do fornecedor é obrigatório.");

      await window.DM_STORE.saveSupplier({
        id: editingSupplierId || undefined,
        name: nm,
        link: lk
      });

      closeModal();
      await draw();
    });
  }

  function openModal(title) {
    ensureModal();
    document.getElementById("supTitle").textContent = title;
    const backdrop = document.getElementById("addSupplierBackdrop");
    backdrop.style.display = "grid";
    backdrop.classList.add("open");
  }

  function closeModal() {
    const backdrop = document.getElementById("addSupplierBackdrop");
    if (!backdrop) return;
    backdrop.classList.remove("open");
    backdrop.style.display = "none";
    editingSupplierId = null;
    document.getElementById("supName").value = "";
    document.getElementById("supLink").value = "";
  }

  btnAdd?.addEventListener("click", () => {
    ensureModal();
    editingSupplierId = null;
    document.getElementById("supName").value = "";
    document.getElementById("supLink").value = "";
    openModal("Adicionar fornecedor");
  });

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

  function cardHtml(s) {
    const name = escapeHtml(s.name || "Fornecedor");
    const link = (s.link || "").toString().trim();

    const linkHtml = link
      ? `<a class="tab" href="${escapeAttr(link)}" target="_blank" style="text-decoration:none; display:inline-block; margin-top:8px">Abrir link</a>`
      : `<span class="hint">Sem link</span>`;

    return `
      <div class="supplierCard" data-sid="${escapeAttr(s.id)}">
        <div class="title">${name}</div>
        ${linkHtml}

        <div class="actionsRow" style="margin-top:10px">
          <button class="btnGhost" data-action="edit" data-id="${escapeAttr(s.id)}">Editar</button>
          <button class="btnGhost" data-action="delete" data-id="${escapeAttr(s.id)}">Excluir</button>
        </div>
      </div>
    `;
  }

  async function draw() {
    const q = (search?.value || "").toString().trim().toLowerCase();
    const suppliers = await window.DM_STORE.getSuppliers();

    const filtered = (suppliers || []).filter(s => {
      if (!q) return true;
      return (s.name || "").toString().toLowerCase().includes(q);
    });

    listEl.innerHTML = filtered.map(cardHtml).join("");
    if (!filtered.length) {
      listEl.innerHTML = `<div class="hint">Nenhum fornecedor ainda. Clique em “+ Adicionar fornecedor”.</div>`;
    }
  }

  // eventos de editar/excluir
  listEl.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const action = btn.getAttribute("data-action");
    const id = btn.getAttribute("data-id");
    if (!id) return;

    if (action === "delete") {
      const ok = confirm("Excluir este fornecedor? Isso não dá pra desfazer.");
      if (!ok) return;
      await window.DM_STORE.deleteSupplier(id);
      await draw();
      return;
    }

    if (action === "edit") {
      const suppliers = await window.DM_STORE.getSuppliers();
      const s = suppliers.find(x => String(x.id) === String(id));
      if (!s) return alert("Fornecedor não encontrado.");

      ensureModal();
      editingSupplierId = s.id;
      document.getElementById("supName").value = s.name || "";
      document.getElementById("supLink").value = s.link || "";
      openModal("Editar fornecedor");
    }
  });

  search?.addEventListener("input", draw);

  // boot
  await draw();
})();
