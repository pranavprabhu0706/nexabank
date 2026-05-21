// src/hooks/useInterbankListener.js
// Listens for incoming interbank transfers on the hub and credits them locally.
//
// Hub field mapping:
//   transfer.toAccountId    → recipient's account number
//   transfer.fromAccountId  → sender's uid (their bank)
//   transfer.fromBankId     → sender's bankId
//   transfer.amount         → rupees (convert to paise for local DB)

import { useEffect, useRef } from 'react';
import { getDocs, collection, query, where } from 'firebase/firestore';
import { hubDb, BANK_ID } from '../services/firebase.js';
import { listenForIncomingTransfers, updateHubTransferStatus } from '../services/hubService.js';
import { creditIncomingTransfer } from '../services/accountService.js';

async function processTransfer(transfer, processingRef) {
  if (processingRef.current.has(transfer.transferId)) return;
  processingRef.current.add(transfer.transferId);

  // Hub stores amount in rupees — convert to paise for local DB
  const amountPaise = Math.round((transfer.amount || 0) * 100);
  const toAccountNumber = transfer.toAccountId; // hub uses toAccountId = account number

  try {
    const result = await creditIncomingTransfer({
      transferId: transfer.transferId,
      toAccountNumber,
      amountPaise,
      fromBankId: transfer.fromBankId,
      fromBankName: transfer.fromBankName || transfer.fromBankId,
      fromIfsc: transfer.fromIfsc || '',
      senderRef: transfer.fromAccountId,
      note: transfer.note,
    });

    await updateHubTransferStatus(transfer.transferId, 'completed', {
      completedAt: new Date().toISOString(),
      processedBy: BANK_ID,
    });

    if (!result.duplicate) {
      console.log(`✅ Interbank transfer ${transfer.transferId} credited — ₹${transfer.amount}`);
    } else {
      console.log(`ℹ️ Transfer ${transfer.transferId} already credited — hub status synced.`);
    }
  } catch (err) {
    console.error(`❌ Failed to process transfer ${transfer.transferId}:`, err.message);
    processingRef.current.delete(transfer.transferId);
    await updateHubTransferStatus(transfer.transferId, 'failed', {
      failureReason: err.message,
      failedAt: new Date().toISOString(),
    }).catch(() => {});
  }
}

export function useInterbankListener(enabled = true) {
  const processingRef = useRef(new Set());

  useEffect(() => {
    if (!enabled) return;

    // Backfill: process any pending transfers that arrived while offline
    const backfill = async () => {
      try {
        const q = query(
          collection(hubDb, 'interbank_transfers'),
          where('toBankId', '==', BANK_ID),
          where('status', '==', 'pending')
        );
        const snap = await getDocs(q);
        const pending = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        console.log(`🔄 Backfill: found ${pending.length} pending interbank transfer(s).`);
        for (const transfer of pending) {
          await processTransfer(transfer, processingRef);
        }
      } catch (err) {
        console.error('Backfill error:', err);
      }
    };

    backfill();

    // Real-time listener
    const unsubscribe = listenForIncomingTransfers(async (transfers) => {
      for (const transfer of transfers) {
        await processTransfer(transfer, processingRef);
      }
    });

    return () => {
      unsubscribe();
      processingRef.current.clear();
    };
  }, [enabled]);
}