import {
  FirebaseStorageRestAdapter,
  type ComplianceStorageAdapter,
} from './complianceStorageAdapter.js';
import { S3CompatibleComplianceStorageAdapter } from './s3ComplianceStorageAdapter.js';

/**
 * Resolves the active Phase 11 binary storage adapter from server-side environment variables.
 *
 * Defaults strictly to Backblaze B2 (`BACKBLAZE_B2_S3`) so Phase 11 runtime has zero
 * dependency on Firebase Storage / Blaze billing. Only selects the deprecated legacy
 * Firebase adapter if `COMPLIANCE_STORAGE_PROVIDER=firebase` is explicitly requested.
 */
export function createComplianceStorageAdapterFromEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
): ComplianceStorageAdapter {
  const provider = (env.COMPLIANCE_STORAGE_PROVIDER ?? 'b2').trim().toLowerCase();
  if (provider === 'firebase' || provider === 'firebase_storage_rest') {
    return new FirebaseStorageRestAdapter({
      bucket: env.COMPLIANCE_STORAGE_BUCKET,
    });
  }
  return new S3CompatibleComplianceStorageAdapter({
    endpoint: env.COMPLIANCE_S3_ENDPOINT,
    region: env.COMPLIANCE_S3_REGION,
    bucket: env.COMPLIANCE_S3_BUCKET,
    accessKeyId: env.COMPLIANCE_S3_ACCESS_KEY_ID,
    secretAccessKey: env.COMPLIANCE_S3_SECRET_ACCESS_KEY,
  });
}

export const defaultComplianceStorageAdapter: ComplianceStorageAdapter =
  createComplianceStorageAdapterFromEnv();
