import type {
  AiIntelligenceAnalysis,
  IntelligenceRecord,
} from '../contracts/types.js';

export interface IntelligenceAiService {
  analyzeRecord(record: IntelligenceRecord): Promise<AiIntelligenceAnalysis>;
}

/**
 * Typed non-generative, strictly source-grounded intelligence analyzer fallback.
 *
 * Per repository audit: no external LLM provider key or SDK is configured.
 * This fallback extracts only dates, institutions, tags, and verified facts explicitly
 * present in the source record — zero hallucinated claims, zero legal/tax/investment advice.
 */
export class NonGenerativeIntelligenceAiService implements IntelligenceAiService {
  async analyzeRecord(record: IntelligenceRecord): Promise<AiIntelligenceAnalysis> {
    const text = `${record.headline} ${record.summary ?? ''}`;
    const dateMatches = text.match(/\b(?:\d{4}-\d{2}-\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}|(?:20\d{2}))\b/g) ?? [];
    const extractedDates = [...new Set([
      ...(record.publishedAt ? [record.publishedAt.slice(0, 10)] : []),
      ...(record.effectiveDate ? [record.effectiveDate] : []),
      ...dateMatches,
    ])].slice(0, 6);

    const institutions = new Set<string>();
    if (record.institution) institutions.add(record.institution);
    for (const candidate of [
      'Reserve Bank of India',
      'RBI',
      'MoSPI',
      'Press Information Bureau',
      'SEBI',
      'World Bank',
      'Federal Reserve',
      'FOMC',
      'European Central Bank',
      'ECB',
      'Bank for International Settlements',
      'Basel Committee',
      'World Trade Organization',
      'WTO',
      'United Nations',
      'IMF',
    ]) {
      if (text.toLowerCase().includes(candidate.toLowerCase())) {
        institutions.add(candidate);
      }
    }

    const summary = record.summary
      ? `${record.summary} [Source: ${record.sourceName}]`
      : `${record.headline} [Source: ${record.sourceName}]`;

    return Object.freeze({
      recordId: record.id,
      generativeAiAvailable: false,
      analysisMode: 'non_generative_source_grounded',
      unavailabilityNotice:
        'Generative AI summarization is unavailable until a server-side LLM provider is explicitly configured. Showing deterministic source-grounded extraction instead.',
      aiGeneratedLabel: 'Deterministic Source-Grounded Extraction (Non-Generative Fallback)',
      summary,
      topicTags: [record.category.replace(/_/g, ' '), record.subcategory.replace(/_/g, ' ')],
      countryTags: record.countryNames,
      sectorTags: record.sectors,
      importance: record.importance,
      extractedInstitutions: [...institutions],
      extractedDates,
      supportingSourceUrl: record.officialSourceUrl ?? record.sourceUrl,
      businessImpact: record.businessRelevance,
      disclaimer:
        'Source-grounded informational summary only. Does not constitute legal, tax, credit-approval, or investment advice or an official government ruling.',
    });
  }
}

export const sharedIntelligenceAiService = new NonGenerativeIntelligenceAiService();
