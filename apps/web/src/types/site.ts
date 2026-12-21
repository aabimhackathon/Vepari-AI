export type CapabilityStatus =
  | 'Foundation in place'
  | 'Planned capability'
  | 'Platform vision'
  | 'Subject to verification'
  | 'Public information';

export interface BreadcrumbItem {
  readonly label: string;
  readonly path?: string;
}

export interface NavItem {
  readonly label: string;
  readonly path: string;
  readonly shortDescription?: string;
}

export interface NavGroup {
  readonly id: string;
  readonly label: string;
  readonly basePath?: string;
  readonly defaultOpen?: boolean;
  readonly items: readonly NavItem[];
}

export interface FaqEntry {
  readonly question: string;
  readonly answer: string;
}

export interface EditorialSection {
  readonly heading: string;
  readonly body: readonly string[];
  readonly bullets?: readonly string[];
  readonly figureCaption?: string;
}

export interface FeatureSpecRow {
  readonly label: string;
  readonly detail: string;
}

export interface UseCaseEntry {
  readonly title: string;
  readonly context: string;
  readonly outcome: string;
}

export interface RelatedLink {
  readonly label: string;
  readonly path: string;
  readonly summary: string;
}

export interface SubpageCard {
  readonly index: string;
  readonly title: string;
  readonly path: string;
  readonly status: CapabilityStatus;
  readonly summary: string;
}

export interface StructuredPageContent {
  readonly path: string;
  readonly section: string;
  readonly title: string;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly kicker: string;
  readonly status: CapabilityStatus;
  readonly statusNote: string;
  readonly intro: string;
  readonly breadcrumbs: readonly BreadcrumbItem[];
  readonly highlights?: readonly SubpageCard[];
  readonly specRows?: readonly FeatureSpecRow[];
  readonly sections: readonly EditorialSection[];
  readonly useCases?: readonly UseCaseEntry[];
  readonly caveats?: readonly string[];
  readonly faqs?: readonly FaqEntry[];
  readonly relatedLinks: readonly RelatedLink[];
  readonly nextStep: {
    readonly heading: string;
    readonly description: string;
    readonly primaryLabel: string;
    readonly primaryPath: string;
    readonly secondaryLabel?: string;
    readonly secondaryPath?: string;
  };
}

export interface GlossaryTerm {
  readonly term: string;
  readonly category: 'Finance & Tax' | 'Business Structure' | 'Operations' | 'Growth & Ecosystem';
  readonly definition: string;
}

export interface GuideItem {
  readonly id: string;
  readonly category: 'Getting Started' | 'Financial Discipline' | 'Compliance' | 'Growth Readiness';
  readonly title: string;
  readonly summary: string;
  readonly keyPoints: readonly string[];
  readonly relatedPath: string;
  readonly relatedLabel: string;
}

export type UpdateCategory = 'announcements' | 'product-updates' | 'events' | 'media';

export interface UpdateEntry {
  readonly slug: string;
  readonly category: UpdateCategory;
  readonly dateLabel: string;
  readonly area: string;
  readonly title: string;
  readonly summary: string;
  readonly statusNote: string;
  readonly details: readonly string[];
}

export interface AuthoritativeSource {
  readonly name: string;
  readonly authority: string;
  readonly url: string;
  readonly domain: string;
  readonly scope: string;
  readonly reviewedDate: string;
}

export interface TemplateEntry {
  readonly id: string;
  readonly category: string;
  readonly title: string;
  readonly purpose: string;
  readonly status: 'Forthcoming';
  readonly plannedFormat: string;
}

export interface ResourceTopicPageData {
  readonly path: string;
  readonly title: string;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly kicker: string;
  readonly intro: string;
  readonly sections: readonly EditorialSection[];
  readonly sources?: readonly AuthoritativeSource[];
  readonly sourceDisclaimer?: string;
  readonly templates?: readonly TemplateEntry[];
  readonly relatedLinks: readonly RelatedLink[];
}
