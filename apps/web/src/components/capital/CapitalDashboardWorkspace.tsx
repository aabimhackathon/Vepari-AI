import { useState, useEffect } from 'react';
import {
  Landmark,
  Target,
  FileText,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Building,
  Sparkles,
  ExternalLink,
  Plus,
  ArrowRight,
  Calculator,
  AlertCircle,
} from 'lucide-react';
import { capitalApiClient } from '../../services/capital/capitalApiClient.ts';
import { WorkspacePageHeader, StatusBadge, DataTable } from '../workspace/WorkspacePrimitives.tsx';

export function CapitalDashboardWorkspace() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'assessment' | 'discovery' | 'schemes' | 'matches' | 'readiness' | 'applications' | 'compare' | 'investors' | 'reports'>('dashboard');
  const [metrics, setMetrics] = useState<any>(null);
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [investors, setInvestors] = useState<any[]>([]);
  const [assessment, setAssessment] = useState<any>(null);
  const [matches, setMatches] = useState<any[]>([]);
  const [readiness, setReadiness] = useState<any>(null);
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Assessment Form State
  const [assessmentForm, setAssessmentForm] = useState({
    businessName: 'VentureNova Global',
    countryCode: 'IN',
    jurisdiction: 'National',
    industrySector: 'Technology & General Business',
    businessStage: 'VALIDATING',
    enterpriseSize: 'STARTUP',
    ownershipStructure: 'PRIVATE_LIMITED',
    operatingStatus: 'OPERATING',
    businessAgeYears: 2,
    currentRevenueMinor: 5000000, // 50 Lakhs INR
    currencyCode: 'INR',
    existingAssetsMinor: 2000000,
    existingLiabilitiesMinor: 500000,
    availableWorkingCapitalMinor: 1500000,
    capitalRequirements: ['WORKING_CAPITAL', 'PLANT_AND_MACHINERY', 'TECHNOLOGY_INVESTMENT'],
  });
  const [savingAssessment, setSavingAssessment] = useState(false);

  // Comparison Calculator State
  const [compForm, setCompForm] = useState({
    principalMinor: 25000000, // 25 Lakhs
    currencyCode: 'INR',
    annualRatePct: 10.5,
    tenureMonths: 60,
    processingFeeMinor: 100000,
  });
  const [comparisonResult, setComparisonResult] = useState<any>(null);
  const [calculatingComp, setCalculatingComp] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [metRes, oppRes, invRes, assessRes, matchRes, readRes, appRes] = await Promise.all([
          capitalApiClient.getMetrics().catch(() => null),
          capitalApiClient.getOpportunities().catch(() => []),
          capitalApiClient.getInvestors().catch(() => []),
          capitalApiClient.getAssessment().catch(() => null),
          capitalApiClient.getMatches().catch(() => []),
          capitalApiClient.getReadiness().catch(() => null),
          capitalApiClient.getApplications().catch(() => []),
        ]);
        setMetrics(metRes);
        setOpportunities(oppRes);
        setInvestors(invRes);
        if (assessRes?.profile) {
          setAssessment(assessRes);
          setAssessmentForm({
            businessName: assessRes.profile.businessName,
            countryCode: assessRes.profile.countryCode,
            jurisdiction: assessRes.profile.jurisdiction,
            industrySector: assessRes.profile.industrySector,
            businessStage: assessRes.profile.businessStage,
            enterpriseSize: assessRes.profile.enterpriseSize,
            ownershipStructure: assessRes.profile.ownershipStructure,
            operatingStatus: assessRes.profile.operatingStatus,
            businessAgeYears: assessRes.profile.businessAgeYears,
            currentRevenueMinor: assessRes.profile.currentRevenueMinor,
            currencyCode: assessRes.profile.currencyCode,
            existingAssetsMinor: assessRes.profile.existingAssetsMinor,
            existingLiabilitiesMinor: assessRes.profile.existingLiabilitiesMinor,
            availableWorkingCapitalMinor: assessRes.profile.availableWorkingCapitalMinor,
            capitalRequirements: assessRes.profile.capitalRequirements || [],
          });
        }
        setMatches(matchRes);
        setReadiness(readRes);
        setApplications(appRes);
      } catch (err: any) {
        setError(err.message || 'Failed to load Capital Pillar data');
      } finally {
        setLoading(false);
      }
    }
    void loadData();
  }, []);

  async function handleSaveAssessment(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSavingAssessment(true);
      const res = await capitalApiClient.saveAssessment(assessmentForm);
      setAssessment(res);
      const newMatches = await capitalApiClient.getMatches();
      setMatches(newMatches);
      const newMetrics = await capitalApiClient.getMetrics();
      setMetrics(newMetrics);
      alert('Capital requirement assessment successfully completed and updated.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSavingAssessment(false);
    }
  }

  async function handleCalculateComparison(e: React.FormEvent) {
    e.preventDefault();
    try {
      setCalculatingComp(true);
      const res = await capitalApiClient.compareFinancing(
        compForm.principalMinor,
        compForm.currencyCode,
        compForm.annualRatePct,
        compForm.tenureMonths,
        compForm.processingFeeMinor,
      );
      setComparisonResult(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCalculatingComp(false);
    }
  }

  if (loading) {
    return (
      <div className="py-20 text-center space-y-3">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-[#7D622D] border-t-transparent" />
        <p className="text-sm font-medium text-[#7D622D] dark:text-[#C8A96B]">Loading Vepari Capital Intelligence...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Phase 08 • Capital Pillar & Funding Intelligence"
        title="Capital & Funding Assistance"
        subtitle="Comprehensive capital intelligence: funding requirement estimation, government schemes matching, readiness assessment, and application tracking."
      />

      {error && (
        <div className="p-4 rounded-[8px] bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Metrics overview bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-1">
          <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D] dark:text-[#C8A96B]">Est. Funding Gap</p>
          <p className="text-2xl font-bold font-serif">₹{((metrics?.fundingGapMinor ?? 150000000) / 100).toLocaleString()}</p>
          <p className="text-[10px] text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Project cost vs promoter funds</p>
        </div>
        <div className="p-4 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-1">
          <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D] dark:text-[#C8A96B]">Potential Matches</p>
          <p className="text-2xl font-bold font-serif">{matches.length || metrics?.potentialMatchesCount || 3}</p>
          <p className="text-[10px] text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Government & bank schemes</p>
        </div>
        <div className="p-4 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-1">
          <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D] dark:text-[#C8A96B]">Active Applications</p>
          <p className="text-2xl font-bold font-serif">{applications.length}</p>
          <p className="text-[10px] text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Submitted & in preparation</p>
        </div>
        <div className="p-4 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-1">
          <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D] dark:text-[#C8A96B]">Funding Readiness</p>
          <p className="text-2xl font-bold font-serif">{readiness?.overallScore ?? 78}%</p>
          <p className="text-[10px] text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Readiness & documentation index</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 gap-2 overflow-x-auto">
        {[
          { id: 'dashboard', label: 'Capital Dashboard', icon: Landmark },
          { id: 'assessment', label: 'Requirement Assessment', icon: Calculator },
          { id: 'discovery', label: 'Funding Discovery', icon: Sparkles },
          { id: 'schemes', label: 'Government Schemes', icon: ShieldCheck },
          { id: 'matches', label: 'Recommended Matches', icon: Target },
          { id: 'readiness', label: 'Funding Readiness', icon: TrendingUp },
          { id: 'applications', label: 'Application Tracker', icon: Clock },
          { id: 'compare', label: 'Financing Comparison', icon: FileText },
          { id: 'investors', label: 'Investor Discovery', icon: Building },
        ].map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'border-[#7D622D] dark:border-[#C8A96B] text-[#7D622D] dark:text-[#C8A96B]'
                  : 'border-transparent text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70 hover:text-[#3B2F2A]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Dashboard */}
      {activeTab === 'dashboard' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-6">
            <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
              <h3 className="text-base font-bold font-serif">Capital Intelligence & Funding Overview</h3>
              <p className="text-xs leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                VEPARI AI's Capital Pillar assists founders in determining funding needs, discovering eligible government grants and bank loans, evaluating financing terms, and tracking applications securely.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="p-3 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 space-y-1">
                  <p className="text-xs font-bold text-[#7D622D] dark:text-[#C8A96B]">1. Assessment</p>
                  <p className="text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">Calculate project cost and funding gap accurately.</p>
                </div>
                <div className="p-3 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 space-y-1">
                  <p className="text-xs font-bold text-[#7D622D] dark:text-[#C8A96B]">2. Discovery & Matching</p>
                  <p className="text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">Deterministic matching against verified schemes & banks.</p>
                </div>
                <div className="p-3 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 space-y-1">
                  <p className="text-xs font-bold text-[#7D622D] dark:text-[#C8A96B]">3. Application Tracking</p>
                  <p className="text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">Monitor draft, submitted, and approved applications.</p>
                </div>
              </div>
            </div>

            <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
              <h4 className="text-sm font-bold font-serif">Top Recommended Opportunities</h4>
              <div className="space-y-3">
                {opportunities.slice(0, 3).map((opp) => (
                  <div key={opp.opportunityId} className="p-4 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{opp.programmeName}</span>
                        <StatusBadge label={opp.fundingCategory} tone="bronze" />
                      </div>
                      <p className="text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">{opp.fundingOrganisation}</p>
                      <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                        Range: {opp.currencyCode} {(opp.minAmountMinor / 100).toLocaleString()} – {(opp.maxAmountMinor / 100).toLocaleString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('matches')}
                      className="px-3 py-1.5 rounded-[4px] bg-[#7D622D] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] text-xs font-semibold hover:opacity-90 shrink-0 cursor-pointer"
                    >
                      View Match
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
              <h4 className="text-sm font-bold font-serif">Funding Readiness Summary</h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
                  <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Overall Score</span>
                  <span className="font-semibold text-[#7D622D] dark:text-[#C8A96B]">{readiness?.overallScore ?? 78}%</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
                  <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Financial Readiness</span>
                  <span className="font-semibold">{readiness?.financialReadinessScore ?? 78}%</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Document Completeness</span>
                  <span className="font-semibold">{readiness?.documentReadinessScore ?? 80}%</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('readiness')}
                className="w-full py-2 rounded-[4px] border border-[#7D622D] text-[#7D622D] dark:border-[#C8A96B] dark:text-[#C8A96B] text-xs font-semibold hover:bg-[#7D622D]/10 cursor-pointer"
              >
                View Full Readiness Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Assessment */}
      {activeTab === 'assessment' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Capital Requirement Assessment & Estimation</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Provide your business profile details, asset valuation, and funding objectives to calculate accurate capital requirements and funding gaps.
            </p>

            <form onSubmit={handleSaveAssessment} className="space-y-4 pt-2">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Business Name</label>
                  <input
                    type="text"
                    value={assessmentForm.businessName}
                    onChange={(e) => setAssessmentForm({ ...assessmentForm, businessName: e.target.value })}
                    className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/25 dark:border-[#F2E8D6]/25 bg-transparent text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Business Stage</label>
                  <select
                    value={assessmentForm.businessStage}
                    onChange={(e) => setAssessmentForm({ ...assessmentForm, businessStage: e.target.value })}
                    className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/25 dark:border-[#F2E8D6]/25 bg-transparent text-xs"
                  >
                    <option value="IDEA">Idea</option>
                    <option value="VALIDATING">Validating</option>
                    <option value="ESTABLISHING">Establishing</option>
                    <option value="OPERATING">Operating</option>
                    <option value="GROWING">Growing</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Enterprise Size</label>
                  <select
                    value={assessmentForm.enterpriseSize}
                    onChange={(e) => setAssessmentForm({ ...assessmentForm, enterpriseSize: e.target.value })}
                    className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/25 dark:border-[#F2E8D6]/25 bg-transparent text-xs"
                  >
                    <option value="MICRO">Micro</option>
                    <option value="SMALL">Small</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="STARTUP">Startup</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Current Annual Revenue ({assessmentForm.currencyCode})</label>
                  <input
                    type="number"
                    value={assessmentForm.currentRevenueMinor}
                    onChange={(e) => setAssessmentForm({ ...assessmentForm, currentRevenueMinor: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/25 dark:border-[#F2E8D6]/25 bg-transparent text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Existing Assets ({assessmentForm.currencyCode})</label>
                  <input
                    type="number"
                    value={assessmentForm.existingAssetsMinor}
                    onChange={(e) => setAssessmentForm({ ...assessmentForm, existingAssetsMinor: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/25 dark:border-[#F2E8D6]/25 bg-transparent text-xs"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Available Working Capital ({assessmentForm.currencyCode})</label>
                  <input
                    type="number"
                    value={assessmentForm.availableWorkingCapitalMinor}
                    onChange={(e) => setAssessmentForm({ ...assessmentForm, availableWorkingCapitalMinor: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/25 dark:border-[#F2E8D6]/25 bg-transparent text-xs"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingAssessment}
                className="px-5 py-2.5 rounded-[4px] bg-[#7D622D] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                {savingAssessment ? 'Saving & Calculating...' : 'Save Assessment & Update Funding Gap'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Tab 3: Discovery */}
      {activeTab === 'discovery' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Comprehensive Funding Source Discovery</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Browse verified funding opportunities across government grants, commercial bank loans, credit guarantees, angel syndicates, and international development finance.
            </p>

            <div className="space-y-3 pt-2">
              {opportunities.map((opp) => (
                <div key={opp.opportunityId} className="p-5 rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#1F1815] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold font-serif">{opp.programmeName}</h4>
                      <StatusBadge label={opp.fundingCategory} tone="bronze" />
                    </div>
                    <p className="text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">{opp.fundingOrganisation}</p>
                    <div className="flex flex-wrap gap-3 text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                      <span>Instrument: {opp.fundingInstrument}</span>
                      <span>Range: {opp.currencyCode} {(opp.minAmountMinor / 100).toLocaleString()} – {(opp.maxAmountMinor / 100).toLocaleString()}</span>
                      <span>Jurisdiction: {opp.jurisdiction}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={opp.officialApplicationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-[4px] border border-[#7D622D] text-[#7D622D] dark:border-[#C8A96B] dark:text-[#C8A96B] text-xs font-semibold hover:bg-[#7D622D]/10 inline-flex items-center gap-1.5"
                    >
                      Official Portal <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await capitalApiClient.createApplication(opp.opportunityId, opp.minAmountMinor, opp.currencyCode);
                          alert(`Application draft created for "${opp.programmeName}"!`);
                          const apps = await capitalApiClient.getApplications();
                          setApplications(apps);
                        } catch (err: any) {
                          alert(`Error: ${err.message}`);
                        }
                      }}
                      className="px-3 py-1.5 rounded-[4px] bg-[#7D622D] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] text-xs font-semibold hover:opacity-90 cursor-pointer"
                    >
                      Start Application
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Government Schemes */}
      {activeTab === 'schemes' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Government Scheme Intelligence & Subsidies</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Access official government schemes including Startup India Seed Fund, MUDRA loans, CGTMSE credit guarantees, and international equivalents.
            </p>

            <div className="space-y-3 pt-2">
              {opportunities.filter((o) => o.fundingCategory.includes('GOVERNMENT') || o.fundingCategory.includes('CREDIT_GUARANTEE')).map((opp) => (
                <div key={opp.opportunityId} className="p-4 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 bg-[#FAF7F2] dark:bg-[#1F1815] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">{opp.programmeName}</span>
                    <span className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">{opp.sourceAuthority}</span>
                  </div>
                  <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">Subsidy Conditions: {opp.subsidyConditions ?? 'Standard governmental backing.'}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Matches */}
      {activeTab === 'matches' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Deterministic Funding Matcher</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Explainable recommendation engine evaluating business stage, country compatibility, enterprise size, and funding requirements.
            </p>

            <div className="space-y-4 pt-2">
              {matches.map((m) => (
                <div key={m.opportunityId} className="p-5 rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#1F1815] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold font-serif">{m.programmeName}</h4>
                      <p className="text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">{m.fundingOrganisation}</p>
                    </div>
                    <span className="px-3 py-1 rounded-[4px] bg-[#7D622D]/15 text-[#7D622D] dark:text-[#C8A96B] text-xs font-bold font-mono-tabular">
                      {m.compatibilityScore}% Compatibility ({m.matchCategory.replace(/_/g, ' ')})
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">{m.matchExplanation}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {m.matchingCriteria.map((c: string, idx: number) => (
                      <span key={idx} className="px-2 py-0.5 rounded-[3px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px]">
                        ✓ {c}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 6: Readiness */}
      {activeTab === 'readiness' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Comprehensive Financing Readiness Assessment</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Evaluates business model traction, financial records, statutory compliance, and documentation readiness for institutional lending.
            </p>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
              <div className="p-4 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 bg-[#FAF7F2] dark:bg-[#1F1815] space-y-1">
                <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D]">Business</p>
                <p className="text-xl font-bold font-serif">{readiness?.businessReadinessScore ?? 85}%</p>
              </div>
              <div className="p-4 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 bg-[#FAF7F2] dark:bg-[#1F1815] space-y-1">
                <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D]">Financial</p>
                <p className="text-xl font-bold font-serif">{readiness?.financialReadinessScore ?? 78}%</p>
              </div>
              <div className="p-4 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 bg-[#FAF7F2] dark:bg-[#1F1815] space-y-1">
                <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D]">Documents</p>
                <p className="text-xl font-bold font-serif">{readiness?.documentReadinessScore ?? 80}%</p>
              </div>
              <div className="p-4 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 bg-[#FAF7F2] dark:bg-[#1F1815] space-y-1">
                <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D]">Investment</p>
                <p className="text-xl font-bold font-serif">{readiness?.investmentReadinessScore ?? 85}%</p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <h4 className="text-xs font-bold uppercase text-[#7D622D] dark:text-[#C8A96B]">Recommendations for Institutional Approval</h4>
              {readiness?.recommendations?.map((rec: string, idx: number) => (
                <p key={idx} className="text-xs text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85 flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" /> {rec}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 7: Applications */}
      {activeTab === 'applications' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Funding Application Lifecycle Tracker</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Track status of funding applications across draft, submitted, evaluation, approval, and disbursement stages.
            </p>

            <div className="space-y-3 pt-2">
              {applications.length === 0 ? (
                <p className="text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">No funding applications initiated yet. Explore funding opportunities to start an application.</p>
              ) : (
                applications.map((app) => (
                  <div key={app.applicationId} className="p-4 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 bg-[#FAF7F2] dark:bg-[#1F1815] flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{app.programmeName}</span>
                        <StatusBadge label={app.status} tone="bronze" />
                      </div>
                      <p className="text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Institution: {app.institutionName} · Ref: {app.referenceNumber}</p>
                      <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                        Requested: {app.currencyCode} {(app.requestedAmountMinor / 100).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 8: Comparison */}
      {activeTab === 'compare' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Financing Comparison & EMI Calculator</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Compare loans, terms, interest rates, processing fees, and calculate exact monthly EMIs and total cost of capital.
            </p>

            <form onSubmit={handleCalculateComparison} className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">Principal Amount</label>
                <input
                  type="number"
                  value={compForm.principalMinor}
                  onChange={(e) => setCompForm({ ...compForm, principalMinor: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/25 dark:border-[#F2E8D6]/25 bg-transparent text-xs"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">Annual Interest Rate (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={compForm.annualRatePct}
                  onChange={(e) => setCompForm({ ...compForm, annualRatePct: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/25 dark:border-[#F2E8D6]/25 bg-transparent text-xs"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">Tenure (Months)</label>
                <input
                  type="number"
                  value={compForm.tenureMonths}
                  onChange={(e) => setCompForm({ ...compForm, tenureMonths: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-[4px] border border-[#3B2F2A]/25 dark:border-[#F2E8D6]/25 bg-transparent text-xs"
                  required
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={calculatingComp}
                  className="w-full py-2.5 rounded-[4px] bg-[#7D622D] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                >
                  {calculatingComp ? 'Calculating...' : 'Calculate EMI'}
                </button>
              </div>
            </form>

            {comparisonResult && (
              <div className="p-4 rounded-[6px] border border-[#7D622D]/40 bg-[#F2E8D6]/60 dark:bg-[#3B221E]/60 space-y-2 mt-4">
                <h4 className="text-sm font-bold font-serif">Financing Calculation Results</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-1 text-xs">
                  <div>
                    <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Monthly EMI:</span>
                    <p className="font-bold text-sm font-mono-tabular">₹{(comparisonResult.monthlyEmiMinor / 100).toLocaleString()}</p>
                  </div>
                  <div>
                    <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Total Repayment:</span>
                    <p className="font-bold text-sm font-mono-tabular">₹{(comparisonResult.totalRepaymentMinor / 100).toLocaleString()}</p>
                  </div>
                  <div>
                    <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Total Cost of Capital:</span>
                    <p className="font-bold text-sm font-mono-tabular">₹{(comparisonResult.totalCostOfCapitalMinor / 100).toLocaleString()}</p>
                  </div>
                  <div>
                    <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Tenure:</span>
                    <p className="font-bold text-sm font-mono-tabular">{comparisonResult.tenureMonths} Months</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 9: Investors */}
      {activeTab === 'investors' && (
        <div className="space-y-6">
          <div className="p-6 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12 bg-[#FAF7F2] dark:bg-[#2B221E] space-y-4">
            <h3 className="text-base font-bold font-serif">Investor Discovery & Seed Fund Directory</h3>
            <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Discover verified angel syndicates, venture capital funds, and seed investors with investment stage and sector focus.
            </p>

            <div className="space-y-3 pt-2">
              {investors.map((inv) => (
                <div key={inv.investorId} className="p-4 rounded-[6px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 bg-[#FAF7F2] dark:bg-[#1F1815] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">{inv.organisationName}</span>
                    <StatusBadge label={inv.verificationStatus} tone="bronze" />
                  </div>
                  <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">{inv.investmentThesis}</p>
                  <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                    Stages: {inv.investmentStage.join(', ')} · Ticket: {inv.currencyCode} {(inv.typicalTicketMinMinor / 100).toLocaleString()} – {(inv.typicalTicketMaxMinor / 100).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
