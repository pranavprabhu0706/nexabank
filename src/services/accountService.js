// src/services/accountService.js
// All operations against the PRIVATE Firebase (NexaBank's isolated data)

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  runTransaction,
  serverTimestamp,
  onSnapshot,
  orderBy,
  limit,
} from 'firebase/firestore';
import { privateDb, BANK_ID, IFSC_CODE } from './firebase.js';
import { generateAccountNumber, generateRequestId, generateLoanId } from '../utils/ids.js';
import { isValidPaise } from '../utils/currency.js';
import { registerAccountOnHub, deregisterAccountOnHub } from './hubService.js';
import {
  sendAccountApprovedEmail,
  sendAccountHoldEmail,
  sendAccountRejectedEmail,
} from './emailService.js';

// ─── Customer Registration (creates a pending request) ─────────────────────
export async function submitRegistrationRequest({
  uid,
  fullName,
  email,
  phone,
  address,
  dateOfBirth,
  initialDepositPaise,
  kycDocType,
  kycDocNumber,
  kycDocUrl,       // uploaded doc URL (Firebase Storage or similar)
}) {
  if (!isValidPaise(initialDepositPaise)) throw new Error('Invalid initial deposit');

  const requestId = generateRequestId();
  const reqRef = doc(privateDb, 'account_requests', uid);

  await setDoc(reqRef, {
    requestId,
    uid,
    fullName,
    email,
    phone,
    address,
    dateOfBirth,
    initialDepositPaise,
    kycDocType,
    kycDocNumber,
    kycDocUrl: kycDocUrl || '',
    status: 'pending',   // pending | approved | on_hold | rejected
    bankId: BANK_ID,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return { success: true, requestId };
}

// ─── Get registration request by UID ───────────────────────────────────────
export async function getRegistrationRequest(uid) {
  const ref = doc(privateDb, 'account_requests', uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

// ─── Get all pending registration requests (staff use) ─────────────────────
export async function getPendingRequests() {
  const q = query(
    collection(privateDb, 'account_requests'),
    where('status', '==', 'pending')
  );
  const snap = await getDocs(q);
  const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  // Sort client-side to avoid composite index requirement
  return data.sort((a, b) => {
    const aTime = a.createdAt?.toMillis?.() || 0;
    const bTime = b.createdAt?.toMillis?.() || 0;
    return bTime - aTime;
  });
}

export async function getAllRequests() {
  const snap = await getDocs(collection(privateDb, 'account_requests'));
  const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  return data.sort((a, b) => {
    const aTime = a.createdAt?.toMillis?.() || 0;
    const bTime = b.createdAt?.toMillis?.() || 0;
    return bTime - aTime;
  });
}

// ─── Approve account request ────────────────────────────────────────────────
export async function approveAccountRequest(uid, managerId) {
  const reqRef = doc(privateDb, 'account_requests', uid);
  const reqSnap = await getDoc(reqRef);
  if (!reqSnap.exists()) throw new Error('Request not found');

  const req = reqSnap.data();
  if (req.status !== 'pending' && req.status !== 'on_hold') {
    throw new Error('Request cannot be approved in current status');
  }

  const accountNumber = generateAccountNumber();
  const accountRef = doc(privateDb, 'accounts', uid);
  const auditRef = doc(collection(privateDb, 'audit_logs'));

  // Create account + update request atomically
  await runTransaction(privateDb, async (tx) => {
    tx.set(accountRef, {
      uid,
      accountNumber,
      ifscCode: IFSC_CODE,
      bankId: BANK_ID,
      fullName: req.fullName,
      email: req.email,
      phone: req.phone,
      address: req.address,
      dateOfBirth: req.dateOfBirth,
      balancePaise: req.initialDepositPaise,
      status: 'active',  // active | frozen | closed
      kycVerified: true,
      kycDocType: req.kycDocType,
      kycDocNumber: req.kycDocNumber,
      kycDocUrl: req.kycDocUrl,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    tx.update(reqRef, {
      status: 'approved',
      accountNumber,
      approvedBy: managerId,
      approvedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Opening balance transaction record
    const txRef = doc(collection(privateDb, 'transactions'));
    tx.set(txRef, {
      transferId: `OPEN-${uid}`,
      accountNumber,
      uid,
      type: 'credit',
      amountPaise: req.initialDepositPaise,
      balanceAfterPaise: req.initialDepositPaise,
      description: 'Account Opening Deposit',
      status: 'completed',
      bankId: BANK_ID,
      createdAt: serverTimestamp(),
    });

    tx.set(auditRef, {
      action: 'ACCOUNT_APPROVED',
      actorId: managerId,
      targetUid: uid,
      accountNumber,
      timestamp: serverTimestamp(),
      bankId: BANK_ID,
    });
  });

  // Register account on shared hub (doc ID = uid, accountNumber as field)
  try {
    await registerAccountOnHub(uid, accountNumber);
  } catch (err) {
    console.error('Hub registration failed:', err);
  }

  // Send email notification (non-critical)
  await sendAccountApprovedEmail({
    to: req.email,
    name: req.fullName,
    accountNumber,
  });

  return { success: true, accountNumber };
}

// ─── Hold account request ───────────────────────────────────────────────────
export async function holdAccountRequest(uid, managerId, reason) {
  const reqRef = doc(privateDb, 'account_requests', uid);
  const reqSnap = await getDoc(reqRef);
  if (!reqSnap.exists()) throw new Error('Request not found');
  const req = reqSnap.data();

  await updateDoc(reqRef, {
    status: 'on_hold',
    holdReason: reason,
    heldBy: managerId,
    heldAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const auditRef = doc(collection(privateDb, 'audit_logs'));
  await setDoc(auditRef, {
    action: 'ACCOUNT_HELD',
    actorId: managerId,
    targetUid: uid,
    reason,
    timestamp: serverTimestamp(),
    bankId: BANK_ID,
  });

  await sendAccountHoldEmail({ to: req.email, name: req.fullName, reason });
  return { success: true };
}

// ─── Reject account request ─────────────────────────────────────────────────
export async function rejectAccountRequest(uid, managerId, reason) {
  const reqRef = doc(privateDb, 'account_requests', uid);
  const reqSnap = await getDoc(reqRef);
  if (!reqSnap.exists()) throw new Error('Request not found');
  const req = reqSnap.data();

  await updateDoc(reqRef, {
    status: 'rejected',
    rejectionReason: reason,
    rejectedBy: managerId,
    rejectedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const auditRef = doc(collection(privateDb, 'audit_logs'));
  await setDoc(auditRef, {
    action: 'ACCOUNT_REJECTED',
    actorId: managerId,
    targetUid: uid,
    reason,
    timestamp: serverTimestamp(),
    bankId: BANK_ID,
  });

  await sendAccountRejectedEmail({ to: req.email, name: req.fullName, reason });
  return { success: true };
}

// ─── Get account by UID ─────────────────────────────────────────────────────
export async function getAccount(uid) {
  const ref = doc(privateDb, 'accounts', uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

// ─── Get account by account number ─────────────────────────────────────────
export async function getAccountByNumber(accountNumber) {
  const q = query(
    collection(privateDb, 'accounts'),
    where('accountNumber', '==', accountNumber)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() };
}

// ─── Get all accounts (staff) ───────────────────────────────────────────────
export async function getAllAccounts() {
  const snap = await getDocs(collection(privateDb, 'accounts'));
  const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  return data.sort((a, b) => {
    const aTime = a.createdAt?.toMillis?.() || 0;
    const bTime = b.createdAt?.toMillis?.() || 0;
    return bTime - aTime;
  });
}

// ─── Freeze / Unfreeze account ──────────────────────────────────────────────
export async function setAccountStatus(uid, status, staffId) {
  const accountRef = doc(privateDb, 'accounts', uid);
  await updateDoc(accountRef, {
    status,
    updatedAt: serverTimestamp(),
  });

  const auditRef = doc(collection(privateDb, 'audit_logs'));
  await setDoc(auditRef, {
    action: status === 'frozen' ? 'ACCOUNT_FROZEN' : 'ACCOUNT_UNFROZEN',
    actorId: staffId,
    targetUid: uid,
    timestamp: serverTimestamp(),
    bankId: BANK_ID,
  });
  return { success: true };
}

// ─── Get transaction history ────────────────────────────────────────────────
export async function getTransactions(accountNumber) {
  const q = query(
    collection(privateDb, 'transactions'),
    where('accountNumber', '==', accountNumber)
  );
  const snap = await getDocs(q);
  const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  // Sort client-side (avoids composite index)
  return data.sort((a, b) => {
    const aTime = a.createdAt?.toMillis?.() || 0;
    const bTime = b.createdAt?.toMillis?.() || 0;
    return bTime - aTime;
  });
}

// ─── Listen to account balance in real-time ─────────────────────────────────
export function listenToAccount(uid, callback) {
  const ref = doc(privateDb, 'accounts', uid);
  return onSnapshot(ref, (snap) => {
    if (snap.exists()) callback({ id: snap.id, ...snap.data() });
    else callback(null);
  });
}

// ─── Internal Transfer (same bank, atomic) ─────────────────────────────────
export async function internalTransfer({
  fromUid,
  fromAccountNumber,
  toAccountNumber,
  amountPaise,
  note,
  transferId,
}) {
  if (!isValidPaise(amountPaise)) throw new Error('Invalid amount');

  const fromRef = doc(privateDb, 'accounts', fromUid);
  const toQuery = query(
    collection(privateDb, 'accounts'),
    where('accountNumber', '==', toAccountNumber)
  );

  return await runTransaction(privateDb, async (tx) => {
    const fromSnap = await tx.get(fromRef);
    if (!fromSnap.exists()) throw new Error('Sender account not found');

    const toSnap = await getDocs(toQuery);
    if (toSnap.empty) throw new Error('Recipient account not found');
    const toDoc = toSnap.docs[0];
    const toRef = doc(privateDb, 'accounts', toDoc.id);
    const toSnapTx = await tx.get(toRef);

    const fromData = fromSnap.data();
    const toData = toSnapTx.data();

    if (fromData.status !== 'active') throw new Error('Sender account is not active');
    if (toData.status !== 'active') throw new Error('Recipient account is not active');
    if (fromData.balancePaise < amountPaise) throw new Error('Insufficient balance');

    const newFromBalance = fromData.balancePaise - amountPaise;
    const newToBalance = toData.balancePaise + amountPaise;

    tx.update(fromRef, { balancePaise: newFromBalance, updatedAt: serverTimestamp() });
    tx.update(toRef, { balancePaise: newToBalance, updatedAt: serverTimestamp() });

    // Debit record
    const debitRef = doc(privateDb, 'transactions', `${transferId}-debit`);
    tx.set(debitRef, {
      transferId,
      accountNumber: fromAccountNumber,
      uid: fromUid,
      type: 'debit',
      amountPaise,
      balanceAfterPaise: newFromBalance,
      toAccountNumber,
      description: note || 'Internal Transfer',
      status: 'completed',
      bankId: BANK_ID,
      isInternal: true,
      createdAt: serverTimestamp(),
    });

    // Credit record
    const creditRef = doc(privateDb, 'transactions', `${transferId}-credit`);
    tx.set(creditRef, {
      transferId,
      accountNumber: toAccountNumber,
      uid: toDoc.id,
      type: 'credit',
      amountPaise,
      balanceAfterPaise: newToBalance,
      fromAccountNumber,
      description: note || 'Internal Transfer',
      status: 'completed',
      bankId: BANK_ID,
      isInternal: true,
      createdAt: serverTimestamp(),
    });

    return { success: true, newFromBalance };
  });
}

// ─── Outbound Interbank Transfer (debit local, post to hub) ────────────────
export async function outboundInterbankTransfer({
  fromUid,
  fromAccountNumber,
  toAccountNumber,
  toBankId,
  toBankName,
  amountPaise,
  note,
  transferId,
}) {
  if (!isValidPaise(amountPaise)) throw new Error('Invalid amount');

  const fromRef = doc(privateDb, 'accounts', fromUid);

  // Debit local account atomically
  await runTransaction(privateDb, async (tx) => {
    const fromSnap = await tx.get(fromRef);
    if (!fromSnap.exists()) throw new Error('Account not found');

    const fromData = fromSnap.data();
    if (fromData.status !== 'active') throw new Error('Account is not active');
    if (fromData.balancePaise < amountPaise) throw new Error('Insufficient balance');

    const newBalance = fromData.balancePaise - amountPaise;
    tx.update(fromRef, { balancePaise: newBalance, updatedAt: serverTimestamp() });

    // Debit transaction record (pending until hub confirms)
    const txRef = doc(privateDb, 'transactions', `${transferId}-debit`);
    tx.set(txRef, {
      transferId,
      accountNumber: fromAccountNumber,
      uid: fromUid,
      type: 'debit',
      amountPaise,
      balanceAfterPaise: newBalance,
      toAccountNumber,
      toBankId,
      toBankName: toBankName || '',
      description: note || 'Interbank Transfer',
      status: 'pending',
      bankId: BANK_ID,
      isInterbank: true,
      createdAt: serverTimestamp(),
    });
  });

  return { success: true };
}

// ─── Credit incoming interbank transfer (idempotent) ───────────────────────
export async function creditIncomingTransfer({
  transferId,
  toAccountNumber,
  amountPaise,
  fromBankId,
  fromBankName,
  fromIfsc,
  senderRef,
  note,
}) {
  // Idempotency check: verify transferId doesn't already exist
  const existingRef = doc(privateDb, 'transactions', `${transferId}-credit`);
  const existingSnap = await getDoc(existingRef);
  if (existingSnap.exists()) {
    console.log(`Transfer ${transferId} already credited. Skipping.`);
    return { success: true, duplicate: true };
  }

  const accountQuery = query(
    collection(privateDb, 'accounts'),
    where('accountNumber', '==', toAccountNumber)
  );
  const accountSnap = await getDocs(accountQuery);
  if (accountSnap.empty) throw new Error('Recipient account not found locally');

  const toDoc = accountSnap.docs[0];
  const toRef = doc(privateDb, 'accounts', toDoc.id);

  await runTransaction(privateDb, async (tx) => {
    const toSnap = await tx.get(toRef);
    if (!toSnap.exists()) throw new Error('Account not found');

    const toData = toSnap.data();
    if (toData.status !== 'active') throw new Error('Account is not active');

    const newBalance = toData.balancePaise + amountPaise;
    tx.update(toRef, { balancePaise: newBalance, updatedAt: serverTimestamp() });

    // Credit record with transferId as document ID (idempotency key)
    const creditRef = doc(privateDb, 'transactions', `${transferId}-credit`);
    tx.set(creditRef, {
      transferId,
      accountNumber: toAccountNumber,
      uid: toDoc.id,
      type: 'credit',
      amountPaise,
      balanceAfterPaise: newBalance,
      fromBankId,
      fromBankName,
      fromIfsc,
      senderRef,
      description: note || 'Interbank Transfer Received',
      status: 'completed',
      bankId: BANK_ID,
      isInterbank: true,
      createdAt: serverTimestamp(),
    });
  });

  return { success: true, duplicate: false };
}

// ─── Loan Services ──────────────────────────────────────────────────────────
export async function submitLoanApplication({
  uid,
  accountNumber,
  amountPaise,
  purpose,
  termMonths,
}) {
  if (!isValidPaise(amountPaise)) throw new Error('Invalid loan amount');
  const loanId = generateLoanId();
  const ref = doc(privateDb, 'loans', loanId);
  await setDoc(ref, {
    loanId,
    uid,
    accountNumber,
    amountPaise,
    purpose,
    termMonths,
    status: 'pending',   // pending | approved | rejected | disbursed | closed
    bankId: BANK_ID,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { success: true, loanId };
}

export async function getLoans(uid) {
  const q = query(
    collection(privateDb, 'loans'),
    where('uid', '==', uid)
  );
  const snap = await getDocs(q);
  const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  return data.sort((a, b) => {
    const aTime = a.createdAt?.toMillis?.() || 0;
    const bTime = b.createdAt?.toMillis?.() || 0;
    return bTime - aTime;
  });
}

export async function getAllLoans() {
  const snap = await getDocs(collection(privateDb, 'loans'));
  const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  return data.sort((a, b) => {
    const aTime = a.createdAt?.toMillis?.() || 0;
    const bTime = b.createdAt?.toMillis?.() || 0;
    return bTime - aTime;
  });
}

export async function updateLoanStatus(loanId, status, staffId) {
  const ref = doc(privateDb, 'loans', loanId);
  await updateDoc(ref, {
    status,
    reviewedBy: staffId,
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { success: true };
}

// ─── Audit Logs ─────────────────────────────────────────────────────────────
export async function getAuditLogs() {
  const snap = await getDocs(collection(privateDb, 'audit_logs'));
  const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  return data.sort((a, b) => {
    const aTime = a.timestamp?.toMillis?.() || 0;
    const bTime = b.timestamp?.toMillis?.() || 0;
    return bTime - aTime;
  });
}