// src/services/hubService.js
// Manages all interbank transfer operations via the Shared Hub Firebase
//
// Hub collection structure (sharedhub-75b02):
//   public_accounts/{uid}     → accountId, bankId, ifscCode, isActive, maskedAccountNumber
//   interbank_transfers/{id}  → amount (rupees), fromAccountId (uid), toAccountId (account number),
//                               fromBankId, toBankId, currency, mode, status, transferId
//   banks/{bankId}            → bankId, bankName, ifscCode, status

import {
  collection,
  doc,
  setDoc,
  updateDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  getDocs,
} from 'firebase/firestore';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { hubDb, hubAuth, BANK_ID, BANK_NAME, IFSC_CODE } from './firebase.js';

// ─── Hub Auth ───────────────────────────────────────────────────────────────
let hubServiceUser = null;

export async function authenticateHubService() {
  if (hubServiceUser) return hubServiceUser;
  try {
    const email = import.meta.env.VITE_HUB_SERVICE_EMAIL;
    const password = import.meta.env.VITE_HUB_SERVICE_PASSWORD;
    if (!email || !password) {
      console.warn('Hub service credentials not configured');
      return null;
    }
    const cred = await signInWithEmailAndPassword(hubAuth, email, password);
    hubServiceUser = cred.user;
    return hubServiceUser;
  } catch (err) {
    console.error('Hub service auth failed:', err);
    hubServiceUser = null;
    return null;
  }
}

// ─── Register Bank on Hub ───────────────────────────────────────────────────
export async function registerBankOnHub() {
  await authenticateHubService();
  const bankRef = doc(hubDb, 'banks', BANK_ID);
  await setDoc(bankRef, {
    bankId: BANK_ID,
    bankName: BANK_NAME,
    ifscCode: IFSC_CODE,
    status: 'active',
    registeredAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }, { merge: true });
  return { success: true };
}

// ─── Fetch all registered banks from Hub ───────────────────────────────────
export async function fetchRegisteredBanks() {
  await authenticateHubService();
  const snap = await getDocs(collection(hubDb, 'banks'));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ─── Post an outbound transfer to the Hub ──────────────────────────────────
// Hub schema: amount in RUPEES, toAccountId = account number, fromAccountId = uid
export async function postTransferToHub({
  transferId,
  fromUid,
  fromBankId,
  fromBankName,
  fromIfsc,
  toBankId,
  toAccountNumber,
  amountPaise,
  note,
}) {
  await authenticateHubService();
  const amountRupees = amountPaise / 100;
  const transferRef = doc(hubDb, 'interbank_transfers', transferId);
  await setDoc(transferRef, {
    transferId,
    fromAccountId: fromUid,         // sender's uid
    toAccountId: toAccountNumber,   // receiver's account number
    fromBankId,
    toBankId,
    amount: amountRupees,           // hub stores rupees, not paise
    currency: 'INR',
    mode: 'imps',
    note: note || '',
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { success: true, transferId };
}

// ─── Update transfer status on Hub ─────────────────────────────────────────
export async function updateHubTransferStatus(transferId, status, meta = {}) {
  await authenticateHubService();
  const transferRef = doc(hubDb, 'interbank_transfers', transferId);
  await updateDoc(transferRef, {
    status,
    updatedAt: serverTimestamp(),
    ...meta,
  });
}

// ─── Listen for incoming transfers destined for this bank ──────────────────
export function listenForIncomingTransfers(callback) {
  const q = query(
    collection(hubDb, 'interbank_transfers'),
    where('toBankId', '==', BANK_ID),
    where('status', '==', 'pending')
  );
  return onSnapshot(q, (snap) => {
    const transfers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    callback(transfers);
  });
}

// ─── Register account on Hub public_accounts (doc ID = uid) ────────────────
export async function registerAccountOnHub(uid, accountNumber) {
  await authenticateHubService();
  const last4 = String(accountNumber).slice(-4);
  const ref = doc(hubDb, 'public_accounts', uid);
  await setDoc(ref, {
    accountId: uid,
    bankId: BANK_ID,
    ifscCode: IFSC_CODE,
    isActive: true,
    maskedAccountNumber: `••••••${last4}`,
  }, { merge: true });
}

// ─── Deregister account from Hub ───────────────────────────────────────────
export async function deregisterAccountOnHub(uid) {
  await authenticateHubService();
  const { deleteDoc } = await import('firebase/firestore');
  const ref = doc(hubDb, 'public_accounts', uid);
  await deleteDoc(ref);
}