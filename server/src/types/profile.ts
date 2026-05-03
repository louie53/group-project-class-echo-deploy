export interface ProfileDashboardStats {
  focusHours: string;
  breakHours: string;
  studyStreakDays: string;
  tasksDone: string;
}

export interface ProfileWeeklyStudyItem {
  day: string;
  focus: number;
  break: number;
}

export interface ProfileFocusVsRest {
  focusPercent: string;
  focusTime: string;
  restTime: string;
  totalTime: string;
}

export interface ProfileRecentSession {
  date: string;
  study: string;
  breakTime: string;
}

export interface ProfileAchievement {
  id: string;
  title: string;
  subtitle: string;
  image: string;
}

export interface ProfileDashboard {
  stats: ProfileDashboardStats;
  weeklyStudy: ProfileWeeklyStudyItem[];
  focusVsRest: ProfileFocusVsRest;
  recentSessions: ProfileRecentSession[];
  achievements: ProfileAchievement[];
}
