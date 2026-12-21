import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ACTORS,
  BIZ_A,
  createVepariTestEnv,
  dbFor,
  makeAccount,
  makeFinancialDoc,
  makeVoucher,
  seedCoreWorld,
  SHA256_SAMPLE,
} from './helpers.mjs';

let testEnv;

before(async () => {
  testEnv = await createVepariTestEnv();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedCoreWorld(testEnv);
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

async function commitBalancedVoucher(
  db,
  {
    txId,
    refNo,
    debitPaise,
    creditPaise,
    cashDelta,
    salesDelta,
    entryDate = '2026-04-15',
    actorUid = ACTORS.accountantA.uid,
  },
) {
  return runTransaction(db, async (tx) => {
    const cashRef = doc(db, 'businesses', BIZ_A, 'accounts', 'CASH');
    const salesRef = doc(db, 'businesses', BIZ_A, 'accounts', 'SALES');
    const txRef = doc(db, 'businesses', BIZ_A, 'transactions', txId);

    const [cashSnap, salesSnap, existingTx] = await Promise.all([
      tx.get(cashRef),
      tx.get(salesRef),
      tx.get(txRef),
    ]);
    if (existingTx.exists()) {
      throw new Error('DUPLICATE_TX');
    }

    const now = serverTimestamp();
    tx.set(txRef, makeVoucher(BIZ_A, actorUid, {
      referenceNo: refNo,
      idempotencyKey: `idem-${txId}`,
      entryDate,
      totalDebitPaise: debitPaise,
      totalCreditPaise: creditPaise,
      status: 'POSTED',
      createdAt: now,
      updatedAt: now,
    }));
    tx.set(doc(db, 'businesses', BIZ_A, 'ledgerEntries', `${txId}_0`), {
      businessId: BIZ_A,
      transactionId: txId,
      accountCode: 'CASH',
      debitPaise,
      creditPaise: 0,
      entryDate,
      createdAt: now,
    });
    tx.set(doc(db, 'businesses', BIZ_A, 'ledgerEntries', `${txId}_1`), {
      businessId: BIZ_A,
      transactionId: txId,
      accountCode: 'SALES',
      debitPaise: 0,
      creditPaise,
      entryDate,
      createdAt: now,
    });
    tx.update(cashRef, {
      currentBalancePaise: cashSnap.data().currentBalancePaise + cashDelta,
      lastTransactionId: txId,
      updatedAt: now,
    });
    tx.update(salesRef, {
      currentBalancePaise: salesSnap.data().currentBalancePaise + salesDelta,
      lastTransactionId: txId,
      updatedAt: now,
    });
    tx.set(doc(db, 'businesses', BIZ_A, 'activityLogs', `post_${txId}`), {
      businessId: BIZ_A,
      actorUid,
      action: 'VOUCHER_POSTED',
      entityType: 'AccountingTransaction',
      entityId: txId,
      payloadHash: SHA256_SAMPLE,
      createdAt: now,
    });
  });
}

test('Accounting: valid balanced multi-document voucher posting passes getAfter/existsAfter checks', async () => {
  const caDb = dbFor(testEnv, ACTORS.accountantA);

  await assertSucceeds(
    commitBalancedVoucher(caDb, {
      txId: 'tx-post-1',
      refNo: 'VEP/26-27/0001',
      debitPaise: 25000,
      creditPaise: 25000,
      cashDelta: 25000,
      salesDelta: 25000,
    }),
  );

  const cashAfter = await getDoc(doc(caDb, 'businesses', BIZ_A, 'accounts', 'CASH'));
  const salesAfter = await getDoc(doc(caDb, 'businesses', BIZ_A, 'accounts', 'SALES'));
  assert.equal(cashAfter.data().currentBalancePaise, 175000);
  assert.equal(cashAfter.data().lastTransactionId, 'tx-post-1');
  assert.equal(salesAfter.data().currentBalancePaise, 75000);
});

test('Accounting: unbalanced voucher, missing ledger entries, wrong lastTransactionId, and invalid accountId fail', async () => {
  const caDb = dbFor(testEnv, ACTORS.accountantA);

  // Unbalanced voucher rejected atomically
  await assertFails(
    commitBalancedVoucher(caDb, {
      txId: 'tx-unbal-1',
      refNo: 'VEP/26-27/0002',
      debitPaise: 25000,
      creditPaise: 24999,
      cashDelta: 25000,
      salesDelta: 24999,
    }),
  );

  // Invalid accountId !== code rejected
  await assertFails(
    setDoc(doc(caDb, 'businesses', BIZ_A, 'accounts', 'WRONG_DOC_ID'), makeAccount(BIZ_A, 'PETTY')),
  );

  // Balance update referencing non-existent lastTransactionId rejected
  await assertFails(
    updateDoc(doc(caDb, 'businesses', BIZ_A, 'accounts', 'CASH'), {
      currentBalancePaise: 200000,
      lastTransactionId: 'tx-does-not-exist',
      updatedAt: serverTimestamp(),
    }),
  );

  // Valid balanced header WITHOUT required ledgerEntries _0 and _1 rejected by existsAfter()
  const batchNoEntries = writeBatch(caDb);
  batchNoEntries.set(
    doc(caDb, 'businesses', BIZ_A, 'transactions', 'tx-no-lines'),
    makeVoucher(BIZ_A, ACTORS.accountantA.uid, { referenceNo: 'VEP/26-27/0003' }),
  );
  batchNoEntries.update(doc(caDb, 'businesses', BIZ_A, 'accounts', 'CASH'), {
    currentBalancePaise: 200000,
    lastTransactionId: 'tx-no-lines',
    updatedAt: serverTimestamp(),
  });
  await assertFails(batchNoEntries.commit());
});

test('Accounting: atomic voucher reversal marks original REVERSED and posts balancing reversal entries', async () => {
  const caDb = dbFor(testEnv, ACTORS.accountantA);

  await assertSucceeds(
    runTransaction(caDb, async (tx) => {
      const origRef = doc(caDb, 'businesses', BIZ_A, 'transactions', 'tx-hist-1');
      const cashRef = doc(caDb, 'businesses', BIZ_A, 'accounts', 'CASH');
      const salesRef = doc(caDb, 'businesses', BIZ_A, 'accounts', 'SALES');
      const [cashSnap, salesSnap] = await Promise.all([tx.get(cashRef), tx.get(salesRef)]);
      const now = serverTimestamp();

      tx.update(origRef, { status: 'REVERSED', updatedAt: now });
      tx.set(doc(caDb, 'businesses', BIZ_A, 'transactions', 'tx-rev-1'), makeVoucher(BIZ_A, ACTORS.accountantA.uid, {
        referenceNo: 'VEP/26-27/R001',
        idempotencyKey: 'rev_tx-hist-1',
        narration: 'Reversal of VEP/26-27/0000',
        totalDebitPaise: 50000,
        totalCreditPaise: 50000,
        status: 'POSTED',
        createdAt: now,
        updatedAt: now,
      }));
      tx.set(doc(caDb, 'businesses', BIZ_A, 'ledgerEntries', 'tx-rev-1_0'), {
        businessId: BIZ_A,
        transactionId: 'tx-rev-1',
        accountCode: 'CASH',
        debitPaise: 0,
        creditPaise: 50000,
        entryDate: '2026-04-15',
        createdAt: now,
      });
      tx.set(doc(caDb, 'businesses', BIZ_A, 'ledgerEntries', 'tx-rev-1_1'), {
        businessId: BIZ_A,
        transactionId: 'tx-rev-1',
        accountCode: 'SALES',
        debitPaise: 50000,
        creditPaise: 0,
        entryDate: '2026-04-15',
        createdAt: now,
      });
      tx.update(cashRef, {
        currentBalancePaise: cashSnap.data().currentBalancePaise - 50000,
        lastTransactionId: 'tx-rev-1',
        updatedAt: now,
      });
      tx.update(salesRef, {
        currentBalancePaise: salesSnap.data().currentBalancePaise - 50000,
        lastTransactionId: 'tx-rev-1',
        updatedAt: now,
      });
    }),
  );

  const origAfter = await getDoc(doc(caDb, 'businesses', BIZ_A, 'transactions', 'tx-hist-1'));
  const cashAfter = await getDoc(doc(caDb, 'businesses', BIZ_A, 'accounts', 'CASH'));
  assert.equal(origAfter.data().status, 'REVERSED');
  assert.equal(cashAfter.data().currentBalancePaise, 100000);
});

test('Accounting: fiscal period closed blocks new postings and reversals', async () => {
  const caDb = dbFor(testEnv, ACTORS.accountantA);
  await assertSucceeds(
    updateDoc(doc(caDb, 'businesses', BIZ_A, 'settings', 'fiscal_default'), {
      periodStatus: 'SOFT_LOCKED',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    commitBalancedVoucher(caDb, {
      txId: 'tx-locked-1',
      refNo: 'VEP/26-27/0009',
      debitPaise: 1000,
      creditPaise: 1000,
      cashDelta: 1000,
      salesDelta: 1000,
    }),
  );
  await assertFails(
    updateDoc(doc(caDb, 'businesses', BIZ_A, 'transactions', 'tx-hist-1'), {
      status: 'REVERSED',
      updatedAt: serverTimestamp(),
    }),
  );
});

test('Concurrency: duplicate transaction submission, conflicting updates, and simultaneous writes', async () => {
  const caDb = dbFor(testEnv, ACTORS.accountantA);
  const finDb = dbFor(testEnv, ACTORS.financeMgrA);
  const salesDb = dbFor(testEnv, ACTORS.salesA);

  // 1. Two users submit the exact same transactionId simultaneously -> at most 1 succeeds
  const dupResults = await Promise.allSettled([
    commitBalancedVoucher(caDb, {
      txId: 'tx-dup-race',
      refNo: 'VEP/26-27/0020',
      debitPaise: 10000,
      creditPaise: 10000,
      cashDelta: 10000,
      salesDelta: 10000,
    }),
    commitBalancedVoucher(finDb, {
      txId: 'tx-dup-race',
      refNo: 'VEP/26-27/0020',
      debitPaise: 10000,
      creditPaise: 10000,
      cashDelta: 10000,
      salesDelta: 10000,
      actorUid: ACTORS.financeMgrA.uid,
    }),
  ]);
  const dupSuccesses = dupResults.filter((r) => r.status === 'fulfilled');
  assert.equal(dupSuccesses.length, 1);

  // 2. Two users submit distinct balanced vouchers simultaneously -> Firestore transactions serialize cleanly
  const serialResults = await Promise.allSettled([
    commitBalancedVoucher(caDb, {
      txId: 'tx-race-a',
      refNo: 'VEP/26-27/0021',
      debitPaise: 15000,
      creditPaise: 15000,
      cashDelta: 15000,
      salesDelta: 15000,
    }),
    commitBalancedVoucher(finDb, {
      txId: 'tx-race-b',
      refNo: 'VEP/26-27/0022',
      debitPaise: 20000,
      creditPaise: 20000,
      cashDelta: 20000,
      salesDelta: 20000,
      actorUid: ACTORS.financeMgrA.uid,
    }),
  ]);
  const serialSuccesses = serialResults.filter((r) => r.status === 'fulfilled');
  assert.equal(serialSuccesses.length, 2);
  const cashSnap = await getDoc(doc(caDb, 'businesses', BIZ_A, 'accounts', 'CASH'));
  // 150000 seed + 10000 dup + 15000 a + 20000 b = 195000
  assert.equal(cashSnap.data().currentBalancePaise, 195000);

  // 3. Simultaneous invoice creation with distinct IDs both succeed (illustrates non-gapless Spark boundary)
  const invResults = await Promise.allSettled([
    setDoc(
      doc(salesDb, 'businesses', BIZ_A, 'invoices', 'inv-sim-1'),
      makeFinancialDoc(BIZ_A, 'INV/26-27/0050', { status: 'ISSUED' }),
    ),
    setDoc(
      doc(finDb, 'businesses', BIZ_A, 'invoices', 'inv-sim-2'),
      makeFinancialDoc(BIZ_A, 'INV/26-27/0050', { status: 'ISSUED' }),
    ),
  ]);
  assert.equal(invResults.filter((r) => r.status === 'fulfilled').length, 2);

  // 4. Concurrent credit record settlement vs overdue update via transactions
  const credResults = await Promise.allSettled([
    runTransaction(finDb, async (tx) => {
      const ref = doc(finDb, 'businesses', BIZ_A, 'creditRecords', 'cred-open-1');
      const snap = await tx.get(ref);
      if (snap.data().status === 'SETTLED') throw new Error('ALREADY_SETTLED');
      tx.update(ref, { outstandingPaise: 0, status: 'SETTLED', updatedAt: serverTimestamp() });
    }),
    runTransaction(dbFor(testEnv, ACTORS.ownerA), async (tx) => {
      const ref = doc(dbFor(testEnv, ACTORS.ownerA), 'businesses', BIZ_A, 'creditRecords', 'cred-open-1');
      const snap = await tx.get(ref);
      if (snap.data().status === 'SETTLED') throw new Error('ALREADY_SETTLED');
      tx.update(ref, { status: 'OVERDUE', updatedAt: serverTimestamp() });
    }),
  ]);
  assert.ok(credResults.some((r) => r.status === 'fulfilled'));
  const credFinal = await getDoc(doc(finDb, 'businesses', BIZ_A, 'creditRecords', 'cred-open-1'));
  assert.ok(['SETTLED', 'OVERDUE'].includes(credFinal.data().status));

  // 5. Conflicting business membership role updates: OWNER wins, CO_FOUNDER denied
  const memResults = await Promise.allSettled([
    updateDoc(doc(dbFor(testEnv, ACTORS.ownerA), 'businesses', BIZ_A, 'members', ACTORS.salesA.uid), {
      role: 'FINANCE_MGR',
      updatedAt: serverTimestamp(),
    }),
    updateDoc(doc(dbFor(testEnv, ACTORS.coFounderA), 'businesses', BIZ_A, 'members', ACTORS.salesA.uid), {
      role: 'OWNER',
      updatedAt: serverTimestamp(),
    }),
  ]);
  assert.equal(memResults[0].status, 'fulfilled');
  assert.equal(memResults[1].status, 'rejected');
});
