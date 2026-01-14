// Migração automática de produtos locais para Firestore
export async function migrateLocalProductsToFirebase() {
  if (!window.DM_STORE?.getProducts) return;
  const localProducts = await window.DM_STORE.getProducts();
  if (!Array.isArray(localProducts) || !localProducts.length) return;
  const firebaseProducts = await getAllProducts();
  const firebaseIds = new Set(firebaseProducts.map(p => String(p.id)));
  let migrated = 0;
  for (const prod of localProducts) {
    if (!prod.id || firebaseIds.has(String(prod.id))) continue; // já existe na nuvem
    // Adapta campos para Firestore
    const prodToSend = { ...prod };
    // Se imagem for blob/idb, ignora (não migra blobs locais)
    if (prodToSend.imageType === 'idb' || !prodToSend.image || prodToSend.image === '') {
      prodToSend.image = '';
    } else if (prodToSend.imageType === 'url' && prodToSend.imageUrl) {
      prodToSend.image = prodToSend.imageUrl;
    }
    delete prodToSend.imageType;
    delete prodToSend.imageUrl;
    delete prodToSend.imageId;
    delete prodToSend.createdAt;
    delete prodToSend.updatedAt;
    // Garante que campos obrigatórios estejam presentes
    if (!prodToSend.name) prodToSend.name = 'Produto sem nome';
    if (!prodToSend.origin) prodToSend.origin = 'BR';
    try {
      await addProduct(prodToSend, null);
      migrated++;
    } catch (e) { console.warn('Erro migrando produto', prodToSend, e); }
  }
  if (migrated) {
    console.log(`[MIGRAÇÃO] ${migrated} produtos locais migrados para o Firestore!`);
  }
}
// firebaseProducts.js - CRUD de produtos e imagens com Firebase
import { db, storage } from './firebase.js';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, getDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

export async function getAllProducts() {
  const col = collection(db, 'produtos');
  const snap = await getDocs(col);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getProductById(id) {
  const d = await getDoc(doc(db, 'produtos', id));
  return d.exists() ? { id: d.id, ...d.data() } : null;
}

export async function addProduct(prod, file) {
  let imageUrl = prod.image || '';
  if (file) {
    const storageRef = ref(storage, 'produtos/' + file.name);
    await uploadBytes(storageRef, file);
    imageUrl = await getDownloadURL(storageRef);
  }
  const docRef = await addDoc(collection(db, 'produtos'), { ...prod, image: imageUrl });
  return { id: docRef.id, ...prod, image: imageUrl };
}

export async function updateProduct(id, prod, file) {
  let imageUrl = prod.image || '';
  if (file) {
    const storageRef = ref(storage, 'produtos/' + file.name);
    await uploadBytes(storageRef, file);
    imageUrl = await getDownloadURL(storageRef);
  }
  await updateDoc(doc(db, 'produtos', id), { ...prod, image: imageUrl });
  return { id, ...prod, image: imageUrl };
}

export async function deleteProduct(id) {
  await deleteDoc(doc(db, 'produtos', id));
}
