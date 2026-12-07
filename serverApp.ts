import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

export type UserRole = 'nurse' | 'family';

export interface FamilyContext {
  patientName: string;
  patientAge: number;
  relationship: string;
  neighborhood: string;
  address: string;
  primaryCondition: string;
  phone: string;
}

export interface StoredUser {
  id: string;
  username: string;
  email: string;
  name: string;
  role: UserRole;
  verifiedLabel: string;
  gmailVerified: boolean;
  avatarUrl?: string;
  initials: string;
  passwordSalt: string;
  passwordHash: string;
  familyContext?: FamilyContext;
  nurseMeta?: {
    licenseNumber: string;
    hourlyRate: number;
    location: string;
    qualification: string;
  };
}

interface SanitizedUser {
  id: string;
  username: string;
  email: string;
  name: string;
  role: UserRole;
  verifiedLabel: string;
  gmailVerified: boolean;
  avatarUrl?: string;
  initials: string;
  location?: string;
  qualification?: string;
  familyContext?: FamilyContext;
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
}

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24;

function loadFirebaseApiKey(): string {
  if (process.env.FIREBASE_API_KEY) return process.env.FIREBASE_API_KEY;
  const candidatePaths = [
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const cfgPath of candidatePaths) {
    try {
      if (!fs.existsSync(cfgPath)) continue;
      const raw = fs.readFileSync(cfgPath, 'utf8');
      const parsed = JSON.parse(raw) as { apiKey?: string };
      if (parsed.apiKey) return parsed.apiKey;
    } catch {
      // Try next candidate
    }
  }
  return '';
}

const FIREBASE_API_KEY = loadFirebaseApiKey();

const NURSE_AVATAR_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrDrBNhNSrZ9PoH2uF08kECqKkqPkBZ0NukMONgAWGpazrVEMrwwVSfokivBj8u84nB5Ar8mwpu2Y0XxTc4-4wsNrzqohYsqhfTfHBG5NmCAZZhQwsrf95VUESdWNrMrEvEOXNN4VhHwEED1X17sJqa-dqXQXJHetuRPaGdtCPDPhukdTjoW_bBfTq8-Ypy6JpURMnS1-uwd2YMgrA4nDzJzIkNKwYanqlRmMGyGXTi5Fet5UJGsQY0';

const ABDUL_AVATAR_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrBHyeJT-2RbFyqBK-oOsO_UJNSLpEtKkG7eFs7y8D6LK9jP00H2KqICOG5zvuvsQAPC6xFTlgd_ftRYqn6c8dzMOPswBAYJdsh-RWD5IcJxIYmlEIRr8eKmgmB6rceYk0FKSB84gmG90T1UfMIMFUFMb5abXuPlcdtyXUYmVPXaeCzAklxJECkY_Kp81nzhOSLv7WaQ9AUo07bDVAKAOvPPUNpUFvdQCzvcnspcME-tX40XhvzZkZ3W';

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function makeInitials(name: string): string {
  const parts = name
    .replace(/,\s*RN$/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function sanitizeUser(user: StoredUser): SanitizedUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    name: user.name,
    role: user.role,
    verifiedLabel: user.verifiedLabel,
    gmailVerified: user.gmailVerified,
    avatarUrl: user.avatarUrl,
    initials: user.initials,
    location: user.nurseMeta?.location,
    qualification: user.nurseMeta?.qualification,
    familyContext: user.familyContext,
  };
}

function signToken(user: StoredUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      role: user.role,
      exp: Date.now() + SESSION_TTL_MS,
      profile: sanitizeUser(user),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(
  token: string
): { sub: string; role: UserRole; exp: number; profile?: SanitizedUser } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const actualBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (actualBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(actualBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub: string;
      role: UserRole;
      exp: number;
      profile?: SanitizedUser;
    };
    if (!parsed.sub || !parsed.role || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

const USERS_STORE_PATH = path.join(os.tmpdir(), 'carenest-users-v1.json');

const users = new Map<string, StoredUser>();
const usersByUsername = new Map<string, StoredUser>();

function userEmailKey(role: UserRole, email: string): string {
  return `${role}:${email.trim().toLowerCase()}`;
}

function loadUsersFromDisk() {
  try {
    if (!fs.existsSync(USERS_STORE_PATH)) return;
    const raw = fs.readFileSync(USERS_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoredUser[];
    if (!Array.isArray(parsed)) return;
    for (const u of parsed) {
      if (u && u.id && u.email && u.username && (u.role === 'nurse' || u.role === 'family')) {
        users.set(userEmailKey(u.role, u.email), u);
        usersByUsername.set(u.username.toLowerCase(), u);
      }
    }
  } catch {
    // Start with empty user store if disk cache is unreadable
  }
}

function saveUsersToDisk() {
  try {
    fs.writeFileSync(
      USERS_STORE_PATH,
      JSON.stringify(Array.from(users.values())),
      { encoding: 'utf8', mode: 0o600 }
    );
  } catch {
    // Non-fatal if temp directory is read-only
  }
}

loadUsersFromDisk();

function restoreUserFromTokenProfile(profile: SanitizedUser): StoredUser {
  const restored: StoredUser = {
    id: profile.id,
    username: profile.username,
    email: profile.email,
    name: profile.name,
    role: profile.role,
    verifiedLabel: profile.verifiedLabel,
    gmailVerified: profile.gmailVerified,
    avatarUrl: profile.avatarUrl,
    initials: profile.initials,
    passwordSalt: '',
    passwordHash: '',
    ...(profile.role === 'family'
      ? { familyContext: profile.familyContext }
      : {
          nurseMeta: {
            licenseNumber: 'BNMC-RN-48219',
            hourlyRate: 500,
            location: profile.location || 'Gulshan 2',
            qualification:
              profile.qualification || 'B.Sc. in Nursing (Basic, BNMC Registered)',
          },
        }),
  };
  users.set(userEmailKey(restored.role, restored.email), restored);
  usersByUsername.set(restored.username.toLowerCase(), restored);
  return restored;
}

function createInitialPortalData() {
  return {
    isNurseAvailable: true,
    nurseProfile: {
      name: 'Farhana Rahman, RN',
      title: 'Registered Nurse · Geriatric & Post-Op Home Care',
      verifiedLabel: 'Verified RN',
      avatarUrl: NURSE_AVATAR_URL,
      licenseNumber: 'BNMC-RN-48219',
      location: 'Gulshan 2',
      qualification: 'B.Sc. in Nursing (Basic, BNMC Registered)',
      yearsExperience: 7,
      hourlyRate: 500,
      serviceAreas: ['Gulshan 2', 'Banani', 'Baridhara', 'Dhanmondi'],
      specialties: [
        'Post-Surgical Recovery',
        'Hypertension & Diabetes Monitoring',
        'Mobility & Physical Assistance',
        'Medication Management',
      ],
      languages: ['English', 'Bengali'],
      bio: 'Compassionate Registered Nurse with 7 years of hospital ICU and home-based geriatric care experience across Dhaka. Focused on clear daily reporting for families and steady patient recovery.',
      email: 'farhana.rahman@gmail.com',
      phone: '+880 1711-482910',
    },
    nurseDirectory: [
      {
        id: 'nurse-farhana',
        name: 'Farhana Rahman, RN',
        initials: 'FR',
        avatarUrl: NURSE_AVATAR_URL as string | undefined,
        verifiedLabel: 'Verified RN',
        licenseNumber: 'BNMC-RN-48219',
        location: 'Gulshan 2',
        qualification: 'B.Sc. in Nursing (Basic, BNMC Registered)',
        yearsExperience: 7,
        hourlyRate: 500,
        rating: 4.9,
        reviewCount: 124,
        serviceAreas: ['Gulshan 2', 'Banani', 'Baridhara', 'Dhanmondi'],
        specialties: ['Geriatric Care', 'Hypertension', 'Mobility Support'],
        languages: ['English', 'Bengali'],
        available: true,
      },
      {
        id: 'nurse-nusrat',
        name: 'Nusrat Jahan, RN',
        initials: 'NJ',
        avatarUrl: undefined as string | undefined,
        verifiedLabel: 'Verified RN',
        licenseNumber: 'BNMC-RN-51904',
        location: 'Banani',
        qualification: 'Registered Nurse (RN) — Post-Surgical & Wound Care Specialist',
        yearsExperience: 5,
        hourlyRate: 450,
        rating: 4.8,
        reviewCount: 78,
        serviceAreas: ['Banani', 'Gulshan 1', 'Uttara (Sectors 1–7)'],
        specialties: ['Post-Op Recovery', 'Wound Dressing', 'Physiotherapy Assist'],
        languages: ['English', 'Bengali'],
        available: true,
      },
      {
        id: 'nurse-mahmudul',
        name: 'Mahmudul Hasan, RN',
        initials: 'MH',
        avatarUrl: undefined as string | undefined,
        verifiedLabel: 'Verified RN',
        licenseNumber: 'BNMC-RN-44012',
        location: 'Dhanmondi',
        qualification: 'M.Sc. in Nursing / MSN (Medical-Surgical & Geriatric)',
        yearsExperience: 9,
        hourlyRate: 550,
        rating: 4.9,
        reviewCount: 142,
        serviceAreas: ['Dhanmondi', 'Baridhara', 'Gulshan 2'],
        specialties: ['Cardiac Rehab', 'Insulin Therapy', 'ICU Step-Down'],
        languages: ['English', 'Bengali'],
        available: true,
      },
    ],
    requests: [
      {
        id: 'req-4109',
        bookingCode: '#CN-4109',
        patientName: 'Abdul Karim',
        patientAge: 76,
        patientInitials: 'AK',
        patientAvatarUrl: ABDUL_AVATAR_URL as string | undefined,
        familyContact: 'Tariq Mahmud',
        familyEmail: 'tariq@carenest.health' as string | undefined,
        nurseName: 'Farhana Rahman, RN',
        neighborhood: 'Gulshan 2',
        address: 'House 14, Road 71, Gulshan 2',
        dateLabel: 'Tue, Dec 08, 2026',
        isoDate: '2026-12-08',
        timeRange: '09:00 AM – 05:00 PM (8 hrs)',
        hours: 8,
        ratePerHour: 500,
        totalPayout: 4000,
        careNotes:
          'Care notes: Morning medication reminders, 20-minute indoor walk, and evening blood pressure log.',
        careChecklist: [
          'Morning antihypertensive medication at 09:30 AM',
          '20-minute assisted indoor walk before lunch',
          'Evening blood pressure & pulse check at 04:30 PM',
        ],
        status: 'pending' as 'pending' | 'accepted' | 'declined',
      },
      {
        id: 'req-4112',
        bookingCode: '#CN-4112',
        patientName: 'Rehana Chowdhury',
        patientAge: 81,
        patientInitials: 'SC',
        familyContact: 'Samira Chowdhury',
        nurseName: 'Farhana Rahman, RN',
        neighborhood: 'Banani',
        address: 'Apt 4B, Road 11, Banani',
        dateLabel: 'Thu, Dec 10, 2026',
        isoDate: '2026-12-10',
        timeRange: '10:00 AM – 04:00 PM (6 hrs)',
        hours: 6,
        ratePerHour: 500,
        totalPayout: 3000,
        careNotes:
          'Care notes: Post-knee replacement dressing inspection, hydration tracking, and afternoon physiotherapy exercises.',
        careChecklist: [
          'Inspect knee surgical dressing for dryness',
          'Guided range-of-motion exercises at 11:30 AM',
          'Hydration and afternoon pain score log',
        ],
        status: 'pending' as 'pending' | 'accepted' | 'declined',
      },
      {
        id: 'req-4115',
        bookingCode: '#CN-4115',
        patientName: 'Kamrul Hasan',
        patientAge: 72,
        patientInitials: 'KH',
        familyContact: 'Nadia Hasan',
        nurseName: 'Farhana Rahman, RN',
        neighborhood: 'Baridhara',
        address: 'Plot 22, Park Road, Baridhara',
        dateLabel: 'Fri, Dec 11, 2026',
        isoDate: '2026-12-11',
        timeRange: '08:30 AM – 02:30 PM (6 hrs)',
        hours: 6,
        ratePerHour: 500,
        totalPayout: 3000,
        careNotes:
          'Care notes: Fasting blood glucose measurement, insulin timing verification, and midday meal intake notes.',
        careChecklist: [
          'Pre-breakfast blood glucose reading',
          'Verify morning insulin dose & meal timing',
          'Midday vitals check and family update note',
        ],
        status: 'pending' as 'pending' | 'accepted' | 'declined',
      },
    ],
    activeShift: {
      id: 'shift-active-1',
      patientId: 'pat-abdul',
      patientName: 'Abdul Karim',
      patientAge: 76,
      patientAvatarUrl: ABDUL_AVATAR_URL,
      nurseName: 'Farhana Rahman, RN',
      nurseAvatarUrl: NURSE_AVATAR_URL,
      familyContact: 'Tariq Mahmud',
      neighborhood: 'Gulshan 2',
      address: 'House 14, Road 71, Gulshan 2',
      dateLabel: 'Sat, Dec 05, 2026',
      timeRange: '09:00 AM – 05:00 PM',
      clockedIn: true,
      clockInTime: '08:56 AM',
      elapsedMinutes: 254,
      locationVerified: true,
      shiftPayout: 4000,
      tasks: [
        {
          id: 'task-1',
          label: 'Morning blood pressure & pulse baseline',
          scheduledTime: '09:15 AM',
          completed: true,
        },
        {
          id: 'task-2',
          label: 'Morning medication reminders (Amlodipine 5mg)',
          scheduledTime: '09:30 AM',
          completed: true,
        },
        {
          id: 'task-3',
          label: '20-minute assisted indoor walk',
          scheduledTime: '11:30 AM',
          completed: true,
        },
        {
          id: 'task-4',
          label: 'Afternoon hydration & light snack check',
          scheduledTime: '02:30 PM',
          completed: false,
        },
        {
          id: 'task-5',
          label: 'Evening blood pressure log & family handoff report',
          scheduledTime: '04:30 PM',
          completed: false,
        },
      ],
    },
    patients: [
      {
        id: 'pat-abdul',
        name: 'Abdul Karim',
        age: 76,
        initials: 'AK',
        avatarUrl: ABDUL_AVATAR_URL,
        familyContact: 'Tariq Mahmud',
        familyPhone: '+880 1712-903411',
        neighborhood: 'Gulshan 2',
        primaryCondition: 'Essential Hypertension & Mild Mobility Support',
        mobilityLevel: 'Walks indoors with light supervision',
        medications: ['Amlodipine 5mg (09:30 AM)', 'Atorvastatin 10mg (08:00 PM)'],
        lastVitals: {
          bloodPressure: '128/78 mmHg',
          heartRate: 72,
          temperature: '98.2 °F',
          spo2: 98,
          recordedAt: 'Today, 09:15 AM',
        },
        nextShift: 'Today, 09:00 AM – 05:00 PM',
      },
      {
        id: 'pat-rehana',
        name: 'Rehana Chowdhury',
        age: 81,
        initials: 'RC',
        familyContact: 'Samira Chowdhury',
        familyPhone: '+880 1819-334820',
        neighborhood: 'Banani',
        primaryCondition: 'Post-Knee Arthroplasty Recovery (Week 3)',
        mobilityLevel: 'Walker-assisted short corridors',
        medications: ['Acetaminophen 500mg PRN', 'Calcium + Vitamin D3 (Lunch)'],
        lastVitals: {
          bloodPressure: '122/74 mmHg',
          heartRate: 76,
          temperature: '98.4 °F',
          spo2: 97,
          recordedAt: 'Dec 03, 03:45 PM',
        },
        nextShift: 'Pending Confirmation (Thu, Dec 10)',
      },
      {
        id: 'pat-salma',
        name: 'Salma Begum',
        age: 74,
        initials: 'SB',
        familyContact: 'Farid Ahmed',
        familyPhone: '+880 1911-740299',
        neighborhood: 'Dhanmondi',
        primaryCondition: 'Type 2 Diabetes & Routine Wellness Checks',
        mobilityLevel: 'Independent indoors',
        medications: ['Metformin 500mg (Breakfast & Dinner)'],
        lastVitals: {
          bloodPressure: '118/76 mmHg',
          heartRate: 70,
          temperature: '98.1 °F',
          spo2: 99,
          recordedAt: 'Dec 04, 04:00 PM',
        },
        nextShift: 'Mon, Dec 07, 09:00 AM – 03:00 PM',
      },
      {
        id: 'pat-kamrul',
        name: 'Kamrul Hasan',
        age: 72,
        initials: 'KH',
        familyContact: 'Nadia Hasan',
        familyPhone: '+880 1755-881204',
        neighborhood: 'Baridhara',
        primaryCondition: 'Insulin-Managed Diabetes & Cardiac Rehab',
        mobilityLevel: 'Independent with cane outdoors',
        medications: ['Insulin Glargine 14U (Morning)', 'Aspirin 75mg (Lunch)'],
        lastVitals: {
          bloodPressure: '130/80 mmHg',
          heartRate: 74,
          temperature: '98.3 °F',
          spo2: 98,
          recordedAt: 'Dec 02, 01:30 PM',
        },
        nextShift: 'Pending Confirmation (Fri, Dec 11)',
      },
    ],
    reports: [
      {
        id: 'rep-105',
        patientId: 'pat-abdul',
        patientName: 'Abdul Karim',
        familyContact: 'Tariq Mahmud',
        nurseName: 'Farhana Rahman, RN',
        shiftDate: 'Thu, Dec 03, 2026',
        timeRange: '09:00 AM – 05:00 PM',
        bloodPressure: '126/78',
        heartRate: '71',
        temperature: '98.2',
        bloodGlucose: '106 mg/dL',
        moodAndAppetite: 'Alert, cheerful, finished lunch and evening tea',
        medicationsGiven: true,
        mobilityCompleted: true,
        summaryNotes:
          'Blood pressure remained steady throughout the afternoon. Completed 20-minute corridor walk with strong balance.',
        submittedAt: 'Dec 03, 05:04 PM',
      },
      {
        id: 'rep-104',
        patientId: 'pat-salma',
        patientName: 'Salma Begum',
        familyContact: 'Farid Ahmed',
        nurseName: 'Farhana Rahman, RN',
        shiftDate: 'Fri, Dec 04, 2026',
        timeRange: '09:00 AM – 03:00 PM',
        bloodPressure: '118/76',
        heartRate: '70',
        temperature: '98.1',
        bloodGlucose: '112 mg/dL',
        moodAndAppetite: 'Alert, cheerful, finished 90% of lunch',
        medicationsGiven: true,
        mobilityCompleted: true,
        summaryNotes:
          'Completed morning glucose check prior to breakfast. Walked 15 minutes in courtyard without fatigue. Family briefed before departure.',
        submittedAt: 'Dec 04, 03:08 PM',
      },
      {
        id: 'rep-103',
        patientId: 'pat-rehana',
        patientName: 'Rehana Chowdhury',
        familyContact: 'Samira Chowdhury',
        nurseName: 'Farhana Rahman, RN',
        shiftDate: 'Thu, Dec 03, 2026',
        timeRange: '10:00 AM – 04:00 PM',
        bloodPressure: '122/74',
        heartRate: '76',
        temperature: '98.4',
        bloodGlucose: '104 mg/dL',
        moodAndAppetite: 'Comfortable, mild stiffness after exercise',
        medicationsGiven: true,
        mobilityCompleted: true,
        summaryNotes:
          'Surgical incision clean and dry with no redness or swelling. Assisted with knee flexion exercises per physiotherapist sheet; applied ice pack for 15 minutes afterward.',
        submittedAt: 'Dec 03, 04:05 PM',
      },
    ],
    schedule: [
      {
        id: 'sch-1',
        bookingCode: '#CN-4098',
        patientName: 'Abdul Karim',
        familyContact: 'Tariq Mahmud',
        nurseName: 'Farhana Rahman, RN',
        neighborhood: 'Gulshan 2',
        isoDate: '2026-12-05',
        dateLabel: 'Today · Sat, Dec 05, 2026',
        timeRange: '09:00 AM – 05:00 PM',
        hours: 8,
        payout: 4000,
        status: 'in-progress' as 'in-progress' | 'upcoming' | 'completed',
      },
      {
        id: 'sch-2',
        bookingCode: '#CN-4101',
        patientName: 'Salma Begum',
        familyContact: 'Farid Ahmed',
        nurseName: 'Farhana Rahman, RN',
        neighborhood: 'Dhanmondi',
        isoDate: '2026-12-07',
        dateLabel: 'Mon, Dec 07, 2026',
        timeRange: '09:00 AM – 03:00 PM',
        hours: 6,
        payout: 3000,
        status: 'upcoming' as 'in-progress' | 'upcoming' | 'completed',
      },
      {
        id: 'sch-3',
        bookingCode: '#CN-4104',
        patientName: 'Abdul Karim',
        familyContact: 'Tariq Mahmud',
        nurseName: 'Farhana Rahman, RN',
        neighborhood: 'Gulshan 2',
        isoDate: '2026-12-09',
        dateLabel: 'Wed, Dec 09, 2026',
        timeRange: '09:00 AM – 05:00 PM',
        hours: 8,
        payout: 4000,
        status: 'upcoming' as 'in-progress' | 'upcoming' | 'completed',
      },
      {
        id: 'sch-4',
        bookingCode: '#CN-4106',
        patientName: 'Rehana Chowdhury',
        familyContact: 'Samira Chowdhury',
        nurseName: 'Farhana Rahman, RN',
        neighborhood: 'Banani',
        isoDate: '2026-12-12',
        dateLabel: 'Sat, Dec 12, 2026',
        timeRange: '10:00 AM – 04:00 PM',
        hours: 6,
        payout: 3000,
        status: 'upcoming' as 'in-progress' | 'upcoming' | 'completed',
      },
      {
        id: 'sch-5',
        bookingCode: '#CN-4108',
        patientName: 'Salma Begum',
        familyContact: 'Farid Ahmed',
        nurseName: 'Farhana Rahman, RN',
        neighborhood: 'Dhanmondi',
        isoDate: '2026-12-14',
        dateLabel: 'Mon, Dec 14, 2026',
        timeRange: '09:00 AM – 01:00 PM',
        hours: 4,
        payout: 2000,
        status: 'upcoming' as 'in-progress' | 'upcoming' | 'completed',
      },
    ],
    totalEarnings: 0,
    payoutAccountBalance: 0,
    weeklyDays: [
      { day: 'Mon', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' as 'primary' | 'container' | 'muted' },
      { day: 'Tue', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' as 'primary' | 'container' | 'muted' },
      { day: 'Wed', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' as 'primary' | 'container' | 'muted' },
      { day: 'Thu', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' as 'primary' | 'container' | 'muted' },
      { day: 'Fri', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' as 'primary' | 'container' | 'muted' },
      { day: 'Sat', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' as 'primary' | 'container' | 'muted' },
      { day: 'Sun', amount: 0, hours: 0, heightClass: 'h-1', variant: 'muted' as 'primary' | 'container' | 'muted' },
    ],
    earningsLedger: [] as Array<{
      id: string;
      bookingCode: string;
      dateLabel: string;
      patientName: string;
      hours: number;
      amount: number;
      status: 'Paid' | 'Processing' | 'Scheduled';
    }>,
    threads: [
      {
        id: 'msg-1',
        familyName: 'Tariq Mahmud',
        nurseName: 'Farhana Rahman, RN',
        patientName: 'Abdul Karim',
        neighborhood: 'Gulshan 2',
        initials: 'TM',
        unreadForNurse: 1,
        unreadForFamily: 0,
        messages: [
          {
            id: 'm1',
            sender: 'family' as const,
            text: 'Good morning Farhana! Father slept well last night. His morning Amlodipine is on the dining counter.',
            timestamp: '08:42 AM',
          },
          {
            id: 'm2',
            sender: 'nurse' as const,
            text: 'Thank you Tariq! I arrived at 08:56 AM and checked his morning BP (128/78 mmHg). We finished his indoor walk as well.',
            timestamp: '11:55 AM',
          },
          {
            id: 'm3',
            sender: 'family' as const,
            text: 'Wonderful to hear. Also sent a booking request for Tuesday Dec 08 same hours if you are free.',
            timestamp: '12:14 PM',
          },
        ],
      },
      {
        id: 'msg-2',
        familyName: 'Samira Chowdhury',
        nurseName: 'Farhana Rahman, RN',
        patientName: 'Rehana Chowdhury',
        neighborhood: 'Banani',
        initials: 'SC',
        unreadForNurse: 0,
        unreadForFamily: 0,
        messages: [
          {
            id: 'm4',
            sender: 'family' as const,
            text: 'Hi Nurse Farhana, Mom really appreciated how gentle you were during Thursday’s knee exercises.',
            timestamp: 'Dec 04, 06:20 PM',
          },
          {
            id: 'm5',
            sender: 'nurse' as const,
            text: 'She is making steady progress! Keep icing the joint for 15 minutes after afternoon movement.',
            timestamp: 'Dec 04, 06:45 PM',
          },
        ],
      },
      {
        id: 'msg-3',
        familyName: 'Nadia Hasan',
        nurseName: 'Farhana Rahman, RN',
        patientName: 'Kamrul Hasan',
        neighborhood: 'Baridhara',
        initials: 'NH',
        unreadForNurse: 0,
        unreadForFamily: 0,
        messages: [
          {
            id: 'm6',
            sender: 'family' as const,
            text: 'Submitted request #CN-4115 for Friday morning glucose monitoring.',
            timestamp: 'Dec 05, 10:05 AM',
          },
        ],
      },
    ],
    reviews: [
      {
        id: 'rev-1',
        familyName: 'Tariq Mahmud',
        patientName: 'Abdul Karim',
        nurseName: 'Farhana Rahman, RN',
        neighborhood: 'Gulshan 2',
        dateLabel: 'Dec 02, 2026',
        rating: 5,
        comment:
          'Farhana is punctual, calm, and thorough. Our family gets clear vitals notes before she leaves every evening, which gives us huge peace of mind.',
        reply: undefined as string | undefined,
      },
      {
        id: 'rev-2',
        familyName: 'Samira Chowdhury',
        patientName: 'Rehana Chowdhury',
        nurseName: 'Farhana Rahman, RN',
        neighborhood: 'Banani',
        dateLabel: 'Nov 28, 2026',
        rating: 5,
        comment:
          'Handled post-surgical wound care and physiotherapy reminders with remarkable professionalism. Mother looks forward to her visits.',
        reply: 'Thank you Samira! Wishing Aunty continued smooth recovery.',
      },
      {
        id: 'rev-3',
        familyName: 'Farid Ahmed',
        patientName: 'Salma Begum',
        nurseName: 'Farhana Rahman, RN',
        neighborhood: 'Dhanmondi',
        dateLabel: 'Nov 19, 2026',
        rating: 5,
        comment:
          'Very attentive with diabetes medication timing and meal logs. Always double-checks blood sugar readings accurately.',
        reply: undefined as string | undefined,
      },
    ],
    settings: {
      instantBookingNotifications: true,
      smsShiftReminders: true,
      autoShareCareReports: true,
      maxTravelRadiusKm: 10,
      preferredShiftWindow: 'Daytime (09:00–17:00)' as const,
    },
  };
}

let portalData = createInitialPortalData();

interface VerifiedGoogleProfile {
  email: string;
  name: string;
  picture?: string;
}

async function verifyGoogleAccessToken(accessToken: string): Promise<VerifiedGoogleProfile> {
  const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error('Google access token could not be verified.');
  }

  const info = (await response.json()) as {
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };

  if (!info.email || info.email_verified === false) {
    throw new Error('A verified Google / Gmail account is required to access CareNest.');
  }

  return {
    email: info.email.trim().toLowerCase(),
    name: (info.name || info.email.split('@')[0]).trim(),
    picture: info.picture,
  };
}

async function verifyFirebaseGoogleIdToken(idToken: string): Promise<VerifiedGoogleProfile> {
  if (!FIREBASE_API_KEY) {
    throw new Error('Google verification service is not configured on the server.');
  }

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );

  if (!response.ok) {
    throw new Error('Google session verification failed. Please verify your Gmail again.');
  }

  const data = (await response.json()) as {
    users?: Array<{
      email?: string;
      emailVerified?: boolean;
      displayName?: string;
      photoUrl?: string;
      providerUserInfo?: Array<{ providerId?: string }>;
    }>;
  };

  const account = data.users?.[0];
  const hasGoogleProvider = Boolean(
    account?.providerUserInfo?.some((p) => p.providerId === 'google.com')
  );

  if (!account?.email || account.emailVerified === false || !hasGoogleProvider) {
    throw new Error('A verified Google / Gmail account is required to access CareNest.');
  }

  return {
    email: account.email.trim().toLowerCase(),
    name: (account.displayName || account.email.split('@')[0]).trim(),
    picture: account.photoUrl,
  };
}

async function verifyGoogleIdentity(params: {
  googleAccessToken?: string;
  firebaseIdToken?: string;
}): Promise<VerifiedGoogleProfile> {
  if (params.googleAccessToken) {
    try {
      return await verifyGoogleAccessToken(params.googleAccessToken);
    } catch (err) {
      if (!params.firebaseIdToken) {
        throw err;
      }
    }
  }

  if (params.firebaseIdToken) {
    return verifyFirebaseGoogleIdToken(params.firebaseIdToken);
  }

  throw new Error('Google authentication could not be verified. Please sign in with Google again.');
}

function ensureFamilyPortalContext(user: StoredUser) {
  if (user.role !== 'family' || !user.familyContext) return;
  const ctx = user.familyContext;
  const patLower = ctx.patientName.toLowerCase();
  const famLower = user.name.toLowerCase();

  const hasPatient = portalData.patients.some(
    (p) => p.familyContact.toLowerCase() === famLower && p.name.toLowerCase() === patLower
  );
  if (!hasPatient) {
    portalData.patients.unshift({
      id: `pat-${crypto.randomUUID().slice(0, 8)}`,
      name: ctx.patientName,
      age: ctx.patientAge,
      initials: makeInitials(ctx.patientName),
      familyContact: user.name,
      familyPhone: ctx.phone,
      neighborhood: ctx.neighborhood,
      primaryCondition: ctx.primaryCondition,
      mobilityLevel: 'Home-assisted mobility',
      medications: ['Scheduled daily prescription review'],
      lastVitals: {
        bloodPressure: '120/78 mmHg',
        heartRate: 72,
        temperature: '98.2 °F',
        spo2: 98,
        recordedAt: 'Onboarding Baseline',
      },
      nextShift: 'No shifts booked yet',
    });
  }

  const hasThread = portalData.threads.some(
    (t) => t.familyName.toLowerCase() === famLower && t.patientName.toLowerCase() === patLower
  );
  if (!hasThread) {
    portalData.threads.unshift({
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      familyName: user.name,
      nurseName: portalData.nurseProfile.name,
      patientName: ctx.patientName,
      neighborhood: ctx.neighborhood,
      initials: user.initials,
      unreadForNurse: 0,
      unreadForFamily: 1,
      messages: [
        {
          id: `m-${Date.now()}`,
          sender: 'nurse',
          text: `Welcome to CareNest, ${user.name}! Your Gmail-verified family account is active. Share care notes for ${ctx.patientName} or request a shift anytime.`,
          timestamp: 'Just now',
        },
      ],
    });
  }
}

function registerVerifiedUser(params: {
  role: UserRole;
  username: string;
  email: string;
  name: string;
  picture?: string;
  password: string;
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
}): StoredUser {
  const role = params.role;
  const email = params.email.trim().toLowerCase();
  const username = params.username.trim();
  const rawName = params.name.trim();
  const displayName = role === 'nurse' && !/\bRN\b/i.test(rawName) ? `${rawName}, RN` : rawName;

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(params.password, salt);
  const id = `user-${role}-${crypto.randomUUID()}`;

  const location = params.location?.trim() || params.neighborhood?.trim() || '';
  const qualification = params.qualification?.trim() || '';

  const newUser: StoredUser = {
    id,
    username,
    email,
    name: displayName,
    role,
    verifiedLabel: role === 'nurse' ? 'Verified RN · Gmail Verified' : 'Family · Gmail Verified',
    gmailVerified: true,
    avatarUrl: params.picture || (role === 'nurse' ? NURSE_AVATAR_URL : undefined),
    initials: makeInitials(displayName),
    passwordSalt: salt,
    passwordHash,
    ...(role === 'family'
      ? {
          familyContext: {
            patientName:
              params.patientName?.trim() || `${rawName.split(' ')[0]}'s Family Patient`,
            patientAge: Math.max(50, Number(params.patientAge) || 50),
            relationship: params.relationship?.trim() || 'Family Member',
            neighborhood: params.neighborhood?.trim() || location || 'Gulshan 2',
            address: params.address?.trim() || `${params.neighborhood?.trim() || 'Gulshan 2'}, Dhaka`,
            primaryCondition:
              params.primaryCondition?.trim() || 'General Home Nursing & Daily Vitals',
            phone: params.phone?.trim() || '+880 1700-000000',
          },
        }
      : {
          nurseMeta: {
            licenseNumber:
              params.licenseNumber?.trim() ||
              `BNMC-RN-${Math.floor(10000 + Math.random() * 89999)}`,
            hourlyRate: Number(params.hourlyRate) || 500,
            location,
            qualification,
          },
        }),
  };

  users.set(userEmailKey(role, email), newUser);
  usersByUsername.set(username.toLowerCase(), newUser);
  saveUsersToDisk();

  if (role === 'family') {
    ensureFamilyPortalContext(newUser);
  } else if (role === 'nurse' && newUser.nurseMeta) {
    portalData.nurseProfile = {
      ...portalData.nurseProfile,
      name: newUser.name,
      email: newUser.email,
      avatarUrl: newUser.avatarUrl || portalData.nurseProfile.avatarUrl,
      licenseNumber: newUser.nurseMeta.licenseNumber,
      hourlyRate: newUser.nurseMeta.hourlyRate,
      location: newUser.nurseMeta.location,
      qualification: newUser.nurseMeta.qualification,
      serviceAreas: Array.from(
        new Set([newUser.nurseMeta.location, ...portalData.nurseProfile.serviceAreas])
      ),
    };

    portalData.nurseDirectory.unshift({
      id: `nurse-${crypto.randomUUID().slice(0, 8)}`,
      name: newUser.name,
      initials: newUser.initials,
      avatarUrl: newUser.avatarUrl,
      verifiedLabel: 'Verified RN',
      licenseNumber: newUser.nurseMeta.licenseNumber,
      location: newUser.nurseMeta.location,
      qualification: newUser.nurseMeta.qualification,
      yearsExperience: 4,
      hourlyRate: newUser.nurseMeta.hourlyRate,
      rating: 5.0,
      reviewCount: 1,
      serviceAreas: [newUser.nurseMeta.location],
      specialties: [newUser.nurseMeta.qualification],
      languages: ['English', 'Bengali'],
      available: true,
    });
  }

  return newUser;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const decoded = verifyToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  let user = Array.from(users.values()).find((u) => u.id === decoded.sub);
  if (!user && decoded.profile) {
    user = restoreUserFromTokenProfile(decoded.profile);
  }
  if (!user) {
    res.status(401).json({ error: 'Account not found. Please sign in again.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireRole(role: UserRole) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser || req.authUser.role !== role) {
      res.status(403).json({
        error: `This action is restricted to ${role === 'nurse' ? 'Nurse' : 'Patient / Family'} accounts.`,
      });
      return;
    }
    next();
  };
}

export function createCareNestApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/auth/check-username', (req, res) => {
    const body = req.body as { username?: string };
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
      res.status(400).json({
        error: 'Username must be 3–32 characters using letters, numbers, underscores, or dots.',
      });
      return;
    }
    if (
      usersByUsername.has(username.toLowerCase()) ||
      users.has(userEmailKey('nurse', username)) ||
      users.has(userEmailKey('family', username))
    ) {
      res.status(409).json({
        error: 'That username is already taken. Please choose another username.',
      });
      return;
    }
    res.json({ available: true });
  });

  // Username (or Gmail) + Password Sign-In for Both Portals
  app.post('/api/auth/login', (req, res) => {
    const body = req.body as {
      role?: UserRole;
      identifier?: string;
      password?: string;
    };

    const role = body.role;
    if (role !== 'nurse' && role !== 'family') {
      res.status(400).json({ error: 'Please select Nurse or Patient/Family portal.' });
      return;
    }

    const identifier = typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!identifier || !password) {
      res.status(400).json({ error: 'Please enter both your username (or Gmail) and password.' });
      return;
    }

    const otherRole: UserRole = role === 'nurse' ? 'family' : 'nurse';
    const user =
      users.get(userEmailKey(role, identifier)) ??
      usersByUsername.get(identifier) ??
      users.get(userEmailKey(otherRole, identifier));

    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid username/Gmail or password.' });
      return;
    }

    if (user.role !== role) {
      res.status(403).json({
        error:
          user.role === 'nurse'
            ? 'This account is registered as a Nurse. Please switch to the Nurse Login portal or create a Patient & Family account.'
            : 'This account is registered as a Patient / Family Member. Please switch to the Patient & Family Login portal or create a Nurse account.',
      });
      return;
    }

    const token = signToken(user);
    res.json({
      token,
      user: sanitizeUser(user),
    });
  });

  // Mandatory Gmail/Google Authentication Route (Login + Registration)
  app.post('/api/auth/google', async (req, res) => {
    const body = req.body as {
      googleAccessToken?: string;
      firebaseIdToken?: string;
      role?: UserRole;
      mode?: 'login' | 'register';
      username?: string;
      name?: string;
      password?: string;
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
      restoredProfile?: SanitizedUser & {
        licenseNumber?: string;
        hourlyRate?: number;
      };
    };

    const role = body.role;
    if (role !== 'nurse' && role !== 'family') {
      res.status(400).json({ error: 'Please select Nurse or Patient/Family portal.' });
      return;
    }

    const googleAccessToken =
      typeof body.googleAccessToken === 'string' && body.googleAccessToken.trim()
        ? body.googleAccessToken.trim()
        : undefined;
    const firebaseIdToken =
      typeof body.firebaseIdToken === 'string' && body.firebaseIdToken.trim()
        ? body.firebaseIdToken.trim()
        : undefined;

    if (!googleAccessToken && !firebaseIdToken) {
      res.status(400).json({
        error: 'Gmail authentication via Google Sign-In is required.',
      });
      return;
    }

    let googleProfile: VerifiedGoogleProfile;
    try {
      googleProfile = await verifyGoogleIdentity({ googleAccessToken, firebaseIdToken });
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Unable to verify Google account.',
      });
      return;
    }

    const existing = users.get(userEmailKey(role, googleProfile.email));
    if (existing) {
      const token = signToken(existing);
      res.json({
        status: 'authenticated',
        token,
        user: sanitizeUser(existing),
      });
      return;
    }

    if (
      body.mode === 'login' &&
      body.restoredProfile &&
      body.restoredProfile.role === role &&
      typeof body.restoredProfile.email === 'string' &&
      body.restoredProfile.email.trim().toLowerCase() === googleProfile.email
    ) {
      const restored = restoreUserFromTokenProfile({
        id: body.restoredProfile.id || `user-${role}-${crypto.randomUUID()}`,
        username: body.restoredProfile.username || googleProfile.email.split('@')[0],
        email: googleProfile.email,
        name: body.restoredProfile.name || googleProfile.name,
        role,
        verifiedLabel:
          body.restoredProfile.verifiedLabel ||
          (role === 'nurse' ? 'Verified RN · Gmail Verified' : 'Family · Gmail Verified'),
        gmailVerified: true,
        avatarUrl: body.restoredProfile.avatarUrl || googleProfile.picture,
        initials: body.restoredProfile.initials || makeInitials(googleProfile.name),
        location: body.restoredProfile.location,
        qualification: body.restoredProfile.qualification,
        familyContext: body.restoredProfile.familyContext,
      });
      if (role === 'nurse' && restored.nurseMeta) {
        if (body.restoredProfile.licenseNumber) {
          restored.nurseMeta.licenseNumber = body.restoredProfile.licenseNumber;
        }
        if (typeof body.restoredProfile.hourlyRate === 'number') {
          restored.nurseMeta.hourlyRate = body.restoredProfile.hourlyRate;
        }
      }
      saveUsersToDisk();
      const token = signToken(restored);
      res.json({
        status: 'authenticated',
        token,
        user: sanitizeUser(restored),
      });
      return;
    }

    if (body.mode === 'login') {
      res.json({
        status: 'needs_registration',
        verifiedEmail: googleProfile.email,
        verifiedName: googleProfile.name,
        verifiedPicture: googleProfile.picture,
      });
      return;
    }

    const username = typeof body.username === 'string' ? body.username.trim() : '';
    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
      res.status(400).json({
        error: 'Please choose a username (3–32 characters, letters, numbers, underscores, or dots).',
      });
      return;
    }

    if (
      usersByUsername.has(username.toLowerCase()) ||
      users.has(userEmailKey('nurse', username)) ||
      users.has(userEmailKey('family', username))
    ) {
      res.status(409).json({
        error: 'That username is already taken. Please choose another username.',
      });
      return;
    }

    const password = typeof body.password === 'string' ? body.password : '';
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(password)) {
      res.status(400).json({
        error:
          'Password must be at least 8 characters and include at least one uppercase letter, one lowercase letter, and one number.',
      });
      return;
    }

    if (role === 'nurse') {
      const loc = typeof body.location === 'string' ? body.location.trim() : '';
      const qual = typeof body.qualification === 'string' ? body.qualification.trim() : '';
      if (!loc || !qual) {
        res.status(400).json({
          error: 'Nurses must select both a service Location and a Qualification.',
        });
        return;
      }
    } else {
      const patName = typeof body.patientName === 'string' ? body.patientName.trim() : '';
      const patAge = Number(body.patientAge);
      const primaryNeed =
        typeof body.primaryCondition === 'string' ? body.primaryCondition.trim() : '';
      if (!patName) {
        res.status(400).json({
          error: 'Please enter the patient name to complete family registration.',
        });
        return;
      }
      if (!Number.isFinite(patAge) || patAge < 50) {
        res.status(400).json({
          error: 'Patient age must be 50 years or older.',
        });
        return;
      }
      if (!primaryNeed) {
        res.status(400).json({
          error: 'Please select a primary care need from the dropdown list.',
        });
        return;
      }
    }

    const created = registerVerifiedUser({
      role,
      username,
      email: googleProfile.email,
      name: body.name?.trim() || googleProfile.name,
      picture: googleProfile.picture,
      password,
      licenseNumber: body.licenseNumber,
      hourlyRate: body.hourlyRate,
      location: body.location,
      qualification: body.qualification,
      patientName: body.patientName,
      patientAge: body.patientAge,
      relationship: body.relationship,
      neighborhood: body.neighborhood,
      address: body.address,
      primaryCondition: body.primaryCondition,
      phone: body.phone,
    });

    const token = signToken(created);
    res.status(201).json({
      status: 'authenticated',
      token,
      user: sanitizeUser(created),
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: sanitizeUser(req.authUser!) });
  });

  // Shared Portal State (Scoped cleanly per role and family ownership)
  app.get('/api/portal/state', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role === 'family') {
      ensureFamilyPortalContext(user);
    }
    const effectiveNurseProfile =
      user.role === 'nurse'
        ? {
            ...portalData.nurseProfile,
            name: user.name,
            email: user.email,
            avatarUrl: user.avatarUrl || portalData.nurseProfile.avatarUrl,
            location: user.nurseMeta?.location || portalData.nurseProfile.location,
            qualification:
              user.nurseMeta?.qualification || portalData.nurseProfile.qualification,
            licenseNumber:
              user.nurseMeta?.licenseNumber || portalData.nurseProfile.licenseNumber,
            hourlyRate: user.nurseMeta?.hourlyRate || portalData.nurseProfile.hourlyRate,
          }
        : portalData.nurseProfile;

    const patientName = user.familyContext?.patientName?.toLowerCase() || '';
    const familyThreads =
      user.role === 'nurse'
        ? portalData.threads
        : portalData.threads.filter(
            (t) =>
              t.familyName.toLowerCase() === user.name.toLowerCase() ||
              (patientName && t.patientName.toLowerCase() === patientName)
          );
    const familyPatients =
      user.role === 'nurse'
        ? portalData.patients
        : portalData.patients.filter(
            (p) =>
              p.familyContact.toLowerCase() === user.name.toLowerCase() ||
              (patientName && p.name.toLowerCase() === patientName)
          );

    res.json({
      user: sanitizeUser(user),
      isNurseAvailable: portalData.isNurseAvailable,
      nurseProfile: effectiveNurseProfile,
      nurseDirectory: portalData.nurseDirectory.map((n) =>
        n.id === 'nurse-farhana' ? { ...n, available: portalData.isNurseAvailable } : n
      ),
      requests: portalData.requests,
      activeShift: portalData.activeShift,
      patients: familyPatients,
      reports: portalData.reports,
      schedule: portalData.schedule,
      totalEarnings: portalData.totalEarnings,
      payoutAccountBalance: portalData.payoutAccountBalance,
      weeklyDays: portalData.weeklyDays,
      earningsLedger: portalData.earningsLedger,
      threads: familyThreads,
      reviews: portalData.reviews,
      settings: portalData.settings,
    });
  });

  // Nurse Actions
  app.post('/api/nurse/availability', requireAuth, requireRole('nurse'), (_req, res) => {
    portalData.isNurseAvailable = !portalData.isNurseAvailable;
    res.json({ isNurseAvailable: portalData.isNurseAvailable });
  });

  app.patch('/api/nurse/profile', requireAuth, requireRole('nurse'), (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const next = req.body as Partial<typeof portalData.nurseProfile>;
    const updatedLocation =
      typeof next.location === 'string' && next.location.trim()
        ? next.location.trim()
        : portalData.nurseProfile.location;
    const updatedQualification =
      typeof next.qualification === 'string' && next.qualification.trim()
        ? next.qualification.trim()
        : portalData.nurseProfile.qualification;

    portalData.nurseProfile = {
      ...portalData.nurseProfile,
      name:
        typeof next.name === 'string' && next.name.trim()
          ? next.name.trim()
          : portalData.nurseProfile.name,
      title: typeof next.title === 'string' ? next.title.trim() : portalData.nurseProfile.title,
      location: updatedLocation,
      qualification: updatedQualification,
      hourlyRate:
        typeof next.hourlyRate === 'number' && next.hourlyRate >= 100
          ? next.hourlyRate
          : portalData.nurseProfile.hourlyRate,
      email: typeof next.email === 'string' ? next.email.trim() : portalData.nurseProfile.email,
      phone: typeof next.phone === 'string' ? next.phone.trim() : portalData.nurseProfile.phone,
      bio: typeof next.bio === 'string' ? next.bio.trim() : portalData.nurseProfile.bio,
    };

    if (user.nurseMeta) {
      user.nurseMeta.location = updatedLocation;
      user.nurseMeta.qualification = updatedQualification;
      user.nurseMeta.hourlyRate = portalData.nurseProfile.hourlyRate;
    }

    res.json({ nurseProfile: portalData.nurseProfile });
  });

  app.patch('/api/nurse/settings', requireAuth, requireRole('nurse'), (req, res) => {
    const next = req.body as Partial<typeof portalData.settings>;
    portalData.settings = { ...portalData.settings, ...next };
    res.json({ settings: portalData.settings });
  });

  function getWeekdayShort(isoDate?: string): string {
    if (!isoDate) return 'Sat';
    const d = new Date(`${isoDate}T12:00:00`);
    if (Number.isNaN(d.getTime())) return 'Sat';
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] ?? 'Sat';
  }

  function recalculateWeeklyBars() {
    const maxAmount = Math.max(...portalData.weeklyDays.map((d) => d.amount), 0);
    portalData.weeklyDays = portalData.weeklyDays.map((d) => {
      if (d.amount <= 0 || maxAmount === 0) {
        return { ...d, heightClass: 'h-1', variant: 'muted' as const };
      }
      const ratio = d.amount / maxAmount;
      const heightClass =
        ratio >= 0.85
          ? 'h-4/5'
          : ratio >= 0.65
            ? 'h-2/3'
            : ratio >= 0.45
              ? 'h-1/2'
              : ratio >= 0.25
                ? 'h-1/3'
                : 'h-1/5';
      const variant = ratio >= 0.8 ? ('primary' as const) : ('container' as const);
      return { ...d, heightClass, variant };
    });
  }

  function creditEarning(params: {
    bookingCode: string;
    dateLabel: string;
    isoDate?: string;
    patientName: string;
    hours: number;
    amount: number;
    status: 'Paid' | 'Processing' | 'Scheduled';
  }) {
    if (portalData.earningsLedger.some((e) => e.bookingCode === params.bookingCode)) {
      return;
    }
    portalData.earningsLedger.unshift({
      id: `earn-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      bookingCode: params.bookingCode,
      dateLabel: params.dateLabel,
      patientName: params.patientName,
      hours: params.hours,
      amount: params.amount,
      status: params.status,
    });
    portalData.totalEarnings += params.amount;
    portalData.payoutAccountBalance += params.amount;

    const dayKey = getWeekdayShort(params.isoDate);
    portalData.weeklyDays = portalData.weeklyDays.map((d) =>
      d.day === dayKey
        ? { ...d, amount: d.amount + params.amount, hours: d.hours + params.hours }
        : d
    );
    recalculateWeeklyBars();
  }

  function revertEarning(bookingCode: string, isoDate?: string) {
    const existing = portalData.earningsLedger.find((e) => e.bookingCode === bookingCode);
    if (!existing) return;
    portalData.earningsLedger = portalData.earningsLedger.filter(
      (e) => e.bookingCode !== bookingCode
    );
    portalData.totalEarnings = Math.max(0, portalData.totalEarnings - existing.amount);
    portalData.payoutAccountBalance = Math.max(
      0,
      portalData.payoutAccountBalance - existing.amount
    );
    const dayKey = getWeekdayShort(isoDate);
    portalData.weeklyDays = portalData.weeklyDays.map((d) =>
      d.day === dayKey
        ? {
            ...d,
            amount: Math.max(0, d.amount - existing.amount),
            hours: Math.max(0, d.hours - existing.hours),
          }
        : d
    );
    recalculateWeeklyBars();
  }

  app.post('/api/bookings/:id/respond', requireAuth, requireRole('nurse'), (req, res) => {
    const { id } = req.params;
    const { status } = req.body as { status?: 'pending' | 'accepted' | 'declined' };
    if (status !== 'pending' && status !== 'accepted' && status !== 'declined') {
      res.status(400).json({ error: 'Invalid booking status.' });
      return;
    }

    const target = portalData.requests.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'Booking request not found.' });
      return;
    }

    target.status = status;

    if (status === 'accepted') {
      const exists = portalData.schedule.some((s) => s.bookingCode === target.bookingCode);
      if (!exists) {
        portalData.schedule.push({
          id: `sch-${target.id}`,
          bookingCode: target.bookingCode,
          patientName: target.patientName,
          familyContact: target.familyContact,
          nurseName: target.nurseName || portalData.nurseProfile.name,
          neighborhood: target.neighborhood,
          isoDate: target.isoDate,
          dateLabel: target.dateLabel,
          timeRange: target.timeRange.replace(/\s*\(\d+\s*hrs\)/, ''),
          hours: target.hours,
          payout: target.totalPayout,
          status: 'upcoming',
        });
      }
      creditEarning({
        bookingCode: target.bookingCode,
        dateLabel: target.dateLabel,
        isoDate: target.isoDate,
        patientName: target.patientName,
        hours: target.hours,
        amount: target.totalPayout,
        status: 'Processing',
      });
    } else {
      portalData.schedule = portalData.schedule.filter(
        (s) => s.bookingCode !== target.bookingCode
      );
      revertEarning(target.bookingCode, target.isoDate);
    }

    res.json({
      requests: portalData.requests,
      schedule: portalData.schedule,
      totalEarnings: portalData.totalEarnings,
      payoutAccountBalance: portalData.payoutAccountBalance,
      weeklyDays: portalData.weeklyDays,
      earningsLedger: portalData.earningsLedger,
    });
  });

  app.post('/api/shift/toggle-clock', requireAuth, requireRole('nurse'), (_req, res) => {
    const wasClockedIn = portalData.activeShift.clockedIn;
    portalData.activeShift.clockedIn = !wasClockedIn;
    if (wasClockedIn) {
      creditEarning({
        bookingCode: '#CN-4098',
        dateLabel: 'Dec 05, 2026',
        isoDate: '2026-12-05',
        patientName: portalData.activeShift.patientName,
        hours: 8,
        amount: portalData.activeShift.shiftPayout,
        status: 'Paid',
      });
    }
    res.json({
      activeShift: portalData.activeShift,
      totalEarnings: portalData.totalEarnings,
      payoutAccountBalance: portalData.payoutAccountBalance,
      weeklyDays: portalData.weeklyDays,
      earningsLedger: portalData.earningsLedger,
    });
  });

  app.post('/api/shift/tasks/:taskId/toggle', requireAuth, requireRole('nurse'), (req, res) => {
    const { taskId } = req.params;
    portalData.activeShift.tasks = portalData.activeShift.tasks.map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );
    res.json({ activeShift: portalData.activeShift });
  });

  app.post('/api/shift/tasks', requireAuth, requireRole('nurse'), (req, res) => {
    const { label, scheduledTime } = req.body as { label?: string; scheduledTime?: string };
    if (!label || !label.trim()) {
      res.status(400).json({ error: 'Task label is required.' });
      return;
    }
    portalData.activeShift.tasks.push({
      id: `task-${Date.now()}`,
      label: label.trim(),
      scheduledTime: scheduledTime?.trim() || '04:00 PM',
      completed: false,
    });
    res.status(201).json({ activeShift: portalData.activeShift });
  });

  app.post('/api/reports', requireAuth, requireRole('nurse'), (req: AuthenticatedRequest, res) => {
    const body = req.body as {
      patientId?: string;
      patientName?: string;
      familyContact?: string;
      shiftDate?: string;
      timeRange?: string;
      bloodPressure?: string;
      heartRate?: string;
      temperature?: string;
      bloodGlucose?: string;
      moodAndAppetite?: string;
      medicationsGiven?: boolean;
      mobilityCompleted?: boolean;
      summaryNotes?: string;
    };

    const now = new Date();
    const formattedTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newReport = {
      id: `rep-${Date.now()}`,
      patientId: body.patientId || 'pat-abdul',
      patientName: body.patientName || 'Abdul Karim',
      familyContact: body.familyContact || 'Tariq Mahmud',
      nurseName: req.authUser!.name,
      shiftDate: body.shiftDate || 'Sat, Dec 05, 2026',
      timeRange: body.timeRange || '09:00 AM – 05:00 PM',
      bloodPressure: body.bloodPressure || '126/78',
      heartRate: body.heartRate || '72',
      temperature: body.temperature || '98.2',
      bloodGlucose: body.bloodGlucose || '108 mg/dL',
      moodAndAppetite: body.moodAndAppetite || 'Calm, cooperative',
      medicationsGiven: Boolean(body.medicationsGiven),
      mobilityCompleted: Boolean(body.mobilityCompleted),
      summaryNotes:
        body.summaryNotes?.trim() || 'All scheduled care tasks completed and vitals recorded.',
      submittedAt: `Today, ${formattedTime}`,
    };

    portalData.reports.unshift(newReport);

    const pat = portalData.patients.find((p) => p.id === newReport.patientId);
    if (pat) {
      pat.lastVitals = {
        bloodPressure: `${newReport.bloodPressure} mmHg`,
        heartRate: Number(newReport.heartRate) || pat.lastVitals.heartRate,
        temperature: `${newReport.temperature} °F`,
        spo2: pat.lastVitals.spo2,
        recordedAt: newReport.submittedAt,
      };
    }

    res.status(201).json({ reports: portalData.reports, patients: portalData.patients });
  });

  app.post('/api/reviews/:id/reply', requireAuth, requireRole('nurse'), (req, res) => {
    const { id } = req.params;
    const { reply } = req.body as { reply?: string };
    if (!reply || !reply.trim()) {
      res.status(400).json({ error: 'Reply text is required.' });
      return;
    }
    const review = portalData.reviews.find((r) => r.id === id);
    if (!review) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    review.reply = reply.trim();
    res.json({ reviews: portalData.reviews });
  });

  // Family / Patient Actions
  app.post('/api/bookings', requireAuth, requireRole('family'), (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const body = req.body as {
      nurseId?: string;
      dateLabel?: string;
      isoDate?: string;
      timeRange?: string;
      hours?: number;
      neighborhood?: string;
      address?: string;
      careNotes?: string;
      careChecklist?: string[];
    };

    const selectedNurse =
      portalData.nurseDirectory.find((n) => n.id === body.nurseId) ?? portalData.nurseDirectory[0];
    const hours = Math.max(2, Math.min(12, Number(body.hours) || 6));
    const rate = selectedNurse.hourlyRate;
    const codeNumber = 4116 + portalData.requests.length;
    const patientName = user.familyContext?.patientName || 'Abdul Karim';
    const patientAge = user.familyContext?.patientAge || 76;

    const newBooking = {
      id: `req-${codeNumber}`,
      bookingCode: `#CN-${codeNumber}`,
      patientName,
      patientAge,
      patientInitials: makeInitials(patientName),
      patientAvatarUrl: patientName === 'Abdul Karim' ? ABDUL_AVATAR_URL : undefined,
      familyContact: user.name,
      familyEmail: user.email,
      nurseName: selectedNurse.name,
      neighborhood: body.neighborhood?.trim() || user.familyContext?.neighborhood || 'Gulshan 2',
      address: body.address?.trim() || user.familyContext?.address || 'House 14, Road 71, Gulshan 2',
      dateLabel: body.dateLabel?.trim() || 'Sun, Dec 13, 2026',
      isoDate: body.isoDate || '2026-12-13',
      timeRange: body.timeRange?.trim() || `09:00 AM – 03:00 PM (${hours} hrs)`,
      hours,
      ratePerHour: rate,
      totalPayout: hours * rate,
      careNotes: body.careNotes?.trim()
        ? `Care notes: ${body.careNotes.trim()}`
        : 'Care notes: Routine vitals monitoring, medication reminder, and mobility support.',
      careChecklist:
        Array.isArray(body.careChecklist) && body.careChecklist.length > 0
          ? body.careChecklist
          : [
              'Morning vitals & blood pressure check',
              'Scheduled medication administration reminder',
              'Family summary note prior to departure',
            ],
      status: 'pending' as const,
    };

    portalData.requests.unshift(newBooking);
    res.status(201).json({ booking: newBooking, requests: portalData.requests });
  });

  app.delete('/api/bookings/:id', requireAuth, requireRole('family'), (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { id } = req.params;
    const target = portalData.requests.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    const isOwner =
      target.familyEmail === user.email ||
      target.familyContact.toLowerCase() === user.name.toLowerCase();
    if (!isOwner) {
      res.status(403).json({ error: 'You can only cancel your own booking requests.' });
      return;
    }
    if (target.status !== 'pending') {
      res.status(400).json({ error: 'Only pending requests can be cancelled.' });
      return;
    }
    portalData.requests = portalData.requests.filter((r) => r.id !== id);
    res.json({ requests: portalData.requests });
  });

  app.post('/api/reviews', requireAuth, requireRole('family'), (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const body = req.body as {
      rating?: number;
      comment?: string;
      nurseName?: string;
    };
    const comment = body.comment?.trim() || '';
    if (comment.length < 5) {
      res.status(400).json({ error: 'Please write a short review before submitting.' });
      return;
    }
    const rating = Math.max(1, Math.min(5, Number(body.rating) || 5));

    const newReview = {
      id: `rev-${Date.now()}`,
      familyName: user.name,
      patientName: user.familyContext?.patientName || 'Abdul Karim',
      nurseName: body.nurseName || portalData.nurseProfile.name,
      neighborhood: user.familyContext?.neighborhood || 'Gulshan 2',
      dateLabel: 'Today, Dec 05, 2026',
      rating,
      comment,
      reply: undefined,
    };
    portalData.reviews.unshift(newReview);
    res.status(201).json({ reviews: portalData.reviews });
  });

  app.patch('/api/family/profile', requireAuth, requireRole('family'), (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const body = req.body as Partial<FamilyContext> & { name?: string };

    if (typeof body.name === 'string' && body.name.trim()) {
      user.name = body.name.trim();
      user.initials = makeInitials(user.name);
    }

    if (body.patientAge !== undefined) {
      const parsedAge = Number(body.patientAge);
      if (!Number.isFinite(parsedAge) || parsedAge < 50) {
        res.status(400).json({ error: 'Patient age must be 50 years or older.' });
        return;
      }
    }

    user.familyContext = {
      patientName: body.patientName?.trim() || user.familyContext?.patientName || 'Abdul Karim',
      patientAge: Number(body.patientAge) || user.familyContext?.patientAge || 50,
      relationship: body.relationship?.trim() || user.familyContext?.relationship || 'Son',
      neighborhood: body.neighborhood?.trim() || user.familyContext?.neighborhood || 'Gulshan 2',
      address: body.address?.trim() || user.familyContext?.address || 'House 14, Road 71, Gulshan 2',
      primaryCondition:
        body.primaryCondition?.trim() ||
        user.familyContext?.primaryCondition ||
        'Hypertension & Cardiac Monitoring',
      phone: body.phone?.trim() || user.familyContext?.phone || '+880 1712-903411',
    };
    saveUsersToDisk();

    res.json({ user: sanitizeUser(user) });
  });

  // Shared Messaging Routes (Both Roles, with Family Ownership Check)
  app.post('/api/messages/:threadId', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { threadId } = req.params;
    const { text } = req.body as { text?: string };
    if (!text || !text.trim()) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const thread = portalData.threads.find((t) => t.id === threadId);
    if (!thread) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }

    const patientName = user.familyContext?.patientName?.toLowerCase() || '';
    const isAllowed =
      user.role === 'nurse' ||
      thread.familyName.toLowerCase() === user.name.toLowerCase() ||
      (patientName !== '' && thread.patientName.toLowerCase() === patientName);

    if (!isAllowed) {
      res.status(403).json({ error: 'You do not have access to this conversation.' });
      return;
    }

    const formattedTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    thread.messages.push({
      id: `m-${Date.now()}`,
      sender: user.role,
      text: text.trim(),
      timestamp: formattedTime,
    });

    if (user.role === 'nurse') {
      thread.unreadForNurse = 0;
      thread.unreadForFamily += 1;
    } else {
      thread.unreadForFamily = 0;
      thread.unreadForNurse += 1;
    }

    const returnedThreads =
      user.role === 'nurse'
        ? portalData.threads
        : portalData.threads.filter(
            (t) =>
              t.familyName.toLowerCase() === user.name.toLowerCase() ||
              (patientName !== '' && t.patientName.toLowerCase() === patientName)
          );

    res.status(201).json({ threads: returnedThreads });
  });

  app.post('/api/messages/:threadId/read', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { threadId } = req.params;
    const thread = portalData.threads.find((t) => t.id === threadId);
    const patientName = user.familyContext?.patientName?.toLowerCase() || '';
    if (thread) {
      const isAllowed =
        user.role === 'nurse' ||
        thread.familyName.toLowerCase() === user.name.toLowerCase() ||
        (patientName !== '' && thread.patientName.toLowerCase() === patientName);
      if (isAllowed) {
        if (user.role === 'nurse') {
          thread.unreadForNurse = 0;
        } else {
          thread.unreadForFamily = 0;
        }
      }
    }
    const returnedThreads =
      user.role === 'nurse'
        ? portalData.threads
        : portalData.threads.filter(
            (t) =>
              t.familyName.toLowerCase() === user.name.toLowerCase() ||
              (patientName !== '' && t.patientName.toLowerCase() === patientName)
          );
    res.json({ threads: returnedThreads });
  });

  app.post('/api/portal/reset', requireAuth, requireRole('nurse'), (_req, res) => {
    portalData = createInitialPortalData();
    res.json({ ok: true });
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  return app;
}
