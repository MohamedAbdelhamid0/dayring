import { z } from 'zod';

export const CATEGORY_IDS = ['deep', 'creative', 'health', 'rest', 'life'] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  colorLight: string;
  colorDark: string;
  softLight: string;
  softDark: string;
}

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  deep: {
    id: 'deep',
    label: 'Deep Work',
    colorLight: '#3B6EC4',
    colorDark: '#5E8FE6',
    softLight: 'rgba(59, 110, 196, 0.12)',
    softDark: 'rgba(94, 143, 230, 0.16)',
  },
  creative: {
    id: 'creative',
    label: 'Creative',
    colorLight: '#D96B4F',
    colorDark: '#E88267',
    softLight: 'rgba(217, 107, 79, 0.12)',
    softDark: 'rgba(232, 130, 103, 0.16)',
  },
  health: {
    id: 'health',
    label: 'Health',
    colorLight: '#4D8F74',
    colorDark: '#65B090',
    softLight: 'rgba(77, 143, 116, 0.12)',
    softDark: 'rgba(101, 176, 144, 0.16)',
  },
  rest: {
    id: 'rest',
    label: 'Rest & Sleep',
    colorLight: '#7A6BB5',
    colorDark: '#9B8CD6',
    softLight: 'rgba(122, 107, 181, 0.12)',
    softDark: 'rgba(155, 140, 214, 0.16)',
  },
  life: {
    id: 'life',
    label: 'Life & Ritual',
    colorLight: '#C48B3B',
    colorDark: '#DDA452',
    softLight: 'rgba(196, 139, 59, 0.12)',
    softDark: 'rgba(221, 164, 82, 0.16)',
  },
};

export const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const safeText = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim());

export const timeBlockSchema = z
  .object({
    id: z.string().min(1).max(64),
    title: safeText(100).refine((value) => value.length > 0),
    startMinutes: z.number().int().min(0).max(1425),
    endMinutes: z.number().int().min(15).max(1440),
    category: z.enum(CATEGORY_IDS),
    completed: z.boolean(),
    notes: safeText(400).default(''),
  })
  .refine((block) => block.endMinutes > block.startMinutes, {
    message: 'End time must be after start time',
  });

export const dayDataSchema = z.object({
  dateKey: z.string().regex(DATE_KEY_REGEX),
  intention: safeText(140).default(''),
  blocks: z.array(timeBlockSchema).max(48),
});

export const yearMilestoneSchema = z.object({
  id: z.string().min(1).max(64),
  dateKey: z.string().regex(DATE_KEY_REGEX),
  title: safeText(80).refine((value) => value.length > 0),
  category: z.enum(CATEGORY_IDS),
});

export const plannerStateSchema = z.object({
  version: z.literal(1),
  theme: z.enum(['light', 'dark']),
  days: z
    .record(z.string().regex(DATE_KEY_REGEX), dayDataSchema)
    .refine((days) => Object.keys(days).length <= 800),
  milestones: z.array(yearMilestoneSchema).max(200),
  completedDays: z.array(z.string().regex(DATE_KEY_REGEX)).max(800),
});

export type TimeBlock = z.infer<typeof timeBlockSchema>;
export type DayData = z.infer<typeof dayDataSchema>;
export type YearMilestone = z.infer<typeof yearMilestoneSchema>;
export type PlannerState = z.infer<typeof plannerStateSchema>;
export type ThemeMode = PlannerState['theme'];
export type ViewMode = 'day' | 'year';
