async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = localStorage.getItem('vepari_firebase_id_token') || 'demo-founder-uid';
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };
}

export const edpApiClient = {
  async getProgrammes() {
    const res = await fetch('/api/edp/programmes');
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch programmes');
    return data.programmes;
  },

  async getCurriculum() {
    const res = await fetch('/api/edp/curriculum');
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch curriculum');
    return data.modules;
  },

  async getMetrics() {
    const res = await fetch('/api/edp/metrics');
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch metrics');
    return data.metrics;
  },

  async getProfile() {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/edp/profile', { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch profile');
    return data.profile;
  },

  async submitReadinessAssessment(answers: any[], demographicMeta?: any) {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/edp/readiness', {
      method: 'POST',
      headers,
      body: JSON.stringify({ answers, demographicMeta }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to submit assessment');
    return data.assessment;
  },

  async enrollProgramme(programmeId: string, participantName: string) {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/edp/enroll', {
      method: 'POST',
      headers,
      body: JSON.stringify({ programmeId, participantName }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to enroll');
    return data.participant;
  },

  async getParticipants(programmeId?: string) {
    const headers = await getAuthHeaders();
    const url = programmeId ? `/api/edp/participants?programmeId=${programmeId}` : '/api/edp/participants';
    const res = await fetch(url, { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch participants');
    return data.participants;
  },

  async getImplementationPlan() {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/edp/implementation-plan', { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch implementation plan');
    return data.plan;
  },

  async saveImplementationPlan(planData: any) {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/edp/implementation-plan', {
      method: 'POST',
      headers,
      body: JSON.stringify(planData),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to save implementation plan');
    return data.plan;
  },

  async getFollowUps() {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/edp/followups', { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch follow-ups');
    return data.followUps;
  },

  async recordFollowUp(record: any) {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/edp/followups', {
      method: 'POST',
      headers,
      body: JSON.stringify(record),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to record follow-up');
    return data.followUp;
  },

  async getBusinessOutcome() {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/edp/outcomes', { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch business outcome');
    return data.outcome;
  },

  async updateBusinessOutcome(outcomeData: any) {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/edp/outcomes', {
      method: 'POST',
      headers,
      body: JSON.stringify(outcomeData),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to update business outcome');
    return data.outcome;
  },

  async submitAssignment(assignmentData: any) {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/edp/assignments', {
      method: 'POST',
      headers,
      body: JSON.stringify(assignmentData),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to submit assignment');
    return data.assignment;
  },
};
