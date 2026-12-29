import crypto from 'node:crypto';
import {
  DOWNLOAD_TICKET_TTL_SECONDS,
  MAX_BINARY_UPLOAD_BYTES,
  MAX_SERVERLESS_PROXY_BYTES,
  MIN_TICKET_SECRET_BYTES,
  PREVIEWABLE_DOCUMENT_MIME_TYPES,
  UPLOAD_SESSION_TTL_SECONDS,
  type ComplianceBinaryStorageProvider,
  type ComplianceDownloadTicket,
  type ComplianceStorageStatus,
} from '../contracts/types.js';
import { ComplianceError } from '../security/complianceSecurity.js';
import { assertSafeServerObjectPath } from '../security/fileSignature.js';

export const DEFAULT_FIREBASE_STORAGE_BUCKET = 'gen-lang-client-0356651259.firebasestorage.app';

export interface PutObjectInput {
  readonly objectPath: string;
  readonly contentType: string;
  readonly bytes: Buffer;
  readonly idToken: string;
}

export interface PutObjectResult {
  readonly objectPath: string;
  readonly bucket: string;
  readonly sizeBytes: number;
  readonly contentType: string;
  readonly generation?: string;
}

export interface GetObjectResult {
  readonly bytes: Buffer;
  readonly contentType: string;
  readonly sizeBytes: number;
}

export interface HeadObjectResult {
  readonly exists: boolean;
  readonly sizeBytes?: number;
  readonly contentType?: string;
}

export interface PresignedPutUrlInput {
  readonly objectPath: string;
  readonly contentType: string;
  readonly contentLengthBytes?: number;
  readonly expiresInSeconds?: number;
}

export interface PresignedGetUrlInput {
  readonly objectPath: string;
  readonly expiresInSeconds?: number;
  readonly responseContentDisposition?: string;
  readonly responseContentType?: string;
}

export interface PresignedUrlResult {
  readonly url: string;
  readonly httpMethod: 'PUT' | 'POST' | 'GET';
  readonly authHeaderScheme: 'PRESIGNED' | 'Firebase';
  readonly requiredHeaders: Readonly<Record<string, string>>;
  readonly expiresAt: string;
  readonly ttlSeconds: number;
}

export interface ComplianceStorageAdapter {
  readonly providerName: ComplianceBinaryStorageProvider;
  readonly authMode?: 'SERVER_S3_PRESIGNED' | 'CALLER_FIREBASE_ID_TOKEN';
  readonly bucket: string;
  isConfigured(): boolean;
  buildDirectUploadUrl(objectPath: string): string;
  buildDirectDownloadUrl(objectPath: string): string;
  createPresignedPutUrl(input: PresignedPutUrlInput): Promise<PresignedUrlResult>;
  createPresignedGetUrl(input: PresignedGetUrlInput): Promise<PresignedUrlResult>;
  getStatus(): Promise<ComplianceStorageStatus>;
  putObject(input: PutObjectInput): Promise<PutObjectResult>;
  getObject(input: { readonly objectPath: string; readonly idToken: string }): Promise<GetObjectResult>;
  headObject(input: { readonly objectPath: string; readonly idToken: string }): Promise<HeadObjectResult>;
  deleteObject(input: { readonly objectPath: string; readonly idToken: string }): Promise<void>;
}

/**
 * @deprecated Legacy Firebase Storage REST API v0 adapter retained only for historical
 * reference and backward-compatibility testing. Phase 11 production runtime defaults
 * to `S3CompatibleComplianceStorageAdapter` (Backblaze B2 private bucket).
 */
export class FirebaseStorageRestAdapter implements ComplianceStorageAdapter {
  readonly providerName = 'FIREBASE_STORAGE_REST' as const;
  readonly authMode = 'CALLER_FIREBASE_ID_TOKEN' as const;
  readonly bucket: string;
  private readonly baseUrl: string;
  private readonly fetcher: typeof fetch;
  private readonly enableLiveProbe: boolean;

  constructor(options?: {
    readonly bucket?: string;
    readonly baseUrl?: string;
    readonly fetcher?: typeof fetch;
    readonly enableLiveProbe?: boolean;
  }) {
    this.bucket = (
      options?.bucket ??
      process.env.COMPLIANCE_STORAGE_BUCKET ??
      DEFAULT_FIREBASE_STORAGE_BUCKET
    ).trim();
    this.baseUrl = (options?.baseUrl ?? 'https://firebasestorage.googleapis.com/v0').replace(/\/+$/, '');
    this.fetcher = options?.fetcher ?? fetch;
    this.enableLiveProbe = options?.enableLiveProbe ?? true;
  }

  isConfigured(): boolean {
    return this.bucket.length > 0 && /^[a-z0-9._-]+$/i.test(this.bucket);
  }

  buildDirectUploadUrl(objectPath: string): string {
    this.assertConfigured();
    assertSafeServerObjectPath(objectPath);
    return (
      `${this.baseUrl}/b/${encodeURIComponent(this.bucket)}/o` +
      `?uploadType=media&name=${encodeURIComponent(objectPath)}`
    );
  }

  buildDirectDownloadUrl(objectPath: string): string {
    this.assertConfigured();
    assertSafeServerObjectPath(objectPath);
    return (
      `${this.baseUrl}/b/${encodeURIComponent(this.bucket)}/o/` +
      `${encodeURIComponent(objectPath)}?alt=media`
    );
  }

  async createPresignedPutUrl(input: PresignedPutUrlInput): Promise<PresignedUrlResult> {
    const ttlSeconds = Math.min(
      Math.max(input.expiresInSeconds ?? UPLOAD_SESSION_TTL_SECONDS, 30),
      UPLOAD_SESSION_TTL_SECONDS,
    );
    return {
      url: this.buildDirectUploadUrl(input.objectPath),
      httpMethod: 'POST',
      authHeaderScheme: 'Firebase',
      requiredHeaders: {
        'Content-Type': input.contentType,
      },
      expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
      ttlSeconds,
    };
  }

  async createPresignedGetUrl(input: PresignedGetUrlInput): Promise<PresignedUrlResult> {
    const ttlSeconds = Math.min(
      Math.max(input.expiresInSeconds ?? DOWNLOAD_TICKET_TTL_SECONDS, 15),
      DOWNLOAD_TICKET_TTL_SECONDS,
    );
    return {
      url: this.buildDirectDownloadUrl(input.objectPath),
      httpMethod: 'GET',
      authHeaderScheme: 'Firebase',
      requiredHeaders: {},
      expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
      ttlSeconds,
    };
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new ComplianceError(
        {
          code: 'STORAGE_UNAVAILABLE',
          message: 'Firebase Storage bucket is not configured in this environment.',
        },
        503,
      );
    }
  }

  private mapStorageHttpError(status: number, operation: string, responseText: string): never {
    // Do not leak sensitive payloads; keep error reason high-level and truthful.
    if (status === 401) {
      throw new ComplianceError(
        { code: 'UNAUTHENTICATED', message: 'Firebase Storage rejected the caller authentication token.' },
        401,
      );
    }
    if (status === 403) {
      throw new ComplianceError(
        { code: 'FORBIDDEN', message: 'Access denied by Firebase Storage security rules.' },
        403,
      );
    }
    if (status === 404) {
      if (operation === 'upload' || /bucket|not found/i.test(responseText)) {
        throw new ComplianceError(
          {
            code: 'STORAGE_UNAVAILABLE',
            message:
              'Firebase Storage bucket is not provisioned or enabled for this project yet. Enable Firebase Storage in the Firebase Console and deploy storage.rules before uploading files.',
          },
          503,
        );
      }
      throw new ComplianceError(
        { code: 'NOT_FOUND', message: 'Stored document object was not found.' },
        404,
      );
    }
    throw new ComplianceError(
      {
        code: 'STORAGE_UNAVAILABLE',
        message: `Document storage provider failed during ${operation} (HTTP ${status}).`,
      },
      503,
    );
  }

  async getStatus(): Promise<ComplianceStorageStatus> {
    const baseFields = {
      provider: this.providerName,
      bucket: this.bucket,
      authMode: 'CALLER_FIREBASE_ID_TOKEN' as const,
      maxUploadBytes: MAX_BINARY_UPLOAD_BYTES,
      maxProxyBytes: MAX_SERVERLESS_PROXY_BYTES,
      directTransferSupported: true,
      previewableMimeTypes: Array.from(PREVIEWABLE_DOCUMENT_MIME_TYPES),
    };

    if (!this.isConfigured()) {
      return {
        ...baseFields,
        configured: false,
        liveProbeStatus: 'UNCHECKED',
        notes: 'No storage bucket is configured. Binary uploads are disabled until a Firebase Storage bucket is provided.',
      };
    }

    if (!this.enableLiveProbe) {
      return {
        ...baseFields,
        configured: true,
        liveProbeStatus: 'UNCHECKED',
        notes: 'Firebase Storage REST adapter configured with caller ID token authentication and direct transfer support.',
      };
    }

    try {
      const probeUrl = `${this.baseUrl}/b/${encodeURIComponent(this.bucket)}/o`;
      const res = await this.fetcher(probeUrl, { method: 'GET' });
      if (res.status === 200) {
        return {
          ...baseFields,
          configured: true,
          liveProbeStatus: 'ACCESSIBLE',
          notes: 'Firebase Storage bucket responded. Ensure storage.rules are deployed to enforce private-by-default access.',
        };
      }
      if (res.status === 401 || res.status === 403) {
        return {
          ...baseFields,
          configured: true,
          liveProbeStatus: 'LOCKED_RULES_OR_AUTH',
          notes: 'Firebase Storage bucket exists and rejects unauthenticated access. Authenticated uploads require deployed storage.rules.',
        };
      }
      if (res.status === 404) {
        return {
          ...baseFields,
          configured: false,
          liveProbeStatus: 'BUCKET_NOT_PROVISIONED',
          notes:
            'The configured Firebase Storage bucket returned 404 Not Found. Enable Firebase Storage in the Firebase Console and deploy storage.rules to activate live binary uploads.',
        };
      }
      return {
        ...baseFields,
        configured: false,
        liveProbeStatus: 'UNREACHABLE',
        notes: `Firebase Storage probe returned HTTP ${res.status}.`,
      };
    } catch {
      return {
        ...baseFields,
        configured: false,
        liveProbeStatus: 'UNREACHABLE',
        notes: 'Unable to reach Firebase Storage endpoint from this runtime.',
      };
    }
  }

  async putObject(input: PutObjectInput): Promise<PutObjectResult> {
    this.assertConfigured();
    assertSafeServerObjectPath(input.objectPath);

    if (input.bytes.length < 1 || input.bytes.length > MAX_BINARY_UPLOAD_BYTES) {
      throw new ComplianceError(
        {
          code: 'PAYLOAD_TOO_LARGE',
          message: `Document size must be between 1 byte and ${MAX_BINARY_UPLOAD_BYTES} bytes.`,
        },
        413,
      );
    }

    const url = this.buildDirectUploadUrl(input.objectPath);

    let res: Response;
    try {
      res = await this.fetcher(url, {
        method: 'POST',
        headers: {
          Authorization: `Firebase ${input.idToken}`,
          'Content-Type': input.contentType,
          'Content-Length': String(input.bytes.length),
        },
        body: new Uint8Array(input.bytes),
      });
    } catch {
      throw new ComplianceError(
        { code: 'STORAGE_UNAVAILABLE', message: 'Network error reaching Firebase Storage during upload.' },
        503,
      );
    }

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      this.mapStorageHttpError(res.status, 'upload', txt);
    }

    const meta = (await res.json().catch(() => ({}))) as {
      readonly generation?: string;
      readonly size?: string;
      readonly contentType?: string;
    };

    return {
      objectPath: input.objectPath,
      bucket: this.bucket,
      sizeBytes: Number(meta.size ?? input.bytes.length) || input.bytes.length,
      contentType: meta.contentType ?? input.contentType,
      ...(meta.generation ? { generation: meta.generation } : {}),
    };
  }

  async getObject(input: {
    readonly objectPath: string;
    readonly idToken: string;
  }): Promise<GetObjectResult> {
    this.assertConfigured();
    assertSafeServerObjectPath(input.objectPath);

    const url = this.buildDirectDownloadUrl(input.objectPath);

    let res: Response;
    try {
      res = await this.fetcher(url, {
        method: 'GET',
        headers: { Authorization: `Firebase ${input.idToken}` },
      });
    } catch {
      throw new ComplianceError(
        { code: 'STORAGE_UNAVAILABLE', message: 'Network error reaching Firebase Storage during download.' },
        503,
      );
    }

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      this.mapStorageHttpError(res.status, 'download', txt);
    }

    const ab = await res.arrayBuffer();
    const bytes = Buffer.from(ab);
    const contentType = res.headers.get('content-type') ?? 'application/octet-stream';
    return {
      bytes,
      contentType,
      sizeBytes: bytes.length,
    };
  }

  async headObject(input: {
    readonly objectPath: string;
    readonly idToken: string;
  }): Promise<HeadObjectResult> {
    this.assertConfigured();
    assertSafeServerObjectPath(input.objectPath);

    const url = `${this.baseUrl}/b/${encodeURIComponent(this.bucket)}/o/${encodeURIComponent(input.objectPath)}`;
    let res: Response;
    try {
      res = await this.fetcher(url, {
        method: 'GET',
        headers: { Authorization: `Firebase ${input.idToken}` },
      });
    } catch {
      throw new ComplianceError(
        { code: 'STORAGE_UNAVAILABLE', message: 'Network error checking stored document metadata.' },
        503,
      );
    }
    if (res.status === 404) return { exists: false };
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      this.mapStorageHttpError(res.status, 'head', txt);
    }
    const meta = (await res.json().catch(() => ({}))) as {
      readonly size?: string;
      readonly contentType?: string;
    };
    return {
      exists: true,
      ...(meta.size ? { sizeBytes: Number(meta.size) } : {}),
      ...(meta.contentType ? { contentType: meta.contentType } : {}),
    };
  }

  async deleteObject(input: { readonly objectPath: string; readonly idToken: string }): Promise<void> {
    this.assertConfigured();
    assertSafeServerObjectPath(input.objectPath);

    const url = `${this.baseUrl}/b/${encodeURIComponent(this.bucket)}/o/${encodeURIComponent(input.objectPath)}`;
    let res: Response;
    try {
      res = await this.fetcher(url, {
        method: 'DELETE',
        headers: { Authorization: `Firebase ${input.idToken}` },
      });
    } catch {
      throw new ComplianceError(
        { code: 'STORAGE_UNAVAILABLE', message: 'Network error deleting stored document object.' },
        503,
      );
    }
    if (res.status === 404) return;
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      this.mapStorageHttpError(res.status, 'delete', txt);
    }
  }
}

interface TicketClaims {
  readonly kind?: 'download';
  readonly docId: string;
  readonly versionNumber: number;
  readonly recipientUid: string;
  readonly action: 'download' | 'preview';
  readonly exp: number;
}

export interface UploadTokenClaims {
  readonly kind: 'upload';
  readonly sessionId: string;
  readonly docId: string;
  readonly versionNumber: number;
  readonly ownerUid: string;
  readonly storageObjectPath: string;
  readonly exp: number;
}

/**
 * Short-lived HMAC-SHA256 signed download/preview ticket and upload-session
 * authorization token service.
 *
 * SECURITY (FAIL-CLOSED):
 * Requires a shared secret of at least 32 UTF-8 bytes (provided via constructor
 * or COMPLIANCE_TICKET_SECRET). Never generates a process-local random fallback
 * secret, preventing broken cross-instance verification in serverless deployments.
 */
export class DownloadTicketService {
  private readonly explicitSecret: string | undefined;
  private readonly hasExplicitSecret: boolean;

  constructor(secret?: string) {
    this.hasExplicitSecret = arguments.length > 0;
    this.explicitSecret = secret;
  }

  private resolveSecret(): Buffer | null {
    const raw = this.hasExplicitSecret ? this.explicitSecret : process.env.COMPLIANCE_TICKET_SECRET;
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (Buffer.byteLength(trimmed, 'utf8') < MIN_TICKET_SECRET_BYTES) {
      return null;
    }
    return Buffer.from(trimmed, 'utf8');
  }

  isConfigured(): boolean {
    return this.resolveSecret() !== null;
  }

  private requireSecret(): Buffer {
    const secret = this.resolveSecret();
    if (!secret) {
      throw new ComplianceError(
        {
          code: 'TICKET_SECRET_UNAVAILABLE',
          message:
            'Compliance transfer ticket signing is unavailable: COMPLIANCE_TICKET_SECRET must be configured with at least 32 bytes.',
        },
        503,
      );
    }
    return secret;
  }

  private signPayload(payloadObj: object, secret: Buffer): string {
    const encodedPayload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', secret).update(encodedPayload).digest('base64url');
    return `${encodedPayload}.${sig}`;
  }

  private verifySignedToken<T>(token: string, secret: Buffer, label: string): T {
    const parts = token.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: `Malformed ${label}.` }, 403);
    }
    const [encodedPayload, providedSig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(encodedPayload)
      .digest('base64url');

    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: `Invalid ${label} signature.` }, 403);
    }

    try {
      return JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as T;
    } catch {
      throw new ComplianceError({ code: 'FORBIDDEN', message: `Invalid ${label} payload.` }, 403);
    }
  }

  issueTicket(params: {
    readonly docId: string;
    readonly versionNumber: number;
    readonly recipientUid: string;
    readonly action: 'download' | 'preview';
    readonly ttlSeconds?: number;
    readonly nowMs?: number;
    readonly transferMode?: 'PROXY' | 'DIRECT_STORAGE';
    readonly directStorageUrl?: string;
    readonly directAuthScheme?: 'PRESIGNED' | 'Firebase';
    readonly fileName?: string;
    readonly mimeType?: string;
    readonly fileSizeBytes?: number;
    readonly sha256?: string;
  }): ComplianceDownloadTicket {
    const secret = this.requireSecret();
    const ttl = Math.min(Math.max(params.ttlSeconds ?? DOWNLOAD_TICKET_TTL_SECONDS, 10), DOWNLOAD_TICKET_TTL_SECONDS);
    const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
    const exp = nowSec + ttl;
    const claims: TicketClaims = {
      kind: 'download',
      docId: params.docId,
      versionNumber: params.versionNumber,
      recipientUid: params.recipientUid,
      action: params.action,
      exp,
    };
    const ticket = this.signPayload(claims, secret);
    const url = `/api/compliance/documents/${encodeURIComponent(params.docId)}/${params.action}?version=${params.versionNumber}&ticket=${encodeURIComponent(ticket)}`;
    return {
      ticket,
      url,
      docId: params.docId,
      versionNumber: params.versionNumber,
      action: params.action,
      expiresAt: new Date(exp * 1000).toISOString(),
      ttlSeconds: ttl,
      ...(params.transferMode ? { transferMode: params.transferMode } : {}),
      ...(params.directStorageUrl ? { directStorageUrl: params.directStorageUrl } : {}),
      ...(params.directAuthScheme ? { directAuthScheme: params.directAuthScheme } : {}),
      ...(params.fileName ? { fileName: params.fileName } : {}),
      ...(params.mimeType ? { mimeType: params.mimeType } : {}),
      ...(params.fileSizeBytes !== undefined ? { fileSizeBytes: params.fileSizeBytes } : {}),
      ...(params.sha256 ? { sha256: params.sha256 } : {}),
    };
  }

  verifyTicket(params: {
    readonly ticket: string;
    readonly expectedDocId: string;
    readonly expectedVersionNumber?: number;
    readonly expectedRecipientUid: string;
    readonly expectedAction: 'download' | 'preview';
    readonly nowMs?: number;
  }): TicketClaims {
    const secret = this.requireSecret();
    const claims = this.verifySignedToken<TicketClaims>(params.ticket, secret, 'download ticket');

    const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
    if (typeof claims.exp !== 'number' || claims.exp < nowSec) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Download ticket has expired.' }, 403);
    }
    if (
      (claims.kind !== undefined && claims.kind !== 'download') ||
      claims.docId !== params.expectedDocId ||
      claims.recipientUid !== params.expectedRecipientUid ||
      claims.action !== params.expectedAction ||
      (params.expectedVersionNumber !== undefined && claims.versionNumber !== params.expectedVersionNumber)
    ) {
      throw new ComplianceError(
        { code: 'FORBIDDEN', message: 'Download ticket is not valid for this document, version, or user.' },
        403,
      );
    }

    return claims;
  }

  issueUploadToken(params: {
    readonly sessionId: string;
    readonly docId: string;
    readonly versionNumber: number;
    readonly ownerUid: string;
    readonly storageObjectPath: string;
    readonly ttlSeconds?: number;
    readonly nowMs?: number;
  }): { readonly uploadToken: string; readonly expiresAt: string; readonly ttlSeconds: number } {
    const secret = this.requireSecret();
    const ttl = Math.min(Math.max(params.ttlSeconds ?? UPLOAD_SESSION_TTL_SECONDS, 30), UPLOAD_SESSION_TTL_SECONDS);
    const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
    const exp = nowSec + ttl;
    const claims: UploadTokenClaims = {
      kind: 'upload',
      sessionId: params.sessionId,
      docId: params.docId,
      versionNumber: params.versionNumber,
      ownerUid: params.ownerUid,
      storageObjectPath: params.storageObjectPath,
      exp,
    };
    const uploadToken = this.signPayload(claims, secret);
    return {
      uploadToken,
      expiresAt: new Date(exp * 1000).toISOString(),
      ttlSeconds: ttl,
    };
  }

  verifyUploadToken(params: {
    readonly uploadToken: string;
    readonly expectedSessionId: string;
    readonly expectedDocId: string;
    readonly expectedVersionNumber: number;
    readonly expectedOwnerUid: string;
    readonly expectedStorageObjectPath: string;
    readonly nowMs?: number;
  }): UploadTokenClaims {
    const secret = this.requireSecret();
    const claims = this.verifySignedToken<UploadTokenClaims>(params.uploadToken, secret, 'upload session token');
    const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
    if (typeof claims.exp !== 'number' || claims.exp < nowSec) {
      throw new ComplianceError({ code: 'FORBIDDEN', message: 'Upload session token has expired.' }, 403);
    }
    if (
      claims.kind !== 'upload' ||
      claims.sessionId !== params.expectedSessionId ||
      claims.docId !== params.expectedDocId ||
      claims.versionNumber !== params.expectedVersionNumber ||
      claims.ownerUid !== params.expectedOwnerUid ||
      claims.storageObjectPath !== params.expectedStorageObjectPath
    ) {
      throw new ComplianceError(
        { code: 'FORBIDDEN', message: 'Upload session token does not match the authorised upload session.' },
        403,
      );
    }
    return claims;
  }
}

export const defaultDownloadTicketService = new DownloadTicketService();
