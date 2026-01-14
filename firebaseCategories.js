// firebaseCategories.js - CRUD de categorias/marcas no Firestore
import { db } from './firebase.js';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, getDoc } from 'firebase/firestore';

export async function getAllCategories() {
  const col = collection(db, 'categorias');
  const snap = await getDocs(col);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getCategoryById(id) {
  const d = await getDoc(doc(db, 'categorias', id));
  return d.exists() ? { id: d.id, ...d.data() } : null;
}

export async function addCategory(cat) {
  const docRef = await addDoc(collection(db, 'categorias'), { ...cat });
  return { id: docRef.id, ...cat };
}

export async function updateCategory(id, cat) {
  await updateDoc(doc(db, 'categorias', id), { ...cat });
  return { id, ...cat };
}

export async function deleteCategory(id) {
  await deleteDoc(doc(db, 'categorias', id));
}
