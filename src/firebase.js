import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage, ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { getFunctions } from 'firebase/functions';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Enquanto o .env.local não estiver preenchido, o site roda em "modo demonstração".
export const isFirebaseReady = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

export const app = isFirebaseReady ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
export const storage = app ? getStorage(app) : null;
// Funções do servidor (pagamentos), na região de São Paulo.
export const functions = app ? getFunctions(app, 'southamerica-east1') : null;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

/** Envia um arquivo ao Firebase Storage com progresso (0..1). Retorna { url, path }. */
export function uploadFile(file, folder, onProgress) {
  const safe = file.name.normalize('NFD').replace(/[^\w.-]/g, '_');
  const path = `${folder}/${Date.now()}-${safe}`;
  const task = uploadBytesResumable(ref(storage, path), file, { contentType: file.type });
  return new Promise((resolve, reject) => {
    task.on(
      'state_changed',
      (s) => onProgress?.(s.bytesTransferred / s.totalBytes),
      reject,
      async () => resolve({ url: await getDownloadURL(task.snapshot.ref), path }),
    );
  });
}

export async function removeFile(path) {
  if (!path) return;
  try {
    await deleteObject(ref(storage, path));
  } catch (e) {
    if (e.code !== 'storage/object-not-found') throw e;
  }
}
