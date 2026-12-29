import crypto from 'node:crypto';
import type {
  DiscoveryQueryInput,
  FinancialFeasibilityInput,
  LocationComparisonCandidateInput,
} from '../contracts/types.js';
import {
  EndpointRateLimiter,
  IdeaLabError,
  sanitizeErrorMessage,
  sharedIdeaLabRateLimiter,
  verifyFirebaseIdToken,
} from '../security/ideaLabSecurity.js';
import { IdeaLabService, sharedIdeaLabService } from '../services/ideaLabService.js';
import type { CreateIdeaInput } from '../store/ideaLabRepository.js';

export interface IdeaLabHttpRequest {
  readonly method: string;
  readonly pathname: string;
  readonly searchParams: URLSearchParams;
  readonly headers: Record<string, string | undefined>;
  readonly body?: unknown;
  readonly clientIp?: string;
}

export interface IdeaLabHttpResponse {
  readonly status: number;
  readonly headers: Record<string, string>;
  readonly body: {
    readonly ok: boolean;
    readonly data: unknown;
    readonly error: { readonly code: string; readonly message: string; readonly retryAfterSeconds?: number } | null;
    readonly meta: {
      readonly retrievedAt: string;
      readonly requestId: string;
    };
  };
}

function buildResponse(
  status: number,
  data: unknown,
  error: { readonly code: string; readonly message: string; readonly retryAfterSeconds?: number } | null,
  requestId: string,
  extraHeaders?: Record<string, string>,
): IdeaLabHttpResponse {
  return {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(extraHeaders ?? {}),
    },
    body: {
      ok: error === null,
      data,
      error,
      meta: {
        retrievedAt: new Date().toISOString(),
        requestId,
      },
    },
  };
}

function asRecordBody(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {};
  }
  return body as Record<string, unknown>;
}

export async function handleIdeaLabRequest(
  req: IdeaLabHttpRequest,
  deps?: {
    readonly service?: IdeaLabService;
    readonly rateLimiter?: EndpointRateLimiter;
    readonly verifyToken?: typeof verifyFirebaseIdToken;
  },
): Promise<IdeaLabHttpResponse> {
  const service = deps?.service ?? sharedIdeaLabService;
  const rateLimiter = deps?.rateLimiter ?? sharedIdeaLabRateLimiter;
  const verifyToken = deps?.verifyToken ?? verifyFirebaseIdToken;
  const requestId = crypto.randomUUID();
  const route = req.pathname.replace(/^\/api\/idea-lab\/?/, '').replace(/\/+$/, '');
  const clientId = req.clientIp ?? req.headers['x-forwarded-for']?.split(',')[0]?.trim() ?? 'unknown';

  const rateResult = rateLimiter.check(clientId, `idealab:${req.method}:${route || 'catalog'}`, 80, 60_000);
  if (!rateResult.allowed) {
    return buildResponse(
      429,
      null,
      {
        code: 'RATE_LIMITED',
        message: 'Too many Idea Lab requests. Wait before retrying.',
        retryAfterSeconds: rateResult.retryAfterSeconds,
      },
      requestId,
      { 'Retry-After': String(rateResult.retryAfterSeconds) },
    );
  }

  try {
    // Public catalog reference metadata ONLY (zero private or tenant data)
    if (req.method === 'GET' && (route === '' || route === 'catalog')) {
      return buildResponse(200, service.getPublicCatalog(), null, requestId);
    }

    // All Idea Discovery, Ideas, Research, Financial, Comparison, Decision & Report routes require verified auth
    const authResult = await verifyToken(req.headers.authorization);
    if (!authResult.caller || authResult.error) {
      return buildResponse(
        401,
        null,
        {
          code: 'UNAUTHORIZED',
          message:
            authResult.error?.message ??
            'Verified Firebase authentication is required to access Idea Lab research workspaces.',
        },
        requestId,
      );
    }

    const caller = authResult.caller;
    const bodyObj = asRecordBody(req.body);

    if (req.method === 'POST' && route === 'discover') {
      const result = await service.discoverIdeas(bodyObj as unknown as DiscoveryQueryInput, {
        includeLiveIntelligenceSignals: bodyObj.includeLiveIntelligenceSignals === true,
      });
      return buildResponse(200, result, null, requestId);
    }

    if (route === 'ideas') {
      if (req.method === 'GET') {
        const businessId = req.searchParams.get('businessId') ?? undefined;
        const includeArchived = req.searchParams.get('includeArchived') === 'true';
        const ideas = service.listIdeas(caller.uid, { businessId, includeArchived });
        return buildResponse(200, { ideas }, null, requestId);
      }
      if (req.method === 'POST') {
        const idea = service.createIdea(caller.uid, bodyObj as unknown as CreateIdeaInput);
        return buildResponse(201, { idea }, null, requestId);
      }
    }

    if (req.method === 'GET' && route === 'workspace') {
      const ideaId = req.searchParams.get('ideaId') ?? '';
      const workspace = service.getIdeaWorkspace(ideaId, caller.uid);
      return buildResponse(200, workspace, null, requestId);
    }

    if (req.method === 'PUT' && route === 'ideas/update') {
      const ideaId = String(bodyObj.ideaId ?? req.searchParams.get('ideaId') ?? '');
      const idea = service.repository.updateIdea(ideaId, caller.uid, bodyObj as Partial<CreateIdeaInput>);
      return buildResponse(200, { idea }, null, requestId);
    }

    if (req.method === 'POST' && route === 'ideas/duplicate') {
      const ideaId = String(bodyObj.ideaId ?? req.searchParams.get('ideaId') ?? '');
      const idea = service.repository.duplicateIdea(ideaId, caller.uid);
      return buildResponse(201, { idea }, null, requestId);
    }

    if (req.method === 'POST' && route === 'ideas/archive') {
      const ideaId = String(bodyObj.ideaId ?? req.searchParams.get('ideaId') ?? '');
      const idea = service.repository.archiveIdea(ideaId, caller.uid);
      return buildResponse(200, { idea }, null, requestId);
    }

    if (req.method === 'POST' && route === 'ideas/convert-research') {
      const ideaId = String(bodyObj.ideaId ?? req.searchParams.get('ideaId') ?? '');
      const result = service.repository.convertToResearchProject(ideaId, caller.uid);
      return buildResponse(200, result, null, requestId);
    }

    if (req.method === 'POST' && route === 'citations') {
      const ideaId = String(bodyObj.ideaId ?? '');
      const idea = service.repository.addCitation(ideaId, caller.uid, {
        claim: String(bodyObj.claim ?? ''),
        category: bodyObj.category as CreateIdeaInput['discoveryMethod'] & never,
        sourceTitle: String(bodyObj.sourceTitle ?? ''),
        sourceUrl: typeof bodyObj.sourceUrl === 'string' ? bodyObj.sourceUrl : null,
        publisher: typeof bodyObj.publisher === 'string' ? bodyObj.publisher : null,
        observedOrPublishedDate:
          typeof bodyObj.observedOrPublishedDate === 'string' ? bodyObj.observedOrPublishedDate : null,
        verificationNote: typeof bodyObj.verificationNote === 'string' ? bodyObj.verificationNote : undefined,
      });
      return buildResponse(201, { idea }, null, requestId);
    }

    if (req.method === 'POST' && route === 'attachments') {
      const ideaId = String(bodyObj.ideaId ?? '');
      const result = service.repository.addAttachmentMetadata(ideaId, caller.uid, {
        fileName: bodyObj.fileName,
        mimeType: bodyObj.mimeType,
        sizeBytes: bodyObj.sizeBytes,
        externalUrl: bodyObj.externalUrl,
        description: bodyObj.description,
      });
      return buildResponse(201, result, null, requestId);
    }

    if (req.method === 'PUT' && route === 'market-research') {
      const marketResearch = await service.saveMarketResearch({
        ideaId: String(bodyObj.ideaId ?? ''),
        callerUid: caller.uid,
        overviewSummary: String(bodyObj.overviewSummary ?? ''),
        demandDrivers: Array.isArray(bodyObj.demandDrivers) ? (bodyObj.demandDrivers as string[]) : [],
        demandConstraints: Array.isArray(bodyObj.demandConstraints) ? (bodyObj.demandConstraints as string[]) : [],
        demandEvidenceCategory: (bodyObj.demandEvidenceCategory as MarketResearchParams['demandEvidenceCategory']) ?? 'explicit_assumption',
        tamSamSomInput: (bodyObj.tamSamSomInput as TamSamSomParam | null) ?? null,
        fetchTrends: bodyObj.fetchTrends === true,
      });
      return buildResponse(200, { marketResearch }, null, requestId);
    }

    if (req.method === 'POST' && route === 'customer-validation') {
      const validations = service.addCustomerValidation({
        ideaId: String(bodyObj.ideaId ?? ''),
        callerUid: caller.uid,
        entryType: bodyObj.entryType as never,
        evidenceClassification: bodyObj.evidenceClassification as never,
        segmentLabel: String(bodyObj.segmentLabel ?? ''),
        participantCount: Number(bodyObj.participantCount ?? 1),
        painPoint: String(bodyObj.painPoint ?? ''),
        severity: (bodyObj.severity as never) ?? 'medium',
        frequency: (bodyObj.frequency as never) ?? 'frequent',
        currentSpendingNote: typeof bodyObj.currentSpendingNote === 'string' ? bodyObj.currentSpendingNote : undefined,
        willingnessToPayEvidence:
          typeof bodyObj.willingnessToPayEvidence === 'string' ? bodyObj.willingnessToPayEvidence : undefined,
        observedBehaviourNote:
          typeof bodyObj.observedBehaviourNote === 'string' ? bodyObj.observedBehaviourNote : undefined,
      });
      return buildResponse(201, { customerValidations: validations }, null, requestId);
    }

    if (req.method === 'POST' && route === 'competitors') {
      const competitors = service.addCompetitor({
        ideaId: String(bodyObj.ideaId ?? ''),
        callerUid: caller.uid,
        name: String(bodyObj.name ?? ''),
        competitorKind: (bodyObj.competitorKind as never) ?? 'direct',
        scope: (bodyObj.scope as never) ?? 'local',
        countryCode: typeof bodyObj.countryCode === 'string' ? bodyObj.countryCode : undefined,
        locationNote: typeof bodyObj.locationNote === 'string' ? bodyObj.locationNote : undefined,
        publicWebsiteUrl: typeof bodyObj.publicWebsiteUrl === 'string' ? bodyObj.publicWebsiteUrl : null,
        researchDate: typeof bodyObj.researchDate === 'string' ? bodyObj.researchDate : undefined,
        verifiedFacts: Array.isArray(bodyObj.verifiedFacts) ? (bodyObj.verifiedFacts as string[]) : [],
        researcherObservations: Array.isArray(bodyObj.researcherObservations)
          ? (bodyObj.researcherObservations as string[])
          : [],
        pricingObservation: typeof bodyObj.pricingObservation === 'string' ? bodyObj.pricingObservation : undefined,
      });
      return buildResponse(201, { competitors }, null, requestId);
    }

    if (req.method === 'PUT' && route === 'business-model') {
      const businessModel = service.saveBusinessModel({
        ideaId: String(bodyObj.ideaId ?? ''),
        callerUid: caller.uid,
        primaryModel: bodyObj.primaryModel as never,
        supportedModels: Array.isArray(bodyObj.supportedModels) ? (bodyObj.supportedModels as never) : [],
        valueProposition: String(bodyObj.valueProposition ?? ''),
        customerSegments: Array.isArray(bodyObj.customerSegments) ? (bodyObj.customerSegments as string[]) : [],
        distributionChannels: Array.isArray(bodyObj.distributionChannels) ? (bodyObj.distributionChannels as string[]) : [],
        customerRelationships: Array.isArray(bodyObj.customerRelationships) ? (bodyObj.customerRelationships as string[]) : [],
        revenueStreams: Array.isArray(bodyObj.revenueStreams) ? (bodyObj.revenueStreams as never) : [],
        keyCostDrivers: Array.isArray(bodyObj.keyCostDrivers) ? (bodyObj.keyCostDrivers as string[]) : [],
        evidenceCategory: (bodyObj.evidenceCategory as never) ?? 'explicit_assumption',
      });
      return buildResponse(200, { businessModel }, null, requestId);
    }

    if (req.method === 'POST' && route === 'financials') {
      const financialFeasibility = service.evaluateFinancialFeasibility(
        caller.uid,
        bodyObj as unknown as FinancialFeasibilityInput,
      );
      return buildResponse(200, { financialFeasibility }, null, requestId);
    }

    if (req.method === 'POST' && route === 'locations') {
      const locations = service.addLocationComparison(
        String(bodyObj.ideaId ?? ''),
        caller.uid,
        bodyObj as unknown as LocationComparisonCandidateInput,
      );
      return buildResponse(201, { locations }, null, requestId);
    }

    if (req.method === 'POST' && route === 'compare') {
      const ideaIds = Array.isArray(bodyObj.ideaIds) ? (bodyObj.ideaIds as string[]) : [];
      const comparison = service.compareIdeas(caller.uid, ideaIds);
      return buildResponse(200, comparison, null, requestId);
    }

    if (route === 'decisions') {
      if (req.method === 'GET') {
        const ideaId = req.searchParams.get('ideaId');
        const decisions = ideaId
          ? service.repository.listDecisions(ideaId, caller.uid)
          : service.repository.listAllDecisionsForOwner(caller.uid);
        return buildResponse(200, { decisions }, null, requestId);
      }
      if (req.method === 'POST') {
        const decisions = service.recordDecision({
          ideaId: String(bodyObj.ideaId ?? ''),
          callerUid: caller.uid,
          outcome: bodyObj.outcome as never,
          rationale: String(bodyObj.rationale ?? ''),
          keyEvidenceReviewed: Array.isArray(bodyObj.keyEvidenceReviewed)
            ? (bodyObj.keyEvidenceReviewed as string[])
            : [],
          keyAssumptionsRemaining: Array.isArray(bodyObj.keyAssumptionsRemaining)
            ? (bodyObj.keyAssumptionsRemaining as string[])
            : [],
        });
        return buildResponse(201, { decisions }, null, requestId);
      }
    }

    if (req.method === 'GET' && route === 'report') {
      const ideaId = req.searchParams.get('ideaId') ?? '';
      const report = service.generateReport(ideaId, caller.uid);
      return buildResponse(200, { report }, null, requestId);
    }

    return buildResponse(
      404,
      null,
      { code: 'NOT_FOUND', message: 'Idea Lab endpoint route not found.' },
      requestId,
    );
  } catch (err) {
    if (err instanceof IdeaLabError) {
      return buildResponse(err.httpStatus, null, err.payload, requestId);
    }
    return buildResponse(
      500,
      null,
      {
        code: 'INTERNAL_ERROR',
        message: sanitizeErrorMessage(err),
      },
      requestId,
    );
  }
}

type MarketResearchParams = Parameters<IdeaLabService['saveMarketResearch']>[0];
type TamSamSomParam = NonNullable<MarketResearchParams['tamSamSomInput']>;
