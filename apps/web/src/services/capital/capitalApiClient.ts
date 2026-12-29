async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = localStorage.getItem('vepari_firebase_id_token') || 'demo-founder-uid';
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };
}

export const capitalApiClient = {
  async getOpportunities() {
    const res = await fetch('/api/capital/opportunities');
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch funding opportunities');
    return data.opportunities;
  },

  async getInvestors() {
    const res = await fetch('/api/capital/investors');
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch investors');
    return data.investors;
  },

  async getMetrics() {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/capital/metrics', { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch capital metrics');
    return data.metrics;
  },

  async getAssessment() {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/capital/assessment', { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch capital assessment');
    return data;
  },

  async saveAssessment(assessmentData: any) {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/capital/assessment', {
      method: 'POST',
      headers,
      body: JSON.stringify(assessmentData),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to save capital assessment');
    return data;
  },

  async getMatches() {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/capital/matches', { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch funding matches');
    return data.matches;
  },

  async getReadiness() {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/capital/readiness', { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch funding readiness');
    return data.report;
  },

  async getApplications() {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/capital/applications', { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch applications');
    return data.applications;
  },

  async createApplication(opportunityId: string, requestedAmountMinor: number, currencyCode: string) {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/capital/applications', {
      method: 'POST',
      headers,
      body: JSON.stringify({ opportunityId, requestedAmountMinor, currencyCode }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to create application');
    return data.application;
  },

  async compareFinancing(principalMinor: number, currencyCode: string, annualRatePct: number, tenureMonths: number, processingFeeMinor: number) {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/capital/compare', {
      method: 'POST',
      headers,
      body: JSON.stringify({ principalMinor, currencyCode, annualRatePct, tenureMonths, processingFeeMinor }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to calculate comparison');
    return data.comparison;
  },
};
