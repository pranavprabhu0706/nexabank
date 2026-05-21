// src/services/staffService.js
// Staff authentication and management against private Firebase Auth

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  getDocs,
  collection,
  serverTimestamp,
} from 'firebase/firestore';
import { privateAuth, privateDb, BANK_ID } from './firebase.js';

// ─── Staff Roles ─────────────────────────────────────────────────────────────
export const STAFF_ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  TELLER: 'teller',
};

// ─── Staff Login ─────────────────────────────────────────────────────────────
export async function staffLogin(email, password) {
  const cred = await signInWithEmailAndPassword(privateAuth, email, password);
  const staffData = await getStaffProfile(cred.user.uid);
  if (!staffData) throw new Error('Staff profile not found. Access denied.');
  return { user: cred.user, staffData };
}

// ─── Staff Logout ────────────────────────────────────────────────────────────
export async function staffLogout() {
  await signOut(privateAuth);
}

// ─── Get Staff Profile ───────────────────────────────────────────────────────
export async function getStaffProfile(uid) {
  const ref = doc(privateDb, 'staff', uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

// ─── Create Staff (Admin only) ───────────────────────────────────────────────
export async function createStaff({ email, password, fullName, role, createdBy }) {
  if (!Object.values(STAFF_ROLES).includes(role)) {
    throw new Error('Invalid staff role');
  }
  if (role === STAFF_ROLES.ADMIN) {
    throw new Error('Cannot create additional admin accounts');
  }

  const cred = await createUserWithEmailAndPassword(privateAuth, email, password);
  const uid = cred.user.uid;

  await setDoc(doc(privateDb, 'staff', uid), {
    uid,
    email,
    fullName,
    role,
    bankId: BANK_ID,
    status: 'active',
    createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Audit log
  const auditRef = doc(collection(privateDb, 'audit_logs'));
  await setDoc(auditRef, {
    action: 'STAFF_CREATED',
    actorId: createdBy,
    targetUid: uid,
    targetEmail: email,
    role,
    timestamp: serverTimestamp(),
    bankId: BANK_ID,
  });

  return { success: true, uid };
}

// ─── Get All Staff ───────────────────────────────────────────────────────────
export async function getAllStaff() {
  const snap = await getDocs(collection(privateDb, 'staff'));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}
