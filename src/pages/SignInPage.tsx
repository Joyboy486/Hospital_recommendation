import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiClient, ApiError } from '../services/api';
import { validateEmail, validateSignInInput } from '../utils/triage';

const AUTH_IMAGE_PATH = '/src/assets/images/auth_medical_portal_1796550363627.jpg';

export function SignInPage() {
  const { isAuthenticated, rememberedEmail, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from || '/';

  const [email, setEmail] = useState(rememberedEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedEmail));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showForgotForm, setShowForgotForm] = useState(false);
  const [forgotEmail, setForgotEmail] = useState(rememberedEmail);
  const [forgotMessage, setForgotMessage] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={fromPath} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');

    const validation = validateSignInInput(email, password);
    setFieldErrors(validation.errors);
    if (!validation.valid) return;

    setSubmitting(true);
    try {
      await signIn(email, password, rememberMe);
      navigate(fromPath, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message);
      } else {
        setServerError('Unable to reach authentication server. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setForgotError('');
    setForgotMessage('');
    if (!validateEmail(forgotEmail)) {
      setForgotError('Please enter a valid email address.');
      return;
    }
    setForgotLoading(true);
    try {
      const res = await apiClient.forgotPassword(forgotEmail);
      setForgotMessage(res.message);
    } catch (error) {
      setForgotError(
        error instanceof Error ? error.message : 'Unable to send reset request right now.',
      );
    } finally {
      setForgotLoading(false);
    }
  };

  const handleFillDemoAccount = () => {
    setEmail('demo@careroute.health');
    setPassword('CareRoute2026');
    setFieldErrors({});
    setServerError('');
  };

  return (
    <main className="min-h-screen bg-white grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand / Editorial Panel */}
      <section className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-slate-900">
        {!imageError ? (
          <img
            src={AUTH_IMAGE_PATH}
            alt="Sunlit modern glass medical pavilion surrounded by landscaped courtyard"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-sky-900 via-sky-800 to-teal-800" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/45 to-slate-900/20 p-10 flex flex-col justify-between text-white">
          <div className="flex items-center gap-2.5">
            <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none">
              <rect width="24" height="24" rx="6" fill="#0284C7" />
              <path
                d="M12 6.5V17.5M6.5 12H17.5"
                stroke="#FFFFFF"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="17.5" cy="6.5" r="2" fill="#2DD4BF" />
            </svg>
            <span className="text-lg font-bold tracking-tight">CareRoute</span>
          </div>

          <div className="max-w-md space-y-4">
            <p className="text-xs font-medium tracking-wide text-teal-200">
              AI Hospital Recommendation System
            </p>
            <h1 className="text-3xl font-bold leading-tight text-balance">
              Find the right medical specialty and verified nearby hospitals.
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              Describe your health concern in plain language, select your preferred city or neighborhood, and review ranked hospitals matched to the department you need.
            </p>
            <div className="pt-2 flex items-center gap-3 text-xs text-slate-300">
              <ShieldCheck className="w-4 h-4 text-teal-300 shrink-0" aria-hidden="true" />
              <span>Emergency-first safety alerts · Privacy-respecting location control</span>
            </div>
          </div>
        </div>
      </section>

      {/* Right Authentication Form Panel */}
      <section className="lg:col-span-7 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20 bg-white">
        <div className="w-full max-w-md mx-auto">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none">
              <rect width="24" height="24" rx="6" fill="#0369A1" />
              <path
                d="M12 6.5V17.5M6.5 12H17.5"
                stroke="#FFFFFF"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="17.5" cy="6.5" r="2" fill="#2DD4BF" />
            </svg>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              CareRoute
            </span>
          </div>

          <div className="mb-8">
            <p className="text-sm font-medium text-teal-700 mb-1.5">
              AI Hospital Recommendation System
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              Sign in to your account
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Access AI specialty guidance and verified nearby hospital recommendations.
            </p>
          </div>

          {!showForgotForm ? (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {serverError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  {serverError}
                </div>
              )}

              <div>
                <label
                  htmlFor="signin-email"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="signin-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: '' }));
                      }
                    }}
                    placeholder="you@example.com"
                    aria-invalid={Boolean(fieldErrors.email)}
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600 ${
                      fieldErrors.email ? 'border-red-400 bg-red-50/30' : 'border-slate-300 bg-white'
                    }`}
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1.5 text-xs text-red-700" role="alert">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="signin-password"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotForm(true);
                      setForgotEmail(email);
                      setForgotError('');
                      setForgotMessage('');
                    }}
                    className="text-xs font-medium text-sky-700 hover:text-sky-800 underline-offset-2 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="signin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }
                    }}
                    placeholder="Enter your password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    className={`w-full pl-10 pr-11 py-2.5 rounded-xl border text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600 ${
                      fieldErrors.password
                        ? 'border-red-400 bg-red-50/30'
                        : 'border-slate-300 bg-white'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1.5 text-xs text-red-700" role="alert">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                  />
                  <span>Remember my email</span>
                </label>

                <button
                  type="button"
                  onClick={handleFillDemoAccount}
                  className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline cursor-pointer"
                >
                  Fill demo credentials
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:bg-sky-400 text-white text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>

              <p className="text-center text-sm text-slate-600 pt-2">
                New to CareRoute?{' '}
                <Link
                  to="/signup"
                  className="font-semibold text-sky-700 hover:text-sky-800 hover:underline"
                >
                  Create an account
                </Link>
              </p>

              <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
                Prototype testing account: <span className="font-mono text-slate-700">demo@careroute.health</span> /{' '}
                <span className="font-mono text-slate-700">CareRoute2026</span>, or register your own account on the Sign Up page.
              </div>
            </form>
          ) : (
            <form onSubmit={handleForgotSubmit} noValidate className="space-y-5">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Reset your password</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Enter the email address associated with your account to receive password recovery instructions.
                </p>
              </div>

              {forgotError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  {forgotError}
                </div>
              )}

              {forgotMessage && (
                <div
                  role="status"
                  className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900"
                >
                  {forgotMessage}
                </div>
              )}

              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:bg-sky-400 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {forgotLoading ? 'Sending...' : 'Send Reset Link'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowForgotForm(false)}
                  className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
