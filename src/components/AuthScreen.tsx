import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  ExternalLink,
  HeartHandshake,
  Lock,
  Stethoscope,
  Users,
} from 'lucide-react';
import {
  authenticateWithGoogle,
  checkUsernameAvailableApi,
  loginWithUsernamePassword,
} from '../api';
import {
  FAMILY_RELATIONSHIPS,
  NURSE_LOCATIONS,
  NURSE_QUALIFICATIONS,
  PRIMARY_CARE_NEEDS,
} from '../constants/nurseOptions';
import {
  consumeGoogleRedirectResult,
  getFreshVerifiedTokens,
  googleSignIn,
  isEmbeddedIframe,
  isInAppBrowser,
  isMobileDevice,
  startGoogleRedirectSignIn,
} from '../firebaseAuth';
import {
  fetchUserPortalProfileFromFirestore,
  saveUserPortalProfileToFirestore,
} from '../firestoreDb';
import type { AuthUser, UserRole } from '../types';

interface AuthScreenProps {
  onAuthenticated: (
    user: AuthUser,
    options?: { goToProfile?: boolean }
  ) => void | Promise<void>;
}

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const REDIRECT_DRAFT_KEY = 'carenest_pending_reg_draft';

interface RedirectDraft {
  selectedRole: UserRole;
  mode: 'login' | 'register';
  registerStep: 'form' | 'verify-gmail';
  username: string;
  fullName: string;
  nurseLocation: string;
  nurseQualification: string;
  licenseNumber: string;
  hourlyRate: number;
  patientName: string;
  patientAgeInput: string;
  relationship: string;
  familyLocation: string;
  primaryCondition: string;
  phone: string;
}

function GoogleButton({
  label,
  disabled,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="w-full h-11 px-4 rounded border border-outline bg-surface hover:bg-surface-subtle text-on-surface font-label text-label-lg transition-colors flex items-center justify-center gap-3 disabled:opacity-60"
    >
      <svg
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        className="w-5 h-5 shrink-0"
        aria-hidden="true"
      >
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
        <path fill="none" d="M0 0h48v48H0z" />
      </svg>
      <span>{label}</span>
    </button>
  );
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('nurse');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [registerStep, setRegisterStep] = useState<'form' | 'verify-gmail'>('form');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [pendingGoogleAuth, setPendingGoogleAuth] = useState<{
    accessToken?: string;
    firebaseIdToken: string;
    email: string;
    displayName: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const onAuthenticatedRef = useRef(onAuthenticated);
  onAuthenticatedRef.current = onAuthenticated;

  // Username / Password login fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Shared registration fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');

  // Nurse required registration fields
  const [nurseLocation, setNurseLocation] = useState('');
  const [nurseQualification, setNurseQualification] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('BNMC-RN-54012');
  const [hourlyRate, setHourlyRate] = useState(500);

  // Patient / Family registration fields
  const [patientName, setPatientName] = useState('');
  const [patientAgeInput, setPatientAgeInput] = useState('50');
  const [relationship, setRelationship] = useState<string>(FAMILY_RELATIONSHIPS[0]);
  const [familyLocation, setFamilyLocation] = useState<string>(NURSE_LOCATIONS[1]);
  const [primaryCondition, setPrimaryCondition] = useState('');
  const [phone, setPhone] = useState('');

  const isNurse = selectedRole === 'nurse';
  const inAppBrowser = isInAppBrowser();
  const showMobileRedirectOption = isMobileDevice() && !isEmbeddedIframe();

  const hasMinLen = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);

  function saveNonSensitiveDraft(nextMode: 'login' | 'register', nextStep: 'form' | 'verify-gmail') {
    try {
      const draft: RedirectDraft = {
        selectedRole,
        mode: nextMode,
        registerStep: nextStep,
        username,
        fullName,
        nurseLocation,
        nurseQualification,
        licenseNumber,
        hourlyRate,
        patientName,
        patientAgeInput,
        relationship,
        familyLocation,
        primaryCondition,
        phone,
      };
      window.sessionStorage.setItem(REDIRECT_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage errors in restricted browsers
    }
  }

  useEffect(() => {
    let active = true;

    async function recoverRedirectAuth() {
      let draft: RedirectDraft | null = null;
      try {
        const raw = window.sessionStorage.getItem(REDIRECT_DRAFT_KEY);
        if (raw) {
          draft = JSON.parse(raw) as RedirectDraft;
          window.sessionStorage.removeItem(REDIRECT_DRAFT_KEY);
        }
      } catch {
        draft = null;
      }

      if (draft && active) {
        setSelectedRole(draft.selectedRole);
        setMode(draft.mode);
        setRegisterStep(draft.registerStep);
        setUsername(draft.username || '');
        setFullName(draft.fullName || '');
        setNurseLocation(draft.nurseLocation || '');
        setNurseQualification(draft.nurseQualification || '');
        setLicenseNumber(draft.licenseNumber || 'BNMC-RN-54012');
        setHourlyRate(draft.hourlyRate || 500);
        setPatientName(draft.patientName || '');
        setPatientAgeInput(draft.patientAgeInput || '50');
        setRelationship(draft.relationship || FAMILY_RELATIONSHIPS[0]);
        setFamilyLocation(draft.familyLocation || NURSE_LOCATIONS[1]);
        setPrimaryCondition(draft.primaryCondition || '');
        setPhone(draft.phone || '');
      }

      try {
        const redirectResult = await consumeGoogleRedirectResult();
        if (!redirectResult || !active) return;

        const targetRole = draft?.selectedRole || 'nurse';
        const isRegisterStep2 = draft?.mode === 'register' && draft?.registerStep === 'verify-gmail';

        if (isRegisterStep2) {
          setPendingGoogleAuth({
            accessToken: redirectResult.accessToken,
            firebaseIdToken: redirectResult.firebaseIdToken,
            email: redirectResult.email,
            displayName: redirectResult.displayName,
          });
          setInfoMessage(
            `Gmail verified (${redirectResult.email}). Confirm your password below and click Verify Gmail to open your profile.`
          );
          return;
        }

        setLoading(true);
        const storedProfile = await fetchUserPortalProfileFromFirestore(
          redirectResult.user.uid,
          targetRole
        );
        const serverRes = await authenticateWithGoogle({
          googleAccessToken: redirectResult.accessToken,
          firebaseIdToken: redirectResult.firebaseIdToken,
          role: targetRole,
          mode: 'login',
          restoredProfile: storedProfile
            ? {
                ...storedProfile.user,
                ...storedProfile.nurseMeta,
              }
            : undefined,
        });
        if (!active) return;

        if (serverRes.status === 'authenticated') {
          await onAuthenticatedRef.current(serverRes.user);
          return;
        }

        setPendingGoogleAuth({
          accessToken: redirectResult.accessToken,
          firebaseIdToken: redirectResult.firebaseIdToken,
          email: serverRes.verifiedEmail,
          displayName: serverRes.verifiedName,
        });
        setFullName(serverRes.verifiedName);
        if (!draft?.username?.trim()) {
          let suggested = serverRes.verifiedEmail
            .split('@')[0]
            .replace(/[^a-zA-Z0-9_.-]/g, '_')
            .slice(0, 24);
          if (suggested.length < 3) {
            suggested = `${suggested}_user`.slice(0, 24);
          }
          setUsername(suggested);
        }
        setMode('register');
        setRegisterStep('form');
        setInfoMessage(
          targetRole === 'nurse'
            ? 'Gmail connected. Complete your Nurse account details below, then click Verify Gmail.'
            : 'Gmail connected. Complete your Patient & Family details below, then click Verify Gmail.'
        );
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Google sign-in redirect failed.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void recoverRedirectAuth();
    return () => {
      active = false;
    };
  }, []);

  function switchRole(role: UserRole) {
    setSelectedRole(role);
    setRegisterStep('form');
    setPendingGoogleAuth(null);
    setError(null);
    setInfoMessage(null);
  }

  function switchMode(nextMode: 'login' | 'register') {
    setMode(nextMode);
    setRegisterStep('form');
    setPendingGoogleAuth(null);
    setError(null);
    setInfoMessage(null);
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    if (!loginIdentifier.trim() || !loginPassword) {
      setError('Please enter your username (or Gmail) and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await loginWithUsernamePassword(
        selectedRole,
        loginIdentifier.trim(),
        loginPassword
      );
      await onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    setInfoMessage(null);
    setLoading(true);
    try {
      const gRes = await googleSignIn({
        onBeforeRedirect: () => saveNonSensitiveDraft('login', 'form'),
      });
      if (!gRes) return;

      const storedProfile = await fetchUserPortalProfileFromFirestore(
        gRes.user.uid,
        selectedRole
      );
      const serverRes = await authenticateWithGoogle({
        googleAccessToken: gRes.accessToken,
        firebaseIdToken: gRes.firebaseIdToken,
        role: selectedRole,
        mode: 'login',
        restoredProfile: storedProfile
          ? {
              ...storedProfile.user,
              ...storedProfile.nurseMeta,
            }
          : undefined,
      });

      if (serverRes.status === 'authenticated') {
        await onAuthenticated(serverRes.user);
        return;
      }

      // First-time user: store verified Google credentials and take them to Create Account form
      setPendingGoogleAuth({
        accessToken: gRes.accessToken,
        firebaseIdToken: gRes.firebaseIdToken,
        email: serverRes.verifiedEmail,
        displayName: serverRes.verifiedName,
      });
      setFullName(serverRes.verifiedName);
      if (!username.trim()) {
        let suggested = serverRes.verifiedEmail
          .split('@')[0]
          .replace(/[^a-zA-Z0-9_.-]/g, '_')
          .slice(0, 24);
        if (suggested.length < 3) {
          suggested = `${suggested}_user`.slice(0, 24);
        }
        setUsername(suggested);
      }
      setMode('register');
      setRegisterStep('form');
      setInfoMessage(
        isNurse
          ? 'No account found for that Gmail yet. Complete your Nurse account details below, then verify Gmail on the next screen.'
          : 'No account found for that Gmail yet. Complete your Patient & Family details below, then verify Gmail on the next screen.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  function handlePatientAgeChange(rawValue: string) {
    if (rawValue === '') {
      setPatientAgeInput('');
      return;
    }
    const digitsOnly = rawValue.replace(/[^\d]/g, '');
    setPatientAgeInput(digitsOnly);
  }

  function handlePatientAgeBlur() {
    const parsed = Number(patientAgeInput);
    if (!patientAgeInput || !Number.isFinite(parsed) || parsed < 50) {
      setPatientAgeInput('50');
    }
  }

  async function handleContinueToVerifyGmail(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const cleanUsername = username.trim();
    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(cleanUsername)) {
      setError(
        'Username must be 3–32 characters using letters, numbers, underscores, or dots.'
      );
      return;
    }

    if (!PASSWORD_REGEX.test(password)) {
      setError(
        'Password must be at least 8 characters and include a number, an uppercase letter, and a lowercase letter.'
      );
      return;
    }

    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }

    if (isNurse) {
      if (!nurseLocation || !nurseQualification) {
        setError('Please select both your Location and Qualification from the dropdown lists.');
        return;
      }
    } else {
      if (!patientName.trim()) {
        setError('Please enter the patient name.');
        return;
      }
      const parsedAge = Number(patientAgeInput);
      if (!Number.isFinite(parsedAge) || parsedAge < 50) {
        setPatientAgeInput('50');
        setError('Patient age must be 50 years or older.');
        return;
      }
      if (!primaryCondition) {
        setError('Please select a Primary Care Need from the dropdown list.');
        return;
      }
    }

    setLoading(true);
    try {
      await checkUsernameAvailableApi(cleanUsername);
      setRegisterStep('verify-gmail');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to validate username.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyGmailAndComplete(forceFreshPopup = false) {
    setError(null);
    setInfoMessage(null);

    if (!PASSWORD_REGEX.test(password)) {
      setError(
        'Please enter your password (8+ characters with uppercase, lowercase, and a number) before completing verification.'
      );
      return;
    }

    setLoading(true);
    try {
      let accessToken: string | undefined;
      let firebaseIdToken: string | undefined;
      let fallbackDisplayName = fullName.trim();

      if (!forceFreshPopup && pendingGoogleAuth) {
        const refreshed = await getFreshVerifiedTokens();
        accessToken = refreshed.accessToken || pendingGoogleAuth.accessToken;
        firebaseIdToken = refreshed.firebaseIdToken || pendingGoogleAuth.firebaseIdToken;
        fallbackDisplayName = fallbackDisplayName || pendingGoogleAuth.displayName;
      } else {
        const gRes = await googleSignIn({
          onBeforeRedirect: () => saveNonSensitiveDraft('register', 'verify-gmail'),
        });
        if (!gRes) return;
        accessToken = gRes.accessToken;
        firebaseIdToken = gRes.firebaseIdToken;
        fallbackDisplayName = fallbackDisplayName || gRes.displayName;
        setPendingGoogleAuth({
          accessToken: gRes.accessToken,
          firebaseIdToken: gRes.firebaseIdToken,
          email: gRes.email,
          displayName: gRes.displayName,
        });
      }

      const parsedAge = Math.max(50, Number(patientAgeInput) || 50);

      const res = await authenticateWithGoogle({
        googleAccessToken: accessToken,
        firebaseIdToken,
        role: selectedRole,
        mode: 'register',
        username: username.trim(),
        password,
        name: fallbackDisplayName,
        licenseNumber: isNurse ? licenseNumber : undefined,
        hourlyRate: isNurse ? hourlyRate : undefined,
        location: isNurse ? nurseLocation : familyLocation,
        qualification: isNurse ? nurseQualification : undefined,
        patientName: !isNurse ? patientName.trim() : undefined,
        patientAge: !isNurse ? parsedAge : undefined,
        relationship: !isNurse ? relationship : undefined,
        neighborhood: !isNurse ? familyLocation : undefined,
        primaryCondition: !isNurse ? primaryCondition : undefined,
        phone: !isNurse ? phone.trim() : undefined,
      });

      if (res.status === 'authenticated') {
        await saveUserPortalProfileToFirestore(
          res.user,
          isNurse
            ? {
                licenseNumber,
                hourlyRate,
                location: nurseLocation,
                qualification: nurseQualification,
              }
            : undefined
        );
        await onAuthenticated(res.user, { goToProfile: true });
      } else {
        setError('Gmail verification did not complete account sign-in. Please try again.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gmail verification failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleMobileRedirectTrigger(targetMode: 'login' | 'register') {
    setError(null);
    setInfoMessage(null);
    setLoading(true);
    try {
      saveNonSensitiveDraft(targetMode, targetMode === 'register' ? 'verify-gmail' : 'form');
      await startGoogleRedirectSignIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start full-page Gmail redirect.');
      setLoading(false);
    }
  }

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      {/* Top Bar */}
      <header className="h-16 bg-surface border-b border-outline-variant px-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
            <HeartHandshake className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-headline text-headline-sm text-on-surface">CareNest</span>
        </div>
        <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-on-surface-variant">
          <Lock className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
          <span>Protected Health Portal</span>
        </span>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-8 lg:py-12 max-w-5xl w-full mx-auto flex flex-col justify-center gap-8">
        <div className="text-center max-w-2xl mx-auto flex flex-col gap-2">
          <h1 className="font-headline text-headline-lg text-on-surface text-balance">
            Choose your CareNest portal to continue
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant">
            Sign in with your username and password or your Gmail account to access home-care visits and clinical records.
          </p>
        </div>

        {/* Two-Way Role Selector Cards */}
        <section
          aria-label="Select account portal"
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <button
            type="button"
            onClick={() => switchRole('nurse')}
            className={`text-left p-5 rounded-lg border transition-colors flex items-start gap-4 ${
              isNurse
                ? 'bg-primary-container/60 border-primary'
                : 'bg-surface border-outline-variant hover:bg-surface-muted/60'
            }`}
          >
            <span
              className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                isNurse
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-muted text-on-surface-variant'
              }`}
            >
              <Stethoscope className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="font-headline text-headline-sm text-on-surface">
                  Nurse Login
                </span>
                {isNurse && (
                  <span className="font-label text-label-sm px-2 py-0.5 rounded-full bg-primary text-on-primary">
                    Selected
                  </span>
                )}
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                Accept booking requests, log shift attendance, file patient vitals, and track weekly payouts in BDT.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => switchRole('family')}
            className={`text-left p-5 rounded-lg border transition-colors flex items-start gap-4 ${
              !isNurse
                ? 'bg-primary-container/60 border-primary'
                : 'bg-surface border-outline-variant hover:bg-surface-muted/60'
            }`}
          >
            <span
              className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                !isNurse
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-muted text-on-surface-variant'
              }`}
            >
              <Users className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="font-headline text-headline-sm text-on-surface">
                  Patient & Family Login
                </span>
                {!isNurse && (
                  <span className="font-label text-label-sm px-2 py-0.5 rounded-full bg-primary text-on-primary">
                    Selected
                  </span>
                )}
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                Book verified home-care nurses, monitor live shift checklists, view vitals reports, and message your nurse.
              </p>
            </div>
          </button>
        </section>

        {/* Auth Card */}
        <section className="bg-surface border border-outline-variant rounded-lg p-6 lg:p-8 max-w-xl w-full mx-auto flex flex-col gap-6">
          {inAppBrowser && (
            <div className="p-4 rounded-lg bg-warning-container text-on-warning-container flex flex-col gap-2.5 text-body-sm">
              <div className="flex items-start gap-2">
                <ExternalLink className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-label text-label-md">In-App Browser Detected</p>
                  <p className="mt-0.5">
                    WhatsApp, Facebook, and Messenger browsers block Google Sign-In popups. Open CareNest in Chrome or Safari to verify your Gmail.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface text-on-surface border border-outline font-label text-label-sm hover:bg-surface-muted"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copiedLink ? 'Link Copied! Paste in Chrome / Safari' : 'Copy Link for Chrome / Safari'}</span>
              </button>
            </div>
          )}

          {mode === 'register' && registerStep === 'verify-gmail' ? (
            /* Next Interface: Verify Gmail */
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between gap-3 border-b border-outline-variant pb-4">
                <div>
                  <h2 className="font-headline text-headline-sm text-on-surface">Verify Gmail</h2>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Verify your Gmail account to activate your {isNurse ? 'Nurse' : 'Patient & Family'} account and open your profile.
                  </p>
                </div>
                <span className="font-label text-label-sm px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container shrink-0">
                  Step 2 of 2
                </span>
              </div>

              {pendingGoogleAuth && (
                <div className="p-3.5 rounded bg-success-container text-on-success-container font-body text-body-sm flex items-center justify-between gap-2">
                  <span>
                    Gmail connected: <strong className="font-label">{pendingGoogleAuth.email}</strong>. Click Verify Gmail below to open your profile.
                  </span>
                </div>
              )}

              <div className="p-4 rounded-lg bg-surface-subtle border border-outline-variant flex flex-col gap-2 text-body-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-on-surface-variant">Portal</span>
                  <span className="font-label text-on-surface">
                    {isNurse ? 'Nurse Portal' : 'Patient & Family Portal'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-on-surface-variant">Username</span>
                  <span className="font-mono text-on-surface">{username.trim()}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-on-surface-variant">Name</span>
                  <span className="font-label text-on-surface">{fullName.trim()}</span>
                </div>
                {isNurse ? (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-on-surface-variant">Location</span>
                      <span className="text-on-surface">{nurseLocation}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-on-surface-variant">Qualification</span>
                      <span className="text-on-surface text-right">{nurseQualification}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-on-surface-variant">Patient</span>
                      <span className="text-on-surface">
                        {patientName.trim()} ({patientAgeInput} yrs)
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-on-surface-variant">Primary Care Need</span>
                      <span className="text-on-surface text-right">{primaryCondition}</span>
                    </div>
                  </>
                )}
              </div>

              {!PASSWORD_REGEX.test(password) && pendingGoogleAuth && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="confirm-redirect-password"
                    className="font-label text-label-md text-on-surface"
                  >
                    Re-enter Account Password <span className="text-error">*</span>
                  </label>
                  <input
                    id="confirm-redirect-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8+ chars, A-Z, a-z, 0-9"
                    className="px-3.5 py-2.5 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded bg-error-container text-on-error-container font-body text-body-sm"
                >
                  {error}
                </div>
              )}

              {infoMessage && (
                <div className="p-3.5 rounded bg-primary-container text-on-primary-container font-body text-body-sm">
                  {infoMessage}
                </div>
              )}

              <div className="flex flex-col gap-3">
                <GoogleButton
                  label={loading ? 'Verifying Gmail...' : 'Verify Gmail'}
                  disabled={loading}
                  onClick={() => void handleVerifyGmailAndComplete(false)}
                />

                {showMobileRedirectOption && !pendingGoogleAuth && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleMobileRedirectTrigger('register')}
                    className="inline-flex items-center justify-center px-4 py-2 rounded border border-outline-variant text-on-surface-variant font-label text-label-md hover:bg-surface-muted transition-colors disabled:opacity-50"
                  >
                    Popup blocked on phone? Use full-page Gmail redirect
                  </button>
                )}

                {pendingGoogleAuth && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleVerifyGmailAndComplete(true)}
                    className="inline-flex items-center justify-center px-4 py-2 rounded border border-outline-variant text-on-surface-variant font-label text-label-md hover:bg-surface-muted transition-colors disabled:opacity-50"
                  >
                    Use a different Gmail account
                  </button>
                )}

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setError(null);
                    setRegisterStep('form');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted transition-colors disabled:opacity-50"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back to Edit Details</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant pb-4">
                <div>
                  <h2 className="font-headline text-headline-sm text-on-surface">
                    {isNurse ? 'Nurse Portal Access' : 'Patient & Family Portal Access'}
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {mode === 'login'
                      ? 'Sign in with your username & password or Gmail.'
                      : isNurse
                        ? 'Enter your Nurse credentials, location, and qualification.'
                        : 'Enter your account and patient care details.'}
                  </p>
                </div>

                <div className="inline-flex p-1 rounded-lg bg-surface-muted self-start shrink-0">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`px-3 py-1.5 rounded font-label text-label-md transition-colors whitespace-nowrap ${
                      mode === 'login'
                        ? 'bg-surface text-on-surface border border-outline-variant'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className={`px-3 py-1.5 rounded font-label text-label-md transition-colors whitespace-nowrap ${
                      mode === 'register'
                        ? 'bg-surface text-on-surface border border-outline-variant'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded bg-error-container text-on-error-container font-body text-body-sm"
                >
                  {error}
                </div>
              )}

              {infoMessage && (
                <div className="p-3.5 rounded bg-primary-container text-on-primary-container font-body text-body-sm">
                  {infoMessage}
                </div>
              )}

              {mode === 'login' ? (
                <div className="flex flex-col gap-5">
                  <form onSubmit={handlePasswordLogin} className="flex flex-col gap-3.5">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="login-identifier"
                        className="font-label text-label-md text-on-surface"
                      >
                        Username or Gmail
                      </label>
                      <input
                        id="login-identifier"
                        type="text"
                        required
                        autoComplete="username"
                        value={loginIdentifier}
                        onChange={(e) => setLoginIdentifier(e.target.value)}
                        placeholder={
                          isNurse ? 'e.g., farhana_rn or Gmail' : 'e.g., tariq_mahmud or Gmail'
                        }
                        className="px-3.5 py-2.5 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="login-password"
                        className="font-label text-label-md text-on-surface"
                      >
                        Password
                      </label>
                      <input
                        id="login-password"
                        type="password"
                        required
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="px-3.5 py-2.5 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <span>
                        {loading
                          ? 'Signing In...'
                          : isNurse
                            ? 'Sign In to Nurse Portal'
                            : 'Sign In to Family Portal'}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </form>

                  <div className="flex items-center gap-3">
                    <span className="h-px flex-1 bg-outline-variant" />
                    <span className="font-label text-label-sm text-on-surface-variant uppercase">
                      or
                    </span>
                    <span className="h-px flex-1 bg-outline-variant" />
                  </div>

                  <GoogleButton
                    label={
                      loading
                        ? 'Signing in with Gmail...'
                        : isNurse
                          ? 'Sign in with Gmail (Nurse)'
                          : 'Sign in with Gmail (Patient / Family)'
                    }
                    disabled={loading}
                    onClick={() => void handleGoogleLogin()}
                  />

                  {showMobileRedirectOption && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleMobileRedirectTrigger('login')}
                      className="text-center font-label text-label-sm text-primary hover:text-primary-hover underline disabled:opacity-50"
                    >
                      Popup blocked on phone? Use full-page Gmail redirect
                    </button>
                  )}

                  <p className="text-center font-body text-body-sm text-on-surface-variant">
                    New to CareNest?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-label text-primary hover:text-primary-hover underline"
                    >
                      Create a {isNurse ? 'Nurse' : 'Patient / Family'} account
                    </button>
                  </p>
                </div>
              ) : (
                <form onSubmit={handleContinueToVerifyGmail} className="flex flex-col gap-4">
                  {/* Account Credentials */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="auth-username"
                        className="font-label text-label-md text-on-surface"
                      >
                        Username <span className="text-error">*</span>
                      </label>
                      <input
                        id="auth-username"
                        type="text"
                        required
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={isNurse ? 'e.g., farhana_rn' : 'e.g., tariq_mahmud'}
                        className="px-3.5 py-2.5 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="auth-password"
                        className="font-label text-label-md text-on-surface"
                      >
                        Password <span className="text-error">*</span>
                      </label>
                      <input
                        id="auth-password"
                        type="password"
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="8+ chars, A-Z, a-z, 0-9"
                        className="px-3.5 py-2.5 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  {/* Live Password Policy Checklist */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-body-sm">
                    {[
                      { ok: hasMinLen, label: '8+ characters' },
                      { ok: hasUpper, label: 'Uppercase (A-Z)' },
                      { ok: hasLower, label: 'Lowercase (a-z)' },
                      { ok: hasNumber, label: 'Number (0-9)' },
                    ].map((rule) => (
                      <span
                        key={rule.label}
                        className={`inline-flex items-center gap-1 font-label text-label-sm ${
                          rule.ok ? 'text-success' : 'text-on-surface-variant'
                        }`}
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            rule.ok ? 'text-success' : 'text-outline'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{rule.label}</span>
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="auth-name" className="font-label text-label-md text-on-surface">
                      {isNurse ? 'Full Name (RN)' : 'Your Full Name'}{' '}
                      <span className="text-error">*</span>
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={isNurse ? 'e.g., Farhana Rahman' : 'e.g., Tariq Mahmud'}
                      className="px-3.5 py-2.5 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>

                  {isNurse ? (
                    <>
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="nurse-location"
                          className="font-label text-label-md text-on-surface"
                        >
                          Service Location <span className="text-error">*</span>
                        </label>
                        <select
                          id="nurse-location"
                          required
                          value={nurseLocation}
                          onChange={(e) => setNurseLocation(e.target.value)}
                          className="px-3.5 py-2.5 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                        >
                          <option value="">Select your primary service location...</option>
                          {NURSE_LOCATIONS.map((loc) => (
                            <option key={loc} value={loc}>
                              {loc}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="nurse-qualification"
                          className="font-label text-label-md text-on-surface"
                        >
                          Nursing Qualification <span className="text-error">*</span>
                        </label>
                        <select
                          id="nurse-qualification"
                          required
                          value={nurseQualification}
                          onChange={(e) => setNurseQualification(e.target.value)}
                          className="px-3.5 py-2.5 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                        >
                          <option value="">Select your nursing qualification...</option>
                          {NURSE_QUALIFICATIONS.map((qual) => (
                            <option key={qual} value={qual}>
                              {qual}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor="reg-license"
                            className="font-label text-label-md text-on-surface"
                          >
                            BNMC License No.
                          </label>
                          <input
                            id="reg-license"
                            type="text"
                            required
                            value={licenseNumber}
                            onChange={(e) => setLicenseNumber(e.target.value)}
                            className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor="reg-rate"
                            className="font-label text-label-md text-on-surface"
                          >
                            Hourly Rate (BDT/hr)
                          </label>
                          <input
                            id="reg-rate"
                            type="number"
                            min={100}
                            max={10000}
                            value={hourlyRate}
                            onChange={(e) => setHourlyRate(Number(e.target.value) || 500)}
                            className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary tabular-nums"
                          />
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col gap-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor="reg-patient"
                            className="font-label text-label-md text-on-surface"
                          >
                            Patient Name <span className="text-error">*</span>
                          </label>
                          <input
                            id="reg-patient"
                            type="text"
                            required
                            value={patientName}
                            onChange={(e) => setPatientName(e.target.value)}
                            placeholder="e.g., Abdul Karim"
                            className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor="reg-age"
                            className="font-label text-label-md text-on-surface"
                          >
                            Patient Age (50+) <span className="text-error">*</span>
                          </label>
                          <input
                            id="reg-age"
                            type="number"
                            required
                            min={50}
                            max={115}
                            value={patientAgeInput}
                            onChange={(e) => handlePatientAgeChange(e.target.value)}
                            onBlur={handlePatientAgeBlur}
                            className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor="reg-relation"
                            className="font-label text-label-md text-on-surface"
                          >
                            Relationship
                          </label>
                          <select
                            id="reg-relation"
                            value={relationship}
                            onChange={(e) => setRelationship(e.target.value)}
                            className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                          >
                            {FAMILY_RELATIONSHIPS.map((rel) => (
                              <option key={rel} value={rel}>
                                {rel}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor="reg-area"
                            className="font-label text-label-md text-on-surface"
                          >
                            Location / Neighborhood
                          </label>
                          <select
                            id="reg-area"
                            value={familyLocation}
                            onChange={(e) => setFamilyLocation(e.target.value)}
                            className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                          >
                            {NURSE_LOCATIONS.map((loc) => (
                              <option key={loc} value={loc}>
                                {loc}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor="reg-condition"
                            className="font-label text-label-md text-on-surface"
                          >
                            Primary Care Need <span className="text-error">*</span>
                          </label>
                          <select
                            id="reg-condition"
                            required
                            value={primaryCondition}
                            onChange={(e) => setPrimaryCondition(e.target.value)}
                            className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                          >
                            <option value="">Select primary care need...</option>
                            {PRIMARY_CARE_NEEDS.map((need) => (
                              <option key={need} value={need}>
                                {need}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor="reg-phone"
                            className="font-label text-label-md text-on-surface"
                          >
                            Contact Phone
                          </label>
                          <input
                            id="reg-phone"
                            type="text"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+880 17XX-XXXXXX"
                            className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="mt-1 w-full px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <span>
                      {loading ? 'Checking Details...' : 'Next: Verify Gmail'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
