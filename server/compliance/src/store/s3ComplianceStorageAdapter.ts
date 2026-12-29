import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  DOWNLOAD_TICKET_TTL_SECONDS,
  MAX_BINARY_UPLOAD_BYTES,
  MAX_SERVERLESS_PROXY_BYTES,
  PREVIEWABLE_DOCUMENT_MIME_TYPES,
  UPLOAD_SESSION_TTL_SECONDS,
  type ComplianceStorageStatus,
} from '../contracts/types.js';
import { ComplianceError } from '../security/complianceSecurity.js';
import { assertSafeServerObjectPath } from '../security/fileSignature.js';
import type {
  ComplianceStorageAdapter,
  GetObjectResult,
  HeadObjectResult,
  PresignedGetUrlInput,
  PresignedPutUrlInput,
  PresignedUrlResult,
  PutObjectInput,
  PutObjectResult,
} from './complianceStorageAdapter.js';

export const DEFAULT_B2_S3_ENDPOINT = 'https://s3.eu-central-003.backblazeb2.com';
export const DEFAULT_B2_S3_REGION = 'eu-central-003';
export const DEFAULT_B2_S3_BUCKET = 'vepari-ai-compliance-vault-7f3c9a';

const HEALTH_PROBE_KEY = 'complianceVault/__vepari_health_probe__';
const ALLOWED_BUCKET_RE = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/;
const ALLOWED_REGION_RE = /^[a-z0-9-]{2,40}$/i;

export interface S3ClientLike {
  send(command: unknown): Promise<unknown>;
}

export type PresignerLike = (
  client: S3Client,
  command: PutObjectCommand | GetObjectCommand,
  options: { readonly expiresIn: number; readonly signableHeaders?: Set<string> },
) => Promise<string>;

export interface S3ComplianceStorageOptions {
  readonly endpoint?: string;
  readonly region?: string;
  readonly bucket?: string;
  readonly accessKeyId?: string;
  readonly secretAccessKey?: string;
  readonly enableLiveProbe?: boolean;
  readonly client?: S3ClientLike;
  readonly presigner?: PresignerLike;
}

function isValidHttpsEndpoint(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0 && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

function extractS3ErrorInfo(err: unknown): {
  readonly httpStatus?: number;
  readonly code?: string;
  readonly name?: string;
} {
  if (!err || typeof err !== 'object') return {};
  const rec = err as {
    readonly name?: string;
    readonly Code?: string;
    readonly code?: string;
    readonly $metadata?: { readonly httpStatusCode?: number };
  };
  return {
    httpStatus: rec.$metadata?.httpStatusCode,
    code: rec.Code ?? rec.code ?? rec.name,
    name: rec.name,
  };
}

async function bodyToBuffer(body: unknown): Promise<Buffer> {
  if (!body) return Buffer.alloc(0);
  if (Buffer.isBuffer(body)) return body;
  if (body instanceof Uint8Array) return Buffer.from(body);
  if (typeof body === 'string') return Buffer.from(body, 'utf8');

  const withTransform = body as {
    transformToByteArray?: () => Promise<Uint8Array>;
    [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array | Buffer | string>;
  };

  if (typeof withTransform.transformToByteArray === 'function') {
    const bytes = await withTransform.transformToByteArray();
    return Buffer.from(bytes);
  }

  if (typeof withTransform[Symbol.asyncIterator] === 'function') {
    const chunks: Buffer[] = [];
    for await (const chunk of body as AsyncIterable<Uint8Array | Buffer | string>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  throw new ComplianceError(
    { code: 'STORAGE_UNAVAILABLE', message: 'Unsupported binary stream returned by object storage.' },
    503,
  );
}

/**
 * Backblaze B2 / S3-compatible private object storage adapter.
 *
 * Security & Compatibility Properties:
 * - Strictly server-side AWS SigV4 credentials (never exposed in frontend bundles, logs, or API responses).
 * - Uses path-style addressing (`forcePathStyle: true`) against HTTPS-only B2 S3 endpoint
 *   (`https://s3.eu-central-003.backblazeb2.com`) so browser CSP `connect-src` stays locked to a single origin.
 * - Disables automatic SDK CRC32 checksum query injection on presigned PUTs (`WHEN_REQUIRED`)
 *   for reliable browser-to-B2 direct uploads up to 10 MiB.
 * - All object keys are validated to stay under `complianceVault/{ownerUid}/{docId}/v{N}/{fileName}`.
 * - Connectivity verification uses a prefix-scoped `HeadObject` probe under `complianceVault/`
 *   so dedicated B2 Application Keys restricted to `complianceVault/` (with `List All Bucket Names`
 *   disabled) validate accurately without requiring bucket-root list permissions.
 */
export class S3CompatibleComplianceStorageAdapter implements ComplianceStorageAdapter {
  readonly providerName = 'BACKBLAZE_B2_S3' as const;
  readonly authMode = 'SERVER_S3_PRESIGNED' as const;
  readonly endpoint: string;
  readonly region: string;
  readonly bucket: string;

  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly enableLiveProbe: boolean;
  private readonly injectedClient?: S3ClientLike;
  private readonly presigner: PresignerLike;
  private cachedClient: S3Client | null = null;

  constructor(options?: S3ComplianceStorageOptions) {
    this.endpoint = (
      options?.endpoint ??
      process.env.COMPLIANCE_S3_ENDPOINT ??
      DEFAULT_B2_S3_ENDPOINT
    )
      .trim()
      .replace(/\/+$/, '');
    this.region = (
      options?.region ??
      process.env.COMPLIANCE_S3_REGION ??
      DEFAULT_B2_S3_REGION
    ).trim();
    this.bucket = (
      options?.bucket ??
      process.env.COMPLIANCE_S3_BUCKET ??
      DEFAULT_B2_S3_BUCKET
    ).trim();

    this.accessKeyId = (
      options?.accessKeyId !== undefined
        ? options.accessKeyId
        : (process.env.COMPLIANCE_S3_ACCESS_KEY_ID ?? '')
    ).trim();
    this.secretAccessKey = (
      options?.secretAccessKey !== undefined
        ? options.secretAccessKey
        : (process.env.COMPLIANCE_S3_SECRET_ACCESS_KEY ?? '')
    ).trim();

    this.enableLiveProbe = options?.enableLiveProbe ?? true;
    this.injectedClient = options?.client;
    this.presigner = options?.presigner ?? ((client, command, opts) => getSignedUrl(client, command, opts));
  }

  hasValidEndpoint(): boolean {
    return isValidHttpsEndpoint(this.endpoint) && ALLOWED_REGION_RE.test(this.region);
  }

  hasValidBucket(): boolean {
    return ALLOWED_BUCKET_RE.test(this.bucket);
  }

  hasCredentials(): boolean {
    return this.accessKeyId.length >= 8 && this.secretAccessKey.length >= 16;
  }

  isConfigured(): boolean {
    return this.hasValidEndpoint() && this.hasValidBucket() && (Boolean(this.injectedClient) || this.hasCredentials());
  }

  private getClient(): S3ClientLike {
    this.assertConfigured();
    if (this.injectedClient) return this.injectedClient;
    if (!this.cachedClient) {
      this.cachedClient = new S3Client({
        region: this.region,
        endpoint: this.endpoint,
        forcePathStyle: true,
        credentials: {
          accessKeyId: this.accessKeyId,
          secretAccessKey: this.secretAccessKey,
        },
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
      });
    }
    return this.cachedClient;
  }

  private getRealS3ClientForPresign(): S3Client {
    this.assertConfigured();
    if (!this.cachedClient) {
      this.cachedClient = new S3Client({
        region: this.region,
        endpoint: this.endpoint,
        forcePathStyle: true,
        credentials: {
          accessKeyId: this.accessKeyId || 'mock-key-for-injected-presigner',
          secretAccessKey: this.secretAccessKey || 'mock-secret-for-injected-presigner',
        },
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
      });
    }
    return this.cachedClient;
  }

  private assertConfigured(): void {
    if (!this.hasValidEndpoint()) {
      throw new ComplianceError(
        {
          code: 'STORAGE_UNAVAILABLE',
          message: 'Compliance S3 storage endpoint or region is invalid or not configured (HTTPS required).',
        },
        503,
      );
    }
    if (!this.hasValidBucket()) {
      throw new ComplianceError(
        {
          code: 'STORAGE_UNAVAILABLE',
          message: 'Compliance S3 storage bucket is invalid or not configured.',
        },
        503,
      );
    }
    if (!this.injectedClient && !this.hasCredentials()) {
      throw new ComplianceError(
        {
          code: 'STORAGE_UNAVAILABLE',
          message:
            'Backblaze B2 storage credentials (COMPLIANCE_S3_ACCESS_KEY_ID / COMPLIANCE_S3_SECRET_ACCESS_KEY) are not configured in this environment.',
        },
        503,
      );
    }
  }

  private mapS3Error(err: unknown, operation: string): never {
    if (err instanceof ComplianceError) throw err;
    const { httpStatus, code } = extractS3ErrorInfo(err);
    const normalizedCode = (code ?? '').toLowerCase();

    if (
      httpStatus === 401 ||
      httpStatus === 403 ||
      normalizedCode.includes('invalidaccesskeyid') ||
      normalizedCode.includes('signaturedoesnotmatch') ||
      normalizedCode.includes('accessdenied') ||
      normalizedCode.includes('forbidden')
    ) {
      throw new ComplianceError(
        {
          code: 'STORAGE_UNAVAILABLE',
          message: `Object storage authentication or bucket permission check failed during ${operation}.`,
        },
        503,
      );
    }

    if (httpStatus === 429 || normalizedCode.includes('slowdown') || normalizedCode.includes('throttl')) {
      throw new ComplianceError(
        {
          code: 'RATE_LIMITED',
          message: 'Object storage rate or daily bandwidth limit reached. Please retry shortly.',
        },
        429,
      );
    }

    if (normalizedCode === 'nosuchbucket') {
      throw new ComplianceError(
        {
          code: 'STORAGE_UNAVAILABLE',
          message: 'Configured Backblaze B2 storage bucket was not found.',
        },
        503,
      );
    }

    if (httpStatus === 404 || normalizedCode === 'nosuchkey' || normalizedCode === 'notfound') {
      throw new ComplianceError(
        { code: 'NOT_FOUND', message: 'Stored document object was not found.' },
        404,
      );
    }

    throw new ComplianceError(
      {
        code: 'STORAGE_UNAVAILABLE',
        message: `Document storage provider failed during ${operation}${httpStatus ? ` (HTTP ${httpStatus})` : ''}.`,
      },
      503,
    );
  }

  buildDirectUploadUrl(objectPath: string): string {
    this.assertConfigured();
    assertSafeServerObjectPath(objectPath);
    return `${this.endpoint}/${encodeURIComponent(this.bucket)}/${objectPath
      .split('/')
      .map(encodeURIComponent)
      .join('/')}`;
  }

  buildDirectDownloadUrl(objectPath: string): string {
    return this.buildDirectUploadUrl(objectPath);
  }

  async createPresignedPutUrl(input: PresignedPutUrlInput): Promise<PresignedUrlResult> {
    this.assertConfigured();
    assertSafeServerObjectPath(input.objectPath);

    if (input.contentLengthBytes !== undefined && (input.contentLengthBytes < 1 || input.contentLengthBytes > MAX_BINARY_UPLOAD_BYTES)) {
      throw new ComplianceError(
        {
          code: 'PAYLOAD_TOO_LARGE',
          message: `Document size must be between 1 byte and ${MAX_BINARY_UPLOAD_BYTES} bytes.`,
        },
        413,
      );
    }

    const ttlSeconds = Math.min(
      Math.max(input.expiresInSeconds ?? UPLOAD_SESSION_TTL_SECONDS, 30),
      UPLOAD_SESSION_TTL_SECONDS,
    );
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: input.objectPath,
      ContentType: input.contentType,
    });

    try {
      const url = await this.presigner(this.getRealS3ClientForPresign(), command, {
        expiresIn: ttlSeconds,
        signableHeaders: new Set(['content-type']),
      });
      return {
        url,
        httpMethod: 'PUT',
        authHeaderScheme: 'PRESIGNED',
        requiredHeaders: {
          'Content-Type': input.contentType,
        },
        expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
        ttlSeconds,
      };
    } catch (err) {
      this.mapS3Error(err, 'presigned-upload');
    }
  }

  async createPresignedGetUrl(input: PresignedGetUrlInput): Promise<PresignedUrlResult> {
    this.assertConfigured();
    assertSafeServerObjectPath(input.objectPath);

    const ttlSeconds = Math.min(
      Math.max(input.expiresInSeconds ?? DOWNLOAD_TICKET_TTL_SECONDS, 15),
      DOWNLOAD_TICKET_TTL_SECONDS,
    );
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: input.objectPath,
      ...(input.responseContentDisposition
        ? { ResponseContentDisposition: input.responseContentDisposition }
        : {}),
      ...(input.responseContentType
        ? { ResponseContentType: input.responseContentType }
        : {}),
    });

    try {
      const url = await this.presigner(this.getRealS3ClientForPresign(), command, {
        expiresIn: ttlSeconds,
      });
      return {
        url,
        httpMethod: 'GET',
        authHeaderScheme: 'PRESIGNED',
        requiredHeaders: {},
        expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
        ttlSeconds,
      };
    } catch (err) {
      this.mapS3Error(err, 'presigned-download');
    }
  }

  async getStatus(): Promise<ComplianceStorageStatus> {
    const endpointConfigured = this.hasValidEndpoint();
    const bucketConfigured = this.hasValidBucket();
    const credentialsConfigured = Boolean(this.injectedClient) || this.hasCredentials();
    const fullyConfigured = endpointConfigured && bucketConfigured && credentialsConfigured;

    const baseFields = {
      provider: this.providerName,
      providerKey: 'b2' as const,
      bucket: this.bucket,
      bucketConfigured,
      endpoint: endpointConfigured ? this.endpoint : '',
      endpointConfigured,
      region: this.region,
      credentialsConfigured,
      authMode: this.authMode,
      maxUploadBytes: MAX_BINARY_UPLOAD_BYTES,
      maxProxyBytes: MAX_SERVERLESS_PROXY_BYTES,
      directTransferSupported: true,
      previewableMimeTypes: Array.from(PREVIEWABLE_DOCUMENT_MIME_TYPES),
    };

    if (!fullyConfigured) {
      return {
        ...baseFields,
        configured: false,
        liveProbeStatus: 'NOT_CONFIGURED',
        connectivityStatus: 'NOT_CONFIGURED',
        notes:
          'Backblaze B2 S3 storage is not fully configured in this runtime. Set COMPLIANCE_S3_ENDPOINT, COMPLIANCE_S3_REGION, COMPLIANCE_S3_BUCKET, COMPLIANCE_S3_ACCESS_KEY_ID, and COMPLIANCE_S3_SECRET_ACCESS_KEY as server-only environment variables.',
      };
    }

    if (!this.enableLiveProbe) {
      return {
        ...baseFields,
        configured: true,
        liveProbeStatus: 'UNCHECKED',
        connectivityStatus: 'UNCHECKED',
        notes:
          'Backblaze B2 S3 storage configuration is present; live connectivity probe is disabled in this mode.',
      };
    }

    try {
      const client = this.getClient();
      await client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: HEALTH_PROBE_KEY,
        }),
      );
      return {
        ...baseFields,
        configured: true,
        liveProbeStatus: 'ACCESSIBLE',
        connectivityStatus: 'CONNECTED',
        notes:
          'Backblaze B2 private bucket verified via authenticated prefix-scoped S3 HeadObject probe. Direct presigned transfers up to 10 MB are ready.',
      };
    } catch (err) {
      const { httpStatus, code } = extractS3ErrorInfo(err);
      const normalizedCode = (code ?? '').toLowerCase();

      // Prefix-scoped HeadObject returning 404 NotFound/NoSuchKey proves valid SigV4 auth,
      // existing private bucket, and authorized `complianceVault/` key prefix.
      if (httpStatus === 404 && normalizedCode !== 'nosuchbucket') {
        return {
          ...baseFields,
          configured: true,
          liveProbeStatus: 'ACCESSIBLE',
          connectivityStatus: 'CONNECTED',
          notes:
            'Backblaze B2 private bucket verified via authenticated prefix-scoped S3 HeadObject probe. Direct presigned transfers up to 10 MB are ready.',
        };
      }

      if (normalizedCode === 'nosuchbucket') {
        return {
          ...baseFields,
          configured: false,
          liveProbeStatus: 'BUCKET_NOT_PROVISIONED',
          connectivityStatus: 'BUCKET_NOT_FOUND',
          notes:
            'Backblaze B2 responded with NoSuchBucket. Verify COMPLIANCE_S3_BUCKET and COMPLIANCE_S3_ENDPOINT.',
        };
      }

      if (
        httpStatus === 401 ||
        httpStatus === 403 ||
        normalizedCode.includes('invalidaccesskeyid') ||
        normalizedCode.includes('signaturedoesnotmatch') ||
        normalizedCode.includes('accessdenied')
      ) {
        return {
          ...baseFields,
          configured: false,
          liveProbeStatus: 'AUTH_FAILED',
          connectivityStatus: 'AUTH_FAILED',
          notes:
            'Backblaze B2 rejected the configured S3 credentials or bucket/prefix permissions. Verify the restricted application key grants Read/Write on prefix complianceVault/ for the configured bucket.',
        };
      }

      return {
        ...baseFields,
        configured: false,
        liveProbeStatus: 'UNREACHABLE',
        connectivityStatus: 'UNREACHABLE',
        notes: 'Unable to reach Backblaze B2 S3 endpoint from this runtime.',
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

    try {
      const client = this.getClient();
      const response = (await client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: input.objectPath,
          Body: input.bytes,
          ContentType: input.contentType,
          ContentLength: input.bytes.length,
        }),
      )) as { readonly ETag?: string; readonly VersionId?: string };

      return {
        objectPath: input.objectPath,
        bucket: this.bucket,
        sizeBytes: input.bytes.length,
        contentType: input.contentType,
        ...(response?.VersionId ? { generation: response.VersionId } : response?.ETag ? { generation: response.ETag } : {}),
      };
    } catch (err) {
      this.mapS3Error(err, 'upload');
    }
  }

  async getObject(input: { readonly objectPath: string; readonly idToken?: string }): Promise<GetObjectResult> {
    this.assertConfigured();
    assertSafeServerObjectPath(input.objectPath);

    try {
      const client = this.getClient();
      const response = (await client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: input.objectPath,
        }),
      )) as {
        readonly Body?: unknown;
        readonly ContentType?: string;
      };
      const bytes = await bodyToBuffer(response?.Body);
      return {
        bytes,
        contentType: response?.ContentType ?? 'application/octet-stream',
        sizeBytes: bytes.length,
      };
    } catch (err) {
      this.mapS3Error(err, 'download');
    }
  }

  async headObject(input: { readonly objectPath: string; readonly idToken?: string }): Promise<HeadObjectResult> {
    this.assertConfigured();
    assertSafeServerObjectPath(input.objectPath);

    try {
      const client = this.getClient();
      const response = (await client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: input.objectPath,
        }),
      )) as {
        readonly ContentLength?: number;
        readonly ContentType?: string;
      };
      return {
        exists: true,
        ...(typeof response?.ContentLength === 'number' ? { sizeBytes: response.ContentLength } : {}),
        ...(response?.ContentType ? { contentType: response.ContentType } : {}),
      };
    } catch (err) {
      const { httpStatus, code } = extractS3ErrorInfo(err);
      const normalizedCode = (code ?? '').toLowerCase();
      if (httpStatus === 404 && normalizedCode !== 'nosuchbucket') {
        return { exists: false };
      }
      this.mapS3Error(err, 'head');
    }
  }

  async deleteObject(input: { readonly objectPath: string; readonly idToken?: string }): Promise<void> {
    this.assertConfigured();
    assertSafeServerObjectPath(input.objectPath);

    try {
      const client = this.getClient();
      await client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: input.objectPath,
        }),
      );
    } catch (err) {
      const { httpStatus, code } = extractS3ErrorInfo(err);
      const normalizedCode = (code ?? '').toLowerCase();
      if (httpStatus === 404 && normalizedCode !== 'nosuchbucket') {
        return;
      }
      this.mapS3Error(err, 'delete');
    }
  }
}
