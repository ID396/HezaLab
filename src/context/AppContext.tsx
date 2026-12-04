import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  UserRole,
  ScreenRoute,
  Subject,
  Experiment,
  StudentProfile,
  Classroom,
  Assignment,
  StudentProgressRecord,
  VRDevice,
  OfflinePackage
} from '../types';
import { EXPERIMENTS_DATA, INITIAL_OFFLINE_PACKAGES } from '../data/mockData';
import { readStoredValue, writeStoredValue } from '../utils/storage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const experimentModuleLoaders = import.meta.glob('../components/experiments/**/*.tsx');

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning';
}

interface ProfileRow {
  id: string;
  full_name: string;
  role: UserRole;
  requested_role: UserRole;
  role_approved: boolean;
  grade_level: string;
  school_name: string;
  total_xp: number;
  streak_days: number;
}

interface SignUpDetails {
  email: string;
  password: string;
  fullName: string;
  requestedRole: UserRole;
  gradeLevel: string;
  schoolName: string;
}

interface AppContextType {
  role: UserRole;
  requestedRole: UserRole;
  setRequestedRole: (role: UserRole) => void;
  isAuthenticated: boolean;
  isPasswordRecovery: boolean;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  dataLoading: boolean;
  dataError: string | null;
  supabaseConfigured: boolean;
  accountEmail: string;
  signIn: (email: string, password: string) => Promise<UserRole>;
  signUp: (details: SignUpDetails) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  signOut: () => Promise<void>;
  route: ScreenRoute;
  setRoute: (route: ScreenRoute) => void;
  selectedExperimentId: string;
  setSelectedExperimentId: (id: string) => void;
  selectedSubject: Subject;
  setSelectedSubject: (subject: Subject) => void;
  openSubjectLab: (subject: Subject) => void;
  experiments: Experiment[];
  studentProfile: StudentProfile;
  classrooms: Classroom[];
  assignments: Assignment[];
  studentProgress: StudentProgressRecord[];
  vrDevices: VRDevice[];
  offlinePackages: OfflinePackage[];
  isOfflineSimulated: boolean;
  offlineSyncQueue: StudentProgressRecord[];
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  toasts: Toast[];
  showToast: (message: string, type?: 'success' | 'info' | 'warning') => void;
  completeExperiment: (experimentId: string, score: number, observations: string) => void;
  createAssignment: (newAssignment: Omit<Assignment, 'id' | 'status' | 'completedCount'>) => Promise<boolean>;
  createClassroom: (details: { name: string; grade: string; subject: Subject }) => Promise<boolean>;
  joinClassroom: (inviteCode: string) => Promise<boolean>;
  getClassroomInviteCode: (classroomId: string) => Promise<string>;
  updateAccount: (details: { fullName: string; gradeLevel: string }) => Promise<boolean>;
  updateProgressFeedback: (recordId: string, feedback: string) => Promise<boolean>;
  toggleDeviceStatus: (deviceId: string) => void;
  registerDevice: (device: { name: string; type: VRDevice['type']; serial: string; room: string; batteryPct: number }) => Promise<boolean>;
  togglePackageDownload: (packageId: string) => void;
  syncOfflineData: () => Promise<void>;
  reloadAppData: () => Promise<void>;
  startExperiment: (experimentId: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const getRouteFromLocation = (): ScreenRoute => {
  const [path, experimentId] = window.location.pathname.split('/').filter(Boolean);
  const routes: ScreenRoute[] = [
    'landing', 'student', 'lab', 'experiments', 'teacher', 'school',
    'immersive', 'offline', 'auth', 'account', 'not-found'
  ];
  if (!path) return 'landing';
  if (path === 'lab' && experimentId) {
    if (EXPERIMENTS_DATA.some(experiment => experiment.id === experimentId)) {
      return 'lab';
    }
    return 'not-found';
  }
  return routes.includes(path as ScreenRoute) ? (path as ScreenRoute) : 'not-found';
};

const makeStudentProfile = (profile: ProfileRow, records: StudentProgressRecord[]): StudentProfile => ({
  id: profile.id,
  name: profile.full_name || 'Student',
  avatar: '',
  gradeLevel: profile.grade_level,
  school: profile.school_name,
  streakDays: profile.streak_days,
  totalXp: profile.total_xp,
  completedExperimentIds: [...new Set(
    records.filter(record => record.studentId === profile.id).map(record => record.experimentId)
  )],
  achievements: [
    ...(new Set(records.filter(record => record.studentId === profile.id).map(record => record.experimentId)).size > 0
      ? [{
          id: 'first-investigation',
          title: 'First Investigation',
          description: 'Completed your first virtual practical.',
          subject: 'general' as const,
          unlockedAt: records.find(record => record.studentId === profile.id)?.completedAt,
          icon: 'FlaskConical'
        }]
      : []),
    ...(records.some(record => record.studentId === profile.id && record.score >= 90)
      ? [{
          id: 'precision-investigator',
          title: 'Precision Investigator',
          description: 'Scored 90% or higher on a practical assessment.',
          subject: 'general' as const,
          unlockedAt: records.find(record => record.studentId === profile.id && record.score >= 90)?.completedAt,
          icon: 'Award'
        }]
      : []),
    ...(new Set(records.filter(record => record.studentId === profile.id).map(record => record.subject)).size === 3
      ? [{
          id: 'three-subject-explorer',
          title: 'Three-Subject Explorer',
          description: 'Recorded practical results in physics, chemistry, and biology.',
          subject: 'general' as const,
          unlockedAt: records[0]?.completedAt,
          icon: 'Sparkles'
        }]
      : [])
  ]
});

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    (window.location.hash.includes('type=recovery') || window.location.search.includes('type=recovery'))
  );
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [roleRequest, setRoleRequest] = useState<UserRole>('student');
  const [route, setRouteState] = useState<ScreenRoute>(() =>
    typeof window === 'undefined' ? 'landing' : getRouteFromLocation()
  );
  const [selectedExperimentId, setSelectedExperimentId] = useState<string>(() => {
    if (typeof window === 'undefined') return 'physics-ohms-law';
    const experimentId = window.location.pathname.split('/').filter(Boolean)[1];
    return EXPERIMENTS_DATA.some(experiment => experiment.id === experimentId)
      ? experimentId
      : 'physics-ohms-law';
  });
  const [selectedSubject, setSelectedSubject] = useState<Subject>('physics');
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    readStoredValue<'light' | 'dark'>('hezalab_theme', 'light')
  );
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [studentProgress, setStudentProgress] = useState<StudentProgressRecord[]>([]);
  const [vrDevices, setVrDevices] = useState<VRDevice[]>([]);
  const [offlinePackages, setOfflinePackages] = useState<OfflinePackage[]>(() =>
    readStoredValue('hezalab_offline_packages_v2', INITIAL_OFFLINE_PACKAGES.map(item => ({ ...item, isDownloaded: false })))
  );
  const [offlineSyncQueue, setOfflineSyncQueue] = useState<StudentProgressRecord[]>(() =>
    []
  );
  const activeUserIdRef = useRef<string | null>(null);
  const initialLoadStartedRef = useRef<string | null>(null);
  const [isOfflineSimulated, setIsOfflineSimulated] = useState<boolean>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine
  );
  const [toasts, setToasts] = useState<Toast[]>([]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const showToast = (message: string, type: Toast['type'] = 'success') => {
    const id = crypto.randomUUID();
    setToasts(current => [...current, { id, message, type }]);
    window.setTimeout(() => setToasts(current => current.filter(toast => toast.id !== id)), 4000);
  };

  const clearPrivateData = useCallback(() => {
    setProfile(null);
    setClassrooms([]);
    setAssignments([]);
    setStudentProgress([]);
    setVrDevices([]);
    setOfflineSyncQueue([]);
  }, []);

  const loadAuthenticatedData = useCallback(async (userId: string) => {
    if (!supabase || activeUserIdRef.current !== userId) return;
    setDataLoading(true);
    setDataError(null);
    try {
      const [profileResult, classroomResult, assignmentResult, progressResult, deviceResult, memberResult] =
        await Promise.all([
          supabase.from('profiles').select('id,full_name,role,requested_role,role_approved,grade_level,school_name,total_xp,streak_days').eq('id', userId).single(),
          supabase.from('classrooms').select('id,name,grade,subject,owner_id,school_name').order('created_at', { ascending: false }),
          supabase.from('assignments').select('id,title,classroom_id,experiment_id,due_date,status,instructions,assigned_count,completed_count,created_by').order('due_date', { ascending: true }),
          supabase.from('progress_records').select('id,student_id,experiment_id,experiment_title,subject,completed_at,score,observations,teacher_feedback').order('completed_at', { ascending: false }),
          supabase.from('vr_devices').select('id,name,type,serial,battery_pct,status,room,assigned_student,owner_id').order('created_at', { ascending: false }),
          supabase.from('classroom_members').select('classroom_id,student_id')
        ]);

      const resultErrors = [profileResult, classroomResult, assignmentResult, progressResult, deviceResult, memberResult]
        .map(result => result.error)
        .filter(Boolean);
      if (resultErrors.length) throw resultErrors[0];
      if (activeUserIdRef.current !== userId) return;

      const profileRow = profileResult.data as ProfileRow;
      const records = (progressResult.data ?? []).map((row: Record<string, unknown>) => ({
        id: String(row.id),
        studentId: String(row.student_id),
        studentName: '',
        experimentId: String(row.experiment_id),
        experimentTitle: String(row.experiment_title),
        subject: row.subject as Subject,
        completedAt: String(row.completed_at),
        score: Number(row.score),
        observations: String(row.observations ?? ''),
        teacherFeedback: typeof row.teacher_feedback === 'string' ? row.teacher_feedback : undefined
      }));
      const studentIds = [...new Set(records.map(record => record.studentId))];
      const profileNamesResult = studentIds.length
        ? await supabase.from('profiles').select('id,full_name').in('id', studentIds)
        : { data: [], error: null };
      if (profileNamesResult.error) throw profileNamesResult.error;
      const studentNames = new Map((profileNamesResult.data ?? []).map(row => [row.id, row.full_name]));
      records.forEach(record => {
        record.studentName = studentNames.get(record.studentId) ?? 'Student';
      });
      const memberCounts = new Map<string, number>();
      const memberIds = new Map<string, string[]>();
      for (const member of memberResult.data ?? []) {
        memberCounts.set(member.classroom_id, (memberCounts.get(member.classroom_id) ?? 0) + 1);
        memberIds.set(member.classroom_id, [
          ...(memberIds.get(member.classroom_id) ?? []),
          member.student_id
        ]);
      }

      setProfile(profileRow);
      setOfflineSyncQueue(readStoredValue(`hezalab_offline_sync_queue_${userId}`, []));
      setStudentProgress(records);
      setClassrooms((classroomResult.data ?? []).map(row => {
        const ids = memberIds.get(row.id) ?? [];
        const classRecords = records.filter(record => ids.includes(record.studentId));
        const averageScore = classRecords.length
          ? Math.round(classRecords.reduce((sum, record) => sum + record.score, 0) / classRecords.length)
          : 0;
        const classAssignments = (assignmentResult.data ?? []).filter(assignment => assignment.classroom_id === row.id);
        const assignedCount = classAssignments.reduce((sum, assignment) => sum + Number(assignment.assigned_count), 0);
        const completedCount = classAssignments.reduce((sum, assignment) => sum + Number(assignment.completed_count), 0);
        return {
          id: row.id,
          name: row.name,
          grade: row.grade,
          subject: row.subject as Subject,
          studentCount: memberCounts.get(row.id) ?? 0,
          averageScore,
          completionRate: assignedCount ? Math.round((completedCount / assignedCount) * 100) : 0,
          memberStudentIds: ids
        };
      }));
      setAssignments((assignmentResult.data ?? []).map(row => ({
        id: row.id,
        title: row.title,
        classroomId: row.classroom_id,
        experimentId: row.experiment_id,
        dueDate: row.due_date,
        status: row.status === 'active' && row.due_date < new Date().toISOString().slice(0, 10)
          ? 'overdue'
          : row.status,
        instructions: row.instructions,
        assignedCount: row.assigned_count,
        completedCount: row.completed_count
      })));
      setVrDevices((deviceResult.data ?? []).map(row => ({
        id: row.id,
        name: row.name,
        type: row.type as VRDevice['type'],
        serial: row.serial,
        batteryPct: row.battery_pct,
        status: row.status as VRDevice['status'],
        room: row.room,
        assignedStudent: row.assigned_student ?? undefined
      })));
    } catch (error) {
      if (activeUserIdRef.current !== userId) return;
      const message = error instanceof Error ? error.message : 'Unable to load your Supabase workspace.';
      setDataError(message);
      showToast(message, 'warning');
    } finally {
      if (activeUserIdRef.current === userId) setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    writeStoredValue('hezalab_theme', theme);
  }, [theme]);

  useEffect(() => {
    writeStoredValue('hezalab_offline_packages_v2', offlinePackages);
  }, [offlinePackages]);
  useEffect(() => {
    if (session?.user.id) {
      writeStoredValue(`hezalab_offline_sync_queue_${session.user.id}`, offlineSyncQueue);
    }
  }, [offlineSyncQueue, session?.user.id]);

  useEffect(() => {
    const handleOnline = () => setIsOfflineSimulated(false);
    const handleOffline = () => setIsOfflineSimulated(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const syncRoute = () => {
      setRouteState(getRouteFromLocation());
      const experimentId = window.location.pathname.split('/').filter(Boolean)[1];
      if (EXPERIMENTS_DATA.some(experiment => experiment.id === experimentId)) {
        setSelectedExperimentId(experimentId);
      }
    };
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }
    const handleSessionChange = (event: string, nextSession: Session | null) => {
      setSession(nextSession);
      setAuthError(null);
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
        setRouteState('auth');
      }
      const nextUserId = nextSession?.user.id ?? null;
      if (activeUserIdRef.current !== nextUserId) {
        activeUserIdRef.current = nextUserId;
        initialLoadStartedRef.current = null;
        clearPrivateData();
        if (nextUserId) {
          setOfflineSyncQueue(readStoredValue(`hezalab_offline_sync_queue_${nextUserId}`, []));
        }
      }
      if (nextSession?.user) {
        if (initialLoadStartedRef.current !== nextSession.user.id) {
          initialLoadStartedRef.current = nextSession.user.id;
          setDataLoading(true);
          window.setTimeout(() => void loadAuthenticatedData(nextSession.user.id), 0);
        }
      } else {
        clearPrivateData();
        setDataLoading(false);
      }
      setAuthLoading(false);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      handleSessionChange(event, nextSession);
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      handleSessionChange('INITIAL_SESSION', data.session);
    }).catch(error => {
      setAuthError(error instanceof Error ? error.message : 'Could not restore your sign-in session.');
      setAuthLoading(false);
    });
    return () => subscription.unsubscribe();
  }, [clearPrivateData, loadAuthenticatedData]);

  const role: UserRole = profile?.role ?? 'student';
  const studentProfile = useMemo((): StudentProfile => profile
    ? makeStudentProfile(profile, studentProgress)
    : {
        id: '',
        name: '',
        avatar: '',
        gradeLevel: '',
        school: '',
        streakDays: 0,
        totalXp: 0,
        completedExperimentIds: [],
        achievements: []
      }, [profile, studentProgress]);

  const setRoute = (nextRoute: ScreenRoute) => {
    setRouteState(nextRoute);
    const path = nextRoute === 'landing' ? '/' : `/${nextRoute}`;
    if (`${window.location.pathname}${window.location.search}` !== path) {
      window.history.pushState({ route: nextRoute }, '', path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const signIn = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError(error.message);
      throw error;
    }
    const { data: accountProfile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .single();
    if (profileError) throw profileError;
    return accountProfile.role as UserRole;
  };

  const signUp = async (details: SignUpDetails): Promise<boolean> => {
    if (!supabase) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    setAuthError(null);
    const { data, error } = await supabase.auth.signUp({
      email: details.email,
      password: details.password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth`,
        data: {
          full_name: details.fullName,
          requested_role: details.requestedRole,
          grade_level: details.gradeLevel,
          school_name: details.schoolName
        }
      }
    });
    if (error) {
      setAuthError(error.message);
      throw error;
    }
    setRoleRequest(details.requestedRole);
    return Boolean(data.session);
  };

  const sendPasswordReset = async (email: string) => {
    if (!supabase) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    setAuthError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth`
    });
    if (error) {
      setAuthError(error.message);
      throw error;
    }
  };

  const updatePassword = async (password: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    setAuthError(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setAuthError(error.message);
      throw error;
    }
    setIsPasswordRecovery(false);
    if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const signOut = async () => {
    if (!supabase) return;
    setAuthError(null);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(error.message);
      showToast(`Could not sign out: ${error.message}`, 'warning');
      return;
    }
    setIsPasswordRecovery(false);
    setRoute('landing');
    showToast('Signed out successfully.', 'info');
  };

  const startExperiment = (experimentId: string) => {
    const experiment = EXPERIMENTS_DATA.find(item => item.id === experimentId);
    if (!experiment) return;
    setSelectedExperimentId(experiment.id);
    setSelectedSubject(experiment.subject);
    setRouteState('lab');
    window.history.pushState({ route: 'lab', experimentId }, '', `/lab/${experimentId}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSubjectLab = (subject: Subject) => {
    const experiment = EXPERIMENTS_DATA.find(item => item.subject === subject);
    if (experiment) {
      startExperiment(experiment.id);
      return;
    }
    setSelectedSubject(subject);
    setRoute('lab');
  };

  const completeExperiment = (experimentId: string, score: number, observations: string) => {
    const experiment = EXPERIMENTS_DATA.find(item => item.id === experimentId);
    if (!experiment || !session?.user || !supabase) {
      showToast('Sign in with a configured Supabase project to save lab results.', 'warning');
      return;
    }
    const record: StudentProgressRecord = {
      id: crypto.randomUUID(),
      studentId: session.user.id,
      studentName: profile?.full_name ?? '',
      experimentId,
      experimentTitle: experiment.title,
      subject: experiment.subject,
      completedAt: new Date().toISOString().slice(0, 10),
      score,
      observations,
      teacherFeedback: score >= 90 ? 'Exceptional precision in scientific procedure.' : 'Good attempt. Review the quiz notes for deeper insights.'
    };
    if (isOfflineSimulated) {
      setOfflineSyncQueue(current => [...current, record]);
      showToast('Saved locally. Sync when internet is available.', 'warning');
      return;
    }
    void (async () => {
      try {
        const { error } = await supabase.rpc('submit_experiment_result', {
          p_client_record_id: record.id,
          p_experiment_id: experiment.id,
          p_score: score,
          p_observations: observations
        });
        if (error) throw error;
        showToast('Experiment result saved to your account.', 'success');
        await loadAuthenticatedData(session.user.id);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not save your lab result.';
        setOfflineSyncQueue(current => current.some(item => item.id === record.id) ? current : [...current, record]);
        showToast(`${message} Result saved locally to retry sync.`, 'warning');
      }
    })();
  };

  const createAssignment = async (
    newAssignment: Omit<Assignment, 'id' | 'status' | 'completedCount'>
  ): Promise<boolean> => {
    if (!supabase || !session?.user) {
      showToast('Sign in to create assignments.', 'warning');
      return false;
    }
    const { error } = await supabase.from('assignments').insert({
      title: newAssignment.title,
      classroom_id: newAssignment.classroomId,
      experiment_id: newAssignment.experimentId,
      due_date: newAssignment.dueDate,
      instructions: newAssignment.instructions,
      assigned_count: newAssignment.assignedCount,
      created_by: session.user.id
    });
    if (error) {
      showToast(`Could not publish assignment: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Assignment published.', 'success');
    return true;
  };

  const createClassroom = async (details: { name: string; grade: string; subject: Subject }) => {
    if (!supabase || !session?.user || !profile) {
      showToast('Sign in before creating a classroom.', 'warning');
      return false;
    }
    const { error } = await supabase.from('classrooms').insert({
      name: details.name.trim(),
      grade: details.grade.trim(),
      subject: details.subject,
      owner_id: session.user.id,
      school_name: profile.school_name
    });
    if (error) {
      showToast(`Could not create classroom: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Classroom created. Open its invite code to enroll students.', 'success');
    return true;
  };

  const joinClassroom = async (inviteCode: string) => {
    if (!supabase || !session?.user) {
      showToast('Sign in before joining a classroom.', 'warning');
      return false;
    }
    const { data, error } = await supabase.rpc('join_classroom_by_code', {
      p_invite_code: inviteCode.trim()
    });
    if (error) {
      showToast(`Could not join classroom: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast(`Joined ${data}.`, 'success');
    return true;
  };

  const getClassroomInviteCode = async (classroomId: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.rpc('get_classroom_invite_code', {
      p_classroom_id: classroomId
    });
    if (error) throw error;
    return data;
  };

  const updateAccount = async (details: { fullName: string; gradeLevel: string }) => {
    if (!supabase || !session?.user) return false;
    const { error } = await supabase.from('profiles').update({
      full_name: details.fullName.trim(),
      grade_level: details.gradeLevel.trim()
    }).eq('id', session.user.id);
    if (error) {
      showToast(`Could not update profile: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Profile updated.', 'success');
    return true;
  };

  const updateProgressFeedback = async (recordId: string, feedback: string) => {
    if (!supabase) return false;
    const { error } = await supabase
      .from('progress_records')
      .update({ teacher_feedback: feedback.trim() })
      .eq('id', recordId);
    if (error) {
      showToast(`Could not save feedback: ${error.message}`, 'warning');
      return false;
    }
    if (session?.user) await loadAuthenticatedData(session.user.id);
    showToast('Teacher feedback saved.', 'success');
    return true;
  };

  const toggleDeviceStatus = (deviceId: string) => {
    const device = vrDevices.find(item => item.id === deviceId);
    if (!device || !supabase) return;
    const nextStatus: VRDevice['status'] =
      device.status === 'available' ? 'in-use' : device.status === 'in-use' ? 'charging' : 'available';
    void supabase.from('vr_devices').update({ status: nextStatus }).eq('id', deviceId).then(({ error }) => {
      if (error) {
        showToast(`Could not update device: ${error.message}`, 'warning');
        return;
      }
      setVrDevices(current => current.map(item => item.id === deviceId ? { ...item, status: nextStatus } : item));
    });
  };

  const registerDevice = async (device: { name: string; type: VRDevice['type']; serial: string; room: string; batteryPct: number }) => {
    if (!supabase || !session?.user || role !== 'school') {
      showToast('Approved school administrator access is required to register equipment.', 'warning');
      return false;
    }
    const { error } = await supabase.from('vr_devices').insert({
      name: device.name.trim(),
      type: device.type,
      serial: device.serial.trim(),
      room: device.room.trim(),
      battery_pct: device.batteryPct,
      owner_id: session.user.id
    });
    if (error) {
      showToast(`Could not register device: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Equipment registered.', 'success');
    return true;
  };

  const togglePackageDownload = (packageId: string) => {
    const packageItem = offlinePackages.find(item => item.id === packageId);
    if (!packageItem) return;
    const nextDownloaded = !packageItem.isDownloaded;
    const cacheWork = async () => {
      if (!('caches' in window)) throw new Error('This browser does not support offline storage.');
      const cache = await caches.open('hezalab-shell-v1');
      if (nextDownloaded) {
        await cache.add('/');
        const subjectPath = `/${packageItem.subject}/`;
        const modules = Object.entries(experimentModuleLoaders)
          .filter(([path]) => path.includes(subjectPath))
          .map(([, load]) => load());
        await Promise.all(modules);
        const bundleUrls = performance.getEntriesByType('resource')
          .map(entry => new URL(entry.name, window.location.origin))
          .filter(url => url.origin === window.location.origin && url.pathname.includes('/assets/'))
          .map(url => url.href);
        await Promise.all(bundleUrls.map(async url => {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`Could not cache ${url}`);
          await cache.put(url, response);
        }));
      } else {
        await caches.delete('hezalab-shell-v1');
      }
    };
    void cacheWork().then(() => {
      setOfflinePackages(current => nextDownloaded
        ? current.map(item => item.id === packageId ? { ...item, isDownloaded: true } : item)
        : current.map(item => ({ ...item, isDownloaded: false }))
      );
      showToast(nextDownloaded
        ? `${packageItem.subject} simulator assets cached for offline use.`
        : 'Offline app and simulator caches removed.',
      'info');
    }).catch(error => {
      showToast(`Could not cache offline content: ${error instanceof Error ? error.message : 'storage unavailable'}`, 'warning');
    });
  };

  const syncOfflineData = async () => {
    if (!supabase || !session?.user) {
      showToast('Sign in to synchronize offline work.', 'warning');
      return;
    }
    if (isOfflineSimulated) {
      showToast('Reconnect to the internet before syncing.', 'warning');
      return;
    }
    const pending = [...offlineSyncQueue];
    const syncedIds = new Set<string>();
    for (const record of pending) {
      const { error } = await supabase.rpc('submit_experiment_result', {
        p_client_record_id: record.id,
        p_experiment_id: record.experimentId,
        p_score: record.score,
        p_observations: record.observations
      });
      if (error) {
        if (syncedIds.size > 0) {
          setOfflineSyncQueue(current => current.filter(item => !syncedIds.has(item.id)));
        }
        showToast(`Sync stopped; remaining queued work is preserved: ${error.message}`, 'warning');
        return;
      }
      syncedIds.add(record.id);
    }
    setOfflineSyncQueue(current => current.filter(item => !syncedIds.has(item.id)));
    await loadAuthenticatedData(session.user.id);
    showToast(`Synced ${pending.length} lab result${pending.length === 1 ? '' : 's'}.`, 'success');
  };

  const value: AppContextType = {
    role,
    requestedRole: profile?.requested_role ?? roleRequest,
    setRequestedRole: setRoleRequest,
    isAuthenticated: Boolean(session?.user),
    isPasswordRecovery,
    authLoading,
    authError,
    clearAuthError,
    dataLoading,
    dataError,
    supabaseConfigured: isSupabaseConfigured,
    accountEmail: session?.user.email ?? '',
    signIn,
    signUp,
    sendPasswordReset,
    updatePassword,
    signOut,
    route,
    setRoute,
    selectedExperimentId,
    setSelectedExperimentId,
    selectedSubject,
    setSelectedSubject,
    openSubjectLab,
    experiments: EXPERIMENTS_DATA,
    studentProfile,
    classrooms,
    assignments,
    studentProgress,
    vrDevices,
    offlinePackages,
    isOfflineSimulated,
    offlineSyncQueue,
    theme,
    toggleTheme: () => setTheme(current => current === 'light' ? 'dark' : 'light'),
    toasts,
    showToast,
    completeExperiment,
    createAssignment,
    createClassroom,
    joinClassroom,
    getClassroomInviteCode,
    updateAccount,
    updateProgressFeedback,
    toggleDeviceStatus,
    registerDevice,
    togglePackageDownload,
    syncOfflineData,
    reloadAppData: async () => {
      if (session?.user) await loadAuthenticatedData(session.user.id);
    },
    startExperiment
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
