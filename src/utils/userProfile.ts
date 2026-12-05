import { UserAccount, UserProfile, AgeCohortId } from '../types';

export function calculateAge(dobString?: string): number {
  if (!dobString) return 20;
  try {
    const birth = new Date(dobString);
    if (isNaN(birth.getTime())) return 20;
    const now = new Date();
    let age = now.getFullYear() - birth.getFullYear();
    const m = now.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
      age--;
    }
    return age >= 0 ? age : 0;
  } catch {
    return 20;
  }
}

export function calculateCohortFromDob(dobString?: string): AgeCohortId {
  const age = calculateAge(dobString);
  if (age <= 8) return 'early';
  if (age <= 14) return 'junior';
  if (age <= 24) return 'academy';
  if (age <= 54) return 'pro';
  return 'senior';
}

export function calculateEducationLevel(dobString?: string): string {
  const age = calculateAge(dobString);
  if (age <= 8) return 'Early Primary & Phonics (Ages 5–8)';
  if (age <= 14) return 'Elementary & Middle School (Ages 9–14)';
  if (age <= 24) return 'High School & College Prep (Ages 15–24)';
  if (age <= 54) return 'Professional & Career Fluency (Ages 25–54)';
  return 'Golden Age & Lifelong Learning (Ages 55+)';
}

export function userAccountToProfile(user: UserAccount): UserProfile {
  const prefs = (user.preferences || {}) as Partial<UserAccount['preferences']>;
  const stats = (user.profileStats || {}) as Partial<UserAccount['profileStats']>;

  // Date of Birth (DOB) is the authoritative single source of truth for age cohort and education level
  const cohort: AgeCohortId = user.dateOfBirth
    ? calculateCohortFromDob(user.dateOfBirth)
    : (prefs.ageCohort || 'academy');

  const educationLevel: string = user.dateOfBirth
    ? calculateEducationLevel(user.dateOfBirth)
    : (prefs.educationLevel || calculateEducationLevel(undefined));

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    currentStreak: stats.currentStreak ?? 0,
    highestStreak: stats.highestStreak ?? 0,
    xp: stats.xp ?? 0,
    level: stats.level ?? 1,
    league: stats.league || 'Bronze',
    hearts: stats.hearts ?? 5,
    maxHearts: stats.maxHearts ?? 5,
    dailyGoalXp: prefs.dailyGoalXp ?? 50,
    todayXp: stats.todayXp ?? 0,
    targetExam: prefs.targetExam,
    targetExamDate: prefs.targetExamDate,
    targetBand: prefs.targetBand,
    targetListeningBand: prefs.targetListeningBand,
    targetReadingBand: prefs.targetReadingBand,
    targetWritingBand: prefs.targetWritingBand,
    targetSpeakingBand: prefs.targetSpeakingBand,
    targetCareer: prefs.targetCareer,
    joinedDate: user.createdAt,
    preferredLanguage: prefs.preferredLanguage || 'Spanish',
    dateOfBirth: user.dateOfBirth,
    ageCohort: cohort,
    educationLevel: educationLevel,
    simplifiedInterface: prefs.simplifiedInterface !== undefined
      ? prefs.simplifiedInterface
      : (cohort === 'early' || cohort === 'junior'),
    visibleModules: prefs.visibleModules,
    personaVoice: prefs.personaVoice,
    colorScheme: prefs.colorScheme,
    enableQuickUserSwitch: Boolean(prefs.enableQuickUserSwitch)
  };
}

