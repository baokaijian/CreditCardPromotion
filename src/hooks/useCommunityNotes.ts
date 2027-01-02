import { create } from 'zustand';
import {
  Bank,
  COMMUNITY_PLATFORM_LABELS,
  CommunityActivity,
  CommunityCategory,
  CommunityHeatLevel,
  CommunityPlatform,
} from '../types/activity';
import { deriveStatus } from '../lib/status';

const STORAGE_KEY = 'cc_community_user_notes_v1';

export interface NewCommunityNoteInput {
  issuer_code: string;
  title: string;
  source_platform: CommunityPlatform;
  source_url: string;
  category: CommunityCategory;
  heat_level: CommunityHeatLevel;
  card_products: string;
  end_date: string;
  summary: string;
  entry_path: string;
  community_feedback: string;
}

interface CommunityNotesStore {
  notes: CommunityActivity[];
  addNote: (input: NewCommunityNoteInput, bank: Bank) => void;
  removeNote: (id: string) => void;
  clearNotes: () => void;
}

function loadNotes(): CommunityActivity[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CommunityActivity[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((n) => ({
      ...n,
      status: deriveStatus(n.start_date, n.is_long_term ? '2099-12-31' : n.end_date),
      is_local_user_note: true,
    }));
  } catch {
    return [];
  }
}

function saveNotes(notes: CommunityActivity[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage quota errors
  }
}

export const useCommunityNotes = create<CommunityNotesStore>((set, get) => ({
  notes: loadNotes(),
  addNote: (input, bank) => {
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    const endDate = /^\d{4}-\d{2}-\d{2}$/.test(input.end_date) ? input.end_date : '2027-12-31';
    const startDate = todayIso <= endDate ? todayIso : endDate;
    const cards = input.card_products
      .split(/[,，、|/]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const note: CommunityActivity = {
      id: `USER-COMM-${Date.now().toString(36).toUpperCase()}`,
      issuer_code: bank.code,
      issuer_name: bank.name,
      issuer_tier: bank.tier,
      title: input.title.trim(),
      source_platform: input.source_platform,
      source_board: `${COMMUNITY_PLATFORM_LABELS[input.source_platform]} · 本地补充`,
      source_url: input.source_url.trim() || 'https://www.flyert.com.cn/',
      category: input.category,
      heat_level: input.heat_level,
      card_products: cards.length > 0 ? cards : ['本行信用卡（自记线索）'],
      card_brands: ['银联'],
      start_date: startDate,
      end_date: endDate,
      is_long_term: false,
      status: deriveStatus(startDate, endDate),
      summary: input.summary.trim() || input.title.trim(),
      entry_path: input.entry_path.trim() || '见对应银行官方 App 活动专区',
      community_feedback: input.community_feedback.trim() || '个人本地收藏的社区线索，参与前请核实官方细则。',
      tags: ['我的补充', COMMUNITY_PLATFORM_LABELS[input.source_platform]],
      reported_at: todayIso,
      updated_at: now.toISOString(),
      is_local_user_note: true,
    };

    const next = [note, ...get().notes];
    saveNotes(next);
    set({ notes: next });
  },
  removeNote: (id) => {
    const next = get().notes.filter((n) => n.id !== id);
    saveNotes(next);
    set({ notes: next });
  },
  clearNotes: () => {
    saveNotes([]);
    set({ notes: [] });
  },
}));
