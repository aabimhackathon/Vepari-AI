export enum VoucherStatus {
  DRAFT = 'DRAFT',
  POSTED = 'POSTED',
  CANCELLED = 'CANCELLED',
  REVERSED = 'REVERSED',
  ADJUSTED = 'ADJUSTED',
}

export enum FiscalPeriodStatus {
  OPEN = 'OPEN',
  SOFT_LOCKED = 'SOFT_LOCKED',
  HARD_LOCKED = 'HARD_LOCKED',
}

export const CGST_RULE_46B_SERIAL_REGEX = /^[A-Za-z0-9/-]{1,16}$/;

export const LOCK_ORDER_SEQUENCE = [
  '1. fiscal_periods (OPEN check)',
  '2. voucher_sequences (FOR UPDATE)',
  '3. vouchers + ledger_lines insert',
  '4. stock_batches (ORDER BY id ASC)',
  '5. company_audit_counters (FOR UPDATE)',
  '6. audit_logs append',
] as const;
