export type UserRole = 'nurse' | 'family';

export interface AuthUser {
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
  familyContext?: {
    patientName: string;
    patientAge: number;
    relationship: string;
    neighborhood: string;
    address: string;
    primaryCondition: string;
    phone: string;
  };
}

export type NavSection =
  | 'dashboard'
  | 'profile'
  | 'booking-requests'
  | 'my-patients'
  | 'schedule'
  | 'attendance'
  | 'care-reports'
  | 'earnings'
  | 'messages'
  | 'reviews'
  | 'settings';

export type FamilyNavSection =
  | 'family-dashboard'
  | 'book-nurse'
  | 'family-bookings'
  | 'live-care'
  | 'family-messages'
  | 'family-profile'
  | 'family-reviews';

export type RequestStatus = 'pending' | 'accepted' | 'declined';

export interface BookingRequest {
  id: string;
  bookingCode: string;
  patientName: string;
  patientAge: number;
  patientInitials: string;
  patientAvatarUrl?: string;
  familyContact: string;
  familyEmail?: string;
  nurseName?: string;
  neighborhood: string;
  address: string;
  dateLabel: string;
  isoDate: string;
  timeRange: string;
  hours: number;
  ratePerHour: number;
  totalPayout: number;
  careNotes?: string;
  careChecklist: string[];
  status: RequestStatus;
}

export interface CareTask {
  id: string;
  label: string;
  scheduledTime: string;
  completed: boolean;
}

export interface ActiveShift {
  id: string;
  patientId: string;
  patientName: string;
  patientAge: number;
  patientAvatarUrl?: string;
  nurseName: string;
  nurseAvatarUrl?: string;
  familyContact: string;
  neighborhood: string;
  address: string;
  dateLabel: string;
  timeRange: string;
  clockedIn: boolean;
  clockInTime: string;
  elapsedMinutes: number;
  locationVerified: boolean;
  tasks: CareTask[];
  shiftPayout: number;
}

export interface PatientRecord {
  id: string;
  name: string;
  age: number;
  initials: string;
  avatarUrl?: string;
  familyContact: string;
  familyPhone: string;
  neighborhood: string;
  primaryCondition: string;
  mobilityLevel: string;
  medications: string[];
  lastVitals: {
    bloodPressure: string;
    heartRate: number;
    temperature: string;
    spo2: number;
    recordedAt: string;
  };
  nextShift: string;
}

export interface CareReport {
  id: string;
  patientId: string;
  patientName: string;
  familyContact: string;
  nurseName?: string;
  shiftDate: string;
  timeRange: string;
  bloodPressure: string;
  heartRate: string;
  temperature: string;
  bloodGlucose: string;
  moodAndAppetite: string;
  medicationsGiven: boolean;
  mobilityCompleted: boolean;
  summaryNotes: string;
  submittedAt: string;
}

export interface ScheduleShift {
  id: string;
  bookingCode: string;
  patientName: string;
  familyContact?: string;
  nurseName?: string;
  neighborhood: string;
  isoDate: string;
  dateLabel: string;
  timeRange: string;
  hours: number;
  payout: number;
  status: 'in-progress' | 'upcoming' | 'completed';
}

export interface EarningEntry {
  id: string;
  bookingCode: string;
  dateLabel: string;
  patientName: string;
  hours: number;
  amount: number;
  status: 'Paid' | 'Processing' | 'Scheduled';
}

export interface WeeklyBarDay {
  day: string;
  amount: number;
  hours: number;
  heightClass: string;
  variant: 'primary' | 'container' | 'muted';
}

export interface MessageThread {
  id: string;
  familyName: string;
  nurseName: string;
  patientName: string;
  neighborhood: string;
  initials: string;
  unreadForNurse: number;
  unreadForFamily: number;
  messages: {
    id: string;
    sender: 'family' | 'nurse';
    text: string;
    timestamp: string;
  }[];
}

export interface ReviewItem {
  id: string;
  familyName: string;
  patientName: string;
  nurseName?: string;
  neighborhood: string;
  dateLabel: string;
  rating: number;
  comment: string;
  reply?: string;
}

export interface NurseProfile {
  name: string;
  title: string;
  verifiedLabel: string;
  avatarUrl: string;
  licenseNumber: string;
  location: string;
  qualification: string;
  yearsExperience: number;
  hourlyRate: number;
  serviceAreas: string[];
  specialties: string[];
  languages: string[];
  bio: string;
  email: string;
  phone: string;
}

export interface NurseDirectoryItem {
  id: string;
  name: string;
  initials: string;
  avatarUrl?: string;
  verifiedLabel: string;
  licenseNumber: string;
  location: string;
  qualification: string;
  yearsExperience: number;
  hourlyRate: number;
  rating: number;
  reviewCount: number;
  serviceAreas: string[];
  specialties: string[];
  languages: string[];
  available: boolean;
}

export interface NurseSettings {
  instantBookingNotifications: boolean;
  smsShiftReminders: boolean;
  autoShareCareReports: boolean;
  maxTravelRadiusKm: number;
  preferredShiftWindow:
    | 'Morning (07:00–15:00)'
    | 'Daytime (09:00–17:00)'
    | 'Evening (14:00–22:00)'
    | 'Flexible';
}

export interface PortalStateResponse {
  user: AuthUser;
  isNurseAvailable: boolean;
  nurseProfile: NurseProfile;
  nurseDirectory: NurseDirectoryItem[];
  requests: BookingRequest[];
  activeShift: ActiveShift;
  patients: PatientRecord[];
  reports: CareReport[];
  schedule: ScheduleShift[];
  totalEarnings: number;
  payoutAccountBalance: number;
  weeklyDays: WeeklyBarDay[];
  earningsLedger: EarningEntry[];
  threads: MessageThread[];
  reviews: ReviewItem[];
  settings: NurseSettings;
}
