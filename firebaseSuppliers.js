// firebaseSuppliers.js - CRUD de fornecedores no Firestore
import { db } from './firebase.js';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, getDoc } from 'firebase/firestore';

export async function getAllSuppliers() {
  const col = collection(db, 'fornecedores');
  const snap = await getDocs(col);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getSupplierById(id) {
  const d = await getDoc(doc(db, 'fornecedores', id));
  return d.exists() ? { id: d.id, ...d.data() } : null;
}

export async function addSupplier(sup) {
  const docRef = await addDoc(collection(db, 'fornecedores'), { ...sup });
  return { id: docRef.id, ...sup };
}

export async function updateSupplier(id, sup) {
  await updateDoc(doc(db, 'fornecedores', id), { ...sup });
  return { id, ...sup };
}

export async function deleteSupplier(id) {
  await deleteDoc(doc(db, 'fornecedores', id));
}
