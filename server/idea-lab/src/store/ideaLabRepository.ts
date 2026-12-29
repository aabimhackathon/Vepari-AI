import crypto from 'node:crypto';
import type {
  AttachmentMetadataRecord,
  BusinessIdeaRecord,
  BusinessModelEvaluation,
  CompetitorRecord,
  CustomerValidationRecord,
  DecisionOutcome,
  DiscoveryMethod,
  EvidenceCategory,
  EvidenceCitationRecord,
  FinancialFeasibilityResult,
  IdeaDecisionRecord,
  LocationComparisonRecord,
  MarketResearchRecord,
  ResearchProjectRecord,
} from '../contracts/types.js';
import {
  IdeaLabError,
  assertValidIdentifier,
  resolveCountryAndCurrency,
  sanitizePlainText,
  sanitizeStringList,
  validateAttachmentMetadataInput,
  validateOptionalPublicHttpsUrl,
} from '../security/ideaLabSecurity.js';

export interface CreateIdeaInput {
  readonly businessId?: string | null;
  readonly discoveryMethod: DiscoveryMethod;
  readonly name: string;
  readonly description: string;
  readonly problem: string;
  readonly solution: string;
  readonly targetCustomers: string;
  readonly customerSegment: string;
  readonly industryTaxonomyId?: string | null;
  readonly industryTaxonomyCode?: string | null;
  readonly industryTaxonomyName?: string | null;
  readonly activityNodeIds?: readonly string[];
  readonly productServiceIds?: readonly string[];
  readonly countryCode?: string;
  readonly subdivisionCode?: string | null;
  readonly locationLabel?: string;
  readonly currencyCode?: string;
  readonly revenueModel: BusinessIdeaRecord['revenueModel'];
  readonly requiredResources?: readonly string[];
  readonly indicativeStartupRequirements?: readonly string[];
  readonly competitorNames?: readonly string[];
  readonly potentialMarketNotes?: string;
  readonly differentiation?: string;
  readonly initialRisks?: readonly string[];
  readonly supportingResearchNotes?: readonly string[];
  readonly assumptions?: readonly string[];
  readonly unresolvedQuestions?: readonly string[];
}

export class InMemoryIdeaLabRepository {
  private readonly ideas = new Map<string, BusinessIdeaRecord>();
  private readonly researchProjects = new Map<string, ResearchProjectRecord>();
  private readonly marketResearch = new Map<string, MarketResearchRecord>();
  private readonly customerValidations = new Map<string, CustomerValidationRecord[]>();
  private readonly competitors = new Map<string, CompetitorRecord[]>();
  private readonly businessModels = new Map<string, BusinessModelEvaluation>();
  private readonly financials = new Map<string, FinancialFeasibilityResult>();
  private readonly locations = new Map<string, LocationComparisonRecord[]>();
  private readonly decisions = new Map<string, IdeaDecisionRecord[]>();

  private requireOwnedIdea(ideaId: string, callerUid: string): BusinessIdeaRecord {
    const cleanId = assertValidIdentifier(ideaId, 'ideaId');
    const idea = this.ideas.get(cleanId);
    if (!idea) {
      throw new IdeaLabError({ code: 'NOT_FOUND', message: `Idea "${cleanId}" not found.` }, 404);
    }
    if (idea.ownerUid !== callerUid) {
      throw new IdeaLabError(
        { code: 'FORBIDDEN', message: 'Tenant ownership mismatch: you do not have access to this idea.' },
        403,
      );
    }
    return idea;
  }

  listIdeasForOwner(ownerUid: string, options?: { readonly businessId?: string | null; readonly includeArchived?: boolean }): readonly BusinessIdeaRecord[] {
    const out: BusinessIdeaRecord[] = [];
    for (const idea of this.ideas.values()) {
      if (idea.ownerUid !== ownerUid) continue;
      if (!options?.includeArchived && idea.status === 'archived') continue;
      if (options?.businessId && idea.businessId !== options.businessId) continue;
      out.push(idea);
    }
    return out.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }

  getIdea(ideaId: string, callerUid: string): BusinessIdeaRecord {
    return this.requireOwnedIdea(ideaId, callerUid);
  }

  createIdea(ownerUid: string, input: CreateIdeaInput): BusinessIdeaRecord {
    const name = sanitizePlainText(input.name, 140);
    const description = sanitizePlainText(input.description, 1000);
    const problem = sanitizePlainText(input.problem, 600);
    const solution = sanitizePlainText(input.solution, 600);
    const targetCustomers = sanitizePlainText(input.targetCustomers, 320);
    if (name.length < 3 || problem.length < 5 || solution.length < 5) {
      throw new IdeaLabError(
        { code: 'INVALID_PARAMETER', message: 'Idea name (>=3), problem (>=5), and solution (>=5) are required.' },
        400,
      );
    }

    const geo = resolveCountryAndCurrency(
      input.countryCode ?? 'IN',
      input.currencyCode,
      input.subdivisionCode,
    );

    const now = new Date().toISOString();
    const id = `idea_${crypto.randomUUID().slice(0, 12)}`;
    const businessId = input.businessId ? assertValidIdentifier(input.businessId, 'businessId') : null;

    const record: BusinessIdeaRecord = {
      id,
      ownerUid,
      businessId,
      discoveryMethod: input.discoveryMethod,
      name,
      description: description || `${problem} -> ${solution}`,
      problem,
      solution,
      targetCustomers: targetCustomers || 'Target customers to be defined',
      customerSegment: sanitizePlainText(input.customerSegment ?? 'General SME / Retail', 120),
      industryTaxonomyId: input.industryTaxonomyId ? sanitizePlainText(input.industryTaxonomyId, 80) : null,
      industryTaxonomyCode: input.industryTaxonomyCode ? sanitizePlainText(input.industryTaxonomyCode, 40) : null,
      industryTaxonomyName: input.industryTaxonomyName ? sanitizePlainText(input.industryTaxonomyName, 140) : null,
      activityNodeIds: sanitizeStringList(input.activityNodeIds ?? [], 10, 80),
      productServiceIds: sanitizeStringList(input.productServiceIds ?? [], 10, 80),
      countryCode: geo.countryCode,
      subdivisionCode: geo.subdivisionCode,
      locationLabel: sanitizePlainText(input.locationLabel ?? '', 140) || [geo.subdivisionName, geo.countryName].filter(Boolean).join(', '),
      currencyCode: geo.currencyCode,
      revenueModel: input.revenueModel,
      requiredResources: sanitizeStringList(input.requiredResources ?? [], 12, 160),
      indicativeStartupRequirements: sanitizeStringList(input.indicativeStartupRequirements ?? [], 12, 180),
      competitorNames: sanitizeStringList(input.competitorNames ?? [], 15, 120),
      potentialMarketNotes: sanitizePlainText(input.potentialMarketNotes ?? '', 500),
      differentiation: sanitizePlainText(input.differentiation ?? '', 400),
      initialRisks: sanitizeStringList(input.initialRisks ?? [], 12, 220),
      supportingResearchNotes: sanitizeStringList(input.supportingResearchNotes ?? [], 15, 320),
      evidenceStatus: 'unvalidated_concept',
      assumptions: sanitizeStringList(input.assumptions ?? [], 15, 240),
      unresolvedQuestions: sanitizeStringList(input.unresolvedQuestions ?? [], 15, 240),
      citations: [],
      attachments: [],
      status: 'exploring',
      researchProjectId: null,
      registeredBusinessCreated: false,
      version: 1,
      versions: [
        {
          version: 1,
          savedAt: now,
          editorUid: ownerUid,
          changeSummary: 'Initial idea captured',
          name,
          description: description || `${problem} -> ${solution}`,
          problem,
          solution,
          targetCustomers: targetCustomers || 'Target customers to be defined',
          revenueModel: input.revenueModel,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    this.ideas.set(id, record);
    return record;
  }

  updateIdea(
    ideaId: string,
    callerUid: string,
    patch: Partial<CreateIdeaInput> & { readonly changeSummary?: string; readonly status?: BusinessIdeaRecord['status'] },
  ): BusinessIdeaRecord {
    const current = this.requireOwnedIdea(ideaId, callerUid);
    const now = new Date().toISOString();

    const geo =
      patch.countryCode || patch.currencyCode || patch.subdivisionCode !== undefined
        ? resolveCountryAndCurrency(
            patch.countryCode ?? current.countryCode,
            patch.currencyCode ?? current.currencyCode,
            patch.subdivisionCode === undefined ? current.subdivisionCode : patch.subdivisionCode,
          )
        : null;

    const nextName = patch.name !== undefined ? sanitizePlainText(patch.name, 140) : current.name;
    const nextDesc = patch.description !== undefined ? sanitizePlainText(patch.description, 1000) : current.description;
    const nextProb = patch.problem !== undefined ? sanitizePlainText(patch.problem, 600) : current.problem;
    const nextSol = patch.solution !== undefined ? sanitizePlainText(patch.solution, 600) : current.solution;
    const nextCust = patch.targetCustomers !== undefined ? sanitizePlainText(patch.targetCustomers, 320) : current.targetCustomers;
    const nextModel = patch.revenueModel ?? current.revenueModel;
    const nextVersion = current.version + 1;

    const updated: BusinessIdeaRecord = {
      ...current,
      name: nextName || current.name,
      description: nextDesc || current.description,
      problem: nextProb || current.problem,
      solution: nextSol || current.solution,
      targetCustomers: nextCust || current.targetCustomers,
      customerSegment: patch.customerSegment !== undefined ? sanitizePlainText(patch.customerSegment, 120) : current.customerSegment,
      industryTaxonomyId: patch.industryTaxonomyId !== undefined ? (patch.industryTaxonomyId ? sanitizePlainText(patch.industryTaxonomyId, 80) : null) : current.industryTaxonomyId,
      industryTaxonomyCode: patch.industryTaxonomyCode !== undefined ? (patch.industryTaxonomyCode ? sanitizePlainText(patch.industryTaxonomyCode, 40) : null) : current.industryTaxonomyCode,
      industryTaxonomyName: patch.industryTaxonomyName !== undefined ? (patch.industryTaxonomyName ? sanitizePlainText(patch.industryTaxonomyName, 140) : null) : current.industryTaxonomyName,
      activityNodeIds: patch.activityNodeIds ? sanitizeStringList(patch.activityNodeIds, 10, 80) : current.activityNodeIds,
      productServiceIds: patch.productServiceIds ? sanitizeStringList(patch.productServiceIds, 10, 80) : current.productServiceIds,
      countryCode: geo ? geo.countryCode : current.countryCode,
      subdivisionCode: geo ? geo.subdivisionCode : current.subdivisionCode,
      locationLabel: patch.locationLabel !== undefined ? sanitizePlainText(patch.locationLabel, 140) : current.locationLabel,
      currencyCode: geo ? geo.currencyCode : current.currencyCode,
      revenueModel: nextModel,
      requiredResources: patch.requiredResources ? sanitizeStringList(patch.requiredResources, 12, 160) : current.requiredResources,
      indicativeStartupRequirements: patch.indicativeStartupRequirements
        ? sanitizeStringList(patch.indicativeStartupRequirements, 12, 180)
        : current.indicativeStartupRequirements,
      competitorNames: patch.competitorNames ? sanitizeStringList(patch.competitorNames, 15, 120) : current.competitorNames,
      potentialMarketNotes: patch.potentialMarketNotes !== undefined ? sanitizePlainText(patch.potentialMarketNotes, 500) : current.potentialMarketNotes,
      differentiation: patch.differentiation !== undefined ? sanitizePlainText(patch.differentiation, 400) : current.differentiation,
      initialRisks: patch.initialRisks ? sanitizeStringList(patch.initialRisks, 12, 220) : current.initialRisks,
      supportingResearchNotes: patch.supportingResearchNotes ? sanitizeStringList(patch.supportingResearchNotes, 15, 320) : current.supportingResearchNotes,
      assumptions: patch.assumptions ? sanitizeStringList(patch.assumptions, 15, 240) : current.assumptions,
      unresolvedQuestions: patch.unresolvedQuestions ? sanitizeStringList(patch.unresolvedQuestions, 15, 240) : current.unresolvedQuestions,
      status: patch.status ?? current.status,
      version: nextVersion,
      versions: [
        ...current.versions,
        {
          version: nextVersion,
          savedAt: now,
          editorUid: callerUid,
          changeSummary: sanitizePlainText(patch.changeSummary ?? 'Updated idea workspace details', 160),
          name: nextName || current.name,
          description: nextDesc || current.description,
          problem: nextProb || current.problem,
          solution: nextSol || current.solution,
          targetCustomers: nextCust || current.targetCustomers,
          revenueModel: nextModel,
        },
      ],
      updatedAt: now,
    };

    this.ideas.set(current.id, updated);
    return updated;
  }

  duplicateIdea(ideaId: string, callerUid: string): BusinessIdeaRecord {
    const src = this.requireOwnedIdea(ideaId, callerUid);
    return this.createIdea(callerUid, {
      businessId: src.businessId,
      discoveryMethod: src.discoveryMethod,
      name: `${src.name} (Copy)`,
      description: src.description,
      problem: src.problem,
      solution: src.solution,
      targetCustomers: src.targetCustomers,
      customerSegment: src.customerSegment,
      industryTaxonomyId: src.industryTaxonomyId,
      industryTaxonomyCode: src.industryTaxonomyCode,
      industryTaxonomyName: src.industryTaxonomyName,
      activityNodeIds: src.activityNodeIds,
      productServiceIds: src.productServiceIds,
      countryCode: src.countryCode,
      subdivisionCode: src.subdivisionCode,
      locationLabel: src.locationLabel,
      currencyCode: src.currencyCode,
      revenueModel: src.revenueModel,
      requiredResources: src.requiredResources,
      indicativeStartupRequirements: src.indicativeStartupRequirements,
      competitorNames: src.competitorNames,
      potentialMarketNotes: src.potentialMarketNotes,
      differentiation: src.differentiation,
      initialRisks: src.initialRisks,
      supportingResearchNotes: src.supportingResearchNotes,
      assumptions: src.assumptions,
      unresolvedQuestions: src.unresolvedQuestions,
    });
  }

  archiveIdea(ideaId: string, callerUid: string): BusinessIdeaRecord {
    return this.updateIdea(ideaId, callerUid, { status: 'archived', changeSummary: 'Archived idea' });
  }

  convertToResearchProject(ideaId: string, callerUid: string): {
    readonly idea: BusinessIdeaRecord;
    readonly researchProject: ResearchProjectRecord;
  } {
    const current = this.requireOwnedIdea(ideaId, callerUid);
    if (current.researchProjectId && this.researchProjects.has(current.researchProjectId)) {
      return {
        idea: current,
        researchProject: this.researchProjects.get(current.researchProjectId)!,
      };
    }

    const now = new Date().toISOString();
    const projId = `rproj_${crypto.randomUUID().slice(0, 12)}`;
    const project: ResearchProjectRecord = {
      id: projId,
      ideaId: current.id,
      ownerUid: callerUid,
      businessId: current.businessId,
      title: `Validation Project: ${current.name}`,
      status: 'active',
      registeredBusinessCreated: false,
      conversionNote:
        'Converted into an active Phase 06 validation research project. No formal company, tax entity, or ledger business has been created.',
      createdAt: now,
      updatedAt: now,
    };

    this.researchProjects.set(projId, project);
    const updated = {
      ...current,
      status: 'converted_to_research' as const,
      researchProjectId: projId,
      updatedAt: now,
    };
    this.ideas.set(current.id, updated);
    return { idea: updated, researchProject: project };
  }

  addCitation(
    ideaId: string,
    callerUid: string,
    input: {
      readonly claim: string;
      readonly category: EvidenceCategory;
      readonly sourceTitle: string;
      readonly sourceUrl?: string | null;
      readonly publisher?: string | null;
      readonly observedOrPublishedDate?: string | null;
      readonly verificationNote?: string;
    },
  ): BusinessIdeaRecord {
    const current = this.requireOwnedIdea(ideaId, callerUid);
    const claim = sanitizePlainText(input.claim, 320);
    const sourceTitle = sanitizePlainText(input.sourceTitle, 180);
    if (claim.length < 4 || sourceTitle.length < 2) {
      throw new IdeaLabError(
        { code: 'INVALID_PARAMETER', message: 'Citation claim and sourceTitle are required.' },
        400,
      );
    }
    const safeUrl = validateOptionalPublicHttpsUrl(input.sourceUrl, 'sourceUrl');
    const citation: EvidenceCitationRecord = {
      id: `cite_${crypto.randomUUID().slice(0, 10)}`,
      claim,
      category: input.category,
      sourceTitle,
      sourceUrl: safeUrl,
      publisher: input.publisher ? sanitizePlainText(input.publisher, 120) : null,
      observedOrPublishedDate: input.observedOrPublishedDate ? sanitizePlainText(input.observedOrPublishedDate, 40) : null,
      retrievedAt: new Date().toISOString(),
      verificationNote: sanitizePlainText(input.verificationNote ?? '', 220),
    };
    const nextEvidenceStatus =
      current.citations.length + 1 >= 2 ? 'initial_evidence' : current.evidenceStatus;
    const updated: BusinessIdeaRecord = {
      ...current,
      citations: [...current.citations, citation],
      evidenceStatus: nextEvidenceStatus,
      updatedAt: new Date().toISOString(),
    };
    this.ideas.set(current.id, updated);
    return updated;
  }

  addAttachmentMetadata(
    ideaId: string,
    callerUid: string,
    input: {
      readonly fileName?: unknown;
      readonly mimeType?: unknown;
      readonly sizeBytes?: unknown;
      readonly externalUrl?: unknown;
      readonly description?: unknown;
    },
  ): { readonly idea: BusinessIdeaRecord; readonly attachment: AttachmentMetadataRecord } {
    const current = this.requireOwnedIdea(ideaId, callerUid);
    const attachment = validateAttachmentMetadataInput(input);
    const updated: BusinessIdeaRecord = {
      ...current,
      attachments: [...current.attachments, attachment],
      updatedAt: new Date().toISOString(),
    };
    this.ideas.set(current.id, updated);
    return { idea: updated, attachment };
  }

  setMarketResearch(ideaId: string, callerUid: string, record: MarketResearchRecord): MarketResearchRecord {
    const current = this.requireOwnedIdea(ideaId, callerUid);
    this.marketResearch.set(ideaId, record);
    this.refreshEvidenceStatus(current.id);
    return record;
  }

  getMarketResearch(ideaId: string, callerUid: string): MarketResearchRecord | null {
    this.requireOwnedIdea(ideaId, callerUid);
    return this.marketResearch.get(ideaId) ?? null;
  }

  addCustomerValidation(ideaId: string, callerUid: string, entry: CustomerValidationRecord): readonly CustomerValidationRecord[] {
    this.requireOwnedIdea(ideaId, callerUid);
    const existing = this.customerValidations.get(ideaId) ?? [];
    const next = [...existing, entry];
    this.customerValidations.set(ideaId, next);
    this.refreshEvidenceStatus(ideaId);
    return next;
  }

  listCustomerValidations(ideaId: string, callerUid: string): readonly CustomerValidationRecord[] {
    this.requireOwnedIdea(ideaId, callerUid);
    return this.customerValidations.get(ideaId) ?? [];
  }

  addCompetitor(ideaId: string, callerUid: string, entry: CompetitorRecord): readonly CompetitorRecord[] {
    this.requireOwnedIdea(ideaId, callerUid);
    const existing = this.competitors.get(ideaId) ?? [];
    const next = [...existing, entry];
    this.competitors.set(ideaId, next);
    this.refreshEvidenceStatus(ideaId);
    return next;
  }

  listCompetitors(ideaId: string, callerUid: string): readonly CompetitorRecord[] {
    this.requireOwnedIdea(ideaId, callerUid);
    return this.competitors.get(ideaId) ?? [];
  }

  saveBusinessModel(ideaId: string, callerUid: string, model: BusinessModelEvaluation): BusinessModelEvaluation {
    const current = this.requireOwnedIdea(ideaId, callerUid);
    this.businessModels.set(ideaId, model);
    this.ideas.set(ideaId, { ...current, revenueModel: model.primaryModel, updatedAt: new Date().toISOString() });
    this.refreshEvidenceStatus(ideaId);
    return model;
  }

  getBusinessModel(ideaId: string, callerUid: string): BusinessModelEvaluation | null {
    this.requireOwnedIdea(ideaId, callerUid);
    return this.businessModels.get(ideaId) ?? null;
  }

  saveFinancialFeasibility(ideaId: string, callerUid: string, result: FinancialFeasibilityResult): FinancialFeasibilityResult {
    this.requireOwnedIdea(ideaId, callerUid);
    this.financials.set(ideaId, result);
    this.refreshEvidenceStatus(ideaId);
    return result;
  }

  getFinancialFeasibility(ideaId: string, callerUid: string): FinancialFeasibilityResult | null {
    this.requireOwnedIdea(ideaId, callerUid);
    return this.financials.get(ideaId) ?? null;
  }

  addLocation(ideaId: string, callerUid: string, loc: LocationComparisonRecord): readonly LocationComparisonRecord[] {
    this.requireOwnedIdea(ideaId, callerUid);
    const existing = this.locations.get(ideaId) ?? [];
    const next = [...existing, loc];
    this.locations.set(ideaId, next);
    return next;
  }

  listLocations(ideaId: string, callerUid: string): readonly LocationComparisonRecord[] {
    this.requireOwnedIdea(ideaId, callerUid);
    return this.locations.get(ideaId) ?? [];
  }

  recordDecision(
    ideaId: string,
    callerUid: string,
    input: {
      readonly outcome: DecisionOutcome;
      readonly rationale: string;
      readonly keyEvidenceReviewed?: readonly string[];
      readonly keyAssumptionsRemaining?: readonly string[];
    },
  ): readonly IdeaDecisionRecord[] {
    const idea = this.requireOwnedIdea(ideaId, callerUid);
    const validOutcomes = new Set<DecisionOutcome>(['proceed', 'modify', 'research_more', 'defer', 'reject']);
    if (!validOutcomes.has(input.outcome)) {
      throw new IdeaLabError({ code: 'INVALID_PARAMETER', message: 'Invalid decision outcome.' }, 400);
    }
    const rationale = sanitizePlainText(input.rationale, 600);
    if (rationale.length < 5) {
      throw new IdeaLabError(
        { code: 'INVALID_PARAMETER', message: 'Decision rationale (>=5 characters) is required.' },
        400,
      );
    }
    const entry: IdeaDecisionRecord = {
      id: `dec_${crypto.randomUUID().slice(0, 10)}`,
      ideaId,
      ownerUid: callerUid,
      outcome: input.outcome,
      rationale,
      keyEvidenceReviewed: sanitizeStringList(input.keyEvidenceReviewed ?? [], 10, 200),
      keyAssumptionsRemaining: sanitizeStringList(input.keyAssumptionsRemaining ?? [], 10, 200),
      decidedAt: new Date().toISOString(),
    };
    const existing = this.decisions.get(ideaId) ?? [];
    const next = [entry, ...existing];
    this.decisions.set(ideaId, next);
    if (input.outcome === 'reject' || input.outcome === 'defer') {
      this.ideas.set(ideaId, { ...idea, status: 'validating', updatedAt: new Date().toISOString() });
    }
    return next;
  }

  listDecisions(ideaId: string, callerUid: string): readonly IdeaDecisionRecord[] {
    this.requireOwnedIdea(ideaId, callerUid);
    return this.decisions.get(ideaId) ?? [];
  }

  listAllDecisionsForOwner(ownerUid: string): readonly (IdeaDecisionRecord & { readonly ideaName: string })[] {
    const out: (IdeaDecisionRecord & { readonly ideaName: string })[] = [];
    for (const idea of this.ideas.values()) {
      if (idea.ownerUid !== ownerUid) continue;
      for (const dec of this.decisions.get(idea.id) ?? []) {
        out.push({ ...dec, ideaName: idea.name });
      }
    }
    return out.sort((a, b) => Date.parse(b.decidedAt) - Date.parse(a.decidedAt));
  }

  private refreshEvidenceStatus(ideaId: string): void {
    const idea = this.ideas.get(ideaId);
    if (!idea) return;
    const market = this.marketResearch.get(ideaId);
    const cust = this.customerValidations.get(ideaId) ?? [];
    const comp = this.competitors.get(ideaId) ?? [];
    const fin = this.financials.get(ideaId);

    const observedCount = cust.filter(
      (c) => c.evidenceClassification === 'observed_behaviour' || c.evidenceClassification === 'verified_evidence',
    ).length;

    let evidenceStatus: BusinessIdeaRecord['evidenceStatus'] = 'unvalidated_concept';
    if (
      market?.tamSamSom?.completenessStatus === 'complete_grounded' &&
      observedCount >= 2 &&
      comp.length >= 2 &&
      fin
    ) {
      evidenceStatus = 'decision_ready';
    } else if (observedCount >= 1 && (comp.length >= 1 || Boolean(fin))) {
      evidenceStatus = 'partially_validated';
    } else if (cust.length > 0 || comp.length > 0 || Boolean(market) || Boolean(fin) || idea.citations.length > 0) {
      evidenceStatus = 'initial_evidence';
    }

    this.ideas.set(ideaId, {
      ...idea,
      evidenceStatus,
      updatedAt: new Date().toISOString(),
    });
  }
}

export const sharedIdeaLabRepository = new InMemoryIdeaLabRepository();
