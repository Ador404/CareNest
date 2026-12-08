import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  Lock,
  Plus,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { loginWithUsernamePassword, registerWithUsernamePassword } from '../api';
import {
  FAMILY_RELATIONSHIPS,
  NURSE_LOCATIONS,
  NURSE_QUALIFICATIONS,
  PRIMARY_CARE_NEEDS,
} from '../constants/nurseOptions';
import type { AuthUser, UserRole } from '../types';

interface AuthScreenProps {
  onAuthenticated: (
    user: AuthUser,
    options?: { goToProfile?: boolean }
  ) => void | Promise<void>;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('nurse');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sign-In fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Shared Create Account fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');

  // Nurse registration fields
  const [nurseLocation, setNurseLocation] = useState('');
  const [customNurseLocation, setCustomNurseLocation] = useState('');
  const [extraServiceAreas, setExtraServiceAreas] = useState<string[]>([]);
  const [customExtraArea, setCustomExtraArea] = useState('');
  const [nurseQualification, setNurseQualification] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('BNMC-RN-54012');
  const [hourlyRate, setHourlyRate] = useState(500);

  // Patient / Family registration fields
  const [patientName, setPatientName] = useState('');
  const [patientAgeInput, setPatientAgeInput] = useState('50');
  const [relationship, setRelationship] = useState<string>(FAMILY_RELATIONSHIPS[0]);
  const [familyLocation, setFamilyLocation] = useState<string>('Gulshan 2');
  const [customFamilyLocation, setCustomFamilyLocation] = useState('');
  const [primaryCondition, setPrimaryCondition] = useState('');
  const [phone, setPhone] = useState('');

  const isNurse = selectedRole === 'nurse';

  const hasValidLen = password.length >= 8 && password.length <= 30;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);

  function switchRole(role: UserRole) {
    setSelectedRole(role);
    setError(null);
  }

  function switchMode(nextMode: 'login' | 'register') {
    setMode(nextMode);
    setError(null);
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!loginIdentifier.trim() || !loginPassword) {
      setError('Please enter your username (or email) and password.');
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

  async function handleCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanUsername = username.trim();
    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(cleanUsername)) {
      setError(
        'Username must be 3–32 characters using letters, numbers, underscores, or dots.'
      );
      return;
    }

    if (password.length < 8 || password.length > 30) {
      setError('Password must be between 8 and 30 characters.');
      return;
    }
    if (!/[A-Z]/.test(password)) {
      setError('Password must include at least one uppercase letter (A-Z).');
      return;
    }
    if (!/[a-z]/.test(password)) {
      setError('Password must include at least one lowercase letter (a-z).');
      return;
    }
    if (!/\d/.test(password)) {
      setError('Password must include at least one number (0-9).');
      return;
    }

    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }

    const cleanEmail = email.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address or leave it blank.');
      return;
    }

    const effectiveNurseLocation =
      nurseLocation === '__custom__' ? customNurseLocation.trim() : nurseLocation;
    const effectiveFamilyLocation =
      familyLocation === '__custom__' ? customFamilyLocation.trim() : familyLocation;

    if (isNurse) {
      if (!effectiveNurseLocation || !nurseQualification) {
        setError('Please select or enter your Location and select your Qualification.');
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
      if (!effectiveFamilyLocation) {
        setError('Please select or enter your neighborhood in Dhaka.');
        return;
      }
      if (!primaryCondition) {
        setError('Please select a Primary Care Need from the dropdown list.');
        return;
      }
    }

    const parsedAge = Math.max(50, Number(patientAgeInput) || 50);

    setLoading(true);
    try {
      const res = await registerWithUsernamePassword({
        role: selectedRole,
        username: cleanUsername,
        password,
        name: fullName.trim(),
        email: cleanEmail || undefined,
        licenseNumber: isNurse ? licenseNumber.trim() : undefined,
        hourlyRate: isNurse ? hourlyRate : undefined,
        location: isNurse ? effectiveNurseLocation : effectiveFamilyLocation,
        serviceAreas: isNurse
          ? Array.from(new Set([effectiveNurseLocation, ...extraServiceAreas]))
          : undefined,
        qualification: isNurse ? nurseQualification : undefined,
        patientName: !isNurse ? patientName.trim() : undefined,
        patientAge: !isNurse ? parsedAge : undefined,
        relationship: !isNurse ? relationship : undefined,
        neighborhood: !isNurse ? effectiveFamilyLocation : undefined,
        primaryCondition: !isNurse ? primaryCondition : undefined,
        phone: !isNurse ? phone.trim() : undefined,
      });

      await onAuthenticated(res.user, { goToProfile: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setLoading(false);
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
            Sign in or create an account in seconds with a username and password to manage home-care visits and clinical records.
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant pb-4">
            <div>
              <h2 className="font-headline text-headline-sm text-on-surface">
                {isNurse ? 'Nurse Portal Access' : 'Patient & Family Portal Access'}
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                {mode === 'login'
                  ? 'Sign in with your username and password.'
                  : isNurse
                    ? 'Create your Nurse account with your location and qualification.'
                    : 'Create your Patient & Family account in one quick step.'}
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

          {mode === 'login' ? (
            <div className="flex flex-col gap-5">
              <form onSubmit={handlePasswordLogin} className="flex flex-col gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="login-identifier"
                    className="font-label text-label-md text-on-surface"
                  >
                    Username or Email
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder={
                      isNurse ? 'e.g., farhana_rn' : 'e.g., tariq_mahmud'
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
            <form onSubmit={handleCreateAccount} className="flex flex-col gap-4">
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
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-password"
                      className="font-label text-label-md text-on-surface"
                    >
                      Password <span className="text-error">*</span>
                    </label>
                    <span className="font-mono text-label-sm text-on-surface-variant tabular-nums">
                      {password.length}/30
                    </span>
                  </div>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={8}
                    maxLength={30}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value.slice(0, 30))}
                    placeholder="8–30 chars, A-Z, a-z, 0-9"
                    className="px-3.5 py-2.5 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* Live Password Policy Checklist */}
              <div className="flex flex-col gap-1.5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-body-sm">
                  {[
                    { ok: hasValidLen, label: '8–30 characters' },
                    { ok: hasUpper, label: '1+ Uppercase (A-Z)' },
                    { ok: hasLower, label: '1+ Lowercase (a-z)' },
                    { ok: hasNumber, label: '1+ Number (0-9)' },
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
                <p className="font-body text-body-sm text-on-surface-variant">
                  Must include A–Z, a–z, and 0–9. You may also use any other characters or symbols (e.g. @, #, !, _).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="auth-email" className="font-label text-label-md text-on-surface">
                    Email <span className="text-on-surface-variant font-body">(Optional)</span>
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g., name@example.com"
                    className="px-3.5 py-2.5 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              {isNurse ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="nurse-location"
                      className="font-label text-label-md text-on-surface"
                    >
                      Primary Service Location (Dhaka) <span className="text-error">*</span>
                    </label>
                    <select
                      id="nurse-location"
                      required
                      value={nurseLocation}
                      onChange={(e) => setNurseLocation(e.target.value)}
                      className="px-3.5 py-2.5 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                    >
                      <option value="">Select your Dhaka service location...</option>
                      {NURSE_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                      <option value="__custom__">Other Dhaka Area (Enter manually)</option>
                    </select>
                    {nurseLocation === '__custom__' && (
                      <input
                        type="text"
                        required
                        value={customNurseLocation}
                        onChange={(e) => setCustomNurseLocation(e.target.value)}
                        placeholder="Type your Dhaka area or neighborhood..."
                        className="mt-1 px-3.5 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                      />
                    )}
                  </div>

                  {/* Optional Additional Dhaka Areas */}
                  <div className="flex flex-col gap-2">
                    <label
                      htmlFor="nurse-extra-areas"
                      className="font-label text-label-md text-on-surface"
                    >
                      Additional Dhaka Areas Covered{' '}
                      <span className="text-on-surface-variant font-body">(Optional)</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        id="nurse-extra-areas"
                        value=""
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val && !extraServiceAreas.includes(val)) {
                            setExtraServiceAreas([...extraServiceAreas, val]);
                          }
                        }}
                        className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-sm text-on-surface focus:outline-none focus:border-primary"
                      >
                        <option value="">+ Add another Dhaka area from list...</option>
                        {NURSE_LOCATIONS.map((loc) => (
                          <option key={loc} value={loc}>
                            {loc}
                          </option>
                        ))}
                      </select>

                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={customExtraArea}
                          onChange={(e) => setCustomExtraArea(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const trimmed = customExtraArea.trim();
                              if (trimmed && !extraServiceAreas.includes(trimmed)) {
                                setExtraServiceAreas([...extraServiceAreas, trimmed]);
                                setCustomExtraArea('');
                              }
                            }
                          }}
                          placeholder="Or type custom Dhaka area..."
                          className="flex-1 min-w-0 px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-sm text-on-surface focus:outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const trimmed = customExtraArea.trim();
                            if (trimmed && !extraServiceAreas.includes(trimmed)) {
                              setExtraServiceAreas([...extraServiceAreas, trimmed]);
                              setCustomExtraArea('');
                            }
                          }}
                          aria-label="Add custom area"
                          className="px-2.5 py-2 rounded border border-outline text-on-surface hover:bg-surface-muted inline-flex items-center justify-center shrink-0"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {extraServiceAreas.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {extraServiceAreas.map((area) => (
                          <span
                            key={area}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm"
                          >
                            <span>{area}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setExtraServiceAreas(
                                  extraServiceAreas.filter((item) => item !== area)
                                )
                              }
                              aria-label={`Remove ${area}`}
                              className="hover:opacity-75"
                            >
                              <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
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
                        Location / Neighborhood (Dhaka)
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
                        <option value="__custom__">Other Dhaka Area (Enter manually)</option>
                      </select>
                      {familyLocation === '__custom__' && (
                        <input
                          type="text"
                          required
                          value={customFamilyLocation}
                          onChange={(e) => setCustomFamilyLocation(e.target.value)}
                          placeholder="Type your Dhaka area..."
                          className="mt-1 px-3.5 py-2 rounded border border-outline bg-surface-subtle font-body text-body-sm text-on-surface focus:outline-none focus:border-primary"
                        />
                      )}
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
                  {loading
                    ? 'Creating Account...'
                    : isNurse
                      ? 'Create Nurse Account'
                      : 'Create Family Account'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <p className="text-center font-body text-body-sm text-on-surface-variant">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-label text-primary hover:text-primary-hover underline"
                >
                  Sign in here
                </button>
              </p>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
