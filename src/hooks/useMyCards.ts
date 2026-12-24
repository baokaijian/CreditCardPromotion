import { create } from 'zustand';
import { UserCard, UserCardLevel } from '../types/activity';

const STORAGE_KEY = 'cc_dashboard_my_cards_v1';

function loadStoredCards(): UserCard[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is UserCard =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.bankCode === 'string' &&
        typeof item.cardLevel === 'string' &&
        Array.isArray(item.cardBrands)
    );
  } catch {
    return [];
  }
}

function persistCards(cards: UserCard[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
  } catch {
    // Ignore storage quota errors
  }
}

export interface MyCardsStore {
  cards: UserCard[];
  walletOpen: boolean;
  activeCardFilterId: string | null;

  setWalletOpen: (open: boolean) => void;
  setActiveCardFilterId: (id: string | null) => void;
  addCard: (input: {
    bankCode: string;
    cardLevel: UserCardLevel;
    cardBrands: string[];
    cardName?: string;
  }) => UserCard;
  removeCard: (id: string) => void;
  clearCards: () => void;
}

export const useMyCards = create<MyCardsStore>((set, get) => ({
  cards: loadStoredCards(),
  walletOpen: false,
  activeCardFilterId: null,

  setWalletOpen: (walletOpen) => set({ walletOpen }),
  setActiveCardFilterId: (activeCardFilterId) => set({ activeCardFilterId }),

  addCard: ({ bankCode, cardLevel, cardBrands, cardName }) => {
    const card: UserCard = {
      id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      bankCode,
      cardLevel,
      cardBrands: cardBrands.length > 0 ? cardBrands : ['银联'],
      cardName: cardName?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    const next = [card, ...get().cards];
    persistCards(next);
    set({ cards: next });
    return card;
  },

  removeCard: (id) => {
    const next = get().cards.filter((c) => c.id !== id);
    persistCards(next);
    const activeId = get().activeCardFilterId;
    set({
      cards: next,
      activeCardFilterId: activeId === id ? null : activeId,
    });
  },

  clearCards: () => {
    persistCards([]);
    set({ cards: [], activeCardFilterId: null });
  },
}));
