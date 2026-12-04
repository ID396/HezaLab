import React, { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, FlaskConical, LoaderCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';

type AuthMode = 'sign-in' | 'sign-up' | 'reset' | 'new-password' | 'change-password';

export const AuthPage: React.FC = () => {
  const {
    signIn,
    signUp,
    sendPasswordReset,
    updatePassword,
    setRoute,
    requestedRole,
    setRequestedRole,
    authError,
    clearAuthError,
    isPasswordRecovery,
    supabaseConfigured,
    showToast,
    role,
    isAuthenticated,
    studentProfile,
    accountEmail,
    updateAccount
  } = useApp();

  const [mode, setMode] = useState<AuthMode>(() =>
    isPasswordRecovery || window.location.hash.includes('type=recovery') ? 'new-password' : 'sign-in'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  useEffect(() => {
    if (isPasswordRecovery) {
      setMode('new-password');
    }
  }, [isPasswordRecovery]);

  useEffect(() => {
    if (isAuthenticated) {
      setFullName(studentProfile.name);
      setGradeLevel(studentProfile.gradeLevel);
      setSchoolName(studentProfile.school);
    }
  }, [isAuthenticated, studentProfile.name, studentProfile.gradeLevel, studentProfile.school]);

  const switchMode = (nextMode: AuthMode) => {
    clearAuthError();
    setMessage('');
    setMode(nextMode);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearAuthError();
    setMessage('');
    setIsSubmitting(true);
    try {
      if (mode === 'sign-in') {
        const signedInRole = await signIn(email, password);
        showToast('Welcome back.', 'success');
        setRoute(signedInRole === 'teacher' ? 'teacher' : signedInRole === 'school' ? 'school' : 'student');
      } else if (mode === 'sign-up') {
        const hasSession = await signUp({ email, password, fullName, requestedRole, gradeLevel, schoolName });
        if (hasSession) {
          showToast(
            requestedRole === 'student'
              ? 'Your account is ready.'
              : 'Account created with student access while staff approval is pending.',
            'success'
          );
          setRoute('student');
        } else {
          setMessage('Check your email to confirm your account, then return here to sign in. Requested staff roles require administrator approval.');
        }
      } else if (mode === 'reset') {
        await sendPasswordReset(email);
        setMessage('If an account exists for that address, a password-reset link has been sent.');
      } else if (mode === 'new-password' || mode === 'change-password') {
        await updatePassword(password);
        showToast('Password updated.', 'success');
        setPassword('');
        if (mode === 'new-password') setMode('sign-in');
        else setMessage('Your password has been updated.');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The request could not be completed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isAuthenticated && !isPasswordRecovery) {
    return (
      <section className="max-w-xl mx-auto px-4 py-16">
        <div className="rounded-2xl bg-white dark:bg-slate-900 p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Account settings</h1>
          <p className="mt-2 text-sm text-slate-500">{accountEmail} · {role}</p>
          {requestedRole !== 'student' && role === 'student' && (
            <p className="mt-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
              Requested {requestedRole} access is pending approval. Your current permissions remain student-level.
            </p>
          )}
          {mode === 'change-password' ? (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <label className="block text-sm font-medium">New password
                <input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5" />
              </label>
              {(authError || message) && (
                <div role={authError ? 'alert' : 'status'} className={`rounded-lg p-3 text-sm ${authError ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-200' : 'bg-teal-50 text-teal-900 dark:bg-teal-950/30 dark:text-teal-200'}`}>
                  {authError || message}
                </div>
              )}
              <button disabled={isSubmitting} className="rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Update password</button>
              <button type="button" onClick={() => switchMode('sign-in')} className="ml-3 text-sm text-slate-500">Cancel</button>
            </form>
          ) : (
            <form
              onSubmit={async event => {
                event.preventDefault();
                setProfileSaving(true);
                const updated = await updateAccount({ fullName, gradeLevel });
                if (updated) setMessage('Profile saved.');
                setProfileSaving(false);
              }}
              className="mt-6 space-y-4"
            >
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">Full name
                <input required value={fullName} onChange={event => setFullName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5" />
              </label>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">Grade / class
                <input value={gradeLevel} onChange={event => setGradeLevel(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5" />
              </label>
              <div className="flex flex-wrap gap-3">
                <button disabled={profileSaving} className="rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{profileSaving ? 'Saving…' : 'Save profile'}</button>
                <button type="button" onClick={() => switchMode('change-password')} className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold">Change password</button>
                <button type="button" onClick={() => setRoute(role === 'teacher' ? 'teacher' : role === 'school' ? 'school' : 'student')} className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold">Open workspace</button>
              </div>
              {message && <p role="status" className="text-sm text-teal-700 dark:text-teal-300">{message}</p>}
            </form>
          )}
        </div>
      </section>
    );
  }

  const title = mode === 'sign-up' ? 'Create your account'
    : mode === 'reset' ? 'Reset your password'
    : mode === 'new-password' || mode === 'change-password' ? 'Choose a new password'
    : 'Welcome back';

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <section className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-lg">
        <button onClick={() => setRoute('landing')} className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-teal-600">
          <ArrowLeft className="w-4 h-4" /> Back to HezaLab
        </button>
        <div className="mt-6 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-teal-600 text-white flex items-center justify-center"><FlaskConical className="w-5 h-5" /></div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{title}</h1>
          </div>
        </div>

        {!supabaseConfigured && (
          <div role="alert" className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            Supabase is not configured. Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in your local environment, then restart Vite.
          </div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === 'sign-up' && (
            <>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Full name
                <input required autoComplete="name" value={fullName} onChange={event => setFullName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5" />
              </label>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                I am joining as
                <select value={requestedRole} onChange={event => setRequestedRole(event.target.value as UserRole)} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5">
                  <option value="student">Student</option>
                  <option value="teacher">Teacher (requires approval)</option>
                  <option value="school">School administrator (requires approval)</option>
                </select>
              </label>
              {requestedRole === 'student' && (
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Grade / class
                  <input value={gradeLevel} onChange={event => setGradeLevel(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5" />
                </label>
              )}
              {requestedRole !== 'student' && (
                <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
                  You can use student features immediately. A school administrator must approve staff permissions before dashboards and student records are accessible.
                </div>
              )}
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                School
                <input required autoComplete="organization" value={schoolName} onChange={event => setSchoolName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5" />
              </label>
            </>
          )}
          {mode !== 'new-password' && (
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Email address
              <input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5" />
            </label>
          )}
          {(mode === 'sign-in' || mode === 'sign-up' || mode === 'new-password' || mode === 'change-password') && (
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              {mode === 'new-password' || mode === 'change-password' ? 'New password' : 'Password'}
              <input required minLength={8} type="password" autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} value={password} onChange={event => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5" />
              {mode !== 'sign-in' && <span className="mt-1 block text-xs text-slate-500">Use at least 8 characters.</span>}
            </label>
          )}
          {(authError || message) && (
            <div role={authError ? 'alert' : 'status'} className={`rounded-lg p-3 text-sm ${authError ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-200' : 'bg-teal-50 text-teal-900 dark:bg-teal-950/30 dark:text-teal-200'}`}>
              {authError || message}
            </div>
          )}
          <button type="submit" disabled={!supabaseConfigured || isSubmitting} className="w-full inline-flex justify-center items-center gap-2 rounded-lg bg-teal-600 px-4 py-3 font-semibold text-white hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-50">
            {isSubmitting && <LoaderCircle className="w-4 h-4 animate-spin" />}
            {mode === 'sign-up' ? 'Create account' : mode === 'reset' ? 'Send reset link' : mode === 'new-password' ? 'Update password' : 'Sign in'}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm">
          {mode === 'sign-in' && (
            <>
              <button onClick={() => switchMode('sign-up')} className="text-teal-700 dark:text-teal-300 hover:underline">Create account</button>
              <button onClick={() => switchMode('reset')} className="text-slate-500 hover:underline">Forgot password?</button>
            </>
          )}
          {mode !== 'sign-in' && mode !== 'new-password' && (
            <button onClick={() => switchMode('sign-in')} className="text-teal-700 dark:text-teal-300 hover:underline">Back to sign in</button>
          )}
        </div>
      </section>
    </div>
  );
};

export default AuthPage;
