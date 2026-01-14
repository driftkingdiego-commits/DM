// importados.js - Integração com Firebase para produtos importados
import { getAllProducts, addProduct } from './firebaseProducts.js';

window.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('grid');
  if (!grid) return;
  grid.innerHTML = '<div>Carregando produtos importados...</div>';
  const produtos = (await getAllProducts()).filter(p => (p.origin || '').toUpperCase() === 'CN');
  grid.innerHTML = '';
  for (const p of produtos) {
    const div = document.createElement('div');
    div.className = 'produto-card';
    div.innerHTML = `
      <div style="border:1px solid #555;padding:8px;margin:8px 0;max-width:350px">
        <img src="${p.image || 'img/placeholder.jpg'}" alt="${p.name}" style="max-width:100px;max-height:100px;display:block;margin-bottom:8px">
        <div><b>${p.name}</b></div>
        <div>${p.categoryTitle || ''}</div>
        <div>${p.price || ''}</div>
        <a href="produto.html?id=${p.id}" style="color:#ffd700">Ver detalhes</a>
      </div>
    `;
    grid.appendChild(div);
  }
});
