import { formatSubkategori } from '@/lib/gameLogic';
import { getStudySourceCollections } from '@/lib/studyCatalog';
import { createSeededRng } from '@/lib/tryoutAkbar';
import { selectStratifiedPilarQuestions, shuffleArray } from '@/lib/tryoutLogic';
import type { Kategori } from '@/lib/types';
import { getPlayableQuestionBank, getQuestionBankManifest, getServerQuestion, getSkdSourceStockMatrix } from './questionBank';
import audit from '@/data/skd-source-audit.json';
import { buildStudyQuestionMix, getQuestionSourceId, type MixSelection } from '@/lib/studyQuestionMix';
import type { Question } from '@/lib/types';
import { STUDY_MATERIALS, matchModuleQuestions } from '@/lib/studyMaterials';
import fs from 'node:fs';
import path from 'node:path';

export const SKD_PAGE_SIZE = 15;
const PILLARS = ['TWK', 'TIU', 'TKP'] as const;

export interface SkdBrowseQuery {
  kategori?: string;
  source?: string;
  model?: string;
  topic?: string;
  search?: string;
  page?: number;
  material?: string;
  review?: boolean;
}

const heldReasons = new Map(audit.items.filter((item) => item.reasons.length > 0)
  .map((item) => [item.id, item.reasons]));
const heldQuestions = [...heldReasons.keys()].flatMap((id) => {
  const q = getServerQuestion(id);
  return q ? [q] : [];
});

function scopedQuestions(query: SkdBrowseQuery) {
  const search = query.search?.trim().toLocaleLowerCase('id-ID') ?? '';
  const material = query.material ? STUDY_MATERIALS.find((m) => m.id === query.material && !m.moduleSlug) : undefined;
  if (query.material && !material) return [];
  const pool = query.review ? heldQuestions : getPlayableQuestionBank();
  const bank = material ? matchModuleQuestions(material, pool) : pool;
  return bank.filter((q) => {
    if (query.kategori && query.kategori !== 'ALL' && q.kategori !== query.kategori) return false;
    if (query.source && q.source?.collectionId !== query.source) return false;
    if (query.model && q.source?.modelId !== query.model) return false;
    if (query.topic && query.topic !== 'ALL' &&
      q.kategori + '::' + (formatSubkategori(q.subkategori) || q.kategori) !== query.topic) return false;
    if (search) {
      const text = [q.id, q.pertanyaan, q.subkategori, ...Object.values(q.pilihan), q.pembahasan]
        .join(' ').toLocaleLowerCase('id-ID');
      if (!text.includes(search)) return false;
    }
    return true;
  });
}

export function browseSkdQuestions(query: SkdBrowseQuery) {
  const topicCounts = new Map<string, { key: string; kategori: Kategori; shortLabel: string; label: string; count: number }>();
  for (const q of scopedQuestions({ kategori: query.kategori, source: query.source, model: query.model, review: query.review })) {
    const shortLabel = formatSubkategori(q.subkategori) || q.kategori;
    const key = q.kategori + '::' + shortLabel;
    const item = topicCounts.get(key) ?? {
      key, kategori: q.kategori, shortLabel,
      label: !query.kategori || query.kategori === 'ALL' ? q.kategori + ' · ' + shortLabel : shortLabel,
      count: 0,
    };
    item.count++;
    topicCounts.set(key, item);
  }
  const items = scopedQuestions(query);
  const totalPages = Math.max(1, Math.ceil(items.length / SKD_PAGE_SIZE));
  const page = Math.max(1, Math.min(totalPages, Math.floor(query.page || 1)));
  const questions = items.slice((page - 1) * SKD_PAGE_SIZE, page * SKD_PAGE_SIZE);
  return {
    questions,
    ...(query.review ? { reviewReasons: Object.fromEntries(questions.map((q) => [q.id, heldReasons.get(q.id) ?? []])) } : {}),
    total: items.length, page, totalPages, version: getQuestionBankManifest().version,
    topics: Array.from(topicCounts.values()).sort((a, b) => a.label.localeCompare(b.label, 'id')),
  };
}

export function practiceSkdQuestions(query: SkdBrowseQuery, limit = 10) {
  return shuffleArray(scopedQuestions({ ...query, review: false })).slice(0, Math.max(1, Math.min(25, limit)));
}

export function getSkdOverview() {
  const bank = getPlayableQuestionBank();
  // Keep the small arena sample stable across clients using the same bank version.
  const rng = createSeededRng('skd-preview-' + getQuestionBankManifest().version);
  const preview = PILLARS.flatMap((kategori) =>
    selectStratifiedPilarQuestions(bank, kategori, 30, { rng }).picked
  );
  return {
    version: getQuestionBankManifest().version,
    total: bank.length,
    collections: getStudySourceCollections(bank),
    preview,
    topics: getRoomTopics(bank),
    sourceStock: getSkdSourceStockMatrix(),
    counts: Object.fromEntries(PILLARS.map((kat) => [kat, bank.filter((q) => q.kategori === kat).length])),
  };
}

function getRoomTopics(bank: readonly Question[]) {
  const counts = new Map<string, { kategori: Kategori; subkategori: string; source: string; count: number }>();
  for (const q of bank) {
    const source = getQuestionSourceId(q);
    const subkategori = (q.subkategori || q.kategori).trim();
    const key = JSON.stringify([q.kategori, subkategori, source]);
    const item = counts.get(key) ?? { kategori: q.kategori, subkategori, source, count: 0 };
    item.count++;
    counts.set(key, item);
  }
  return [...counts.values()];
}

let optionalRoomSource: Question[] | undefined;
function getOptionalRoomSource(): Question[] {
  if (!optionalRoomSource) {
    try {
      optionalRoomSource = JSON.parse(fs.readFileSync(
        path.join(process.cwd(), 'public/data/source-packs/irit-tech-id-skb-prakom.json'), 'utf8'
      )) as Question[];
    } catch {
      optionalRoomSource = [];
    }
  }
  return optionalRoomSource;
}

export function findOptionalRoomQuestion(id: string) {
  return getOptionalRoomSource().find((q) => q.id === id);
}

export function selectRoomQuestions(topic: string, subtopic: string | null, selections: MixSelection[]) {
  const bank = [...getPlayableQuestionBank(), ...getOptionalRoomSource()];
  const result = selections.length
    ? buildStudyQuestionMix(bank, selections, { clampToAvailable: true })
    : {
        questions: bank.filter((q) => {
          if (topic === 'YUDI' && getQuestionSourceId(q) !== 'cpns-by-yudi') return false;
          if (topic.startsWith('SOURCE:') && getQuestionSourceId(q) !== topic.slice(7)) return false;
          if (['TWK', 'TIU', 'TKP'].includes(topic) && q.kategori !== topic) return false;
          return !subtopic || subtopic === 'ALL' ||
            q.kategori + '::' + (q.subkategori || q.kategori).trim() === subtopic;
        }),
        shortage: undefined,
        actualCounts: {},
        clamped: [],
      };
  const groups = { TWK: 0, TIU: 0, TKP: 0 };
  for (const q of result.questions) groups[q.kategori] += q.scoreScale === '1-4' ? 4 : 5;
  return {
    ids: result.questions.map((q) => q.id),
    groups,
    shortage: result.shortage,
    actualCounts: result.actualCounts,
    clamped: result.clamped,
  };
}
