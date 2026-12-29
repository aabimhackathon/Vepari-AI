import crypto from 'node:crypto';
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MAX_BINARY_UPLOAD_BYTES,
  PREVIEWABLE_DOCUMENT_MIME_TYPES,
} from '../contracts/types.js';
import { ComplianceError } from './complianceSecurity.js';

const MIME_TO_EXTENSIONS: Readonly<Record<string, readonly string[]>> = {
  'application/pdf': ['.pdf'],
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
  'text/csv': ['.csv'],
  'text/plain': ['.txt'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
};

const DANGEROUS_EXTENSIONS = new Set<string>([
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.ps1',
  '.js',
  '.mjs',
  '.cjs',
  '.php',
  '.html',
  '.htm',
  '.svg',
  '.jar',
  '.dll',
  '.vbs',
  '.msi',
]);

export interface ValidatedBinaryFile {
  readonly originalFileName: string;
  readonly safeFileName: string;
  readonly mimeType: string;
  readonly extension: string;
  readonly fileSizeBytes: number;
  readonly sha256: string;
  readonly bytes: Buffer;
}

function hasPdfSignature(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

function hasPngSignature(buf: Buffer): boolean {
  const magic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return buf.length >= 8 && buf.subarray(0, 8).equals(magic);
}

function hasJpegSignature(buf: Buffer): boolean {
  return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function hasWebpSignature(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

function hasZipSignature(buf: Buffer): boolean {
  return (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    buf[2] === 0x03 &&
    buf[3] === 0x04
  );
}

function isSafeUtf8Text(buf: Buffer): boolean {
  if (buf.length === 0) return false;
  if (buf.includes(0x00)) return false;
  const text = buf.toString('utf8');
  if (text.includes('\uFFFD')) return false;
  const lower = text.slice(0, 2048).toLowerCase();
  if (
    lower.includes('<script') ||
    lower.includes('<!doctype html') ||
    lower.includes('<html') ||
    lower.includes('<svg')
  ) {
    return false;
  }
  return true;
}

function matchesMagicBytes(mimeType: string, buf: Buffer): boolean {
  switch (mimeType) {
    case 'application/pdf':
      return hasPdfSignature(buf);
    case 'image/png':
      return hasPngSignature(buf);
    case 'image/jpeg':
      return hasJpegSignature(buf);
    case 'image/webp':
      return hasWebpSignature(buf);
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
      return hasZipSignature(buf);
    case 'text/csv':
    case 'text/plain':
      return isSafeUtf8Text(buf);
    default:
      return false;
  }
}

export function sanitizeUploadFileName(rawFileName: unknown): {
  readonly originalFileName: string;
  readonly safeFileName: string;
  readonly extension: string;
} {
  if (typeof rawFileName !== 'string') {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'fileName is required.', field: 'fileName' },
      400,
    );
  }
  const trimmed = rawFileName.trim();
  if (
    !trimmed ||
    trimmed.length > 180 ||
    trimmed.includes('..') ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('\0') ||
    /[\r\n]/.test(trimmed)
  ) {
    throw new ComplianceError(
      {
        code: 'VALIDATION_ERROR',
        message: 'fileName must be a safe base filename without path traversal or separators.',
        field: 'fileName',
      },
      400,
    );
  }

  const parts = trimmed.toLowerCase().split('.');
  if (parts.length < 2) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'fileName must include an allowed file extension.', field: 'fileName' },
      400,
    );
  }

  for (let i = 1; i < parts.length; i++) {
    const ext = `.${parts[i]}`;
    if (DANGEROUS_EXTENSIONS.has(ext)) {
      throw new ComplianceError(
        {
          code: 'VALIDATION_ERROR',
          message: `Executable or active-content extension (${ext}) is not allowed.`,
          field: 'fileName',
        },
        400,
      );
    }
  }

  const extension = `.${parts[parts.length - 1]}`;
  const stem = trimmed
    .slice(0, trimmed.length - extension.length)
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);

  if (!stem) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'fileName must contain alphanumeric characters.', field: 'fileName' },
      400,
    );
  }

  return {
    originalFileName: trimmed,
    safeFileName: `${stem}${extension}`,
    extension,
  };
}

export interface ValidatedDeclaredUpload {
  readonly originalFileName: string;
  readonly safeFileName: string;
  readonly mimeType: string;
  readonly extension: string;
  readonly fileSizeBytes: number;
}

export function validateDeclaredUploadMetadata(input: {
  readonly fileName: unknown;
  readonly mimeType: unknown;
  readonly fileSizeBytes: unknown;
  readonly maxBytes?: number;
}): ValidatedDeclaredUpload {
  const { originalFileName, safeFileName, extension } = sanitizeUploadFileName(input.fileName);

  const mimeType = typeof input.mimeType === 'string' ? input.mimeType.trim().toLowerCase() : '';
  if (!ALLOWED_DOCUMENT_MIME_TYPES.has(mimeType)) {
    throw new ComplianceError(
      {
        code: 'VALIDATION_ERROR',
        message: 'Unsupported document MIME type. Allowed: PDF, PNG, JPEG, WebP, CSV, TXT, DOCX, XLSX.',
        field: 'mimeType',
      },
      400,
    );
  }

  const expectedExts = MIME_TO_EXTENSIONS[mimeType] ?? [];
  if (!expectedExts.includes(extension)) {
    throw new ComplianceError(
      {
        code: 'VALIDATION_ERROR',
        message: `File extension ${extension} does not match declared MIME type ${mimeType}.`,
        field: 'fileName',
      },
      400,
    );
  }

  const maxLimit = input.maxBytes ?? MAX_BINARY_UPLOAD_BYTES;
  const size = typeof input.fileSizeBytes === 'number' ? input.fileSizeBytes : Number(input.fileSizeBytes);
  if (!Number.isInteger(size) || size < 1) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'fileSizeBytes must be a positive integer.', field: 'fileSizeBytes' },
      400,
    );
  }
  if (size > maxLimit) {
    throw new ComplianceError(
      {
        code: 'PAYLOAD_TOO_LARGE',
        message: `Document exceeds maximum upload size of ${Math.round(maxLimit / (1024 * 1024))} MB.`,
        field: 'fileSizeBytes',
      },
      413,
    );
  }

  return {
    originalFileName,
    safeFileName,
    mimeType,
    extension,
    fileSizeBytes: size,
  };
}

export function validateBinaryBytes(input: {
  readonly fileName: unknown;
  readonly mimeType: unknown;
  readonly bytes: Buffer;
  readonly maxBytes?: number;
}): ValidatedBinaryFile {
  const maxLimit = input.maxBytes ?? MAX_BINARY_UPLOAD_BYTES;
  const declared = validateDeclaredUploadMetadata({
    fileName: input.fileName,
    mimeType: input.mimeType,
    fileSizeBytes: input.bytes.length,
    maxBytes: maxLimit,
  });

  if (!matchesMagicBytes(declared.mimeType, input.bytes)) {
    throw new ComplianceError(
      {
        code: 'VALIDATION_ERROR',
        message: 'File signature (magic bytes) does not match declared MIME type.',
        field: 'contentBase64',
      },
      400,
    );
  }

  const sha256 = crypto.createHash('sha256').update(input.bytes).digest('hex');

  return {
    originalFileName: declared.originalFileName,
    safeFileName: declared.safeFileName,
    mimeType: declared.mimeType,
    extension: declared.extension,
    fileSizeBytes: input.bytes.length,
    sha256,
    bytes: input.bytes,
  };
}

export function validateBinaryUpload(input: {
  readonly fileName: unknown;
  readonly mimeType: unknown;
  readonly contentBase64: unknown;
  readonly maxBytes?: number;
}): ValidatedBinaryFile {
  const maxLimit = input.maxBytes ?? MAX_BINARY_UPLOAD_BYTES;
  const { safeFileName, extension } = sanitizeUploadFileName(input.fileName);

  const mimeType = typeof input.mimeType === 'string' ? input.mimeType.trim().toLowerCase() : '';
  if (!ALLOWED_DOCUMENT_MIME_TYPES.has(mimeType)) {
    throw new ComplianceError(
      {
        code: 'VALIDATION_ERROR',
        message: 'Unsupported document MIME type. Allowed: PDF, PNG, JPEG, WebP, CSV, TXT, DOCX, XLSX.',
        field: 'mimeType',
      },
      400,
    );
  }

  const expectedExts = MIME_TO_EXTENSIONS[mimeType] ?? [];
  if (!expectedExts.includes(extension)) {
    throw new ComplianceError(
      {
        code: 'VALIDATION_ERROR',
        message: `File extension ${extension} does not match declared MIME type ${mimeType}.`,
        field: 'fileName',
      },
      400,
    );
  }

  if (typeof input.contentBase64 !== 'string' || input.contentBase64.trim().length === 0) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'File binary content is required.', field: 'contentBase64' },
      400,
    );
  }

  const cleanedB64 = input.contentBase64.trim().replace(/^data:[^;]+;base64,/, '');
  // Fast pre-check before decoding to avoid unbounded memory allocation
  const maxB64Len = Math.ceil((maxLimit * 4) / 3) + 64;
  if (cleanedB64.length > maxB64Len) {
    throw new ComplianceError(
      {
        code: 'PAYLOAD_TOO_LARGE',
        message: `Document exceeds maximum inline proxy upload size of ${Math.round(maxLimit / (1024 * 1024))} MB. Use /api/compliance/documents/upload-sessions for direct upload up to 10 MB.`,
        field: 'contentBase64',
      },
      413,
    );
  }

  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(cleanedB64)) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'File content must be valid base64.', field: 'contentBase64' },
      400,
    );
  }

  const bytes = Buffer.from(cleanedB64, 'base64');
  if (bytes.length < 1) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'Uploaded file is empty.', field: 'contentBase64' },
      400,
    );
  }
  if (bytes.length > maxLimit) {
    throw new ComplianceError(
      {
        code: 'PAYLOAD_TOO_LARGE',
        message: `Document exceeds maximum inline proxy upload size of ${Math.round(maxLimit / (1024 * 1024))} MB. Use /api/compliance/documents/upload-sessions for direct upload up to 10 MB.`,
        field: 'contentBase64',
      },
      413,
    );
  }

  return validateBinaryBytes({
    fileName: safeFileName,
    mimeType,
    bytes,
    maxBytes: maxLimit,
  });
}

/**
 * Generates a strictly server-controlled storage object path.
 * Never accepts arbitrary client-supplied storage paths.
 */
export function buildServerControlledObjectPath(params: {
  readonly ownerUid: string;
  readonly docId: string;
  readonly versionNumber: number;
  readonly safeFileName: string;
}): string {
  const safeOwner = params.ownerUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeDoc = params.docId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeOwner || !safeDoc) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'Invalid storage owner or document identifier.' },
      400,
    );
  }
  if (!Number.isInteger(params.versionNumber) || params.versionNumber < 1 || params.versionNumber > 1000) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'Invalid document version number.' },
      400,
    );
  }
  if (
    !params.safeFileName ||
    params.safeFileName.includes('..') ||
    params.safeFileName.includes('/') ||
    params.safeFileName.includes('\\')
  ) {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'Unsafe filename rejected for storage path generation.' },
      400,
    );
  }
  return `complianceVault/${safeOwner}/${safeDoc}/v${params.versionNumber}/${params.safeFileName}`;
}

export function assertSafeServerObjectPath(objectPath: string): void {
  if (
    !objectPath.startsWith('complianceVault/') ||
    objectPath.includes('..') ||
    objectPath.includes('\\') ||
    objectPath.includes('//') ||
    objectPath.includes('\0')
  ) {
    throw new ComplianceError(
      { code: 'FORBIDDEN', message: 'Invalid or unauthorised storage object path.' },
      403,
    );
  }
}

export function isPreviewableMimeType(mimeType: string): boolean {
  return PREVIEWABLE_DOCUMENT_MIME_TYPES.has(mimeType.toLowerCase());
}

export function buildSafeContentDisposition(
  mode: 'attachment' | 'inline',
  fileName: string,
): string {
  const fallback = fileName
    .replace(/[/\\"\r\n\0]/g, '_')
    .replace(/[^\x20-\x7E]/g, '_')
    .slice(0, 140) || 'document';
  const encoded = encodeURIComponent(fileName.replace(/[/\\\r\n\0]/g, '_'));
  return `${mode}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
