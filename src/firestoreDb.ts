import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { app, auth, firebaseConfig } from './firebaseAuth';
import type {
  ActiveShift,
  AuthUser,
  BookingRequest,
  CareReport,
  EarningEntry,
  MessageThread,
  NurseDirectoryItem,
  NurseProfile,
  NurseSettings,
  PortalStateResponse,
  RequestStatus,
  ReviewItem,
  ScheduleShift,
  UserRole,
  WeeklyBarDay,
} from './types';

function createFirestoreClient() {
  const databaseId = firebaseConfig.firestoreDatabaseId || undefined;
  try {
    return initializeFirestore(
      app,
      { experimentalForceLongPolling: true },
      databaseId
    );
  } catch {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
}

export const db = createFirestoreClient();

async function testConnection() {
  if (!canUseFirestore()) {
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function canUseFirestore(): boolean {
  return Boolean(auth.currentUser && auth.currentUser.emailVerified);
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `doc-${Date.now()}`;
}

function clampStr(val: string | undefined, fallback: string, maxLen: number): string {
  const trimmed = (val ?? '').trim();
  if (!trimmed) return fallback.slice(0, maxLen);
  return trimmed.slice(0, maxLen);
}

function clampNum(val: number | undefined, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeUsername(raw: string | undefined, email: string): string {
  const candidate = (raw || email.split('@')[0] || 'care_user')
    .trim()
    .replace(/[^a-zA-Z0-9_.-]/g, '_')
    .slice(0, 32);
  if (candidate.length >= 3) return candidate;
  return `${candidate}_cn`.slice(0, 32);
}

function sanitizeInitials(raw: string | undefined, name: string): string {
  const trimmed = (raw || '').trim().slice(0, 4);
  if (trimmed) return trimmed;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase().slice(0, 4);
}

function buildValidFamilyContext(
  ctx: AuthUser['familyContext'] | undefined,
  fallbackName: string
) {
  return {
    patientName: clampStr(ctx?.patientName, `${fallbackName.split(' ')[0] || 'Family'} Patient`, 100),
    patientAge: clampNum(ctx?.patientAge, 50, 120, 50),
    relationship: clampStr(ctx?.relationship, 'Family Member', 64),
    neighborhood: clampStr(ctx?.neighborhood, 'Gulshan 2', 120),
    address: clampStr(ctx?.address, 'Gulshan 2, Dhaka', 240),
    primaryCondition: clampStr(
      ctx?.primaryCondition,
      'General Home Nursing & Daily Vitals',
      180
    ),
    phone: clampStr(ctx?.phone, '+880 1700-000000', 40),
  };
}

function defaultWeeklyDays(): WeeklyBarDay[] {
  return [
    { day: 'Mon', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' },
    { day: 'Tue', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' },
    { day: 'Wed', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' },
    { day: 'Thu', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' },
    { day: 'Fri', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' },
    { day: 'Sat', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' },
    { day: 'Sun', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' },
  ];
}

export interface StoredPortalProfileMeta {
  user: AuthUser;
  nurseMeta?: {
    licenseNumber?: string;
    hourlyRate?: number;
    location?: string;
    qualification?: string;
    title?: string;
    phone?: string;
    bio?: string;
  };
}

export async function fetchUserPortalProfileFromFirestore(
  uid: string,
  role: UserRole
): Promise<StoredPortalProfileMeta | null> {
  if (!canUseFirestore()) return null;
  const safeUid = sanitizeDocId(uid);
  const path = `users/${safeUid}/portals/${role}`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid, 'portals', role));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const user: AuthUser = {
      id: typeof data.uid === 'string' ? data.uid : safeUid,
      username: typeof data.username === 'string' ? data.username : 'carenest_user',
      email: typeof data.email === 'string' ? data.email : auth.currentUser?.email || '',
      name: typeof data.name === 'string' ? data.name : 'CareNest Member',
      role,
      verifiedLabel:
        typeof data.verifiedLabel === 'string'
          ? data.verifiedLabel
          : role === 'nurse'
            ? 'Verified RN'
            : 'Family Coordinator',
      gmailVerified: Boolean(data.gmailVerified ?? false),
      avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined,
      initials: typeof data.initials === 'string' ? data.initials : 'CN',
      location: typeof data.location === 'string' ? data.location : undefined,
      qualification: typeof data.qualification === 'string' ? data.qualification : undefined,
      familyContext:
        role === 'family' && data.familyContext && typeof data.familyContext === 'object'
          ? (data.familyContext as AuthUser['familyContext'])
          : undefined,
    };

    return {
      user,
      nurseMeta:
        role === 'nurse'
          ? {
              licenseNumber:
                typeof data.licenseNumber === 'string' ? data.licenseNumber : undefined,
              hourlyRate: typeof data.hourlyRate === 'number' ? data.hourlyRate : undefined,
              location: typeof data.location === 'string' ? data.location : undefined,
              qualification:
                typeof data.qualification === 'string' ? data.qualification : undefined,
              title: typeof data.title === 'string' ? data.title : undefined,
              phone: typeof data.phone === 'string' ? data.phone : undefined,
              bio: typeof data.bio === 'string' ? data.bio : undefined,
            }
          : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserPortalProfileToFirestore(
  user: AuthUser,
  nurseMeta?: {
    licenseNumber?: string;
    hourlyRate?: number;
    location?: string;
    qualification?: string;
    title?: string;
    phone?: string;
    bio?: string;
  }
): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const uid = sanitizeDocId(auth.currentUser.uid);
  const portalRole = user.role;
  const portalPath = `users/${uid}/portals/${portalRole}`;
  const portalRef = doc(db, 'users', uid, 'portals', portalRole);

  const email = clampStr(auth.currentUser.email || user.email, 'member@carenest.local', 160);
  const name = clampStr(user.name, 'CareNest Member', 100);
  const initials = sanitizeInitials(user.initials, name);
  const avatarUrl =
    user.avatarUrl && user.avatarUrl.trim().length > 0 && user.avatarUrl.trim().length <= 1000
      ? user.avatarUrl.trim()
      : undefined;

  try {
    const existingSnap = await getDoc(portalRef);

    if (!existingSnap.exists()) {
      const createPayload: Record<string, unknown> = {
        uid,
        role: portalRole,
        username: sanitizeUsername(user.username, email),
        email,
        name,
        verifiedLabel: clampStr(
          user.verifiedLabel,
          portalRole === 'nurse' ? 'Verified RN' : 'Family Coordinator',
          64
        ),
        gmailVerified: false,
        initials,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (avatarUrl) createPayload.avatarUrl = avatarUrl;

      if (portalRole === 'nurse') {
        createPayload.location = clampStr(
          nurseMeta?.location || user.location,
          'Gulshan 2',
          120
        );
        createPayload.qualification = clampStr(
          nurseMeta?.qualification || user.qualification,
          'B.Sc. in Nursing (Basic, BNMC Registered)',
          180
        );
        createPayload.licenseNumber = clampStr(nurseMeta?.licenseNumber, 'BNMC-RN-48219', 64);
        createPayload.hourlyRate = clampNum(nurseMeta?.hourlyRate, 100, 20000, 500);
        if (nurseMeta?.title?.trim()) {
          createPayload.title = clampStr(nurseMeta.title, 'Registered Nurse', 160);
        }
        if (nurseMeta?.phone !== undefined) {
          createPayload.phone = nurseMeta.phone.trim().slice(0, 40);
        }
        if (nurseMeta?.bio !== undefined) {
          createPayload.bio = nurseMeta.bio.trim().slice(0, 1000);
        }
      } else {
        createPayload.location = clampStr(
          user.familyContext?.neighborhood || user.location,
          'Gulshan 2',
          120
        );
        createPayload.familyContext = buildValidFamilyContext(user.familyContext, name);
        createPayload.phone = clampStr(user.familyContext?.phone, '+880 1700-000000', 40);
      }

      await setDoc(portalRef, createPayload);
    } else {
      const updatePayload: Record<string, unknown> = {
        name,
        initials,
        updatedAt: serverTimestamp(),
      };
      if (avatarUrl) updatePayload.avatarUrl = avatarUrl;

      if (portalRole === 'nurse') {
        if (nurseMeta?.location || user.location) {
          updatePayload.location = clampStr(
            nurseMeta?.location || user.location,
            'Gulshan 2',
            120
          );
        }
        if (nurseMeta?.qualification || user.qualification) {
          updatePayload.qualification = clampStr(
            nurseMeta?.qualification || user.qualification,
            'B.Sc. in Nursing (Basic, BNMC Registered)',
            180
          );
        }
        if (nurseMeta?.licenseNumber) {
          updatePayload.licenseNumber = clampStr(nurseMeta.licenseNumber, 'BNMC-RN-48219', 64);
        }
        if (typeof nurseMeta?.hourlyRate === 'number') {
          updatePayload.hourlyRate = clampNum(nurseMeta.hourlyRate, 100, 20000, 500);
        }
        if (nurseMeta?.title?.trim()) {
          updatePayload.title = clampStr(nurseMeta.title, 'Registered Nurse', 160);
        }
        if (nurseMeta?.phone !== undefined) {
          updatePayload.phone = nurseMeta.phone.trim().slice(0, 40);
        }
        if (nurseMeta?.bio !== undefined) {
          updatePayload.bio = nurseMeta.bio.trim().slice(0, 1000);
        }
      } else if (user.familyContext) {
        updatePayload.location = clampStr(user.familyContext.neighborhood, 'Gulshan 2', 120);
        updatePayload.familyContext = buildValidFamilyContext(user.familyContext, name);
        updatePayload.phone = clampStr(user.familyContext.phone, '+880 1700-000000', 40);
      }

      await updateDoc(portalRef, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, portalPath);
  }

  // After /users/{uid}/portals/nurse exists, ensure nurse directory + nurse state exist
  if (portalRole === 'nurse') {
    await ensureNurseDirectoryEntry(uid, {
      name,
      initials,
      avatarUrl,
      location: clampStr(nurseMeta?.location || user.location, 'Gulshan 2', 120),
      qualification: clampStr(
        nurseMeta?.qualification || user.qualification,
        'B.Sc. in Nursing (Basic, BNMC Registered)',
        180
      ),
      licenseNumber: clampStr(nurseMeta?.licenseNumber, 'BNMC-RN-48219', 64),
      hourlyRate: clampNum(nurseMeta?.hourlyRate, 100, 20000, 500),
    });
  }
}

async function ensureNurseDirectoryEntry(
  uid: string,
  info: {
    name: string;
    initials: string;
    avatarUrl?: string;
    location: string;
    qualification: string;
    licenseNumber: string;
    hourlyRate: number;
    available?: boolean;
  }
): Promise<void> {
  const dirPath = `nurseDirectory/${uid}`;
  const dirRef = doc(db, 'nurseDirectory', uid);
  try {
    const existing = await getDoc(dirRef);
    if (!existing.exists()) {
      const payload: Record<string, unknown> = {
        ownerUid: uid,
        name: clampStr(info.name, 'Registered Nurse', 100),
        initials: sanitizeInitials(info.initials, info.name),
        verifiedLabel: 'Verified RN',
        licenseNumber: clampStr(info.licenseNumber, 'BNMC-RN-48219', 64),
        location: clampStr(info.location, 'Gulshan 2', 120),
        qualification: clampStr(info.qualification, 'B.Sc. in Nursing (BNMC Registered)', 180),
        yearsExperience: 4,
        hourlyRate: clampNum(info.hourlyRate, 100, 20000, 500),
        rating: 5,
        reviewCount: 1,
        serviceAreas: [clampStr(info.location, 'Gulshan 2', 120)],
        specialties: [clampStr(info.qualification, 'Home Nursing', 120)],
        languages: ['English', 'Bengali'],
        available: info.available ?? true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (info.avatarUrl && info.avatarUrl.length <= 1000) {
        payload.avatarUrl = info.avatarUrl;
      }
      await setDoc(dirRef, payload);
    } else {
      const updatePayload: Record<string, unknown> = {
        name: clampStr(info.name, 'Registered Nurse', 100),
        initials: sanitizeInitials(info.initials, info.name),
        location: clampStr(info.location, 'Gulshan 2', 120),
        qualification: clampStr(info.qualification, 'B.Sc. in Nursing (BNMC Registered)', 180),
        hourlyRate: clampNum(info.hourlyRate, 100, 20000, 500),
        updatedAt: serverTimestamp(),
      };
      if (info.avatarUrl && info.avatarUrl.length <= 1000) {
        updatePayload.avatarUrl = info.avatarUrl;
      }
      if (typeof info.available === 'boolean') {
        updatePayload.available = info.available;
      }
      await updateDoc(dirRef, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, dirPath);
  }
}

export async function ensureNurseStateInFirestore(
  fallbackState: PortalStateResponse
): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const uid = sanitizeDocId(auth.currentUser.uid);
  const statePath = `nurseStates/${uid}`;
  const stateRef = doc(db, 'nurseStates', uid);

  try {
    const existing = await getDoc(stateRef);
    if (!existing.exists()) {
      await setDoc(stateRef, {
        ownerUid: uid,
        isNurseAvailable: fallbackState.isNurseAvailable,
        totalEarnings: Math.max(0, Number(fallbackState.totalEarnings) || 0),
        payoutAccountBalance: Math.max(0, Number(fallbackState.payoutAccountBalance) || 0),
        weeklyDays:
          Array.isArray(fallbackState.weeklyDays) && fallbackState.weeklyDays.length === 7
            ? fallbackState.weeklyDays
            : defaultWeeklyDays(),
        earningsLedger: (fallbackState.earningsLedger || []).slice(0, 50),
        activeShift: fallbackState.activeShift,
        schedule: (fallbackState.schedule || []).slice(0, 50),
        settings: fallbackState.settings,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, statePath);
  }
}

export async function persistNurseStateFields(fields: {
  isNurseAvailable?: boolean;
  totalEarnings?: number;
  payoutAccountBalance?: number;
  weeklyDays?: WeeklyBarDay[];
  earningsLedger?: EarningEntry[];
  activeShift?: ActiveShift;
  schedule?: ScheduleShift[];
  settings?: NurseSettings;
}): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const uid = sanitizeDocId(auth.currentUser.uid);
  const statePath = `nurseStates/${uid}`;
  const stateRef = doc(db, 'nurseStates', uid);

  try {
    const snap = await getDoc(stateRef);
    if (!snap.exists()) return;
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof fields.isNurseAvailable === 'boolean') {
      payload.isNurseAvailable = fields.isNurseAvailable;
    }
    if (typeof fields.totalEarnings === 'number') {
      payload.totalEarnings = Math.max(0, fields.totalEarnings);
    }
    if (typeof fields.payoutAccountBalance === 'number') {
      payload.payoutAccountBalance = Math.max(0, fields.payoutAccountBalance);
    }
    if (Array.isArray(fields.weeklyDays) && fields.weeklyDays.length === 7) {
      payload.weeklyDays = fields.weeklyDays;
    }
    if (Array.isArray(fields.earningsLedger)) {
      payload.earningsLedger = fields.earningsLedger.slice(0, 50);
    }
    if (fields.activeShift) {
      payload.activeShift = fields.activeShift;
    }
    if (Array.isArray(fields.schedule)) {
      payload.schedule = fields.schedule.slice(0, 50);
    }
    if (fields.settings) {
      payload.settings = fields.settings;
    }

    await updateDoc(stateRef, payload);

    if (typeof fields.isNurseAvailable === 'boolean') {
      const dirRef = doc(db, 'nurseDirectory', uid);
      const dirSnap = await getDoc(dirRef);
      if (dirSnap.exists()) {
        await updateDoc(dirRef, {
          available: fields.isNurseAvailable,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, statePath);
  }
}

export async function persistNurseProfileUpdate(profile: NurseProfile): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const uid = sanitizeDocId(auth.currentUser.uid);
  const portalPath = `users/${uid}/portals/nurse`;
  const portalRef = doc(db, 'users', uid, 'portals', 'nurse');
  try {
    const snap = await getDoc(portalRef);
    if (!snap.exists()) return;
    const name = clampStr(profile.name, 'Registered Nurse', 100);
    const initials = sanitizeInitials(undefined, name);
    const updatePayload: Record<string, unknown> = {
      name,
      initials,
      location: clampStr(profile.location, 'Gulshan 2', 120),
      qualification: clampStr(
        profile.qualification,
        'B.Sc. in Nursing (Basic, BNMC Registered)',
        180
      ),
      licenseNumber: clampStr(profile.licenseNumber, 'BNMC-RN-48219', 64),
      hourlyRate: clampNum(profile.hourlyRate, 100, 20000, 500),
      title: clampStr(profile.title, 'Registered Nurse', 160),
      phone: (profile.phone || '').trim().slice(0, 40),
      bio: (profile.bio || '').trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    };
    if (profile.avatarUrl && profile.avatarUrl.length <= 1000) {
      updatePayload.avatarUrl = profile.avatarUrl;
    }
    await updateDoc(portalRef, updatePayload);

    const dirRef = doc(db, 'nurseDirectory', uid);
    const dirSnap = await getDoc(dirRef);
    if (dirSnap.exists()) {
      const dirUpdate: Record<string, unknown> = {
        name,
        initials,
        location: clampStr(profile.location, 'Gulshan 2', 120),
        qualification: clampStr(
          profile.qualification,
          'B.Sc. in Nursing (Basic, BNMC Registered)',
          180
        ),
        hourlyRate: clampNum(profile.hourlyRate, 100, 20000, 500),
        serviceAreas:
          Array.isArray(profile.serviceAreas) && profile.serviceAreas.length > 0
            ? profile.serviceAreas.slice(0, 10).map((s) => clampStr(s, 'Dhaka', 120))
            : [clampStr(profile.location, 'Gulshan 2', 120)],
        specialties:
          Array.isArray(profile.specialties) && profile.specialties.length > 0
            ? profile.specialties.slice(0, 10).map((s) => clampStr(s, 'Home Nursing', 120))
            : [clampStr(profile.qualification, 'Home Nursing', 120)],
        updatedAt: serverTimestamp(),
      };
      if (profile.avatarUrl && profile.avatarUrl.length <= 1000) {
        dirUpdate.avatarUrl = profile.avatarUrl;
      }
      await updateDoc(dirRef, dirUpdate);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, portalPath);
  }
}

export async function persistFamilyProfileUpdate(user: AuthUser): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const uid = sanitizeDocId(auth.currentUser.uid);
  const portalPath = `users/${uid}/portals/family`;
  const portalRef = doc(db, 'users', uid, 'portals', 'family');
  try {
    const snap = await getDoc(portalRef);
    if (!snap.exists()) {
      await saveUserPortalProfileToFirestore(user);
      return;
    }
    const name = clampStr(user.name, 'CareNest Family', 100);
    const familyContext = buildValidFamilyContext(user.familyContext, name);
    await updateDoc(portalRef, {
      name,
      initials: sanitizeInitials(user.initials, name),
      location: familyContext.neighborhood,
      phone: familyContext.phone,
      familyContext,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, portalPath);
  }
}

export async function persistCreateBooking(booking: BookingRequest): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const uid = sanitizeDocId(auth.currentUser.uid);
  const bookingId = sanitizeDocId(booking.id);
  const path = `bookings/${bookingId}`;
  try {
    const payload: Record<string, unknown> = {
      bookingCode: clampStr(booking.bookingCode, `#CN-${Date.now()}`, 32),
      familyUid: uid,
      patientName: clampStr(booking.patientName, 'Patient', 100),
      patientAge: clampNum(booking.patientAge, 50, 120, 50),
      patientInitials: sanitizeInitials(booking.patientInitials, booking.patientName),
      familyContact: clampStr(booking.familyContact, 'Family Member', 100),
      nurseName: clampStr(booking.nurseName, 'Farhana Rahman, RN', 100),
      neighborhood: clampStr(booking.neighborhood, 'Gulshan 2', 120),
      address: clampStr(booking.address, 'Gulshan 2, Dhaka', 240),
      dateLabel: clampStr(booking.dateLabel, 'Scheduled Visit', 64),
      isoDate: clampStr(booking.isoDate, '2026-12-13', 32),
      timeRange: clampStr(booking.timeRange, '09:00 AM – 03:00 PM', 64),
      hours: clampNum(booking.hours, 1, 24, 6),
      ratePerHour: clampNum(booking.ratePerHour, 100, 20000, 500),
      totalPayout: Math.max(100, Number(booking.totalPayout) || 3000),
      careNotes: (booking.careNotes || '').trim().slice(0, 1000),
      careChecklist:
        Array.isArray(booking.careChecklist) && booking.careChecklist.length > 0
          ? booking.careChecklist.slice(0, 20).map((item) => clampStr(item, 'Care check', 200))
          : ['Morning vitals & blood pressure check'],
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (booking.patientAvatarUrl && booking.patientAvatarUrl.length <= 1000) {
      payload.patientAvatarUrl = booking.patientAvatarUrl;
    }
    await setDoc(doc(db, 'bookings', bookingId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistRespondBooking(
  bookingId: string,
  status: RequestStatus,
  nurseStateSnapshot: {
    schedule: ScheduleShift[];
    totalEarnings: number;
    payoutAccountBalance: number;
    weeklyDays: WeeklyBarDay[];
    earningsLedger: EarningEntry[];
  }
): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const uid = sanitizeDocId(auth.currentUser.uid);

  // Persist nurse schedule and earnings in owner-only nurseStates
  await persistNurseStateFields(nurseStateSnapshot);

  if (status !== 'accepted' && status !== 'declined') return;

  const safeId = sanitizeDocId(bookingId);
  const path = `bookings/${safeId}`;
  const ref = doc(db, 'bookings', safeId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data()?.status === 'pending') {
      await updateDoc(ref, {
        status,
        nurseUid: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistCancelBooking(bookingId: string): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const uid = sanitizeDocId(auth.currentUser.uid);
  const safeId = sanitizeDocId(bookingId);
  const path = `bookings/${safeId}`;
  const ref = doc(db, 'bookings', safeId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data()?.familyUid === uid && snap.data()?.status === 'pending') {
      await deleteDoc(ref);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function persistCareReport(report: CareReport): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const uid = sanitizeDocId(auth.currentUser.uid);
  const safeId = sanitizeDocId(report.id);
  const path = `careReports/${safeId}`;
  try {
    await setDoc(doc(db, 'careReports', safeId), {
      patientId: clampStr(report.patientId, 'pat-abdul', 128),
      patientName: clampStr(report.patientName, 'Patient', 100),
      familyContact: clampStr(report.familyContact, 'Family Member', 100),
      nurseUid: uid,
      nurseName: clampStr(report.nurseName, 'Registered Nurse', 100),
      shiftDate: clampStr(report.shiftDate, 'Today', 64),
      timeRange: clampStr(report.timeRange, '09:00 AM – 05:00 PM', 64),
      bloodPressure: clampStr(report.bloodPressure, '120/80', 32),
      heartRate: clampStr(report.heartRate, '72', 16),
      temperature: clampStr(report.temperature, '98.2', 24),
      bloodGlucose: clampStr(report.bloodGlucose, '106 mg/dL', 32),
      moodAndAppetite: clampStr(report.moodAndAppetite, 'Calm and cooperative', 200),
      medicationsGiven: Boolean(report.medicationsGiven),
      mobilityCompleted: Boolean(report.mobilityCompleted),
      summaryNotes: clampStr(report.summaryNotes, 'Vitals checked and recorded.', 1500),
      submittedAt: clampStr(report.submittedAt, 'Just now', 64),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistSendMessage(
  thread: MessageThread,
  entry: { id: string; sender: 'family' | 'nurse'; text: string; timestamp: string },
  role: UserRole
): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const uid = sanitizeDocId(auth.currentUser.uid);
  const safeThreadId = sanitizeDocId(thread.id);
  const safeEntryId = sanitizeDocId(entry.id);
  const threadPath = `messages/${safeThreadId}`;
  const threadRef = doc(db, 'messages', safeThreadId);

  try {
    const snap = await getDoc(threadRef);
    if (!snap.exists()) {
      const threadPayload: Record<string, unknown> = {
        familyUid: role === 'family' ? uid : 'carenest-family',
        familyName: clampStr(thread.familyName, 'Family Coordinator', 100),
        nurseName: clampStr(thread.nurseName, 'CareNest Nurse', 100),
        patientName: clampStr(thread.patientName, 'Patient', 100),
        neighborhood: clampStr(thread.neighborhood, 'Dhaka', 120),
        initials: sanitizeInitials(thread.initials, thread.familyName),
        unreadForNurse: Math.max(0, Number(thread.unreadForNurse) || 0),
        unreadForFamily: Math.max(0, Number(thread.unreadForFamily) || 0),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (role === 'nurse') {
        threadPayload.nurseUid = uid;
      }
      await setDoc(threadRef, threadPayload);
    } else {
      await updateDoc(threadRef, {
        unreadForNurse: Math.max(0, Number(thread.unreadForNurse) || 0),
        unreadForFamily: Math.max(0, Number(thread.unreadForFamily) || 0),
        updatedAt: serverTimestamp(),
      });
    }

    const entryPath = `messages/${safeThreadId}/entries/${safeEntryId}`;
    try {
      await setDoc(doc(db, 'messages', safeThreadId, 'entries', safeEntryId), {
        senderUid: uid,
        sender: role,
        text: clampStr(entry.text, 'Message', 1000),
        timestamp: clampStr(entry.timestamp, 'Just now', 64),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, entryPath);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, threadPath);
  }
}

export async function persistMarkThreadRead(thread: MessageThread): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const safeThreadId = sanitizeDocId(thread.id);
  const path = `messages/${safeThreadId}`;
  const ref = doc(db, 'messages', safeThreadId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      unreadForNurse: Math.max(0, Number(thread.unreadForNurse) || 0),
      unreadForFamily: Math.max(0, Number(thread.unreadForFamily) || 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistCreateReview(review: ReviewItem): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const uid = sanitizeDocId(auth.currentUser.uid);
  const safeId = sanitizeDocId(review.id);
  const path = `reviews/${safeId}`;
  try {
    // Note: reply MUST NOT be present on create per firestore.rules
    await setDoc(doc(db, 'reviews', safeId), {
      familyUid: uid,
      familyName: clampStr(review.familyName, 'Family Member', 100),
      patientName: clampStr(review.patientName, 'Patient', 100),
      nurseName: clampStr(review.nurseName, 'Farhana Rahman, RN', 100),
      neighborhood: clampStr(review.neighborhood, 'Gulshan 2', 120),
      dateLabel: clampStr(review.dateLabel, 'Today', 64),
      rating: clampNum(review.rating, 1, 5, 5),
      comment: clampStr(review.comment, 'Thank you for the attentive home care.', 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistReplyReview(reviewId: string, reply: string): Promise<void> {
  if (!canUseFirestore() || !auth.currentUser) return;
  const safeId = sanitizeDocId(reviewId);
  const path = `reviews/${safeId}`;
  const ref = doc(db, 'reviews', safeId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      reply: clampStr(reply, 'Thank you!', 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mergeById<T extends { id: string }>(cloudItems: T[], fallbackItems: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of fallbackItems) {
    map.set(item.id, item);
  }
  for (const item of cloudItems) {
    map.set(item.id, item);
  }
  return Array.from(map.values());
}

export async function loadFirestorePortalOverlay(
  fallback: PortalStateResponse
): Promise<PortalStateResponse> {
  if (!canUseFirestore() || !auth.currentUser) {
    return fallback;
  }

  const uid = sanitizeDocId(auth.currentUser.uid);
  const role = fallback.user.role;
  const next: PortalStateResponse = { ...fallback };

  // 1. Ensure user portal profile exists in Firestore and merge saved fields
  let storedProfile = await fetchUserPortalProfileFromFirestore(uid, role);
  if (!storedProfile) {
    await saveUserPortalProfileToFirestore(
      fallback.user,
      role === 'nurse'
        ? {
            licenseNumber: fallback.nurseProfile.licenseNumber,
            hourlyRate: fallback.nurseProfile.hourlyRate,
            location: fallback.nurseProfile.location,
            qualification: fallback.nurseProfile.qualification,
            title: fallback.nurseProfile.title,
            phone: fallback.nurseProfile.phone,
            bio: fallback.nurseProfile.bio,
          }
        : undefined
    );
    storedProfile = await fetchUserPortalProfileFromFirestore(uid, role);
  }

  if (storedProfile) {
    next.user = {
      ...next.user,
      name: storedProfile.user.name || next.user.name,
      initials: storedProfile.user.initials || next.user.initials,
      avatarUrl: storedProfile.user.avatarUrl || next.user.avatarUrl,
      location: storedProfile.user.location || next.user.location,
      qualification: storedProfile.user.qualification || next.user.qualification,
      familyContext: storedProfile.user.familyContext || next.user.familyContext,
    };
    if (role === 'nurse' && storedProfile.nurseMeta) {
      next.nurseProfile = {
        ...next.nurseProfile,
        name: storedProfile.user.name || next.nurseProfile.name,
        email: storedProfile.user.email || next.nurseProfile.email,
        avatarUrl: storedProfile.user.avatarUrl || next.nurseProfile.avatarUrl,
        location: storedProfile.nurseMeta.location || next.nurseProfile.location,
        qualification: storedProfile.nurseMeta.qualification || next.nurseProfile.qualification,
        licenseNumber: storedProfile.nurseMeta.licenseNumber || next.nurseProfile.licenseNumber,
        hourlyRate: storedProfile.nurseMeta.hourlyRate || next.nurseProfile.hourlyRate,
        title: storedProfile.nurseMeta.title || next.nurseProfile.title,
        phone: storedProfile.nurseMeta.phone ?? next.nurseProfile.phone,
        bio: storedProfile.nurseMeta.bio ?? next.nurseProfile.bio,
      };
    }
  }

  // 2. Load Nurse Directory (public to verified signed-in users)
  try {
    const dirSnap = await getDocs(query(collection(db, 'nurseDirectory'), limit(50)));
    const cloudNurses: NurseDirectoryItem[] = dirSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        name: String(data.name || 'Registered Nurse'),
        initials: String(data.initials || 'RN'),
        avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined,
        verifiedLabel: String(data.verifiedLabel || 'Verified RN'),
        licenseNumber: String(data.licenseNumber || 'BNMC-RN'),
        location: String(data.location || 'Gulshan 2'),
        qualification: String(data.qualification || 'B.Sc. in Nursing'),
        yearsExperience: Number(data.yearsExperience || 4),
        hourlyRate: Number(data.hourlyRate || 500),
        rating: Number(data.rating || 5),
        reviewCount: Number(data.reviewCount || 1),
        serviceAreas: Array.isArray(data.serviceAreas)
          ? (data.serviceAreas as string[])
          : ['Gulshan 2'],
        specialties: Array.isArray(data.specialties)
          ? (data.specialties as string[])
          : ['Home Nursing'],
        languages: Array.isArray(data.languages)
          ? (data.languages as string[])
          : ['English', 'Bengali'],
        available: Boolean(data.available ?? true),
      };
    });
    if (cloudNurses.length > 0) {
      const seenNames = new Set(cloudNurses.map((n) => n.name.toLowerCase()));
      next.nurseDirectory = [
        ...cloudNurses,
        ...fallback.nurseDirectory.filter((n) => !seenNames.has(n.name.toLowerCase())),
      ];
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'nurseDirectory');
  }

  // 3. If Nurse, ensure & load /nurseStates/{uid}
  if (role === 'nurse') {
    await ensureNurseStateInFirestore(next);
    const statePath = `nurseStates/${uid}`;
    try {
      const stateSnap = await getDoc(doc(db, 'nurseStates', uid));
      if (stateSnap.exists()) {
        const s = stateSnap.data() as Record<string, unknown>;
        if (typeof s.isNurseAvailable === 'boolean') {
          next.isNurseAvailable = s.isNurseAvailable;
        }
        if (typeof s.totalEarnings === 'number') {
          next.totalEarnings = s.totalEarnings;
        }
        if (typeof s.payoutAccountBalance === 'number') {
          next.payoutAccountBalance = s.payoutAccountBalance;
        }
        if (Array.isArray(s.weeklyDays) && s.weeklyDays.length === 7) {
          next.weeklyDays = s.weeklyDays as WeeklyBarDay[];
        }
        if (Array.isArray(s.earningsLedger)) {
          next.earningsLedger = s.earningsLedger as EarningEntry[];
        }
        if (s.activeShift && typeof s.activeShift === 'object') {
          next.activeShift = s.activeShift as ActiveShift;
        }
        if (Array.isArray(s.schedule)) {
          next.schedule = s.schedule as ScheduleShift[];
        }
        if (s.settings && typeof s.settings === 'object') {
          next.settings = s.settings as NurseSettings;
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, statePath);
    }
  }

  // 4. Load Scoped Bookings
  try {
    const bookingsQ =
      role === 'nurse'
        ? query(collection(db, 'bookings'), limit(50))
        : query(collection(db, 'bookings'), where('familyUid', '==', uid), limit(50));
    const bookingsSnap = await getDocs(bookingsQ);
    const cloudBookings: BookingRequest[] = bookingsSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        bookingCode: String(data.bookingCode || `#CN-${d.id.slice(0, 4)}`),
        patientName: String(data.patientName || 'Patient'),
        patientAge: Number(data.patientAge || 70),
        patientInitials: String(data.patientInitials || 'CN'),
        patientAvatarUrl:
          typeof data.patientAvatarUrl === 'string' ? data.patientAvatarUrl : undefined,
        familyContact: String(data.familyContact || 'Family Member'),
        nurseName: typeof data.nurseName === 'string' ? data.nurseName : undefined,
        neighborhood: String(data.neighborhood || 'Gulshan 2'),
        address: String(data.address || 'Dhaka'),
        dateLabel: String(data.dateLabel || 'Scheduled'),
        isoDate: String(data.isoDate || '2026-12-13'),
        timeRange: String(data.timeRange || '09:00 AM – 03:00 PM'),
        hours: Number(data.hours || 6),
        ratePerHour: Number(data.ratePerHour || 500),
        totalPayout: Number(data.totalPayout || 3000),
        careNotes: typeof data.careNotes === 'string' ? data.careNotes : undefined,
        careChecklist: Array.isArray(data.careChecklist)
          ? (data.careChecklist as string[])
          : ['Routine vitals check'],
        status: (data.status as RequestStatus) || 'pending',
      };
    });
    if (cloudBookings.length > 0) {
      next.requests = mergeById(cloudBookings, fallback.requests);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }

  // 5. Load Scoped Care Reports
  try {
    const reportsQ =
      role === 'nurse'
        ? query(collection(db, 'careReports'), limit(50))
        : query(collection(db, 'careReports'), where('familyUid', '==', uid), limit(50));
    const reportsSnap = await getDocs(reportsQ);
    const cloudReports: CareReport[] = reportsSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        patientId: String(data.patientId || 'pat-abdul'),
        patientName: String(data.patientName || 'Patient'),
        familyContact: String(data.familyContact || 'Family Member'),
        nurseName: typeof data.nurseName === 'string' ? data.nurseName : undefined,
        shiftDate: String(data.shiftDate || 'Today'),
        timeRange: String(data.timeRange || '09:00 AM – 05:00 PM'),
        bloodPressure: String(data.bloodPressure || '120/80'),
        heartRate: String(data.heartRate || '72'),
        temperature: String(data.temperature || '98.2'),
        bloodGlucose: String(data.bloodGlucose || '106 mg/dL'),
        moodAndAppetite: String(data.moodAndAppetite || 'Calm'),
        medicationsGiven: Boolean(data.medicationsGiven),
        mobilityCompleted: Boolean(data.mobilityCompleted),
        summaryNotes: String(data.summaryNotes || ''),
        submittedAt: String(data.submittedAt || 'Just now'),
      };
    });
    if (cloudReports.length > 0) {
      next.reports = mergeById(cloudReports, fallback.reports);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'careReports');
  }

  // 6. Load Scoped Message Threads & Entries
  try {
    const threadsQ =
      role === 'nurse'
        ? query(collection(db, 'messages'), limit(50))
        : query(collection(db, 'messages'), where('familyUid', '==', uid), limit(50));
    const threadsSnap = await getDocs(threadsQ);
    if (!threadsSnap.empty) {
      const cloudThreads: MessageThread[] = await Promise.all(
        threadsSnap.docs.map(async (d) => {
          const data = d.data() as Record<string, unknown>;
          const entriesPath = `messages/${d.id}/entries`;
          let entries: MessageThread['messages'] = [];
          try {
            const entriesSnap = await getDocs(
              query(collection(db, 'messages', d.id, 'entries'), orderBy('createdAt', 'asc'), limit(50))
            );
            entries = entriesSnap.docs.map((eDoc) => {
              const ed = eDoc.data() as Record<string, unknown>;
              return {
                id: eDoc.id,
                sender: ed.sender === 'nurse' ? 'nurse' : 'family',
                text: String(ed.text || ''),
                timestamp: String(ed.timestamp || 'Just now'),
              };
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.LIST, entriesPath);
          }

          const fallbackMatch = fallback.threads.find((t) => t.id === d.id);
          return {
            id: d.id,
            familyName: String(data.familyName || fallbackMatch?.familyName || 'Family'),
            nurseName: String(data.nurseName || fallbackMatch?.nurseName || 'Nurse'),
            patientName: String(data.patientName || fallbackMatch?.patientName || 'Patient'),
            neighborhood: String(data.neighborhood || fallbackMatch?.neighborhood || 'Dhaka'),
            initials: String(data.initials || fallbackMatch?.initials || 'CN'),
            unreadForNurse: Number(data.unreadForNurse || 0),
            unreadForFamily: Number(data.unreadForFamily || 0),
            messages: entries.length > 0 ? entries : fallbackMatch?.messages || [],
          };
        })
      );
      next.threads = mergeById(cloudThreads, fallback.threads);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'messages');
  }

  // 7. Load Care Reviews
  try {
    const reviewsSnap = await getDocs(query(collection(db, 'reviews'), limit(50)));
    const cloudReviews: ReviewItem[] = reviewsSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        familyName: String(data.familyName || 'Family Member'),
        patientName: String(data.patientName || 'Patient'),
        nurseName: typeof data.nurseName === 'string' ? data.nurseName : undefined,
        neighborhood: String(data.neighborhood || 'Dhaka'),
        dateLabel: String(data.dateLabel || 'Recent'),
        rating: Number(data.rating || 5),
        comment: String(data.comment || ''),
        reply: typeof data.reply === 'string' ? data.reply : undefined,
      };
    });
    if (cloudReviews.length > 0) {
      next.reviews = mergeById(cloudReviews, fallback.reviews);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }

  // Ensure Timestamp is referenced cleanly if needed for date conversion
  void Timestamp;

  return next;
}
