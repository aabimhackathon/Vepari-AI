import { NetworkError, resolveFirebaseProjectConfig, sanitizeErrorMessage } from '../security/networkSecurity.js';

export type FirestoreValue =
  | { readonly nullValue: null }
  | { readonly booleanValue: boolean }
  | { readonly integerValue: string }
  | { readonly doubleValue: number }
  | { readonly timestampValue: string }
  | { readonly stringValue: string }
  | { readonly arrayValue: { readonly values?: readonly FirestoreValue[] } }
  | { readonly mapValue: { readonly fields?: Record<string, FirestoreValue> } };

export interface FirestoreDocument {
  readonly name: string;
  readonly fields?: Record<string, FirestoreValue>;
  readonly createTime?: string;
  readonly updateTime?: string;
}

export interface FirestoreFieldFilter {
  readonly field: string;
  readonly op: 'EQUAL' | 'ARRAY_CONTAINS';
  readonly value: string | boolean | number;
}

export interface FirestoreCommitWrite {
  readonly path: string;
  readonly data?: Record<string, unknown>;
  readonly delete?: boolean;
  readonly serverTimestampFields?: readonly string[];
  readonly updateMaskFields?: readonly string[];
  readonly currentDocument?: { readonly exists?: boolean };
}

export function encodeFirestoreValue(value: unknown): FirestoreValue {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map((item) => encodeFirestoreValue(item)) } };
  }
  if (typeof value === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      fields[k] = encodeFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

export function decodeFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('stringValue' in val) return val.stringValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values ?? []).map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

export function encodeDocumentFields(data: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    fields[k] = encodeFirestoreValue(v);
  }
  return fields;
}

export function decodeDocument<T>(doc: FirestoreDocument): T & { readonly _id: string } {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    out[k] = decodeFirestoreValue(v);
  }
  const segments = doc.name.split('/');
  const id = segments[segments.length - 1] ?? '';
  return { ...(out as T), _id: id };
}

export class FirestoreRestClient {
  private readonly projectId: string;
  private readonly databaseId: string;
  private readonly baseOrigin: string;
  private readonly fetcher: typeof fetch;

  constructor(options?: {
    readonly projectId?: string;
    readonly databaseId?: string;
    readonly emulatorHost?: string;
    readonly fetcher?: typeof fetch;
  }) {
    const resolved = resolveFirebaseProjectConfig();
    this.projectId = (options?.projectId ?? resolved.projectId).trim();
    this.databaseId = (options?.databaseId ?? resolved.databaseId).trim();
    const emulatorHost = (options?.emulatorHost ?? process.env.FIRESTORE_EMULATOR_HOST ?? '').trim();
    if (emulatorHost) {
      this.baseOrigin = emulatorHost.startsWith('http')
        ? emulatorHost.replace(/\/+$/, '')
        : `http://${emulatorHost.replace(/\/+$/, '')}`;
    } else {
      this.baseOrigin = 'https://firestore.googleapis.com';
    }
    this.fetcher = options?.fetcher ?? fetch;
  }

  private assertConfigured(): void {
    if (!this.projectId || !this.databaseId) {
      throw new NetworkError(
        {
          code: 'INTERNAL_ERROR',
          message: 'Firestore REST persistence is not configured (missing projectId or databaseId).',
        },
        500,
      );
    }
  }

  private get databasePath(): string {
    return `projects/${encodeURIComponent(this.projectId)}/databases/${encodeURIComponent(this.databaseId)}`;
  }

  private documentResourceName(relativePath: string): string {
    const clean = relativePath.replace(/^\/+|\/+$/g, '');
    return `projects/${this.projectId}/databases/${this.databaseId}/documents/${clean}`;
  }

  private headers(idToken?: string): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (idToken) h.Authorization = `Bearer ${idToken}`;
    return h;
  }

  private async handleErrorResponse(res: Response, action: string): Promise<never> {
    let rawMessage = '';
    try {
      const json = (await res.json()) as { error?: { message?: string; status?: string } };
      rawMessage = json.error?.message ?? json.error?.status ?? '';
    } catch {
      rawMessage = res.statusText;
    }
    if (res.status === 401) {
      throw new NetworkError({ code: 'UNAUTHORIZED', message: 'Authentication rejected by Firestore.' }, 401);
    }
    if (res.status === 403) {
      throw new NetworkError(
        { code: 'FORBIDDEN', message: 'Access denied by Firestore security rules.' },
        403,
      );
    }
    if (res.status === 404) {
      throw new NetworkError({ code: 'NOT_FOUND', message: 'Requested record was not found.' }, 404);
    }
    if (res.status === 409 || res.status === 412) {
      throw new NetworkError(
        { code: 'CONFLICT', message: 'Record state conflict. Please refresh and retry.' },
        409,
      );
    }
    throw new NetworkError(
      {
        code: 'INTERNAL_ERROR',
        message: sanitizeErrorMessage(`Firestore ${action} failed (${res.status}): ${rawMessage}`),
      },
      502,
    );
  }

  async getDoc<T>(relativePath: string, idToken?: string): Promise<T | null> {
    this.assertConfigured();
    const clean = relativePath.replace(/^\/+|\/+$/g, '');
    const url = `${this.baseOrigin}/v1/${this.databasePath}/documents/${clean}`;
    const res = await this.fetcher(url, {
      method: 'GET',
      headers: this.headers(idToken),
      signal: AbortSignal.timeout(8_000),
    });
    if (res.status === 404) return null;
    if (!res.ok) await this.handleErrorResponse(res, 'read');
    const doc = (await res.json()) as FirestoreDocument;
    return decodeDocument<T>(doc);
  }

  async queryCollection<T>(
    parentRelativePath: string,
    collectionId: string,
    options?: {
      readonly filter?: FirestoreFieldFilter;
      readonly limit?: number;
      readonly idToken?: string;
    },
  ): Promise<T[]> {
    this.assertConfigured();
    const cleanParent = parentRelativePath.replace(/^\/+|\/+$/g, '');
    const url = cleanParent
      ? `${this.baseOrigin}/v1/${this.databasePath}/documents/${cleanParent}:runQuery`
      : `${this.baseOrigin}/v1/${this.databasePath}/documents:runQuery`;

    const structuredQuery: Record<string, unknown> = {
      from: [{ collectionId }],
      limit: Math.min(Math.max(options?.limit ?? 100, 1), 200),
    };
    if (options?.filter) {
      structuredQuery.where = {
        fieldFilter: {
          field: { fieldPath: options.filter.field },
          op: options.filter.op,
          value: encodeFirestoreValue(options.filter.value),
        },
      };
    }

    const res = await this.fetcher(url, {
      method: 'POST',
      headers: this.headers(options?.idToken),
      body: JSON.stringify({ structuredQuery }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) await this.handleErrorResponse(res, 'query');
    const rows = (await res.json()) as Array<{ document?: FirestoreDocument }>;
    const results: T[] = [];
    for (const row of rows) {
      if (row.document) results.push(decodeDocument<T>(row.document));
    }
    return results;
  }

  async commitWrites(writes: readonly FirestoreCommitWrite[], idToken: string): Promise<string> {
    this.assertConfigured();
    if (!idToken) {
      throw new NetworkError(
        { code: 'UNAUTHORIZED', message: 'Firebase ID token is required for durable writes.' },
        401,
      );
    }
    const url = `${this.baseOrigin}/v1/${this.databasePath}/documents:commit`;
    const payloadWrites = writes.map((w) => {
      const name = this.documentResourceName(w.path);
      if (w.delete) {
        return {
          delete: name,
          ...(w.currentDocument ? { currentDocument: w.currentDocument } : {}),
        };
      }
      const cleanData: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(w.data ?? {})) {
        if (v === undefined) continue;
        cleanData[k] = v;
      }
      const writeObj: Record<string, unknown> = {
        update: {
          name,
          fields: encodeDocumentFields(cleanData),
        },
      };
      if (w.updateMaskFields && w.updateMaskFields.length > 0) {
        writeObj.updateMask = { fieldPaths: [...w.updateMaskFields] };
      }
      if (w.serverTimestampFields && w.serverTimestampFields.length > 0) {
        writeObj.updateTransforms = w.serverTimestampFields.map((fieldPath) => ({
          fieldPath,
          setToServerValue: 'REQUEST_TIME',
        }));
      }
      if (w.currentDocument) {
        writeObj.currentDocument = w.currentDocument;
      }
      return writeObj;
    });

    const res = await this.fetcher(url, {
      method: 'POST',
      headers: this.headers(idToken),
      body: JSON.stringify({ writes: payloadWrites }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) await this.handleErrorResponse(res, 'commit');
    const json = (await res.json()) as { commitTime?: string };
    return json.commitTime ?? new Date().toISOString();
  }
}
