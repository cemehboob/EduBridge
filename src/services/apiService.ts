import {
  UserAccount,
  UserActivityRecord,
  QuestionAttemptRecord,
  WrittenResponseRecord,
  IncompleteAttemptRecord,
  AttemptDetailResponse,
  SmtpConfigView,
  EmailLogEntryView
} from '../types';

const TOKEN_KEY = 'edubridge_auth_token_v1';
const SERVER_URL_KEY = 'edubridge_central_server_url';

export const getCentralServerUrl = (): string => {
  if (typeof localStorage !== 'undefined') {
    try {
      const stored = localStorage.getItem(SERVER_URL_KEY);
      if (stored && stored.trim()) {
        return stored.trim().replace(/\/+$/, '');
      }
    } catch {}
  }
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    return window.location.origin;
  }
  return 'http://127.0.0.1:3000';
};

export const setCentralServerUrl = (url: string | null): void => {
  try {
    if (url && url.trim()) {
      localStorage.setItem(SERVER_URL_KEY, url.trim().replace(/\/+$/, ''));
    } else {
      localStorage.removeItem(SERVER_URL_KEY);
    }
  } catch {}
};

// Base API URL: uses central server URL + /api
const getBaseUrl = (): string => {
  return `${getCentralServerUrl()}/api`;
};

class ApiService {
  private token: string | null = null;

  constructor() {
    if (typeof sessionStorage !== 'undefined') {
      try {
        this.token = sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
      } catch {
        this.token = null;
      }
    }
  }

  public setToken(token: string | null): void {
    this.token = token;
    try {
      if (token) {
        if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(TOKEN_KEY, token);
        if (typeof localStorage !== 'undefined') localStorage.setItem(TOKEN_KEY, token);
      } else {
        if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(TOKEN_KEY);
        if (typeof localStorage !== 'undefined') localStorage.removeItem(TOKEN_KEY);
      }
    } catch {
      // Storage unavailable in strict sandbox
    }
  }

  public getToken(): string | null {
    if (!this.token && typeof localStorage !== 'undefined') {
      try {
        this.token = sessionStorage?.getItem(TOKEN_KEY) || localStorage?.getItem(TOKEN_KEY);
      } catch {
        this.token = null;
      }
    }
    return this.token;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${getBaseUrl()}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...((options.headers as Record<string, string>) || {})
    };

    const currentToken = this.getToken();
    if (currentToken) {
      headers['Authorization'] = `Bearer ${currentToken}`;
    }

    // Include trusted active user identification header
    try {
      if (typeof localStorage !== 'undefined') {
        const activeUserId =
          localStorage.getItem('edubridge_active_user_id') ||
          localStorage.getItem('edubridge_active_user_id_v1');
        if (activeUserId) {
          headers['x-user-id'] = activeUserId;
        }
      }
    } catch {}

    const response = await fetch(url, {
      ...options,
      headers
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(data.error || `Request failed with status ${response.status}`);
      (err as any).statusCode = response.status;
      throw err;
    }

    return data as T;
  }

  // --- Health & Connection Diagnostics ---
  public health = {
    check: async (customUrl?: string): Promise<{ healthy: boolean; stats: any; latencyMs: number; error?: string }> => {
      const startTime = Date.now();
      const targetBase = customUrl ? customUrl.trim().replace(/\/+$/, '') : getCentralServerUrl();
      try {
        const response = await fetch(`${targetBase}/api/health`, {
          method: 'GET',
          headers: { Accept: 'application/json' }
        });
        const latencyMs = Date.now() - startTime;
        if (!response.ok) {
          return { healthy: false, stats: null, latencyMs, error: `HTTP ${response.status}` };
        }
        const data = await response.json();
        return { healthy: true, stats: data, latencyMs };
      } catch (err: any) {
        return { healthy: false, stats: null, latencyMs: Date.now() - startTime, error: err.message };
      }
    }
  };

  public async getHealth(customUrl?: string) {
    return this.health.check(customUrl);
  }

  // --- Auth APIs ---
  public auth = {
    ensureSession: async (user: UserAccount): Promise<string | null> => {
      try {
        const res = await this.request<{ success: boolean; token: string }>('/auth/session-sync', {
          method: 'POST',
          body: JSON.stringify({ userId: user.id, email: user.email })
        });
        if (res && res.token) {
          this.setToken(res.token);
          return res.token;
        }
      } catch (err: any) {
        console.warn('[ApiService] Background session sync notice:', err.message);
      }
      return this.getToken();
    },

    register: async (userData: Partial<UserAccount>): Promise<{ user: UserAccount; token: string }> => {
      const res = await this.request<{ success: boolean; user: UserAccount; token: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData)
      });
      if (res.token) {
        this.setToken(res.token);
      }
      return res;
    },

    login: async (identifier: string, password: string): Promise<{ user: UserAccount; token: string }> => {
      const res = await this.request<{ success: boolean; user: UserAccount; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password })
      });
      if (res.token) {
        this.setToken(res.token);
      }
      return res;
    },

    getMe: async (): Promise<UserAccount> => {
      const res = await this.request<{ success: boolean; user: UserAccount }>('/auth/me');
      return res.user;
    },

    logout: async (userId?: string): Promise<void> => {
      try {
        const currentToken = this.getToken();
        await this.request('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ userId: userId || undefined, token: currentToken || undefined })
        });
      } catch {
        // Ignore network error on logout
      } finally {
        this.setToken(null);
      }
    },

    requestRegistrationOtp: async (userData: Partial<UserAccount>): Promise<{
      success: boolean;
      message: string;
      email: string;
      expiresInSeconds: number;
      deliveryStatus: string;
      devOtp?: string;
    }> => {
      return this.request('/auth/register/request-otp', {
        method: 'POST',
        body: JSON.stringify(userData)
      });
    },

    checkUsername: async (username: string, dob?: string): Promise<{
      success: boolean;
      available: boolean;
      username: string;
      suggestions?: string[];
      message?: string;
    }> => {
      const dobParam = dob ? `&dob=${encodeURIComponent(dob)}` : '';
      return this.request(`/auth/check-username?username=${encodeURIComponent(username)}${dobParam}`, {
        method: 'GET'
      });
    },

    verifyRegistrationOtp: async (
      email: string,
      otp: string
    ): Promise<{ success: boolean; message: string; user: UserAccount; token: string }> => {
      const res = await this.request<{ success: boolean; message: string; user: UserAccount; token: string }>(
        '/auth/register/verify-otp',
        {
          method: 'POST',
          body: JSON.stringify({ email, otp })
        }
      );
      if (res.token) {
        this.setToken(res.token);
      }
      return res;
    },

    requestPasswordResetOtp: async (email: string): Promise<{
      success: boolean;
      message: string;
      expiresInSeconds: number;
      deliveryStatus: string;
      devOtp?: string;
    }> => {
      return this.request('/auth/password-reset/request-otp', {
        method: 'POST',
        body: JSON.stringify({ email })
      });
    },

    validatePasswordResetOtp: async (
      email: string,
      otp: string
    ): Promise<{ success: boolean; verified: boolean; message: string }> => {
      return this.request('/auth/password-reset/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp, validateOnly: true })
      });
    },

    verifyPasswordResetOtp: async (
      email: string,
      otp: string,
      newPassword: string
    ): Promise<{ success: boolean; message: string }> => {
      return this.request('/auth/password-reset/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp, newPassword })
      });
    },

    resetPasswordDirect: async (
      email: string,
      dateOfBirth: string,
      newPassword: string
    ): Promise<{ success: boolean; message: string }> => {
      return this.request('/auth/password-reset/direct', {
        method: 'POST',
        body: JSON.stringify({ email, dateOfBirth, newPassword })
      });
    }
  };

  // --- User APIs ---
  public users = {
    getAll: async (): Promise<UserAccount[]> => {
      const res = await this.request<{ success: boolean; items: UserAccount[] }>('/users');
      return res.items;
    },

    create: async (user: UserAccount): Promise<UserAccount> => {
      const res = await this.request<{ success: boolean; user: UserAccount }>('/users', {
        method: 'POST',
        body: JSON.stringify(user)
      });
      return res.user;
    },

    getById: async (id: string): Promise<UserAccount> => {
      const res = await this.request<{ success: boolean; user: UserAccount }>(`/users/${id}`);
      return res.user;
    },

    update: async (id: string, updates: Partial<UserAccount>): Promise<UserAccount> => {
      const res = await this.request<{ success: boolean; user: UserAccount }>(`/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      return res.user;
    },

    getFullHistory: async (userId: string) => {
      const res = await this.request<{ success: boolean; data: any }>(`/admin/users/${userId}/full-history`);
      return res.data;
    },

    initiatePasswordReset: async (userId: string): Promise<{ success: boolean; message: string }> => {
      return this.request<{ success: boolean; message: string }>(`/admin/users/${userId}/initiate-reset`, {
        method: 'POST'
      });
    },

    verifyEmail: async (userId: string): Promise<{ success: boolean; user: UserAccount; message: string }> => {
      return this.request<{ success: boolean; user: UserAccount; message: string }>(`/admin/users/${userId}/verify-email`, {
        method: 'POST'
      });
    }
  };

  // --- Database OTP Audit APIs ---
  public otps = {
    getAll: async (limit: number = 50): Promise<any[]> => {
      try {
        const res = await this.request<{ success: boolean; items: any[] }>(`/admin/otps?limit=${limit}`);
        return res.items || [];
      } catch {
        return [];
      }
    }
  };

  // --- Activity APIs ---
  public activities = {
    getAll: async (filter?: {
      userId?: string;
      examType?: string;
      module?: string;
      category?: string;
      status?: string;
      search?: string;
      limit?: number;
      offset?: number;
    }): Promise<{ items: UserActivityRecord[]; total: number }> => {
      const params = new URLSearchParams();
      if (filter?.userId) params.set('userId', filter.userId);
      if (filter?.examType) params.set('examType', filter.examType);
      if (filter?.module) params.set('module', filter.module);
      if (filter?.category) params.set('category', filter.category);
      if (filter?.status) params.set('status', filter.status);
      if (filter?.search) params.set('search', filter.search);
      if (filter?.limit) params.set('limit', String(filter.limit));
      if (filter?.offset) params.set('offset', String(filter.offset));

      const query = params.toString() ? `?${params.toString()}` : '';
      return this.request<{ success: boolean; items: UserActivityRecord[]; total: number }>(`/activities${query}`);
    },

    getById: async (id: string): Promise<UserActivityRecord> => {
      const res = await this.request<{ success: boolean; activity: UserActivityRecord }>(`/activities/${id}`);
      return res.activity;
    },

    save: async (activity: UserActivityRecord): Promise<UserActivityRecord> => {
      const res = await this.request<{ success: boolean; activity: UserActivityRecord }>('/activities', {
        method: 'POST',
        body: JSON.stringify(activity)
      });
      return res.activity;
    },

    saveBatch: async (activities: UserActivityRecord[]): Promise<UserActivityRecord[]> => {
      const res = await this.request<{ success: boolean; activities: UserActivityRecord[] }>('/activities/batch', {
        method: 'POST',
        body: JSON.stringify({ activities })
      });
      return res.activities || [];
    },

    getAttemptDetail: async (activityId: string): Promise<AttemptDetailResponse> => {
      const res = await this.request<{ success: boolean; data: AttemptDetailResponse }>(
        `/activities/${activityId}/show-attempt`
      );
      return res.data;
    }
  };

  // --- Attempts APIs ---
  public attempts = {
    getQuestions: async (filter?: { userId?: string; testId?: string; activityId?: string }): Promise<QuestionAttemptRecord[]> => {
      const params = new URLSearchParams();
      if (filter?.userId) params.set('userId', filter.userId);
      if (filter?.testId) params.set('testId', filter.testId);
      if (filter?.activityId) params.set('activityId', filter.activityId);

      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await this.request<{ success: boolean; items: QuestionAttemptRecord[] }>(`/attempts/questions${query}`);
      return res.items;
    },

    saveQuestions: async (
      payload: QuestionAttemptRecord | QuestionAttemptRecord[]
    ): Promise<QuestionAttemptRecord[]> => {
      const res = await this.request<{ success: boolean; items?: QuestionAttemptRecord[]; item?: QuestionAttemptRecord }>(
        '/attempts/questions',
        {
          method: 'POST',
          body: JSON.stringify(payload)
        }
      );
      return res.items || (res.item ? [res.item] : []);
    },

    getWritten: async (filter?: { userId?: string; activityId?: string }): Promise<WrittenResponseRecord[]> => {
      const params = new URLSearchParams();
      if (filter?.userId) params.set('userId', filter.userId);
      if (filter?.activityId) params.set('activityId', filter.activityId);

      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await this.request<{ success: boolean; items: WrittenResponseRecord[] }>(`/attempts/written${query}`);
      return res.items;
    },

    saveWritten: async (written: WrittenResponseRecord): Promise<WrittenResponseRecord> => {
      const res = await this.request<{ success: boolean; item: WrittenResponseRecord }>('/attempts/written', {
        method: 'POST',
        body: JSON.stringify(written)
      });
      return res.item;
    },

    getAutosave: async (userId: string, testId?: string): Promise<IncompleteAttemptRecord | null> => {
      const query = testId ? `?testId=${encodeURIComponent(testId)}` : '';
      const res = await this.request<{ success: boolean; attempt: IncompleteAttemptRecord | null }>(
        `/attempts/autosave/${userId}${query}`
      );
      return res.attempt;
    },

    saveAutosave: async (attempt: IncompleteAttemptRecord): Promise<IncompleteAttemptRecord> => {
      const res = await this.request<{ success: boolean; attempt: IncompleteAttemptRecord }>('/attempts/autosave', {
        method: 'POST',
        body: JSON.stringify(attempt)
      });
      return res.attempt;
    },

    clearAutosave: async (userId: string, testId: string): Promise<boolean> => {
      const res = await this.request<{ success: boolean }>(`/attempts/autosave/${userId}/${encodeURIComponent(testId)}`, {
        method: 'DELETE'
      });
      return res.success;
    }
  };

  // --- SMTP Management & Diagnostics APIs ---
  public smtp = {
    getConfig: async (): Promise<SmtpConfigView> => {
      const res = await this.request<{ success: boolean; config: SmtpConfigView }>('/admin/smtp');
      return res.config;
    },

    saveConfig: async (config: Partial<SmtpConfigView>): Promise<{ success: boolean; message: string; config: SmtpConfigView }> => {
      return this.request('/admin/smtp', {
        method: 'POST',
        body: JSON.stringify(config)
      });
    },

    testConnection: async (payload?: {
      recipientEmail?: string;
      host?: string;
      port?: number;
      encryption?: 'NONE' | 'SSL' | 'STARTTLS' | 'SSL/TLS' | 'None' | string;
      authUser?: string;
      authPass?: string;
      fromEmail?: string;
      fromName?: string;
    }): Promise<{ success: boolean; message: string; logs?: EmailLogEntryView[] }> => {
      return this.request('/admin/smtp/test', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      });
    },

    getLogs: async (): Promise<EmailLogEntryView[]> => {
      const res = await this.request<{ success: boolean; logs: EmailLogEntryView[] }>('/admin/smtp/logs');
      return res.logs;
    }
  };

  // --- Standard & Practice Tests APIs ---
  public tests = {
    getAll: async (filter?: {
      testStandard?: string;
      testType?: string;
      subject?: string;
      category?: string;
      difficulty?: string;
      limit?: number;
    }): Promise<any[]> => {
      const params = new URLSearchParams();
      if (filter?.testStandard) params.set('testStandard', filter.testStandard);
      if (filter?.testType) params.set('testType', filter.testType);
      if (filter?.subject) params.set('subject', filter.subject);
      if (filter?.category) params.set('category', filter.category);
      if (filter?.difficulty) params.set('difficulty', filter.difficulty);
      if (filter?.limit) params.set('limit', String(filter.limit));

      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await this.request<{ success: boolean; items: any[]; total: number }>(`/tests${query}`);
      return res.items || [];
    },

    getById: async (id: string): Promise<any> => {
      const res = await this.request<{ success: boolean; test: any }>(`/tests/${encodeURIComponent(id)}`);
      return res.test;
    },

    save: async (test: any): Promise<any> => {
      const res = await this.request<{ success: boolean; test: any }>('/tests', {
        method: 'POST',
        body: JSON.stringify(test)
      });
      return res.test;
    },

    delete: async (id: string): Promise<boolean> => {
      const res = await this.request<{ success: boolean }>(`/tests/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      return res.success;
    }
  };

  // --- Quizzes APIs ---
  public quizzes = {
    getAll: async (filter?: { cohort?: string; category?: string; limit?: number }): Promise<any[]> => {
      const params = new URLSearchParams();
      if (filter?.cohort) params.set('cohort', filter.cohort);
      if (filter?.category) params.set('category', filter.category);
      if (filter?.limit) params.set('limit', String(filter.limit));

      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await this.request<{ success: boolean; items: any[]; total: number }>(`/quizzes${query}`);
      return res.items || [];
    },

    getById: async (id: string): Promise<any> => {
      const res = await this.request<{ success: boolean; quiz: any }>(`/quizzes/${encodeURIComponent(id)}`);
      return res.quiz;
    },

    save: async (quiz: any): Promise<any> => {
      const res = await this.request<{ success: boolean; quiz: any }>('/quizzes', {
        method: 'POST',
        body: JSON.stringify(quiz)
      });
      return res.quiz;
    },

    saveBatch: async (quizzes: any[]): Promise<any[]> => {
      const res = await this.request<{ success: boolean; count: number; items: any[] }>('/quizzes/batch', {
        method: 'POST',
        body: JSON.stringify({ quizzes })
      });
      return res.items || [];
    }
  };

  // --- Application Configurations APIs ---
  public config = {
    getAll: async (): Promise<Record<string, any>> => {
      const res = await this.request<{ success: boolean; configurations: Record<string, any> }>('/configurations');
      return res.configurations || {};
    },

    get: async <T = any>(key: string): Promise<T | null> => {
      try {
        const res = await this.request<{ success: boolean; key: string; value: T }>(`/configurations/${encodeURIComponent(key)}`);
        return res.value;
      } catch {
        return null;
      }
    },

    set: async <T = any>(key: string, value: T, category?: string, description?: string): Promise<T> => {
      const res = await this.request<{ success: boolean; key: string; value: T }>(`/configurations/${encodeURIComponent(key)}`, {
        method: 'POST',
        body: JSON.stringify({ value, category, description })
      });
      return res.value;
    }
  };

  // --- Scheduled Jobs APIs ---
  public jobs = {
    getAll: async (): Promise<any[]> => {
      const res = await this.request<{ success: boolean; items: any[] }>('/jobs');
      return res.items || [];
    },

    update: async (id: string, updates: any): Promise<boolean> => {
      const res = await this.request<{ success: boolean }>(`/jobs/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      return res.success;
    },

    run: async (id: string): Promise<any> => {
      return this.request(`/jobs/${encodeURIComponent(id)}/run`, {
        method: 'POST'
      });
    }
  };

  // --- Test Attempt History, Snapshot Review & AI Token Limits APIs ---
  public review = {
    saveAttempt: async (payload: any): Promise<{ success: boolean; attemptId: string }> => {
      return this.request('/review/attempts', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    },

    getAttempts: async (params: {
      studentId?: string;
      category?: string;
      page?: number;
      pageSize?: number;
    }): Promise<{
      success: boolean;
      items: any[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
    }> => {
      const qs = new URLSearchParams();
      if (params.studentId) qs.set('studentId', params.studentId);
      if (params.category) qs.set('category', params.category);
      qs.set('page', String(params.page || 1));
      qs.set('pageSize', String(params.pageSize || 5));
      return this.request(`/review/attempts?${qs.toString()}`);
    },

    getAttemptDetail: async (attemptId: string): Promise<{ success: boolean; attempt: any; questions: any[] }> => {
      return this.request(`/review/attempts/${encodeURIComponent(attemptId)}`);
    },

    getTokenAllowance: async (params: {
      category: string;
      testId: string;
      attemptId: string;
    }): Promise<{
      success: boolean;
      enabled: boolean;
      scope: string;
      usedTokens: number;
      tokenLimit: number;
      remainingTokens: number;
      exhausted: boolean;
    }> => {
      const qs = new URLSearchParams({
        category: params.category,
        testId: params.testId,
        attemptId: params.attemptId
      });
      return this.request(`/review/token-allowance?${qs.toString()}`);
    },

    aiExplain: async (payload: {
      attemptId: string;
      attemptQuestionId: string;
      followUpPrompt?: string;
    }): Promise<any> => {
      return this.request('/review/ai-explain', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    },

    adminGetLimits: async (): Promise<{ success: boolean; config: any }> => {
      return this.request('/admin/ai-review-limits');
    },

    adminSaveLimits: async (config: any): Promise<{ success: boolean; config: any }> => {
      return this.request('/admin/ai-review-limits', {
        method: 'POST',
        body: JSON.stringify(config)
      });
    },

    adminGetTokenUsage: async (filter?: {
      userId?: string;
      userRole?: string;
      assessmentCategory?: string;
      testId?: string;
      attemptId?: string;
    }): Promise<{
      success: boolean;
      logs: any[];
      scopes: any[];
      exhaustedScopes: any[];
      totalTokensConsumed: number;
    }> => {
      const qs = new URLSearchParams();
      if (filter?.userId) qs.set('userId', filter.userId);
      if (filter?.userRole) qs.set('userRole', filter.userRole);
      if (filter?.assessmentCategory) qs.set('assessmentCategory', filter.assessmentCategory);
      if (filter?.testId) qs.set('testId', filter.testId);
      if (filter?.attemptId) qs.set('attemptId', filter.attemptId);
      const qStr = qs.toString() ? `?${qs.toString()}` : '';
      return this.request(`/admin/ai-token-usage${qStr}`);
    }
  };

  // --- eLearning, Virtual Classrooms, Task Management & Assessments APIs ---
  public elearning = {
    getGroups: async (): Promise<any[]> => {
      const res = await this.request<{ success: boolean; groups: any[] }>('/elearning/groups');
      return res.groups || [];
    },
    createGroup: async (data: any): Promise<any> => {
      return this.request('/elearning/groups', { method: 'POST', body: JSON.stringify(data) });
    },
    joinByCode: async (code: string): Promise<any> => {
      return this.request('/elearning/groups/join-by-code', { method: 'POST', body: JSON.stringify({ code }) });
    },
    addMember: async (groupId: string, studentId: string, assignExistingTaskIds?: string[]): Promise<any> => {
      return this.request(`/elearning/groups/${encodeURIComponent(groupId)}/members`, {
        method: 'POST',
        body: JSON.stringify({ studentId, assignExistingTaskIds })
      });
    },
    removeMember: async (groupId: string, studentId: string): Promise<any> => {
      return this.request(`/elearning/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(studentId)}`, {
        method: 'DELETE'
      });
    },
    reviewJoinRequest: async (requestId: string, decision: 'approved' | 'rejected', assignExistingTaskIds?: string[]): Promise<any> => {
      return this.request(`/elearning/join-requests/${encodeURIComponent(requestId)}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, assignExistingTaskIds })
      });
    },
    getAssessments: async (): Promise<{ owned: any[]; sharedWithMe: any[] }> => {
      const res = await this.request<{ success: boolean; owned: any[]; sharedWithMe: any[] }>('/elearning/assessments');
      return { owned: res.owned || [], sharedWithMe: res.sharedWithMe || [] };
    },
    createAssessment: async (data: any): Promise<any> => {
      return this.request('/elearning/assessments', { method: 'POST', body: JSON.stringify(data) });
    },
    createRevision: async (assessmentId: string, data: any): Promise<any> => {
      return this.request(`/elearning/assessments/${encodeURIComponent(assessmentId)}/revisions`, {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    shareAssessment: async (assessmentId: string, sharedWithTeacherId: string, permission: string): Promise<any> => {
      return this.request(`/elearning/assessments/${encodeURIComponent(assessmentId)}/share`, {
        method: 'POST',
        body: JSON.stringify({ sharedWithTeacherId, permission })
      });
    },
    revokeShare: async (assessmentId: string, sharedWithTeacherId: string): Promise<any> => {
      return this.request(`/elearning/assessments/${encodeURIComponent(assessmentId)}/revoke-share`, {
        method: 'POST',
        body: JSON.stringify({ sharedWithTeacherId })
      });
    },
    copyAssessment: async (assessmentId: string, title?: string): Promise<any> => {
      return this.request(`/elearning/assessments/${encodeURIComponent(assessmentId)}/copy`, {
        method: 'POST',
        body: JSON.stringify({ title })
      });
    },
    getTasks: async (params?: { status?: string; page?: number; pageSize?: number }): Promise<any> => {
      const qs = new URLSearchParams();
      if (params?.status) qs.set('status', params.status);
      qs.set('page', String(params?.page || 1));
      qs.set('pageSize', String(params?.pageSize || 5));
      return this.request(`/elearning/tasks?${qs.toString()}`);
    },
    getTaskDetail: async (taskId: string): Promise<any> => {
      return this.request(`/elearning/tasks/${encodeURIComponent(taskId)}`);
    },
    createTask: async (data: any): Promise<any> => {
      return this.request('/elearning/tasks', { method: 'POST', body: JSON.stringify(data) });
    },
    publishTask: async (taskId: string): Promise<any> => {
      return this.request(`/elearning/tasks/${encodeURIComponent(taskId)}/publish`, { method: 'POST' });
    },
    extendDeadline: async (taskId: string, newDeadline: string, reason: string): Promise<any> => {
      return this.request(`/elearning/tasks/${encodeURIComponent(taskId)}/extend-deadline`, {
        method: 'POST',
        body: JSON.stringify({ newDeadline, reason })
      });
    },
    copyTask: async (taskId: string, data?: any): Promise<any> => {
      return this.request(`/elearning/tasks/${encodeURIComponent(taskId)}/copy`, {
        method: 'POST',
        body: JSON.stringify(data || {})
      });
    },
    startTaskSession: async (taskId: string, securityAcknowledged: boolean = true): Promise<any> => {
      return this.request(`/elearning/tasks/${encodeURIComponent(taskId)}/session/start`, {
        method: 'POST',
        body: JSON.stringify({ securityAcknowledged })
      });
    },
    autosaveTaskSession: async (taskId: string, sessionId: string, answers: Record<string, any>): Promise<any> => {
      return this.request(`/elearning/tasks/${encodeURIComponent(taskId)}/session/${encodeURIComponent(sessionId)}/autosave`, {
        method: 'PUT',
        body: JSON.stringify({ answers })
      });
    },
    recordWindowSwitch: async (
      taskId: string,
      sessionId: string,
      payload: { eventType: string; detail?: string; answers?: Record<string, any> }
    ): Promise<any> => {
      return this.request(`/elearning/tasks/${encodeURIComponent(taskId)}/session/${encodeURIComponent(sessionId)}/window-switch`, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    },
    submitTask: async (
      taskId: string,
      answers: Record<string, any>,
      meta?: { sessionId?: string; submissionReason?: string }
    ): Promise<any> => {
      return this.request(`/elearning/tasks/${encodeURIComponent(taskId)}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          answers,
          sessionId: meta?.sessionId,
          submissionReason: meta?.submissionReason
        })
      });
    },
    getTaskSubmissions: async (taskId: string): Promise<any[]> => {
      const res = await this.request<{ success: boolean; submissions: any[] }>(`/elearning/tasks/${encodeURIComponent(taskId)}/submissions`);
      return res.submissions || [];
    },
    evaluateSubmission: async (submissionId: string, data: any): Promise<any> => {
      return this.request(`/elearning/submissions/${encodeURIComponent(submissionId)}/evaluate`, {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    generateAiQuestions: async (data: any): Promise<any> => {
      return this.request('/elearning/ai/generate-questions', { method: 'POST', body: JSON.stringify(data) });
    },
    getAiLimits: async (): Promise<any> => {
      return this.request('/elearning/ai-limits');
    },
    saveAiLimits: async (config: any): Promise<any> => {
      return this.request('/elearning/ai-limits', { method: 'POST', body: JSON.stringify(config) });
    },
    getAnalytics: async (): Promise<any> => {
      return this.request('/elearning/analytics');
    },
    getAuditLogs: async (): Promise<any[]> => {
      const res = await this.request<{ success: boolean; logs: any[] }>('/elearning/audit-logs');
      return res.logs || [];
    },
    builder: {
      getProviderStatus: async (): Promise<any> => {
        return this.request('/elearning/builder/providers/public');
      },
      getMyUsage: async (): Promise<any> => {
        return this.request('/elearning/builder/usage/me');
      },
      getFieldHistory: async (): Promise<any> => {
        return this.request('/elearning/builder/field-history');
      },
      getAdminConfig: async (): Promise<any> => {
        return this.request('/elearning/builder/admin/config');
      },
      saveAdminConfig: async (payload: { providers?: any; limits?: any }): Promise<any> => {
        return this.request('/elearning/builder/admin/config', {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      },
      testAdminProvider: async (): Promise<any> => {
        return this.request('/elearning/builder/admin/test-provider', {
          method: 'POST'
        });
      },
      generateParagraph: async (payload: any): Promise<any> => {
        return this.request('/elearning/builder/ai/generate-paragraph', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },
      generateQuestionsFromText: async (payload: any): Promise<any> => {
        return this.request('/elearning/builder/ai/generate-questions-from-text', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },
      uploadDocument: async (payload: any): Promise<any> => {
        return this.request('/elearning/builder/documents/upload', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },
      listDocuments: async (): Promise<any[]> => {
        const res = await this.request<{ success: boolean; documents: any[] }>('/elearning/builder/documents');
        return res.documents || [];
      },
      logOcrPage: async (docId: string, pageNumber: number, payload: any): Promise<any> => {
        return this.request(`/elearning/builder/documents/${encodeURIComponent(docId)}/pages/${pageNumber}/ocr-log`, {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },
      recognizeWithHuggingFace: async (imageDataUrl: string, mode: 'image' | 'handwriting' | 'camera' = 'image'): Promise<any> => {
        return this.request('/elearning/builder/ocr/recognize', {
          method: 'POST',
          body: JSON.stringify({ imageDataUrl, mode })
        });
      },
      approveOcrPage: async (docId: string, pageNumber: number, approvedText: string): Promise<any> => {
        return this.request(`/elearning/builder/documents/${encodeURIComponent(docId)}/pages/${pageNumber}/approve`, {
          method: 'PUT',
          body: JSON.stringify({ approvedText })
        });
      },
      getImportTemplates: async (): Promise<any[]> => {
        const res = await this.request<{ success: boolean; templates: any[] }>('/elearning/builder/import/templates');
        return res.templates || [];
      },
      saveImportTemplate: async (payload: any): Promise<any> => {
        return this.request('/elearning/builder/import/templates', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },
      deleteImportTemplate: async (id: string): Promise<any> => {
        return this.request(`/elearning/builder/import/templates/${encodeURIComponent(id)}`, { method: 'DELETE' });
      },
      recordImportJob: async (payload: any): Promise<any> => {
        return this.request('/elearning/builder/import/jobs', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },
      saveValidation: async (assessmentId: string, payload: any): Promise<any> => {
        return this.request(`/elearning/builder/assessments/${encodeURIComponent(assessmentId)}/validate`, {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },
      approveAssessment: async (assessmentId: string, approvalStatus: 'approved' | 'published' | 'reviewed'): Promise<any> => {
        return this.request(`/elearning/builder/assessments/${encodeURIComponent(assessmentId)}/approve`, {
          method: 'POST',
          body: JSON.stringify({ approvalStatus })
        });
      }
    },
    rewardsEval: {
      getCatalog: async (ageGroup?: string): Promise<any> => {
        const qs = ageGroup ? `?ageGroup=${encodeURIComponent(ageGroup)}` : '';
        return this.request(`/elearning/rewards-eval/catalog${qs}`);
      },
      getAdminConfig: async (): Promise<any> => {
        return this.request('/elearning/rewards-eval/admin/config');
      },
      upsertCatalogItem: async (item: any): Promise<any> => {
        return this.request('/elearning/rewards-eval/admin/catalog', {
          method: 'POST',
          body: JSON.stringify(item)
        });
      },
      saveAdminConfig: async (payload: { evalConfig?: any; emailTemplates?: any }): Promise<any> => {
        return this.request('/elearning/rewards-eval/admin/config', {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      },
      getLinkedParents: async (studentId: string): Promise<any[]> => {
        const res = await this.request<{ success: boolean; parents: any[] }>(
          `/elearning/rewards-eval/students/${encodeURIComponent(studentId)}/linked-parents`
        );
        return res.parents || [];
      },
      getStudentHistory: async (studentId: string): Promise<any> => {
        return this.request(`/elearning/rewards-eval/students/${encodeURIComponent(studentId)}/history`);
      },
      saveEvaluation: async (payload: any): Promise<any> => {
        return this.request('/elearning/rewards-eval/evaluations', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },
      publishEvaluation: async (evaluationId: string, payload?: any): Promise<any> => {
        return this.request(`/elearning/rewards-eval/evaluations/${encodeURIComponent(evaluationId)}/publish`, {
          method: 'POST',
          body: JSON.stringify(payload || {})
        });
      },
      sendSurpriseAppreciation: async (payload: any): Promise<any> => {
        return this.request('/elearning/rewards-eval/rewards/surprise', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },
      markRewardSeen: async (rewardId: string): Promise<any> => {
        return this.request(`/elearning/rewards-eval/rewards/${encodeURIComponent(rewardId)}/seen`, {
          method: 'POST'
        });
      },
      getNotificationQueue: async (): Promise<any[]> => {
        const res = await this.request<{ success: boolean; queue: any[] }>('/elearning/rewards-eval/notifications/queue');
        return res.queue || [];
      },
      retryNotification: async (id: string): Promise<any> => {
        return this.request(`/elearning/rewards-eval/notifications/${encodeURIComponent(id)}/retry`, {
          method: 'POST'
        });
      },
      draftMotivation: async (payload: any): Promise<any> => {
        return this.request('/elearning/rewards-eval/ai/draft-motivation', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }
    }
  };

  public links = {
    getMyPortalLock: async (): Promise<{
      success: boolean;
      hasGuardianLink: boolean;
      portalLocked: boolean;
      updatedByName?: string | null;
      updatedByRole?: string | null;
    }> => {
      return this.request('/links/my-portal-lock');
    },
    setStudentPortalLock: async (studentId: string, locked: boolean): Promise<any> => {
      return this.request('/links/student-portal-lock', {
        method: 'POST',
        body: JSON.stringify({ studentId, locked })
      });
    }
  };

  public quotaRecovery = {
    getMyStatus: async (): Promise<any> => {
      return this.request('/quota-recovery/me');
    },
    requestTask: async (configId?: string): Promise<any> => {
      return this.request('/quota-recovery/request', {
        method: 'POST',
        body: JSON.stringify({ configId })
      });
    },
    startAttempt: async (assignmentId: string): Promise<any> => {
      return this.request(`/quota-recovery/assignments/${encodeURIComponent(assignmentId)}/start`, {
        method: 'POST'
      });
    },
    submitAttempt: async (assignmentId: string, answers: Record<string, string>, clientRequestId?: string): Promise<any> => {
      return this.request(`/quota-recovery/assignments/${encodeURIComponent(assignmentId)}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers, clientRequestId })
      });
    },
    getLinkedStudentsProgress: async (): Promise<any> => {
      return this.request('/quota-recovery/linked-students');
    },
    admin: {
      listConfigs: async (): Promise<any> => this.request('/admin/quota-recovery/configs'),
      getCatalog: async (): Promise<any> => this.request('/admin/quota-recovery/catalog'),
      saveConfig: async (payload: any): Promise<any> =>
        this.request('/admin/quota-recovery/configs', {
          method: 'POST',
          body: JSON.stringify(payload)
        }),
      updateConfig: async (id: string, payload: any): Promise<any> =>
        this.request(`/admin/quota-recovery/configs/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        }),
      getMonitoring: async (params?: Record<string, string | number | undefined>): Promise<any> => {
        const sp = new URLSearchParams();
        if (params) {
          for (const [k, v] of Object.entries(params)) {
            if (v !== undefined && v !== '') sp.set(k, String(v));
          }
        }
        const qs = sp.toString() ? `?${sp.toString()}` : '';
        return this.request(`/admin/quota-recovery/monitoring${qs}`);
      },
      resetAttempts: async (assignmentId: string, payload: { extraAttempts?: number; resetToZero?: boolean }): Promise<any> =>
        this.request(`/admin/quota-recovery/assignments/${encodeURIComponent(assignmentId)}/reset-attempts`, {
          method: 'POST',
          body: JSON.stringify(payload)
        }),
      authorizeRepeat: async (userId: string, configId?: string): Promise<any> =>
        this.request(`/admin/quota-recovery/users/${encodeURIComponent(userId)}/authorize-repeat`, {
          method: 'POST',
          body: JSON.stringify({ configId })
        }),
      adjustUserQuota: async (userId: string, amount: number, reason: string): Promise<any> =>
        this.request(`/admin/quota-recovery/users/${encodeURIComponent(userId)}/adjust-quota`, {
          method: 'POST',
          body: JSON.stringify({ amount, reason })
        }),
      getTransactions: async (params?: { userId?: string; transactionType?: string; limit?: number; offset?: number }): Promise<any> => {
        const sp = new URLSearchParams();
        if (params?.userId) sp.set('userId', params.userId);
        if (params?.transactionType) sp.set('transactionType', params.transactionType);
        if (params?.limit) sp.set('limit', String(params.limit));
        if (params?.offset) sp.set('offset', String(params.offset));
        const qs = sp.toString() ? `?${sp.toString()}` : '';
        return this.request(`/admin/quota-recovery/transactions${qs}`);
      },
      getAuditLogs: async (params?: { eventType?: string; targetUserId?: string; limit?: number; offset?: number }): Promise<any> => {
        const sp = new URLSearchParams();
        if (params?.eventType) sp.set('eventType', params.eventType);
        if (params?.targetUserId) sp.set('targetUserId', params.targetUserId);
        if (params?.limit) sp.set('limit', String(params.limit));
        if (params?.offset) sp.set('offset', String(params.offset));
        const qs = sp.toString() ? `?${sp.toString()}` : '';
        return this.request(`/admin/quota-recovery/audit-logs${qs}`);
      }
    }
  };

  virtualAssistant = {
    getConfig: async (): Promise<any> => this.request('/assistant/config'),
    chat: async (payload: {
      message: string;
      conversationId?: string | null;
      pageContext?: { portal?: string; tab?: string; pageTitle?: string; moduleName?: string; isPublic?: boolean };
      explainPage?: boolean;
    }): Promise<any> =>
      this.request('/assistant/chat', {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    getConversations: async (): Promise<any> => this.request('/assistant/conversations'),
    getConversationMessages: async (conversationId: string): Promise<any> =>
      this.request(`/assistant/conversations/${encodeURIComponent(conversationId)}/messages`),
    submitFeedback: async (payload: {
      feedbackCategory?: 'chatbot_helpfulness' | 'app_effectiveness' | 'both' | 'unanswered';
      appEffectivenessScore?: number | null;
      appEffectivenessStars?: number | null;
      ratingType?: 'numeric_10' | 'stars_5' | 'both';
      chatbotHelpfulness?: 'yes' | 'partially' | 'no' | null;
      chatbotStarRating?: number | null;
      comments?: string;
      relatedModule?: string;
      conversationId?: string | null;
      messageId?: string | null;
      alsoCreateTicket?: boolean;
    }): Promise<any> =>
      this.request('/assistant/feedback', {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    admin: {
      getOverview: async (): Promise<any> => this.request('/admin/assistant/overview'),
      updateConfig: async (patch: any): Promise<any> =>
        this.request('/admin/assistant/config', {
          method: 'PUT',
          body: JSON.stringify(patch)
        }),
      resetModelQuotas: async (): Promise<any> =>
        this.request('/admin/assistant/models/reset-quotas', {
          method: 'POST'
        }),
      reindexKnowledge: async (force = false): Promise<any> =>
        this.request('/admin/assistant/knowledge/reindex', {
          method: 'POST',
          body: JSON.stringify({ force })
        }),
      saveDocument: async (payload: {
        id?: string;
        docName: string;
        moduleName?: string;
        allowedRoles?: string[];
        rawContent: string;
        enabled?: boolean;
      }): Promise<any> =>
        this.request('/admin/assistant/knowledge/documents', {
          method: 'POST',
          body: JSON.stringify(payload)
        }),
      toggleDocument: async (id: string, enabled: boolean): Promise<any> =>
        this.request(`/admin/assistant/knowledge/documents/${encodeURIComponent(id)}/toggle`, {
          method: 'PUT',
          body: JSON.stringify({ enabled })
        }),
      reviewFeedback: async (id: string, reviewStatus: string, adminNotes: string): Promise<any> =>
        this.request(`/admin/assistant/feedback/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify({ reviewStatus, adminNotes })
        }),
      resolveUnanswered: async (
        id: string,
        reviewStatus: string,
        resolutionNote: string,
        linkedDocumentId?: string | null
      ): Promise<any> =>
        this.request(`/admin/assistant/unanswered/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify({ reviewStatus, resolutionNote, linkedDocumentId: linkedDocumentId ?? null })
        })
    }
  };

  aiVideo = {
    getQuota: async (): Promise<any> => this.request('/ai-video/quota'),
    generate: async (payload: {
      taskId?: string;
      topic: string;
      script?: string;
      style?: string;
      manualSourceUrl?: string;
    }): Promise<any> =>
      this.request('/ai-video/generate', {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    getJob: async (jobId: string): Promise<any> =>
      this.request(`/ai-video/jobs/${encodeURIComponent(jobId)}`),
    getTaskVideo: async (taskId: string): Promise<any> =>
      this.request(`/ai-video/task/${encodeURIComponent(taskId)}`),
    admin: {
      getOverview: async (): Promise<any> => this.request('/admin/ai-video/overview'),
      updateSettings: async (patch: {
        enabled?: boolean;
        dailyLimitPerUser?: number;
        maxRetries?: number;
        storageProvider?: string;
      }): Promise<any> =>
        this.request('/admin/ai-video/settings', {
          method: 'PUT',
          body: JSON.stringify(patch)
        }),
      saveProvider: async (payload: any): Promise<any> =>
        this.request('/admin/ai-video/providers', {
          method: 'POST',
          body: JSON.stringify(payload)
        }),
      resetProviderQuota: async (providerCode: string): Promise<any> =>
        this.request(`/admin/ai-video/providers/${encodeURIComponent(providerCode)}/reset-quota`, {
          method: 'POST'
        }),
      saveStorageProvider: async (payload: any): Promise<any> =>
        this.request('/admin/ai-video/storage-providers', {
          method: 'POST',
          body: JSON.stringify(payload)
        })
    }
  };

  dailyLearning = {
    getMenu: async (params: { ageCohort?: string; pathway?: string; examId?: string }): Promise<any> => {
      const sp = new URLSearchParams();
      if (params.ageCohort) sp.set('ageCohort', params.ageCohort);
      if (params.pathway) sp.set('pathway', params.pathway);
      if (params.examId) sp.set('examId', params.examId);
      return this.request(`/daily-learning/menu?${sp.toString()}`);
    },
    getQuota: async (ageCohort?: string): Promise<any> =>
      this.request(`/daily-learning/quota${ageCohort ? `?ageCohort=${encodeURIComponent(ageCohort)}` : ''}`),
    generate: async (payload: any): Promise<any> =>
      this.request('/daily-learning/generate', {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    admin: {
      getOverview: async (): Promise<any> => this.request('/admin/daily-learning/overview'),
      saveSchedule: async (payload: any): Promise<any> =>
        this.request('/admin/daily-learning/schedules', { method: 'POST', body: JSON.stringify(payload) }),
      saveTopic: async (payload: any): Promise<any> =>
        this.request('/admin/daily-learning/topics', { method: 'POST', body: JSON.stringify(payload) }),
      updateQuota: async (id: string, patch: any): Promise<any> =>
        this.request(`/admin/daily-learning/quotas/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(patch) }),
      preview: async (payload: any): Promise<any> =>
        this.request('/admin/daily-learning/preview', { method: 'POST', body: JSON.stringify(payload) })
    }
  };

  backup = {
    listTables: async (): Promise<any> => this.request('/admin/backup/tables'),
    getHistory: async (): Promise<any> => this.request('/admin/backup/history'),
    getResourceMonitor: async (): Promise<any> => this.request('/admin/system/resources'),
    create: async (payload: { backupType: string; exportFormat: string; selectedTables?: string[] }): Promise<any> =>
      this.request('/admin/backup/create', { method: 'POST', body: JSON.stringify(payload) }),
    download: async (id: string): Promise<void> => {
      const token = this.getToken();
      const res = await fetch(`/api/admin/backup/download/${encodeURIComponent(id)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error('Failed to download backup.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      try {
        const a = document.createElement('a');
        a.href = url;
        a.download = `edubridge_backup_${id}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    restore: async (payload: any): Promise<any> =>
      this.request('/admin/backup/restore', { method: 'POST', body: JSON.stringify(payload) })
  };

  framework = {
    getConfigs: async (): Promise<any> => this.request('/framework/configs'),
    checkEligibility: async (payload: any): Promise<any> =>
      this.request('/framework/eligibility-check', { method: 'POST', body: JSON.stringify(payload) }),
    evaluateProgression: async (payload: any): Promise<any> =>
      this.request('/framework/progression', { method: 'POST', body: JSON.stringify(payload) }),
    admin: {
      getOverview: async (): Promise<any> => this.request('/admin/framework/overview'),
      updateCohort: async (id: string, patch: any): Promise<any> =>
        this.request(`/admin/framework/cohorts/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(patch)
        })
    }
  };

  family = {
    getOverview: async (period: 'week' | 'month' | 'quarter' = 'month'): Promise<any> =>
      this.request(`/family/overview?period=${encodeURIComponent(period)}`),
    getChallenges: async (): Promise<any> => this.request('/family/challenges'),
    createChallenge: async (payload: any): Promise<any> =>
      this.request('/family/challenges', { method: 'POST', body: JSON.stringify(payload) }),
    contribute: async (challengeId: string, payload: any): Promise<any> =>
      this.request(`/family/challenges/${encodeURIComponent(challengeId)}/contribute`, {
        method: 'POST',
        body: JSON.stringify(payload)
      })
  };
}

export const apiService = new ApiService();

