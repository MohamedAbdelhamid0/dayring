import {
  DayData,
  PlannerState,
  plannerStateSchema,
  TimeBlock,
  YearMilestone,
} from '../types/planner';
import { createId, formatDateKey } from './time';

const STORAGE_KEY = 'dayring.state.v1';
const MAX_IMPORT_BYTES = 512 * 1024;

export function createStarterBlocks(): TimeBlock[] {
  return [
    {
      id: createId(),
      title: 'Sleep & Recovery',
      startMinutes: 0,
      endMinutes: 420,
      category: 'rest',
      completed: true,
      notes: 'Restful overnight recovery',
    },
    {
      id: createId(),
      title: 'Morning Coffee & Reading',
      startMinutes: 450,
      endMinutes: 510,
      category: 'life',
      completed: true,
      notes: 'No phone for the first hour',
    },
    {
      id: createId(),
      title: 'Deep Work Sprint',
      startMinutes: 540,
      endMinutes: 720,
      category: 'deep',
      completed: false,
      notes: 'Ship the core milestone with full focus',
    },
    {
      id: createId(),
      title: 'Walk & Movement',
      startMinutes: 750,
      endMinutes: 810,
      category: 'health',
      completed: false,
      notes: 'Sunlight and movement away from screens',
    },
    {
      id: createId(),
      title: 'Creative Exploration',
      startMinutes: 870,
      endMinutes: 1020,
      category: 'creative',
      completed: false,
      notes: 'Design, write, or prototype something new',
    },
    {
      id: createId(),
      title: 'Evening Unwind',
      startMinutes: 1260,
      endMinutes: 1380,
      category: 'rest',
      completed: false,
      notes: 'Dim lights and prepare for tomorrow',
    },
  ];
}

export function createStarterMilestones(): YearMilestone[] {
  return [
    {
      id: createId(),
      dateKey: '2027-01-01',
      title: 'New Year Intention',
      category: 'life',
    },
    {
      id: createId(),
      dateKey: '2027-03-21',
      title: 'Q1 Ship Goal',
      category: 'deep',
    },
    {
      id: createId(),
      dateKey: '2027-06-15',
      title: 'Mid-Year Reset',
      category: 'health',
    },
    {
      id: createId(),
      dateKey: '2027-10-01',
      title: 'Creative Showcase',
      category: 'creative',
    },
  ];
}

export function createDefaultState(): PlannerState {
  const todayKey = formatDateKey(new Date());
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  const starterDay: DayData = {
    dateKey: todayKey,
    intention: 'Protect quiet morning hours for meaningful work',
    blocks: createStarterBlocks(),
  };

  return {
    version: 1,
    theme: prefersDark ? 'dark' : 'light',
    days: {
      [todayKey]: starterDay,
    },
    milestones: createStarterMilestones(),
    completedDays: [],
  };
}

export function loadPlannerState(): PlannerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed: unknown = JSON.parse(raw);
    const result = plannerStateSchema.safeParse(parsed);
    if (!result.success) return createDefaultState();
    return result.data;
  } catch {
    return createDefaultState();
  }
}

export function savePlannerState(state: PlannerState): void {
  try {
    const serialized = JSON.stringify(state);
    if (serialized.length <= MAX_IMPORT_BYTES * 2) {
      localStorage.setItem(STORAGE_KEY, serialized);
    }
  } catch {
    return;
  }
}

export function parseImportedState(rawText: string): {
  ok: true;
  data: PlannerState;
} | {
  ok: false;
  error: string;
} {
  const byteLength = new TextEncoder().encode(rawText).length;
  if (byteLength > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'File exceeds the 512 KB safety limit.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }

  const result = plannerStateSchema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      error: 'Backup schema is invalid or contains unsupported fields.',
    };
  }

  return { ok: true, data: result.data };
}
