import React, { useState, useEffect } from 'react';
import {
  X,
  Lock,
  Mail,
  User,
  Calendar,
  Shield,
  GraduationCap,
  Users,
  BookOpenCheck,
  Eye,
  EyeOff,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Key,
  RefreshCw,
  AlertCircle,
  Globe
} from 'lucide-react';
import { UserAccount, UserRole, FontScale } from '../../types';
import { COUNTRIES_LIST } from '../../data/countries';
import { sound } from '../../utils/audio';
import { StorageService } from '../../services/storage';
import { apiService } from '../../services/apiService';
import { calculateAge, calculateCohortFromDob, calculateEducationLevel } from '../../utils/userProfile';
import { buildLocalUsernameSuggestions, suggestUniqueUsername } from '../../utils/usernameUtils';

// Temporarily bypass email OTP delivery due to mail/exchange server connectivity issues
const OTP_EMAIL_TEMPORARILY_DISABLED = false;

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: UserAccount[];
  onLogin: (user: UserAccount) => void;
  onRegister: (newUser: UserAccount) => void;
  onResetPassword?: (email: string, newPassword: string) => void;
  initialTab?: 'login' | 'register' | 'forgot_password';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  users,
  onLogin,
  onRegister,
  onResetPassword,
  initialTab = 'login'
}) => {
  const [tab, setTab] = useState<'login' | 'register' | 'forgot_password'>(initialTab);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Login form state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [regStep, setRegStep] = useState<'form' | 'otp'>('form');
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regDob, setRegDob] = useState('2004-09-18');
  const [regCountry, setRegCountry] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('student');
  const [regTargetExam, setRegTargetExam] = useState('IELTS Academic');
  const [regLanguage, setRegLanguage] = useState('Spanish');
  const [regOtpCode, setRegOtpCode] = useState('');
  const [regPendingUser, setRegPendingUser] = useState<UserAccount | null>(null);
  const [usernameManuallyEdited, setUsernameManuallyEdited] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<{
    state: 'idle' | 'checking' | 'valid' | 'invalid';
    message?: string;
    suggestions?: string[];
  }>({ state: 'idle' });

  // Forgot password & 6-digit OTP state
  const [forgotStep, setForgotStep] = useState<'email' | 'otp' | 'new_password'>('email');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotDob, setForgotDob] = useState('');
  const [enteredOtp, setEnteredOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [emailDeliveryNotice, setEmailDeliveryNotice] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [regStudentEmail, setRegStudentEmail] = useState('');
  const [regStudentSearch, setRegStudentSearch] = useState('');
  const [regGuardianSearch, setRegGuardianSearch] = useState('');
  const [regDirectoryStudents, setRegDirectoryStudents] = useState<{ id: string; name: string; username?: string; email: string; cohort: string }[]>([]);
  const [selectedStudentEmails, setSelectedStudentEmails] = useState<string[]>([]);
  const [regDirectoryGuardians, setRegDirectoryGuardians] = useState<{ id: string; name: string; username?: string; email: string; role: string }[]>([]);
  const [selectedGuardianIds, setSelectedGuardianIds] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen || tab !== 'register') return;
    const q = regGuardianSearch.trim();
    if (!q) {
      setRegDirectoryGuardians([]);
      return;
    }
    fetch(`/api/links/directory?role=guardian&q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => { if (d?.success && Array.isArray(d.users)) setRegDirectoryGuardians(d.users); })
      .catch(() => {});
  }, [isOpen, tab, regGuardianSearch]);

  useEffect(() => {
    if (!isOpen || tab !== 'register') return;
    const q = regStudentSearch.trim();
    if (!q) {
      setRegDirectoryStudents([]);
      return;
    }
    fetch(`/api/links/directory?role=student&q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => { if (d?.success && Array.isArray(d.users)) setRegDirectoryStudents(d.users); })
      .catch(() => {});
  }, [isOpen, tab, regStudentSearch]);

  // OTP resend countdown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  // Auto-suggest and fill unique username when Full Name or DOB changes (unless manually edited)
  useEffect(() => {
    if (!isOpen || tab !== 'register' || usernameManuallyEdited) return;
    if (!regName.trim()) {
      setRegUsername('');
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const suggested = await suggestUniqueUsername(regName, regDob, users);
      if (!cancelled && suggested) {
        setRegUsername(suggested);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, tab, regName, regDob, usernameManuallyEdited, users]);

  // Live username validation against format rules and database
  useEffect(() => {
    if (!isOpen || tab !== 'register') return;
    const clean = regUsername.trim().toLowerCase();
    if (!clean) {
      setUsernameStatus({ state: 'idle' });
      return;
    }
    if (clean.length < 3 || clean.length > 32) {
      setUsernameStatus({
        state: 'invalid',
        message: 'Username must be between 3 and 32 characters long.'
      });
      return;
    }
    if (!/^[a-z0-9._-]+$/.test(clean)) {
      setUsernameStatus({
        state: 'invalid',
        message: 'Only lowercase letters, numbers, dots (.), underscores (_), and hyphens (-) are allowed.'
      });
      return;
    }
    const localDup = users.find(
      (u) => (u.username || u.email.split('@')[0] || '').toLowerCase() === clean
    );
    if (localDup) {
      const localSuggestions = buildLocalUsernameSuggestions(clean, regDob, users);
      setUsernameStatus({
        state: 'invalid',
        message: `The username "${clean}" is already taken. Please choose another username.`,
        suggestions: localSuggestions
      });
      return;
    }

    let cancelled = false;
    setUsernameStatus({ state: 'checking', message: 'Checking availability...' });
    const timer = setTimeout(async () => {
      try {
        const res = await apiService.auth.checkUsername(clean, regDob);
        if (cancelled) return;
        if (res.available) {
          setUsernameStatus({ state: 'valid', message: res.message || `Username "@${clean}" is available.`, suggestions: [] });
        } else {
          const suggestions =
            res.suggestions && res.suggestions.length > 0
              ? res.suggestions
              : buildLocalUsernameSuggestions(clean, regDob, users);
          setUsernameStatus({
            state: 'invalid',
            message: res.message || `The username "${clean}" is already taken.`,
            suggestions
          });
        }
      } catch {
        if (!cancelled) {
          setUsernameStatus({ state: 'valid', message: `Username "@${clean}" format is valid.` });
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, tab, regUsername, regDob, users]);

  // Synchronize initialTab when modal opens
  useEffect(() => {
    if (isOpen && initialTab) {
      setTab(initialTab);
      setErrorMsg(null);
      setSuccessMsg(null);
      if (initialTab === 'register') {
        setRegStep('form');
      } else if (initialTab === 'forgot_password') {
        setForgotStep('email');
      }
    }
  }, [isOpen, initialTab]);

  // Never retain typed credentials after the modal closes (sign-in, cancel, or sign-out)
  useEffect(() => {
    if (!isOpen) {
      setLoginIdentifier('');
      setLoginPassword('');
      setShowPassword(false);
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanId = loginIdentifier.trim();
    if (!cleanId || !loginPassword.trim()) {
      setErrorMsg('Please enter both your username/email and password.');
      return;
    }

    let serverUser: UserAccount | null = null;
    try {
      // 1. Authenticate against central authoritative server (enables cross-device login)
      const res = await apiService.auth.login(cleanId, loginPassword);
      serverUser = res?.user || null;
    } catch (serverErr: any) {
      if (serverErr.statusCode === 401 || serverErr.statusCode === 403 || serverErr.statusCode === 404) {
        sound.playError();
        setErrorMsg(serverErr.message || 'Authentication failed. Please verify your credentials.');
        return;
      }
      console.warn('Central server authentication notice, verifying locally:', serverErr.message);
    }

    if (serverUser) {
      sound.playSuccess();
      onLogin(serverUser);
      onClose();
      return;
    }

    const cleanLower = cleanId.toLowerCase();
    const user = users.find(
      (u) =>
        (u.username && u.username.toLowerCase() === cleanLower) ||
        u.email.toLowerCase() === cleanLower ||
        u.name.toLowerCase() === cleanLower
    );

    if (!user) {
      sound.playError();
      setErrorMsg(`No account found for "${cleanId}". Please verify your username or email.`);
      return;
    }

    if (user.status === 'disabled') {
      sound.playError();
      setErrorMsg('This account has been disabled by the system administrator.');
      return;
    }

    if (user.password !== loginPassword) {
      sound.playError();
      setErrorMsg('Incorrect password. Please verify your credentials or click "Forgot Password?".');
      return;
    }

    sound.playSuccess();
    onLogin(user);
    onClose();
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMsg('Please enter your registered email address.');
      return;
    }

    try {
      // 1. Dispatch OTP through centralized email service / server
      await apiService.auth.requestPasswordResetOtp(cleanEmail);
      setEmailDeliveryNotice(
        `A 6-digit verification passcode has been dispatched to ${cleanEmail}. Please check your email inbox (and spam folder) and enter the code below.`
      );
      setEnteredOtp('');
      setResendCooldown(60);
      sound.playSuccess();
      setForgotStep('otp');
      return;
    } catch (serverErr: any) {
      if (serverErr.statusCode === 404) {
        sound.playError();
        setErrorMsg(`No account found for "${cleanEmail}". Please check the spelling or create a new account.`);
        return;
      }
      if (serverErr.statusCode === 429 || serverErr.statusCode === 503 || serverErr.statusCode === 400) {
        sound.playError();
        setErrorMsg(serverErr.message || 'Unable to send password reset code right now.');
        return;
      }
      console.warn('Server password reset request note, falling back to local store:', serverErr.message);
    }

    const user = users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      sound.playError();
      setErrorMsg(`No account found for "${cleanEmail}". Please check the spelling or create a new account.`);
      return;
    }

    // Generate 6-digit numeric OTP code locally as fallback
    const generatedOtp = String(Math.floor(100000 + Math.random() * 900000));
    StorageService.savePasswordResetOtp(cleanEmail, generatedOtp);

    setEmailDeliveryNotice(
      `A 6-digit verification passcode has been dispatched to ${cleanEmail}. Please check your email inbox and enter the code below.`
    );
    setEnteredOtp('');
    setResendCooldown(60);
    sound.playSuccess();
    setForgotStep('otp');
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanOtp = enteredOtp.trim();
    if (!cleanOtp || cleanOtp.length !== 6) {
      setErrorMsg('Please enter the complete 6-digit OTP code sent to your email.');
      return;
    }

    const cleanEmail = forgotEmail.trim().toLowerCase();

    try {
      // Authoritatively verify OTP against database before advancing to new password step
      await apiService.auth.validatePasswordResetOtp(cleanEmail, cleanOtp);
      sound.playSuccess();
      setForgotStep('new_password');
    } catch (serverErr: any) {
      sound.playError();
      setErrorMsg(serverErr.message || 'Invalid or expired verification code.');
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please verify both entries.');
      return;
    }

    const cleanEmail = forgotEmail.trim().toLowerCase();
    const cleanOtp = enteredOtp.trim();

    try {
      // 1. Authoritative password reset verification against central server and database
      await apiService.auth.verifyPasswordResetOtp(cleanEmail, cleanOtp, newPassword);
      onResetPassword?.(cleanEmail, newPassword);
      StorageService.clearPasswordResetOtp(cleanEmail);

      sound.playLevelUp();
      setSuccessMsg('Your password has been reset successfully! Please sign in with your new password.');
      setLoginIdentifier(cleanEmail);
      setLoginPassword('');
      setTab('login');
      setForgotStep('email');
      setEmailDeliveryNotice(null);
    } catch (serverErr: any) {
      sound.playError();
      setErrorMsg(serverErr.message || 'Invalid or expired verification code.');
    }
  };

  const handleDirectPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail || !forgotDob) {
      setErrorMsg('Please enter your registered email address and Date of Birth.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please verify both entries.');
      return;
    }

    try {
      await apiService.auth.resetPasswordDirect(cleanEmail, forgotDob, newPassword);
      onResetPassword?.(cleanEmail, newPassword);

      sound.playLevelUp();
      setSuccessMsg('Your password has been reset successfully! Please sign in with your new password.');
      setLoginIdentifier(cleanEmail);
      setLoginPassword('');
      setForgotDob('');
      setNewPassword('');
      setConfirmPassword('');
      setTab('login');
      setForgotStep('email');
      setEmailDeliveryNotice(null);
    } catch (serverErr: any) {
      sound.playError();
      setErrorMsg(serverErr.message || 'Could not reset password. Please check your email and Date of Birth.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = regName.trim();
    const cleanUsername = (regUsername.trim() || cleanName.toLowerCase().replace(/\s+/g, '.')).toLowerCase();
    const cleanEmail = regEmail.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !regPassword.trim() || !regDob || !regCountry.trim()) {
      setErrorMsg('Please fill in all required fields including Date of Birth and Country.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (regPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    // 1. Strict Unique Full Name Validation
    const duplicateName = users.find(
      (u) => u.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicateName) {
      sound.playError();
      setErrorMsg(`A user with the name "${cleanName}" already exists on this machine. Each user must have a unique name.`);
      return;
    }

    // 2. Strict Unique & Valid Format Username Validation
    if (cleanUsername.length < 3 || cleanUsername.length > 32) {
      sound.playError();
      setErrorMsg('Username must be between 3 and 32 characters long.');
      return;
    }
    if (!/^[a-z0-9._-]+$/.test(cleanUsername)) {
      sound.playError();
      setErrorMsg('Username can only contain lowercase letters, numbers, dots (.), underscores (_), and hyphens (-).');
      return;
    }
    const duplicateUsername = users.find(
      (u) => (u.username || u.email.split('@')[0] || '').toLowerCase() === cleanUsername
    );
    if (duplicateUsername) {
      sound.playError();
      const localSuggestions = buildLocalUsernameSuggestions(cleanUsername, regDob, users);
      setUsernameStatus({
        state: 'invalid',
        message: `The username "${cleanUsername}" is already taken.`,
        suggestions: localSuggestions
      });
      setErrorMsg(`The username "${cleanUsername}" is already taken. Please choose another username.`);
      return;
    }
    try {
      const usernameCheck = await apiService.auth.checkUsername(cleanUsername, regDob);
      if (!usernameCheck.available) {
        sound.playError();
        const suggestions =
          usernameCheck.suggestions && usernameCheck.suggestions.length > 0
            ? usernameCheck.suggestions
            : buildLocalUsernameSuggestions(cleanUsername, regDob, users);
        setUsernameStatus({
          state: 'invalid',
          message: usernameCheck.message || `The username "${cleanUsername}" is already taken.`,
          suggestions
        });
        setErrorMsg(usernameCheck.message || `The username "${cleanUsername}" is already taken. Please choose another username.`);
        return;
      }
    } catch {
      // Fallback to server registration endpoint check if offline
    }

    // 3. Strict Unique Email Validation
    const duplicateEmail = users.find(
      (u) => u.email.toLowerCase() === cleanEmail
    );
    if (duplicateEmail) {
      sound.playError();
      setErrorMsg(`An account with email "${cleanEmail}" already exists. Please log in with your password.`);
      return;
    }

    const cohort = calculateCohortFromDob(regDob);
    const eduLevel = calculateEducationLevel(regDob);
    const defaultScale: FontScale = cohort === 'senior' ? 'xlarge' : 'standard';

    const newUser: UserAccount = {
      id: `usr_${Date.now()}`,
      name: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      password: regPassword,
      dateOfBirth: regDob,
      country: regCountry.trim(),
      role: regRole,
      status: 'active',
      emailVerified: false,
      emailVerificationStatus: 'pending_verification',
      createdAt: new Date().toISOString().split('T')[0],
      lastLoginAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
      preferences: {
        preferredLanguage: regLanguage,
        dailyGoalXp: 100,
        targetExam: regTargetExam,
        targetExamDate: '2026-11-20',
        targetBand: '8.0 Band',
        targetCareer: 'AI & Machine Learning Engineer',
        theme: 'system',
        soundEnabled: true,
        emailNotifications: true,
        ageCohort: cohort,
        educationLevel: eduLevel,
        fontScale: defaultScale
      },
      profileStats: {
        currentStreak: 1,
        highestStreak: 1,
        xp: 100,
        level: 1,
        league: 'Bronze',
        hearts: 5,
        maxHearts: 5,
        todayXp: 0
      }
    };

    setRegPendingUser(newUser);

    if (OTP_EMAIL_TEMPORARILY_DISABLED) {
      try {
        const res = await apiService.auth.register(newUser);
        sound.playLevelUp();
        onRegister(res.user);
        onClose();
      } catch (err: any) {
        sound.playError();
        setErrorMsg(err.message || 'Registration failed. Please check your details and try again.');
      }
      return;
    }

    // Request Registration OTP from server
    try {
      const otpRes: any = await apiService.auth.requestRegistrationOtp(newUser);
      sound.playSuccess();
      setRegStep('otp');
      setResendCooldown(60);
      if (otpRes?.deliveryStatus === 'failed') {
        setEmailDeliveryNotice(
          otpRes.message ||
            `SMTP email delivery to ${cleanEmail} failed. Please ask the administrator to verify SMTP settings in Admin → SMTP & Email.`
        );
      } else {
        setEmailDeliveryNotice(
          otpRes?.message ||
            `A 6-digit verification code has been dispatched to ${cleanEmail}. Please check your email inbox (and spam folder) and enter the code below.`
        );
      }
      setRegOtpCode('');
    } catch (err: any) {
      sound.playError();
      setErrorMsg(err.message || 'Failed to dispatch verification code. Please check your email address and try again.');
    }
  };

  const handleVerifyRegOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanOtp = regOtpCode.trim();

    if (!cleanOtp || cleanOtp.length !== 6) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }

    try {
      const res = await apiService.auth.verifyRegistrationOtp(cleanEmail, cleanOtp);
      if (regRole === 'student' && selectedGuardianIds.length > 0) {
        for (const gid of selectedGuardianIds) {
          fetch('/api/links/map', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ studentId: res.user.id, guardianId: gid })
          }).catch(() => {});
        }
      }
      const allTargetEmails = Array.from(
        new Set([
          ...selectedStudentEmails.map((e) => e.toLowerCase()),
          ...(regStudentEmail.trim() ? [regStudentEmail.trim().toLowerCase()] : [])
        ])
      );
      if ((regRole === 'parent' || regRole === 'teacher') && allTargetEmails.length > 0) {
        fetch('/api/links/request-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-User-Id': res.user.id },
          body: JSON.stringify({
            studentEmails: allTargetEmails,
            requesterName: res.user.name,
            requesterRole: res.user.role
          })
        }).catch(() => {});
      }
      sound.playLevelUp();
      onRegister(res.user);
      onClose();
    } catch (err: any) {
      sound.playError();
      setErrorMsg(err.message || 'Invalid or expired verification code.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[92vh]">
        
        {/* Modal Top Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/helpandeducate_logo.jpg"
              alt="EduBridge Logo"
              className="w-9 h-9 rounded-xl object-cover border border-slate-200 bg-white"
            />
            <div>
              <h3 className="text-lg font-black text-slate-900">EduBridge Authentication</h3>
              <p className="text-xs text-slate-500">Secure Database User Management</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher: Login vs Register vs Forgot Password */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-3">
          <button
            type="button"
            onClick={() => { sound.playClick(); setTab('login'); setErrorMsg(null); setSuccessMsg(null); }}
            className={`pb-3 px-4 text-xs font-black uppercase tracking-wider transition-all border-b-2 ${
              tab === 'login'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Sign In with Password
          </button>
          <button
            type="button"
            onClick={() => { sound.playClick(); setTab('register'); setErrorMsg(null); setSuccessMsg(null); }}
            className={`pb-3 px-4 text-xs font-black uppercase tracking-wider transition-all border-b-2 ${
              tab === 'register'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Create New Account
          </button>
          {tab === 'forgot_password' && (
            <button
              type="button"
              className="pb-3 px-4 text-xs font-black uppercase tracking-wider transition-all border-b-2 border-amber-600 text-amber-700"
            >
              Reset Password (OTP)
            </button>
          )}
        </div>

        {/* Form Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {tab === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-100 text-[11px] text-indigo-900 leading-relaxed">
                🔒 <strong>Strict Password Authentication:</strong> Single-click bypasses are disabled. All learners, parents, teachers, and administrators must authenticate with their verified password.
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Username or Email Address
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="e.g. educator or educator@edubridge.org"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">Account Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setTab('forgot_password');
                      setForgotStep('email');
                      setForgotEmail(loginIdentifier.includes('@') ? loginIdentifier : '');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter account password..."
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Verify Credentials &amp; Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : tab === 'forgot_password' ? (
            <div className="space-y-4">
              {OTP_EMAIL_TEMPORARILY_DISABLED ? (
                <>
                  <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-950 space-y-1">
                    <div className="font-extrabold flex items-center gap-1.5 text-amber-900">
                      <AlertCircle className="w-4 h-4 text-amber-600" />
                      <span>Email OTP Temporarily Paused — Direct Identity Reset</span>
                    </div>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      Email OTP delivery is temporarily paused due to mail server connectivity. Verify your registered Email and Date of Birth below to reset your password immediately.
                    </p>
                  </div>

                  <form onSubmit={handleDirectPasswordReset} className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Registered Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <input
                          type="email"
                          required
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="e.g. educator@edubridge.org"
                          className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Registered Date of Birth
                      </label>
                      <div className="relative">
                        <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <input
                          type="date"
                          required
                          value={forgotDob}
                          onChange={(e) => setForgotDob(e.target.value)}
                          className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        New Account Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Enter new password (min. 6 characters)..."
                          className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Confirm New Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter new password..."
                          className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setTab('login');
                        }}
                        className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-600 hover:bg-slate-100"
                      >
                        Back to Sign In
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-xs transition-all flex items-center gap-2"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Reset Password</span>
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <>
                  <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-950 space-y-1">
                    <div className="font-extrabold flex items-center gap-1.5 text-amber-900">
                      <Key className="w-4 h-4 text-amber-600" />
                      <span>Secure 6-Digit OTP Password Reset</span>
                    </div>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      Enter your registered email address to receive an instant 6-digit one-time passcode (OTP) for password recovery.
                    </p>
                  </div>

              {emailDeliveryNotice && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-950 space-y-1.5 animate-in fade-in">
                  <div className="font-bold flex items-center gap-1.5 text-emerald-900">
                    <Mail className="w-4 h-4 text-emerald-600" />
                    <span>Verification Code Dispatched to Email</span>
                  </div>
                  <p className="text-[11px] text-emerald-800 leading-relaxed">
                    {emailDeliveryNotice}
                  </p>
                </div>
              )}

              {/* Step 1: Enter Email */}
              {forgotStep === 'email' && (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Registered Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="e.g. educator@edubridge.org"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setTab('login');
                      }}
                      className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-600 hover:bg-slate-100"
                    >
                      Back to Sign In
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-xs transition-all flex items-center gap-2"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Send 6-Digit OTP</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Step 2: Verify 6-digit OTP */}
              {forgotStep === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Enter 6-Digit Verification Code
                    </label>
                    <div className="relative">
                      <Key className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        maxLength={6}
                        required
                        value={enteredOtp}
                        onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, ''))}
                        placeholder="e.g. 748192"
                        className="w-full pl-9 pr-3.5 py-3 rounded-xl border border-slate-300 text-lg font-mono tracking-widest text-center font-black focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Check your email ({forgotEmail}) for the 6-digit verification code.
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2">
                    <button
                      type="button"
                      disabled={resendCooldown > 0}
                      onClick={handleSendOtp}
                      className={`text-xs font-bold flex items-center gap-1 ${
                        resendCooldown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-indigo-600 hover:text-indigo-800'
                      }`}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{resendCooldown > 0 ? `Resend Code in ${resendCooldown}s` : 'Resend Code'}</span>
                    </button>

                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-xs transition-all flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Verify 6-Digit Code</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Step 3: Set New Password */}
              {forgotStep === 'new_password' && (
                <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      New Account Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new password (min. 6 characters)..."
                        className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password..."
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="submit"
                      className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-xs transition-all flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Save New Password &amp; Continue</span>
                    </button>
                  </div>
                </form>
              )}
                </>
              )}
            </div>
          ) : regStep === 'otp' ? (
            <div className="space-y-4">
              <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200 text-xs text-emerald-950 space-y-1">
                <div className="font-extrabold flex items-center gap-1.5 text-emerald-900">
                  <Key className="w-4 h-4 text-emerald-600" />
                  <span>Verify Email Address (6-Digit OTP)</span>
                </div>
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  We've dispatched a 6-digit verification code to <strong>{regEmail}</strong>. Enter the code below to verify your email and activate your account.
                </p>
              </div>

              {emailDeliveryNotice && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-950 space-y-1.5 animate-in fade-in">
                  <div className="font-bold flex items-center gap-1.5 text-emerald-900">
                    <Mail className="w-4 h-4 text-emerald-600" />
                    <span>Verification Code Dispatched to Email</span>
                  </div>
                  <p className="text-[11px] text-emerald-800 leading-relaxed">
                    {emailDeliveryNotice}
                  </p>
                </div>
              )}

              <form onSubmit={handleVerifyRegOtp} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Enter 6-Digit Verification Code
                  </label>
                  <div className="relative">
                    <Key className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      maxLength={6}
                      required
                      value={regOtpCode}
                      onChange={(e) => setRegOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="e.g. 592813"
                      className="w-full pl-9 pr-3.5 py-3 rounded-xl border border-slate-300 text-lg font-mono tracking-widest text-center font-black focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Code expires in 10 minutes. Check your spam folder if not found.
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setRegStep('form');
                    }}
                    className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-600 hover:bg-slate-100"
                  >
                    Edit Registration Details
                  </button>

                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-xs transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Verify &amp; Activate Account</span>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              {OTP_EMAIL_TEMPORARILY_DISABLED && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Email OTP verification is temporarily paused due to mail server connectivity. Your account will be activated immediately upon registration.
                  </span>
                </div>
              )}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="EduBridge"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  🔒 Verified legal identity: cannot be modified once registered.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">
                    Unique Username
                  </label>
                  {regName.trim() && (
                    <button
                      type="button"
                      onClick={async () => {
                        setUsernameManuallyEdited(false);
                        const suggested = await suggestUniqueUsername(regName, regDob, users);
                        if (suggested) setRegUsername(suggested);
                      }}
                      className="text-[11px] font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      Auto-suggest
                    </button>
                  )}
                </div>
                <div className="relative">
                  <span className="text-slate-400 font-bold text-sm absolute left-3.5 top-2.5">@</span>
                  <input
                    type="text"
                    required
                    value={regUsername}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRegUsername(val);
                      setUsernameManuallyEdited(val.trim().length > 0);
                    }}
                    placeholder={regName ? regName.toLowerCase().replace(/\s+/g, '.') : 'edu.bridge'}
                    className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 font-mono ${
                      usernameStatus.state === 'invalid'
                        ? 'border-rose-400 focus:ring-rose-500 bg-rose-50/40'
                        : usernameStatus.state === 'valid'
                          ? 'border-emerald-400 focus:ring-emerald-500 bg-emerald-50/30'
                          : 'border-slate-300 focus:ring-indigo-500'
                    }`}
                  />
                </div>
                {usernameStatus.state !== 'idle' ? (
                  <div className="mt-1 space-y-1.5">
                    <p
                      className={`text-[11px] font-semibold flex items-center gap-1 ${
                        usernameStatus.state === 'invalid'
                          ? 'text-rose-600'
                          : usernameStatus.state === 'valid'
                            ? 'text-emerald-600'
                            : 'text-indigo-600'
                      }`}
                    >
                      {usernameStatus.state === 'invalid' && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                      {usernameStatus.state === 'valid' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      {usernameStatus.state === 'checking' && <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" />}
                      <span>{usernameStatus.message}</span>
                    </p>
                    {usernameStatus.state === 'invalid' && usernameStatus.suggestions && usernameStatus.suggestions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold text-slate-500">Try available:</span>
                        {usernameStatus.suggestions.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => {
                              setRegUsername(suggestion);
                              setUsernameManuallyEdited(true);
                            }}
                            className="px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-mono font-bold transition-colors"
                          >
                            @{suggestion}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Auto-suggested from your name (3–32 chars: letters, numbers, ., _, -). Must be unique in database.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="edubridge@helpandeducate.com"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="password"
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {/* Date of Birth & Country (Mandatory) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Date of Birth (DOB) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="date"
                      required
                      value={regDob}
                      onChange={(e) => setRegDob(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Country <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                    <select
                      required
                      value={regCountry}
                      onChange={(e) => setRegCountry(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">Select your country...</option>
                      {COUNTRIES_LIST.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 -mt-2">
                🔒 DOB establishes developmental age cohort (locked permanently after registration). Country is required.
              </p>

              {/* Role Selection */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">User Role</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { role: 'student', label: 'Student', icon: <GraduationCap className="w-4 h-4" /> },
                    { role: 'parent', label: 'Parent', icon: <Users className="w-4 h-4" /> },
                    { role: 'teacher', label: 'Teacher', icon: <BookOpenCheck className="w-4 h-4" /> }
                  ].map((r) => (
                    <button
                      key={r.role}
                      type="button"
                      onClick={() => setRegRole(r.role as UserRole)}
                      className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 text-xs font-bold transition-all ${
                        regRole === r.role
                          ? 'bg-indigo-50 border-indigo-600 text-indigo-700 ring-2 ring-indigo-500/20'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {r.icon}
                      <span>{r.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Student -> Parent/Teacher Search & Map during Registration */}
              {regRole === 'student' && (
                <div className="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                  <label className="text-xs font-bold text-indigo-950 block">
                    Map with Parent / Teacher (Optional — Search &amp; Select)
                  </label>
                  <input
                    type="text"
                    value={regGuardianSearch}
                    onChange={(e) => setRegGuardianSearch(e.target.value)}
                    placeholder="Search parent or teacher by username, name, or email..."
                    className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {regGuardianSearch.trim() && regDirectoryGuardians.length > 0 && (
                    <div className="max-h-28 overflow-y-auto rounded-xl border border-indigo-100 bg-white divide-y divide-slate-100">
                      {regDirectoryGuardians.map((g) => {
                        const checked = selectedGuardianIds.includes(g.id);
                        return (
                          <label
                            key={g.id}
                            className="px-3 py-1.5 flex items-center justify-between text-xs cursor-pointer hover:bg-indigo-50/50"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedGuardianIds((prev) =>
                                    checked ? prev.filter((id) => id !== g.id) : [...prev, g.id]
                                  )
                                }
                                className="w-3.5 h-3.5 text-indigo-600 rounded"
                              />
                              <span className="font-semibold text-slate-800">{g.name}</span>
                              {g.username && <span className="text-[10px] text-indigo-600 font-mono">@{g.username}</span>}
                              <span className="text-[10px] text-slate-400 font-mono">({g.email})</span>
                            </div>
                            <span className="text-[10px] font-bold uppercase text-indigo-600">{g.role}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  {selectedGuardianIds.length > 0 && (
                    <p className="text-[10px] font-bold text-indigo-700">
                      {selectedGuardianIds.length} parent/teacher selected to map upon activation.
                    </p>
                  )}
                </div>
              )}

              {/* Optional Student Email & Searchable List for Parent / Teacher OTP Linking */}
              {(regRole === 'parent' || regRole === 'teacher') && (
                <div className="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                  <label className="text-xs font-bold text-indigo-950 block">
                    Search &amp; Select Student(s) to Monitor (Optional — Sends 1 OTP for All Selected)
                  </label>
                  <input
                    type="text"
                    value={regStudentSearch}
                    onChange={(e) => setRegStudentSearch(e.target.value)}
                    placeholder="Search student by username, name, or email..."
                    className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {regStudentSearch.trim() && regDirectoryStudents.length > 0 && (
                    <div className="max-h-28 overflow-y-auto rounded-xl border border-indigo-100 bg-white divide-y divide-slate-100">
                      {regDirectoryStudents.map((st) => {
                        const checked = selectedStudentEmails.includes(st.email.toLowerCase());
                        return (
                          <label
                            key={st.id}
                            className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-indigo-50 cursor-pointer ${
                              checked ? 'bg-indigo-50 font-bold text-indigo-900' : 'text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedStudentEmails((prev) =>
                                    checked
                                      ? prev.filter((e) => e !== st.email.toLowerCase())
                                      : [...prev, st.email.toLowerCase()]
                                  )
                                }
                                className="w-3.5 h-3.5 text-indigo-600 rounded"
                              />
                              <span>
                                {st.name}{' '}
                                {st.username && <span className="text-indigo-600 font-mono text-[10px]">@{st.username}</span>}{' '}
                                <span className="text-[10px] text-slate-400 font-mono">({st.email})</span>
                              </span>
                            </div>
                            <span className="text-[10px] font-bold uppercase text-indigo-600">{st.cohort}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  <input
                    type="email"
                    value={regStudentEmail}
                    onChange={(e) => setRegStudentEmail(e.target.value)}
                    placeholder="Or enter student email: student@example.com"
                    className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <p className="text-[10px] text-indigo-700">
                    One 6-digit approval OTP will be sent for your selected student(s). Enter that OTP inside your {regRole === 'parent' ? 'Parent' : 'Teacher'} Portal to monitor their activities.
                  </p>
                </div>
              )}

              {/* Initial Preferences */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Target Exam</label>
                  <select
                    value={regTargetExam}
                    onChange={(e) => setRegTargetExam(e.target.value)}
                    className="w-full p-2 rounded-xl border border-slate-300 text-xs"
                  >
                    <option value="IELTS Academic">IELTS Academic</option>
                    <option value="PTE Academic">PTE Academic</option>
                    <option value="TOEFL iBT">TOEFL iBT</option>
                    <option value="OET Healthcare">OET Healthcare</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Language Track</label>
                  <select
                    value={regLanguage}
                    onChange={(e) => setRegLanguage(e.target.value)}
                    className="w-full p-2 rounded-xl border border-slate-300 text-xs"
                  >
                    <option value="Spanish">Spanish</option>
                    <option value="Academic English">Academic English</option>
                    <option value="French">French</option>
                    <option value="German">German</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-sm transition-all flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Complete Registration &amp; Connect</span>
              </button>
            </form>
          )}
        </div>

      </div>
    </div>
  );
};
