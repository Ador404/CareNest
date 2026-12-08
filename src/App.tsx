import { useCallback, useState } from 'react';
import {
  Activity,
  Calendar,
  CalendarPlus,
  ClipboardList,
  Clock,
  HeartHandshake,
  HeartPulse,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Star,
  Stethoscope,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  addShiftTaskApi,
  cancelBookingRequestApi,
  createBookingRequestApi,
  fetchPortalState,
  markThreadReadApi,
  replyReviewApi,
  resetPortalDataApi,
  respondBookingRequestApi,
  sendMessageApi,
  setAuthToken,
  submitCareReportApi,
  submitFamilyReviewApi,
  toggleNurseAvailabilityApi,
  toggleShiftClockApi,
  toggleShiftTaskApi,
  updateFamilyProfileApi,
  updateNurseProfileApi,
  updateNurseSettingsApi,
} from './api';
import { AttendanceView } from './components/AttendanceView';
import { AuthScreen } from './components/AuthScreen';
import { Avatar } from './components/Avatar';
import { BookingRequestsView } from './components/BookingRequestsView';
import { CareReportsView } from './components/CareReportsView';
import { DashboardView } from './components/DashboardView';
import { EarningsView } from './components/EarningsView';
import { BookNurseView } from './components/family/BookNurseView';
import { FamilyBookingsView } from './components/family/FamilyBookingsView';
import { FamilyDashboardView } from './components/family/FamilyDashboardView';
import { FamilyLiveCareView } from './components/family/FamilyLiveCareView';
import { FamilyProfileView, FamilyReviewsView } from './components/family/FamilyProfileView';
import { MessagesView } from './components/MessagesView';
import { PatientsView } from './components/PatientsView';
import { ProfileView } from './components/ProfileView';
import { ReviewsView } from './components/ReviewsView';
import { ScheduleView } from './components/ScheduleView';
import { SettingsView } from './components/SettingsView';
import {
  loadFirestorePortalOverlay,
  persistCancelBooking,
  persistCareReport,
  persistCreateBooking,
  persistCreateReview,
  persistFamilyProfileUpdate,
  persistMarkThreadRead,
  persistNurseProfileUpdate,
  persistNurseStateFields,
  persistReplyReview,
  persistRespondBooking,
  persistSendMessage,
} from './firestoreDb';
import type {
  AuthUser,
  CareReport,
  FamilyNavSection,
  NavSection,
  NurseProfile,
  NurseSettings,
  PortalStateResponse,
  RequestStatus,
} from './types';

const NURSE_SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Nurse Dashboard',
  profile: 'My Profile',
  'booking-requests': 'Booking Requests',
  'my-patients': 'My Patients',
  schedule: 'My Schedule',
  attendance: 'Shift Attendance',
  'care-reports': 'Care Reports',
  earnings: 'Earnings',
  messages: 'Messages',
  reviews: 'Reviews',
  settings: 'Settings',
};

const FAMILY_SECTION_TITLES: Record<FamilyNavSection, string> = {
  'family-dashboard': 'Family Care Overview',
  'book-nurse': 'Book a Nurse',
  'family-bookings': 'My Bookings',
  'live-care': 'Live Care & Vitals',
  'family-messages': 'Messages',
  'family-profile': 'Patient Profile',
  'family-reviews': 'Reviews',
};

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [portalState, setPortalState] = useState<PortalStateResponse | null>(null);
  const [loadingState, setLoadingState] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [nurseSection, setNurseSection] = useState<NavSection>('dashboard');
  const [familySection, setFamilySection] = useState<FamilyNavSection>('family-dashboard');
  const [selectedBookNurseId, setSelectedBookNurseId] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadPortal = useCallback(async () => {
    setLoadingState(true);
    setLoadError(null);
    try {
      const serverData = await fetchPortalState();
      const data = await loadFirestorePortalOverlay(serverData);
      setPortalState(data);
      setAuthUser(data.user);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load portal data.');
    } finally {
      setLoadingState(false);
    }
  }, []);

  async function handleAuthenticated(
    user: AuthUser,
    options?: { goToProfile?: boolean }
  ) {
    setAuthUser(user);
    setPortalState(null);
    setNurseSection(options?.goToProfile ? 'profile' : 'dashboard');
    setFamilySection(options?.goToProfile ? 'family-profile' : 'family-dashboard');
    setMobileMenuOpen(false);
    await loadPortal();
  }

  function handleSignOut() {
    setAuthToken(null);
    setAuthUser(null);
    setPortalState(null);
    setMobileMenuOpen(false);
  }

  if (!authUser) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  if (loadingState && !portalState) {
    return (
      <div className="min-h-screen bg-background text-on-background flex items-center justify-center p-6">
        <div className="bg-surface border border-outline-variant rounded-lg p-6 max-w-sm w-full text-center flex flex-col gap-2">
          <p className="font-title text-title-md text-on-surface">Loading CareNest Portal...</p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Preparing your {authUser.role === 'nurse' ? 'Nurse' : 'Patient & Family'} workspace.
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !portalState) {
    return (
      <div className="min-h-screen bg-background text-on-background flex items-center justify-center p-6">
        <div className="bg-surface border border-outline-variant rounded-lg p-6 max-w-md w-full flex flex-col gap-4">
          <p className="font-title text-title-md text-error">Unable to load workspace</p>
          <p className="font-body text-body-sm text-on-surface-variant">
            {loadError || 'Your session could not be verified.'}
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadPortal()}
              className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 rounded border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted"
            >
              Back to Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Nurse Portal Handlers
  async function handleToggleAvailability() {
    const res = await toggleNurseAvailabilityApi();
    setPortalState((prev) =>
      prev ? { ...prev, isNurseAvailable: res.isNurseAvailable } : prev
    );
    await persistNurseStateFields({ isNurseAvailable: res.isNurseAvailable });
  }

  async function handleRespondRequest(id: string, status: RequestStatus) {
    const res = await respondBookingRequestApi(id, status);
    setPortalState((prev) =>
      prev
        ? {
            ...prev,
            requests: res.requests,
            schedule: res.schedule,
            totalEarnings: res.totalEarnings,
            payoutAccountBalance: res.payoutAccountBalance,
            weeklyDays: res.weeklyDays,
            earningsLedger: res.earningsLedger,
          }
        : prev
    );
    await persistRespondBooking(id, status, {
      schedule: res.schedule,
      totalEarnings: res.totalEarnings,
      payoutAccountBalance: res.payoutAccountBalance,
      weeklyDays: res.weeklyDays,
      earningsLedger: res.earningsLedger,
    });
  }

  async function handleUpdateNurseProfile(profile: NurseProfile) {
    const res = await updateNurseProfileApi(profile);
    setPortalState((prev) => (prev ? { ...prev, nurseProfile: res.nurseProfile } : prev));
    await persistNurseProfileUpdate(res.nurseProfile);
  }

  async function handleUpdateNurseSettings(settings: NurseSettings) {
    const res = await updateNurseSettingsApi(settings);
    setPortalState((prev) => (prev ? { ...prev, settings: res.settings } : prev));
    await persistNurseStateFields({ settings: res.settings });
  }

  async function handleToggleShiftTask(taskId: string) {
    const res = await toggleShiftTaskApi(taskId);
    setPortalState((prev) => (prev ? { ...prev, activeShift: res.activeShift } : prev));
    await persistNurseStateFields({ activeShift: res.activeShift });
  }

  async function handleToggleClockIn() {
    const res = await toggleShiftClockApi();
    setPortalState((prev) =>
      prev
        ? {
            ...prev,
            activeShift: res.activeShift,
            totalEarnings: res.totalEarnings,
            payoutAccountBalance: res.payoutAccountBalance,
            weeklyDays: res.weeklyDays,
            earningsLedger: res.earningsLedger,
          }
        : prev
    );
    await persistNurseStateFields({
      activeShift: res.activeShift,
      totalEarnings: res.totalEarnings,
      payoutAccountBalance: res.payoutAccountBalance,
      weeklyDays: res.weeklyDays,
      earningsLedger: res.earningsLedger,
    });
  }

  async function handleAddShiftTask(label: string, scheduledTime: string) {
    const res = await addShiftTaskApi(label, scheduledTime);
    setPortalState((prev) => (prev ? { ...prev, activeShift: res.activeShift } : prev));
    await persistNurseStateFields({ activeShift: res.activeShift });
  }

  async function handleSubmitCareReport(report: Omit<CareReport, 'id' | 'submittedAt'>) {
    const res = await submitCareReportApi(report);
    setPortalState((prev) =>
      prev ? { ...prev, reports: res.reports, patients: res.patients } : prev
    );
    if (res.reports[0]) {
      await persistCareReport(res.reports[0]);
    }
  }

  async function handleReplyReview(id: string, reply: string) {
    const res = await replyReviewApi(id, reply);
    setPortalState((prev) => (prev ? { ...prev, reviews: res.reviews } : prev));
    await persistReplyReview(id, reply);
  }

  async function handleResetPortalData() {
    await resetPortalDataApi();
    await loadPortal();
  }

  // Family Portal Handlers
  async function handleCreateBooking(payload: {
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
    const res = await createBookingRequestApi(payload);
    setPortalState((prev) => (prev ? { ...prev, requests: res.requests } : prev));
    const createdBooking = res.booking ?? res.requests[0];
    if (createdBooking) {
      await persistCreateBooking(createdBooking);
    }
  }

  async function handleCancelBooking(id: string) {
    const res = await cancelBookingRequestApi(id);
    setPortalState((prev) => (prev ? { ...prev, requests: res.requests } : prev));
    await persistCancelBooking(id);
  }

  async function handleSubmitFamilyReview(payload: {
    rating: number;
    comment: string;
    nurseName: string;
  }) {
    const res = await submitFamilyReviewApi(payload);
    setPortalState((prev) => (prev ? { ...prev, reviews: res.reviews } : prev));
    if (res.reviews[0]) {
      await persistCreateReview(res.reviews[0]);
    }
  }

  async function handleUpdateFamilyProfile(payload: {
    name: string;
    patientName: string;
    patientAge: number;
    relationship: string;
    neighborhood: string;
    address: string;
    primaryCondition: string;
    phone: string;
  }) {
    const res = await updateFamilyProfileApi(payload);
    setAuthUser(res.user);
    setPortalState((prev) => (prev ? { ...prev, user: res.user } : prev));
    await persistFamilyProfileUpdate(res.user);
  }

  // Shared Messaging Handlers
  async function handleSendMessage(threadId: string, text: string) {
    const res = await sendMessageApi(threadId, text);
    setPortalState((prev) => (prev ? { ...prev, threads: res.threads } : prev));
    const updatedThread = res.threads.find((t) => t.id === threadId);
    const latestEntry = updatedThread?.messages[updatedThread.messages.length - 1];
    if (updatedThread && latestEntry && authUser) {
      await persistSendMessage(updatedThread, latestEntry, authUser.role);
    }
  }

  async function handleMarkThreadRead(threadId: string) {
    const res = await markThreadReadApi(threadId);
    setPortalState((prev) => (prev ? { ...prev, threads: res.threads } : prev));
    const updatedThread = res.threads.find((t) => t.id === threadId);
    if (updatedThread) {
      await persistMarkThreadRead(updatedThread);
    }
  }

  const isNurse = authUser.role === 'nurse';

  // Navigation configs
  const pendingRequestsCount = portalState.requests.filter((r) => r.status === 'pending').length;
  const unreadForNurse = portalState.threads.reduce((sum, t) => sum + t.unreadForNurse, 0);
  const unreadForFamily = portalState.threads.reduce((sum, t) => sum + t.unreadForFamily, 0);

  const nurseNavItems: {
    id: NavSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', icon: UserCheck },
    {
      id: 'booking-requests',
      label: 'Booking Requests',
      icon: Inbox,
      badge: pendingRequestsCount,
    },
    { id: 'my-patients', label: 'My Patients', icon: HeartPulse },
    { id: 'schedule', label: 'My Schedule', icon: Calendar },
    { id: 'attendance', label: 'Attendance', icon: Clock },
    { id: 'care-reports', label: 'Care Reports', icon: ClipboardList },
    { id: 'earnings', label: 'Earnings', icon: Wallet },
    {
      id: 'messages',
      label: 'Messages',
      icon: MessageSquare,
      badge: unreadForNurse > 0 ? unreadForNurse : undefined,
    },
    { id: 'reviews', label: 'Reviews', icon: Star },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const familyNavItems: {
    id: FamilyNavSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: 'family-dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'book-nurse', label: 'Book a Nurse', icon: CalendarPlus },
    { id: 'family-bookings', label: 'My Bookings', icon: Calendar },
    { id: 'live-care', label: 'Live Care & Vitals', icon: Activity },
    {
      id: 'family-messages',
      label: 'Messages',
      icon: MessageSquare,
      badge: unreadForFamily > 0 ? unreadForFamily : undefined,
    },
    { id: 'family-profile', label: 'Patient Profile', icon: Users },
    { id: 'family-reviews', label: 'Reviews', icon: Star },
  ];

  const upcomingShiftsCount = portalState.schedule.filter((s) => s.status === 'upcoming').length;
  const completedShiftsCount = 42 + Math.max(0, portalState.reports.length - 3);
  const currentPatientRecord =
    portalState.patients.find(
      (p) =>
        p.name.toLowerCase() ===
        (authUser.familyContext?.patientName || 'Abdul Karim').toLowerCase()
    ) ?? portalState.patients[0];

  const familyThreads = portalState.threads.filter(
    (t) =>
      t.familyName.toLowerCase() === authUser.name.toLowerCase() ||
      t.patientName.toLowerCase() ===
        (authUser.familyContext?.patientName || 'Abdul Karim').toLowerCase()
  );
  const visibleFamilyThreads =
    familyThreads.length > 0 ? familyThreads : [portalState.threads[0]].filter(Boolean);

  const sidebarContent = (
    <>
      <div className="h-16 px-6 flex items-center justify-between border-b border-outline-variant">
        <button
          type="button"
          onClick={() => {
            if (isNurse) setNurseSection('dashboard');
            else setFamilySection('family-dashboard');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="w-8 h-8 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
            <HeartHandshake className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-headline text-headline-sm text-on-surface">CareNest</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:bg-surface-muted"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-outline-variant">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container font-label text-label-md">
          {isNurse ? (
            <Stethoscope className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{isNurse ? 'Nurse Portal' : 'Family Portal'}</span>
        </span>
      </div>

      <nav
        aria-label={isNurse ? 'Nurse Dashboard Navigation' : 'Family Portal Navigation'}
        className="flex-1 px-3 py-4 flex flex-col gap-1"
      >
        {isNurse
          ? nurseNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = nurseSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setNurseSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded font-label text-label-lg transition-colors duration-150 whitespace-nowrap ${
                    isActive
                      ? 'bg-primary-container text-on-primary-container'
                      : 'text-on-surface-variant hover:bg-surface-muted hover:text-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-on-primary font-label text-label-sm tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })
          : familyNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = familySection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFamilySection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded font-label text-label-lg transition-colors duration-150 whitespace-nowrap ${
                    isActive
                      ? 'bg-primary-container text-on-primary-container'
                      : 'text-on-surface-variant hover:bg-surface-muted hover:text-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-on-primary font-label text-label-sm tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
      </nav>

      {/* Sign Out Footer */}
      <div className="p-3 border-t border-outline-variant">
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded text-on-surface-variant hover:bg-surface-muted hover:text-on-surface font-label text-label-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="bg-background text-on-background font-body antialiased min-h-screen flex">
      {/* Persistent Role Sidebar (Desktop) */}
      <aside className="hidden lg:flex flex-col w-64 min-h-screen bg-surface border-r border-outline-variant shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-on-background/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex flex-col w-64 max-w-[80vw] min-h-screen bg-surface border-r border-outline-variant">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="h-16 bg-surface border-b border-outline-variant px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-outline-variant text-on-surface hover:bg-surface-muted shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="font-headline text-headline-sm text-on-surface truncate">
              {isNurse
                ? NURSE_SECTION_TITLES[nurseSection]
                : FAMILY_SECTION_TITLES[familySection]}
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {isNurse ? (
              <button
                type="button"
                id="availability-toggle"
                onClick={() => void handleToggleAvailability()}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full font-label text-label-md transition-colors duration-150 whitespace-nowrap ${
                  portalState.isNurseAvailable
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-surface-muted text-on-surface-variant'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    portalState.isNurseAvailable ? 'bg-success' : 'bg-on-surface-variant'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {portalState.isNurseAvailable ? 'Available for Shifts' : 'Unavailable'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setFamilySection('book-nurse')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors whitespace-nowrap"
              >
                <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                <span>Book a Nurse</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isNurse) setNurseSection('profile');
                else setFamilySection('family-profile');
              }}
              className="flex items-center gap-2.5 pl-3 border-l border-outline-variant text-left hover:opacity-85 transition-opacity"
            >
              <Avatar
                src={authUser.avatarUrl}
                alt={authUser.name}
                initials={authUser.initials}
                sizeClass="w-8 h-8"
                fallbackTone="primary"
              />
              <div className="hidden sm:block">
                <p className="font-label text-label-md text-on-surface">{authUser.name}</p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {authUser.verifiedLabel}
                </p>
              </div>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-6 lg:p-8 max-w-6xl w-full mx-auto flex flex-col gap-6">
          {isNurse ? (
            <>
              {nurseSection === 'dashboard' && (
                <DashboardView
                  requests={portalState.requests}
                  activeShift={portalState.activeShift}
                  weeklyDays={portalState.weeklyDays}
                  totalEarnings={portalState.totalEarnings}
                  upcomingShiftsCount={upcomingShiftsCount}
                  completedShiftsCount={completedShiftsCount}
                  averageRating={4.9}
                  reviewCount={121 + portalState.reviews.length}
                  onRespondRequest={(id, status) => void handleRespondRequest(id, status)}
                  onNavigate={setNurseSection}
                />
              )}

              {nurseSection === 'profile' && (
                <ProfileView
                  profile={portalState.nurseProfile}
                  onUpdateProfile={(profile) => void handleUpdateNurseProfile(profile)}
                />
              )}

              {nurseSection === 'booking-requests' && (
                <BookingRequestsView
                  requests={portalState.requests}
                  onRespondRequest={(id, status) => void handleRespondRequest(id, status)}
                  onNavigate={setNurseSection}
                />
              )}

              {nurseSection === 'my-patients' && (
                <PatientsView patients={portalState.patients} onNavigate={setNurseSection} />
              )}

              {nurseSection === 'schedule' && (
                <ScheduleView shifts={portalState.schedule} onNavigate={setNurseSection} />
              )}

              {nurseSection === 'attendance' && (
                <AttendanceView
                  activeShift={portalState.activeShift}
                  onToggleTask={(taskId) => void handleToggleShiftTask(taskId)}
                  onToggleClockIn={() => void handleToggleClockIn()}
                  onAddTask={(label, time) => void handleAddShiftTask(label, time)}
                  onNavigate={setNurseSection}
                />
              )}

              {nurseSection === 'care-reports' && (
                <CareReportsView
                  reports={portalState.reports}
                  patients={portalState.patients}
                  onSubmitReport={(report) => void handleSubmitCareReport(report)}
                />
              )}

              {nurseSection === 'earnings' && (
                <EarningsView
                  totalEarnings={portalState.totalEarnings}
                  payoutAccountBalance={portalState.payoutAccountBalance}
                  weeklyDays={portalState.weeklyDays}
                  ledger={portalState.earningsLedger}
                />
              )}

              {nurseSection === 'messages' && (
                <MessagesView
                  threads={portalState.threads}
                  viewerRole="nurse"
                  onSendMessage={(id, text) => void handleSendMessage(id, text)}
                  onMarkRead={(id) => void handleMarkThreadRead(id)}
                />
              )}

              {nurseSection === 'reviews' && (
                <ReviewsView
                  reviews={portalState.reviews}
                  averageRating={4.9}
                  totalReviews={121 + portalState.reviews.length}
                  onReplyReview={(id, reply) => void handleReplyReview(id, reply)}
                />
              )}

              {nurseSection === 'settings' && (
                <SettingsView
                  isAvailable={portalState.isNurseAvailable}
                  onToggleAvailability={() => void handleToggleAvailability()}
                  settings={portalState.settings}
                  onUpdateSettings={(settings) => void handleUpdateNurseSettings(settings)}
                  onResetDemoData={() => void handleResetPortalData()}
                />
              )}
            </>
          ) : (
            <>
              {familySection === 'family-dashboard' && (
                <FamilyDashboardView
                  user={authUser}
                  activeShift={portalState.activeShift}
                  requests={portalState.requests}
                  schedule={portalState.schedule}
                  reports={portalState.reports}
                  patientRecord={currentPatientRecord}
                  onNavigate={setFamilySection}
                />
              )}

              {familySection === 'book-nurse' && (
                <BookNurseView
                  user={authUser}
                  nurses={portalState.nurseDirectory}
                  initialNurseId={selectedBookNurseId}
                  onCreateBooking={handleCreateBooking}
                  onNavigate={setFamilySection}
                />
              )}

              {familySection === 'family-bookings' && (
                <FamilyBookingsView
                  user={authUser}
                  requests={portalState.requests}
                  onCancelRequest={handleCancelBooking}
                  onNavigate={setFamilySection}
                />
              )}

              {familySection === 'live-care' && (
                <FamilyLiveCareView
                  user={authUser}
                  activeShift={portalState.activeShift}
                  reports={portalState.reports}
                />
              )}

              {familySection === 'family-messages' && (
                <MessagesView
                  threads={visibleFamilyThreads}
                  viewerRole="family"
                  onSendMessage={(id, text) => void handleSendMessage(id, text)}
                  onMarkRead={(id) => void handleMarkThreadRead(id)}
                />
              )}

              {familySection === 'family-profile' && (
                <FamilyProfileView
                  user={authUser}
                  nurses={portalState.nurseDirectory}
                  onSelectNurseForBooking={(nurseId) => {
                    setSelectedBookNurseId(nurseId);
                    setFamilySection('book-nurse');
                  }}
                  onUpdateProfile={handleUpdateFamilyProfile}
                />
              )}

              {familySection === 'family-reviews' && (
                <FamilyReviewsView
                  reviews={portalState.reviews}
                  onSubmitReview={handleSubmitFamilyReview}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
