// src/utils/ids.js

import { BANK_ID, IFSC_CODE } from '../services/firebase.js';

/**
 * Generate a unique transfer ID (used as idempotency key across hub + both banks)
 * Format: TXN-{timestamp}-{random}
 */
export function generateTransferId() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `TXN-${ts}-${rand}`;
}

/**
 * Generate a unique account number for the bank
 * Format: {IFSC}-{6-digit-random}
 */
export function generateAccountNumber() {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `${IFSC_CODE}${num}`;
}

/**
 * Generate a loan application ID
 */
export function generateLoanId() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `LOAN-${BANK_ID.toUpperCase()}-${ts}-${rand}`;
}

/**
 * Generate a customer registration request ID
 */
export function generateRequestId() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `REQ-${ts}-${rand}`;
}

/**
 * Format IFSC code for display
 */
export function formatIfsc(ifsc) {
  return ifsc ? ifsc.toUpperCase() : '';
}
