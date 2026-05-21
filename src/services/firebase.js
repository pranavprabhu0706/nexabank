// src/services/firebase.js
// Dual Firebase connection: Private DB + Shared Hub DB

import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

// ─── Private Firebase App (NexaBank's isolated database) ───────────────────
const privateConfig = {
  apiKey: import.meta.env.VITE_PRIVATE_API_KEY,
  authDomain: import.meta.env.VITE_PRIVATE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_PRIVATE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_PRIVATE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_PRIVATE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_PRIVATE_APP_ID,
};

// ─── Shared Hub Firebase App (message bus for all banks) ───────────────────
const hubConfig = {
  apiKey: import.meta.env.VITE_HUB_API_KEY,
  authDomain: import.meta.env.VITE_HUB_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_HUB_PROJECT_ID,
  storageBucket: import.meta.env.VITE_HUB_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_HUB_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_HUB_APP_ID,
};

// ─── Safe Initialization (Prevents Vite hot-reload crashes) ───────────────
const existingApps = getApps();

export const privateApp = existingApps.find(app => app.name === 'private') 
  || initializeApp(privateConfig, 'private');

export const hubApp = existingApps.find(app => app.name === 'hub') 
  || initializeApp(hubConfig, 'hub');

// ─── Firestore Instances ───────────────────────────────────────────────────
export const privateDb = getFirestore(privateApp);
export const hubDb = getFirestore(hubApp);

// ─── Auth Instances ────────────────────────────────────────────────────────
export const privateAuth = getAuth(privateApp);
export const hubAuth = getAuth(hubApp);

// ─── Bank Identity from Environment ────────────────────────────────────────
export const BANK_ID = import.meta.env.VITE_BANK_ID || 'nexabank';
export const BANK_NAME = import.meta.env.VITE_BANK_NAME || 'NexaBank';
export const IFSC_CODE = import.meta.env.VITE_IFSC_CODE || 'NEXA0001234';