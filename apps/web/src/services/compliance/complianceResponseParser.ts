/**
 * Pure, dependency-free HTTP response parser and path normalizer for the
 * Phase 11 Compliance API client. Kept separate from Firebase SDK imports so
 * both the browser client and Node regression tests execute the exact same logic.
 */

export type ComplianceApiErrorKind =
  | 'AUTH'
  | 'NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'HTML_RESPONSE'
  | 'INVALID_JSON'
  | 'EMPTY_RESPONSE'
  | 'APPLICATION_ERROR'
  | 'HTTP_ERROR'
  | 'NETWORK';

export class ComplianceApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly endpoint: string;
  readonly kind: ComplianceApiErrorKind;

  constructor(params: {
    readonly message: string;
    readonly status: number;
    readonly code: string;
    readonly endpoint: string;
    readonly kind: ComplianceApiErrorKind;
  }) {
    super(params.message);
    this.name = 'ComplianceApiError';
    this.status = params.status;
    this.code = params.code;
    this.endpoint = params.endpoint;
    this.kind = params.kind;
  }
}

export function normalizeComplianceClientPath(rawPath: string): string {
  const trimmed = rawPath.trim();
  const qIndex = trimmed.indexOf('?');
  const pathPart = qIndex >= 0 ? trimmed.slice(0, qIndex) : trimmed;
  const queryPart = qIndex >= 0 ? trimmed.slice(qIndex) : '';
  const cleanedPath = pathPart
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/{2,}/g, '/');
  return `${cleanedPath}${queryPart}`;
}

export function requireCompliancePathId(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new ComplianceApiError({
      message: `Missing required ${label} for compliance request.`,
      status: 400,
      code: 'VALIDATION_ERROR',
      endpoint: '/api/compliance',
      kind: 'APPLICATION_ERROR',
    });
  }
  return encodeURIComponent(trimmed);
}

export function looksLikeHtmlResponse(contentType: string, bodyText: string): boolean {
  if (/text\/html|application\/xhtml\+xml/i.test(contentType)) {
    return true;
  }
  const head = bodyText.trimStart().slice(0, 80).toLowerCase();
  return head.startsWith('<!doctype html') || head.startsWith('<html');
}

export function isJsonContentType(contentType: string): boolean {
  return /\bapplication\/(?:[a-z0-9.+-]+\+)?json\b/i.test(contentType);
}

export async function parseComplianceApiResponse<T>(
  res: Pick<Response, 'ok' | 'status' | 'headers' | 'text'>,
  endpoint: string,
): Promise<T> {
  const contentType = res.headers.get('content-type') ?? '';
  const rawText = await res.text();
  const trimmed = rawText.trim();

  // 1. Detect HTML fallback responses (e.g., SPA index.html served with 200 or HTML 404)
  if (looksLikeHtmlResponse(contentType, trimmed)) {
    const htmlMessage =
      res.status === 404
        ? `Compliance API endpoint not found (${endpoint}) — server returned an HTML page instead of JSON.`
        : `Compliance API endpoint (${endpoint}) returned an HTML page instead of JSON (HTTP ${res.status}). Verify that the /api/compliance serverless backend is running and reachable.`;
    throw new ComplianceApiError({
      message: htmlMessage,
      status: res.status,
      code: 'UNEXPECTED_HTML_RESPONSE',
      endpoint,
      kind: 'HTML_RESPONSE',
    });
  }

  // 2. Handle empty response bodies explicitly
  if (trimmed.length === 0) {
    if (res.status === 401 || res.status === 403) {
      throw new ComplianceApiError({
        message:
          res.status === 401
            ? 'Authentication required. Please sign in with a verified account to access Compliance Intelligence.'
            : 'Access denied for this compliance resource. Verify your email and workspace permissions.',
        status: res.status,
        code: res.status === 401 ? 'UNAUTHENTICATED' : 'FORBIDDEN',
        endpoint,
        kind: 'AUTH',
      });
    }
    if (res.status === 404) {
      throw new ComplianceApiError({
        message: `Compliance API endpoint not found (${endpoint}, HTTP 404).`,
        status: 404,
        code: 'NOT_FOUND',
        endpoint,
        kind: 'NOT_FOUND',
      });
    }
    if (res.status === 405) {
      throw new ComplianceApiError({
        message: `HTTP method not allowed for compliance endpoint (${endpoint}, HTTP 405).`,
        status: 405,
        code: 'METHOD_NOT_ALLOWED',
        endpoint,
        kind: 'METHOD_NOT_ALLOWED',
      });
    }
    throw new ComplianceApiError({
      message: `Compliance API endpoint (${endpoint}) returned an empty response (HTTP ${res.status}).`,
      status: res.status,
      code: 'EMPTY_RESPONSE',
      endpoint,
      kind: 'EMPTY_RESPONSE',
    });
  }

  // 3. Parse JSON safely
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    if (res.status === 404) {
      throw new ComplianceApiError({
        message: `Compliance API endpoint not found (${endpoint}, HTTP 404).`,
        status: 404,
        code: 'NOT_FOUND',
        endpoint,
        kind: 'NOT_FOUND',
      });
    }
    if (res.status === 401 || res.status === 403) {
      throw new ComplianceApiError({
        message:
          res.status === 401
            ? 'Authentication failed while contacting the Compliance API (HTTP 401).'
            : 'Access forbidden by the Compliance API (HTTP 403).',
        status: res.status,
        code: res.status === 401 ? 'UNAUTHENTICATED' : 'FORBIDDEN',
        endpoint,
        kind: 'AUTH',
      });
    }
    throw new ComplianceApiError({
      message: `Compliance API endpoint (${endpoint}) returned non-JSON content (${contentType || 'unknown content-type'}, HTTP ${res.status}).`,
      status: res.status,
      code: 'INVALID_JSON_RESPONSE',
      endpoint,
      kind: 'INVALID_JSON',
    });
  }

  const envelope =
    parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as {
          readonly data?: T;
          readonly error?: { readonly code?: string; readonly message?: string };
        })
      : null;

  const serverErrorCode = envelope?.error?.code;
  const serverErrorMessage =
    typeof envelope?.error?.message === 'string' && envelope.error.message.trim().length > 0
      ? envelope.error.message.trim()
      : undefined;

  // 4. Handle non-2xx HTTP responses cleanly by category
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new ComplianceApiError({
        message:
          serverErrorMessage ??
          (res.status === 401
            ? 'Authentication required. Please sign in with a verified account.'
            : 'Access denied for this compliance operation.'),
        status: res.status,
        code: serverErrorCode ?? (res.status === 401 ? 'UNAUTHENTICATED' : 'FORBIDDEN'),
        endpoint,
        kind: 'AUTH',
      });
    }
    if (res.status === 404) {
      throw new ComplianceApiError({
        message: serverErrorMessage ?? `Compliance resource or endpoint not found (${endpoint}, HTTP 404).`,
        status: 404,
        code: serverErrorCode ?? 'NOT_FOUND',
        endpoint,
        kind: 'NOT_FOUND',
      });
    }
    if (res.status === 405) {
      throw new ComplianceApiError({
        message: serverErrorMessage ?? `HTTP method not allowed on ${endpoint} (HTTP 405).`,
        status: 405,
        code: serverErrorCode ?? 'METHOD_NOT_ALLOWED',
        endpoint,
        kind: 'METHOD_NOT_ALLOWED',
      });
    }
    throw new ComplianceApiError({
      message: serverErrorMessage ?? `Compliance API error on ${endpoint} (HTTP ${res.status}).`,
      status: res.status,
      code: serverErrorCode ?? 'HTTP_ERROR',
      endpoint,
      kind: 'HTTP_ERROR',
    });
  }

  // 5. Reject unexpected Content-Type on 2xx responses (if server sent a non-JSON type header)
  if (contentType && !isJsonContentType(contentType)) {
    throw new ComplianceApiError({
      message: `Compliance API endpoint (${endpoint}) responded with unexpected Content-Type "${contentType}" instead of application/json (HTTP ${res.status}).`,
      status: res.status,
      code: 'UNEXPECTED_CONTENT_TYPE',
      endpoint,
      kind: 'INVALID_JSON',
    });
  }

  // 6. Distinguish application-level error inside HTTP 200
  if (envelope?.error) {
    throw new ComplianceApiError({
      message: serverErrorMessage ?? `Compliance API returned an application error on ${endpoint} (HTTP ${res.status}).`,
      status: res.status,
      code: serverErrorCode ?? 'APPLICATION_ERROR',
      endpoint,
      kind: 'APPLICATION_ERROR',
    });
  }

  // 7. Validate documented `{ data: T }` response envelope
  if (!envelope || !('data' in envelope) || envelope.data === undefined) {
    throw new ComplianceApiError({
      message: `Compliance API endpoint (${endpoint}) returned an unexpected JSON structure missing the "data" payload (HTTP ${res.status}).`,
      status: res.status,
      code: 'INVALID_ENVELOPE',
      endpoint,
      kind: 'INVALID_JSON',
    });
  }

  return envelope.data;
}
