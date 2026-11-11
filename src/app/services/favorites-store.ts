import { Injectable, computed, effect, signal } from '@angular/core';
import {
  mergeFavorites,
  parseStoredFavorites,
  removeFavorite,
  serializeStoredFavorites,
  toggleFavorite,
} from '../lib/favorites';
import { FavoriteRef, productKey } from '../models/product';

export const FAVORITES_STORAGE_KEY = 'grocery-catalog:favorites';

/** localStorage can be missing or throw (private browsing, blocked storage), so never trust it. */
const readStored = (): FavoriteRef[] => {
  try {
    return parseStoredFavorites(localStorage.getItem(FAVORITES_STORAGE_KEY));
  } catch {
    return [];
  }
};

const writeStored = (favorites: readonly FavoriteRef[]): void => {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, serializeStoredFavorites(favorites));
  } catch {
    // The favorites still work for this session; they just will not survive a reload.
  }
};

/**
 * Shared app state: the user's favorites. Every table row, the nav badge and the favorites page
 * read these signals, so changing the list updates all of them at once. Only page-level
 * components should call the methods.
 */
@Injectable({ providedIn: 'root' })
export class FavoritesStore {
  private readonly items = signal<readonly FavoriteRef[]>(readStored());

  readonly favorites = this.items.asReadonly();

  readonly count = computed(() => this.items().length);

  /** `category:id` keys, so each row can ask "am I a favorite?" without scanning the list. */
  readonly keys = computed(
    () => new Set(this.items().map(({ category, id }) => productKey(category, id))),
  );

  constructor() {
    // Save whenever the list changes.
    effect(() => writeStored(this.items()));
  }

  isFavorite(ref: FavoriteRef): boolean {
    return this.keys().has(productKey(ref.category, ref.id));
  }

  toggle(ref: FavoriteRef): void {
    this.items.update((list) => toggleFavorite(list, ref));
  }

  remove(ref: FavoriteRef): void {
    this.items.update((list) => removeFavorite(list, ref));
  }

  /** Adds the given favorites to the existing ones; nothing already saved is lost or repeated. */
  addAll(refs: readonly FavoriteRef[]): void {
    this.items.update((list) => mergeFavorites(list, refs));
  }

  clear(): void {
    this.items.set([]);
  }
}
