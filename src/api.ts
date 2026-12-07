import type {
  AuthUser,
  CareReport,
  NurseProfile,
  NurseSettings,
  PortalStateResponse,
  RequestStatus,
  UserRole,
} from './types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export type GoogleAuthServerResult =
  | {
      status: 'authenticated';
      token: string;
      user: AuthUser;
    }
  | {
      status: 'needs_registration';
      verifiedEmail: string;
      verifiedName: string;
      verifiedPicture?: string;
    };

export interface GoogleAuthPayload {
  googleAccessToken?: string;
  firebaseIdToken?: string;
  role: UserRole;
  mode: 'login' | 'register';
  username?: string;
  password?: string;
  name?: string;
  licenseNumber?: string;
  hourlyRate?: number;
  location?: string;
  qualification?: string;
  patientName?: string;
  patientAge?: number;
  relationship?: string;
  neighborhood?: string;
  address?: string;
  primaryCondition?: string;
  phone?: string;
  restoredProfile?: AuthUser & {
    licenseNumber?: string;
    hourlyRate?: number;
  };
}

export async function checkUsernameAvailableApi(username: string): Promise<{ available: boolean }> {
  return apiFetch<{ available: boolean }>('/api/auth/check-username', {
    method: 'POST',
    body: JSON.stringify({ username }),
  });
}

export async function loginWithUsernamePassword(
  role: UserRole,
  identifier: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ role, identifier, password }),
  });
  setAuthToken(res.token);
  return res;
}

export async function authenticateWithGoogle(
  payload: GoogleAuthPayload
): Promise<GoogleAuthServerResult> {
  const res = await apiFetch<GoogleAuthServerResult>('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (res.status === 'authenticated') {
    setAuthToken(res.token);
  }
  return res;
}

export async function fetchPortalState(): Promise<PortalStateResponse> {
  return apiFetch<PortalStateResponse>('/api/portal/state');
}

export async function toggleNurseAvailabilityApi() {
  return apiFetch<{ isNurseAvailable: boolean }>('/api/nurse/availability', {
    method: 'POST',
  });
}

export async function updateNurseProfileApi(profile: NurseProfile) {
  return apiFetch<{ nurseProfile: NurseProfile }>('/api/nurse/profile', {
    method: 'PATCH',
    body: JSON.stringify(profile),
  });
}

export async function updateNurseSettingsApi(settings: NurseSettings) {
  return apiFetch<{ settings: NurseSettings }>('/api/nurse/settings', {
    method: 'PATCH',
    body: JSON.stringify(settings),
  });
}

export async function respondBookingRequestApi(id: string, status: RequestStatus) {
  return apiFetch<{
    requests: PortalStateResponse['requests'];
    schedule: PortalStateResponse['schedule'];
    totalEarnings: number;
    payoutAccountBalance: number;
    weeklyDays: PortalStateResponse['weeklyDays'];
    earningsLedger: PortalStateResponse['earningsLedger'];
  }>(`/api/bookings/${encodeURIComponent(id)}/respond`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  });
}

export async function toggleShiftClockApi() {
  return apiFetch<{
    activeShift: PortalStateResponse['activeShift'];
    totalEarnings: number;
    payoutAccountBalance: number;
    weeklyDays: PortalStateResponse['weeklyDays'];
    earningsLedger: PortalStateResponse['earningsLedger'];
  }>('/api/shift/toggle-clock', { method: 'POST' });
}

export async function toggleShiftTaskApi(taskId: string) {
  return apiFetch<{ activeShift: PortalStateResponse['activeShift'] }>(
    `/api/shift/tasks/${encodeURIComponent(taskId)}/toggle`,
    { method: 'POST' }
  );
}

export async function addShiftTaskApi(label: string, scheduledTime: string) {
  return apiFetch<{ activeShift: PortalStateResponse['activeShift'] }>('/api/shift/tasks', {
    method: 'POST',
    body: JSON.stringify({ label, scheduledTime }),
  });
}

export async function submitCareReportApi(report: Omit<CareReport, 'id' | 'submittedAt'>) {
  return apiFetch<{
    reports: PortalStateResponse['reports'];
    patients: PortalStateResponse['patients'];
  }>('/api/reports', {
    method: 'POST',
    body: JSON.stringify(report),
  });
}

export async function replyReviewApi(id: string, reply: string) {
  return apiFetch<{ reviews: PortalStateResponse['reviews'] }>(
    `/api/reviews/${encodeURIComponent(id)}/reply`,
    {
      method: 'POST',
      body: JSON.stringify({ reply }),
    }
  );
}

export async function createBookingRequestApi(payload: {
  nurseId: string;
  dateLabel: string;
  isoDate: string;
  timeRange: string;
  hours: number;
  neighborhood: string;
  address: string;
  careNotes: string;
  careChecklist: string[];
}) {
  return apiFetch<{
    booking?: PortalStateResponse['requests'][number];
    requests: PortalStateResponse['requests'];
  }>('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function cancelBookingRequestApi(id: string) {
  return apiFetch<{ requests: PortalStateResponse['requests'] }>(
    `/api/bookings/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
}

export async function submitFamilyReviewApi(payload: {
  rating: number;
  comment: string;
  nurseName: string;
}) {
  return apiFetch<{ reviews: PortalStateResponse['reviews'] }>('/api/reviews', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateFamilyProfileApi(payload: {
  name: string;
  patientName: string;
  patientAge: number;
  relationship: string;
  neighborhood: string;
  address: string;
  primaryCondition: string;
  phone: string;
}) {
  return apiFetch<{ user: AuthUser }>('/api/family/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function sendMessageApi(threadId: string, text: string) {
  return apiFetch<{ threads: PortalStateResponse['threads'] }>(
    `/api/messages/${encodeURIComponent(threadId)}`,
    {
      method: 'POST',
      body: JSON.stringify({ text }),
    }
  );
}

export async function markThreadReadApi(threadId: string) {
  return apiFetch<{ threads: PortalStateResponse['threads'] }>(
    `/api/messages/${encodeURIComponent(threadId)}/read`,
    { method: 'POST' }
  );
}

export async function resetPortalDataApi() {
  return apiFetch<{ ok: boolean }>('/api/portal/reset', { method: 'POST' });
}
