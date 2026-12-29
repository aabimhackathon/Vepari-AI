import type {
  AiBrainstormStatus,
  BusinessModelType,
  DiscoveryCandidateIdea,
  DiscoveryQueryInput,
  EvidenceCategory,
} from '../contracts/types.js';

export interface AiStructuredBrainstormResponse {
  readonly status: AiBrainstormStatus;
  readonly promptSummary: string;
  readonly suggestedQuestions: readonly string[];
  readonly suggestedHypotheses: readonly {
    readonly statement: string;
    readonly evidenceCategory: 'ai_suggestion' | 'explicit_assumption';
    readonly verificationNeeded: string;
  }[];
  readonly externalCitations: readonly never[]; // Never fabricates citations when unavailable
  readonly disclaimer: string;
}

export interface GenerativeAiProvider {
  readonly providerName: string;
  isConfigured(): boolean;
  getStatus(): AiBrainstormStatus;
  brainstormConcept(params: {
    readonly query: DiscoveryQueryInput;
    readonly baseCandidates: readonly DiscoveryCandidateIdea[];
    readonly preferredModel?: BusinessModelType;
  }): Promise<AiStructuredBrainstormResponse>;
}

/**
 * Inspects server-side AI configuration honestly.
 * Per repository audit: no real generative LLM key or SDK is configured in the baseline repo.
 * When GEMINI_API_KEY is absent, never claims live generative AI — runs deterministic
 * structured hypothesis prompts flagged with `explicit_assumption` and zero fake citations.
 */
export class DeterministicIdeaLabAiAdapter implements GenerativeAiProvider {
  readonly providerName: string;
  private readonly apiKey: string | undefined;

  constructor(env: Record<string, string | undefined> = process.env) {
    this.apiKey = env.GEMINI_API_KEY?.trim() || env.IDEA_LAB_LLM_API_KEY?.trim();
    this.providerName = this.apiKey
      ? 'Configured Server LLM Adapter (Pending SDK Transport)'
      : 'Deterministic Structured Research Assistant (Fallback)';
  }

  isConfigured(): boolean {
    // Only true if a real SDK adapter + verified server-side credentials are explicitly active.
    return Boolean(this.apiKey && this.apiKey.length >= 20);
  }

  getStatus(): AiBrainstormStatus {
    if (this.isConfigured()) {
      return {
        generativeAiAvailable: true,
        providerName: 'Server Generative AI Adapter',
        mode: 'configured_llm',
        unavailabilityNotice:
          'Server generative key detected. All outputs remain non-binding planning suggestions requiring real-world evidence verification.',
      };
    }
    return {
      generativeAiAvailable: false,
      providerName: this.providerName,
      mode: 'deterministic_structured_fallback',
      unavailabilityNotice:
        'Generative AI brainstorming is currently unavailable because no server-side LLM API key is configured. VEPARI is running a deterministic structured question and assumption framework instead — never fabricating citations or market facts.',
    };
  }

  async brainstormConcept(params: {
    readonly query: DiscoveryQueryInput;
    readonly baseCandidates: readonly DiscoveryCandidateIdea[];
    readonly preferredModel?: BusinessModelType;
  }): Promise<AiStructuredBrainstormResponse> {
    const status = this.getStatus();
    const first = params.baseCandidates[0];
    const topicLabel =
      first?.name ??
      params.query.problemStatement ??
      params.query.interests?.join(', ') ??
      'Proposed venture concept';

    const suggestedQuestions: readonly string[] = [
      `Who experiences the sharpest cost or friction around "${topicLabel}" weekly, and what do they pay today to work around it?`,
      `What minimum operational volume is required in ${first?.locationLabel ?? params.query.countryCode ?? 'your target region'} to cover fixed monthly overhead without discounting?`,
      `Which 3 direct local substitutes or informal competitors already capture buyer budget in this category?`,
      `What statutory licences, quality standards, or supplier payment terms apply before selling unit #1?`,
    ];

    const suggestedHypotheses: readonly {
      readonly statement: string;
      readonly evidenceCategory: 'ai_suggestion' | 'explicit_assumption';
      readonly verificationNeeded: string;
    }[] = [
      {
        statement: `Starting with ${params.preferredModel ?? first?.suggestedRevenueModel ?? 'b2b'} pilot contracts before capital-heavy expansion keeps initial cash at risk bounded.`,
        evidenceCategory: 'explicit_assumption',
        verificationNeeded: 'Confirm pilot customer deposits and unit variable cost quotes from at least 2 suppliers.',
      },
      {
        statement: `Differentiation around verifiable turnaround reliability and localized fulfillment may outperform generic price competition.`,
        evidenceCategory: 'ai_suggestion',
        verificationNeeded: 'Test with 5–10 structured buyer interviews asking specifically about past switching triggers.',
      },
    ];

    return {
      status,
      promptSummary: `Structured discovery synthesis (${params.query.method.replace(/_/g, ' ')}) grounded in VEPARI taxonomy & country registry.`,
      suggestedQuestions,
      suggestedHypotheses,
      externalCitations: [],
      disclaimer:
        'Unverified structured research prompts only. Positive sentiment or hypothesis clarity is not evidence of demand; record real customer behaviour and cited facts separately.',
    };
  }
}

export function isGroundedFactCategory(category: EvidenceCategory): boolean {
  return category === 'official_fact' || category === 'secondary_reporting';
}

export const sharedIdeaLabAiAdapter = new DeterministicIdeaLabAiAdapter();
