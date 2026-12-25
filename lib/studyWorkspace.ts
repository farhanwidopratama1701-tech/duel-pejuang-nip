export interface StudyPlanItem {
  id: string;
  title: string;
  date: string;
  done: boolean;
}

export interface WorkspaceData {
  notes: Record<string, string>;
  bookmarks: string[];
  plans: StudyPlanItem[];
  target: 'umum' | 'cumlaude' | 'daerah';
  dailyGoal: number;
  largeText: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  reports: { id: string; questionId: string; reason: string; date: string }[];
  lastPractice?: { date: string; total: number; perfect: number; missedIds: string[] };
}

export const WORKSPACE_KEY = 'dpn_study_workspace_v1';
export const WORKSPACE_EVENT = 'dpn-study-workspace';

export function emptyWorkspace(): WorkspaceData {
  return {
    notes: {}, bookmarks: [], plans: [], target: 'umum', dailyGoal: 10,
    largeText: false, highContrast: false, reducedMotion: false, reports: [],
  };
}

export function readWorkspace(): WorkspaceData {
  try {
    if (typeof window === 'undefined') return emptyWorkspace();
    const raw = localStorage.getItem(WORKSPACE_KEY);
    if (!raw) return emptyWorkspace();
    const parsed = JSON.parse(raw) as Partial<WorkspaceData>;
    return { ...emptyWorkspace(), ...parsed };
  } catch {
    return emptyWorkspace();
  }
}

export function writeWorkspace(data: WorkspaceData): boolean {
  try {
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify(data));
    window.dispatchEvent(new Event(WORKSPACE_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function downloadWorkspaceFile(name: string, content: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
