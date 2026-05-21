// src/services/customerAuthService.js
// Customer self-registration and authentication

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { privateAuth } from './firebase.js';

export async function customerRegister(email, password) {
  const cred = await createUserWithEmailAndPassword(privateAuth, email, password);
  return cred.user;
}

export async function customerLogin(email, password) {
  const cred = await signInWithEmailAndPassword(privateAuth, email, password);
  return cred.user;
}

export async function customerLogout() {
  await signOut(privateAuth);
}

export function onCustomerAuthChange(callback) {
  return onAuthStateChanged(privateAuth, callback);
}
