// nacionais.js - Lista produtos nacionais do Firestore
import { getAllProducts } from './firebaseProducts.js';

async function listarNacionais() {
	const produtos = await getAllProducts();
	// Filtra apenas produtos nacionais (ajuste conforme seu critério de supplierId)
	const nacionais = produtos.filter(p => p.supplierId === 'JU' || p.supplierId === 'BR' || p.supplierId === 'NAC' || (p.supplierId && p.supplierId.toUpperCase().includes('JU')));

	const grid = document.getElementById('grid');
	if (!grid) return;
	grid.innerHTML = '';
	for (const prod of nacionais) {
		const div = document.createElement('div');
		div.className = 'produto';
		div.innerHTML = `
			<img src="${prod.image || 'img/placeholder.jpg'}" alt="${prod.name}" style="width:100%;max-width:180px;object-fit:cover;">
			<div><b>${prod.name}</b></div>
			<div>${prod.price || ''}</div>
			<div>${prod.category || ''}</div>
		`;
		grid.appendChild(div);
	}
}

window.addEventListener('DOMContentLoaded', listarNacionais);