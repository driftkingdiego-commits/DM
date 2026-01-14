// Script de migração de produtos locais para o Firebase


import { getAllProducts, addProduct } from './firebaseProducts.js';

(async function() {
  if (!window.DM_STORE) {
    alert('DM_STORE não carregado!');
    return;
  }
  const produtos = await window.DM_STORE.getProducts();
  let migrados = 0;
  for (const p of produtos) {
    // Só migra produtos nacionais ou que não estejam no Firebase ainda
    if ((p.origin || '').toUpperCase() === 'CN') continue;
    // Evita duplicidade: verifica se já existe no Firebase por nome+origem
    const firebaseProdutos = await getAllProducts();
    const jaExiste = firebaseProdutos.some(f => f.name === p.name && f.origin === p.origin);
    if (jaExiste) continue;
    // Migra produto (imagem só se for string/URL)
    await addProduct(p, null);
    migrados++;
  }
  alert(`Migração concluída! Produtos migrados: ${migrados}`);
})();
