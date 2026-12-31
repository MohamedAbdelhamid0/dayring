import { z } from 'zod';
import {
  CATEGORY_IDS,
  DATE_KEY_REGEX,
  DayData,
  PlannerState,
  YearMilestone,
} from '../types/planner';
import { createId } from './time';

const MAX_HASH_LENGTH = 8192;
const MAX_DECOMPRESSED_BYTES = 65536;

const safeString = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) =>
      value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()
    );

const compactBlockSchema = z
  .object({
    t: safeString(100).refine((v) => v.length > 0),
    s: z.number().int().min(0).max(1425),
    e: z.number().int().min(15).max(1440),
    c: z.enum(CATEGORY_IDS),
    d: z.boolean(),
    n: safeString(200).optional().default(''),
  })
  .refine((b) => b.e > b.s);

const compactMilestoneSchema = z.object({
  k: z.string().regex(DATE_KEY_REGEX),
  t: safeString(80).refine((v) => v.length > 0),
  c: z.enum(CATEGORY_IDS),
});

const syncPayloadSchema = z.object({
  v: z.literal(1),
  k: z.string().regex(DATE_KEY_REGEX),
  i: safeString(140).default(''),
  b: z.array(compactBlockSchema).max(32),
  m: z.array(compactMilestoneSchema).max(24).default([]),
  cd: z.array(z.string().regex(DATE_KEY_REGEX)).max(60).default([]),
});

type SyncPayload = z.infer<typeof syncPayloadSchema>;

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) return null;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  try {
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function compressBytes(raw: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new CompressionStream('deflate-raw');
    const writer = stream.writable.getWriter();
    const readPromise = new Response(stream.readable).arrayBuffer();
    const writePromise = writer
      .write(new Uint8Array(raw))
      .then(() => writer.close());
    const [buffer] = await Promise.all([readPromise, writePromise]);
    return new Uint8Array(buffer);
  } catch {
    return null;
  }
}

async function decompressBytes(compressed: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const stream = new DecompressionStream('deflate-raw');
    const writer = stream.writable.getWriter();
    const writePromise = writer
      .write(new Uint8Array(compressed))
      .then(() => writer.close());
    const reader = stream.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > MAX_DECOMPRESSED_BYTES) {
          await reader.cancel();
          return null;
        }
        chunks.push(value);
      }
    }
    await writePromise;
    const output = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      output.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return output;
  } catch {
    return null;
  }
}

export async function createSyncUrl(
  day: DayData,
  milestones: YearMilestone[],
  completedDays: string[]
): Promise<string> {
  const payload: SyncPayload = {
    v: 1,
    k: day.dateKey,
    i: day.intention.slice(0, 140),
    b: day.blocks.slice(0, 32).map((block) => ({
      t: block.title.slice(0, 100),
      s: block.startMinutes,
      e: block.endMinutes,
      c: block.category,
      d: block.completed,
      n: block.notes.slice(0, 200),
    })),
    m: milestones.slice(0, 24).map((m) => ({
      k: m.dateKey,
      t: m.title.slice(0, 80),
      c: m.category,
    })),
    cd: completedDays.slice(-60),
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  const compressed = await compressBytes(jsonBytes);
  const encoded =
    compressed && compressed.length < jsonBytes.length
      ? `z.${toBase64Url(compressed)}`
      : `j.${toBase64Url(jsonBytes)}`;

  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}#sync=${encoded}`;
}

export async function parseSyncFromHash(
  hash: string
): Promise<{
  day: DayData;
  milestones: YearMilestone[];
  completedDays: string[];
} | null> {
  if (!hash.startsWith('#sync=')) return null;
  const rawToken = hash.slice(6);
  if (!rawToken || rawToken.length > MAX_HASH_LENGTH) return null;

  const mode = rawToken.slice(0, 2);
  const body = rawToken.slice(2);
  const bytes = fromBase64Url(body);
  if (!bytes) return null;

  let jsonBytes: Uint8Array | null = null;
  if (mode === 'z.') {
    jsonBytes = await decompressBytes(bytes);
  } else if (mode === 'j.') {
    if (bytes.byteLength > MAX_DECOMPRESSED_BYTES) return null;
    jsonBytes = bytes;
  } else {
    return null;
  }

  if (!jsonBytes) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(jsonBytes));
  } catch {
    return null;
  }

  const result = syncPayloadSchema.safeParse(parsed);
  if (!result.success) return null;

  const data = result.data;
  const day: DayData = {
    dateKey: data.k,
    intention: data.i,
    blocks: data.b.map((b) => ({
      id: createId(),
      title: b.t,
      startMinutes: b.s,
      endMinutes: b.e,
      category: b.c,
      completed: b.d,
      notes: b.n,
    })),
  };

  const milestones: YearMilestone[] = data.m.map((m) => ({
    id: createId(),
    dateKey: m.k,
    title: m.t,
    category: m.c,
  }));

  return {
    day,
    milestones,
    completedDays: data.cd,
  };
}

export function mergeSyncedPayload(
  prev: PlannerState,
  incoming: {
    day: DayData;
    milestones: YearMilestone[];
    completedDays: string[];
  }
): PlannerState {
  const existingMilestoneKeys = new Set(
    prev.milestones.map((m) => `${m.dateKey}|${m.title.toLowerCase()}`)
  );
  const mergedMilestones = [...prev.milestones];
  for (const m of incoming.milestones) {
    const sig = `${m.dateKey}|${m.title.toLowerCase()}`;
    if (!existingMilestoneKeys.has(sig) && mergedMilestones.length < 200) {
      mergedMilestones.push(m);
      existingMilestoneKeys.add(sig);
    }
  }

  const completedSet = new Set([...prev.completedDays, ...incoming.completedDays]);
  const mergedCompleted = Array.from(completedSet).slice(-800);

  return {
    ...prev,
    days: {
      ...prev.days,
      [incoming.day.dateKey]: incoming.day,
    },
    milestones: mergedMilestones,
    completedDays: mergedCompleted,
  };
}
