// Firebase config para DM Imports
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyBPXvMsg5dVTmz3yFwjEs18LCpJ7rIcdXo",
  authDomain: "dm-imports-df9bd.firebaseapp.com",
  projectId: "dm-imports-df9bd",
  storageBucket: "dm-imports-df9bd.appspot.com",
  messagingSenderId: "1096941256971",
  appId: "1:1096941256971:web:24880dfa69c8db1af5620e",
  measurementId: "G-Q7QR7GRXQ4"
};

// Inicializa Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const storage = getStorage(app);

export { app, db, storage };
