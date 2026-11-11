import { TestBed } from '@angular/core/testing';
import { FavoriteButton } from './favorite-button';
import { Pager } from './pager';
import { SharedListBanner } from './shared-list-banner';
import { ResultCount } from './result-count';
import { StatusViews } from './status-views';

const text = (element: HTMLElement): string =>
  (element.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('FavoriteButton', () => {
  const create = (isFavorite: boolean, subject?: string) => {
    const fixture = TestBed.createComponent(FavoriteButton);
    fixture.componentRef.setInput('isFavorite', isFavorite);
    if (subject !== undefined) {
      fixture.componentRef.setInput('subject', subject);
    }
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    return { fixture, button };
  };

  it('shows that it is not pressed and offers to add', () => {
    const { button } = create(false, 'Cola');

    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.getAttribute('aria-label')).toBe('Add Cola to favorites');
  });

  it('shows that it is pressed and offers to remove', () => {
    const { button } = create(true, 'Cola');

    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Remove Cola from favorites');
  });

  it('reports a click without changing its own state', () => {
    const { fixture, button } = create(false);
    const toggled = vi.fn();
    fixture.componentInstance.toggle.subscribe(toggled);

    button.click();
    fixture.detectChanges();

    expect(toggled).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });
});

describe('ResultCount', () => {
  const create = (shown: number, total: number, loading = false) => {
    const fixture = TestBed.createComponent(ResultCount);
    fixture.componentRef.setInput('shown', shown);
    fixture.componentRef.setInput('total', total);
    fixture.componentRef.setInput('loading', loading);
    fixture.detectChanges();
    return text(fixture.nativeElement as HTMLElement);
  };

  it('says how many of the products are showing, with thousands separators', () => {
    expect(create(42, 3511)).toBe('Showing 42 of 3,511 products');
  });

  it('says so while more is still loading', () => {
    expect(create(5, 300, true)).toContain('still loading more');
  });
});

describe('StatusViews', () => {
  const create = (inputs: Record<string, unknown>) => {
    const fixture = TestBed.createComponent(StatusViews);
    Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  };

  it('shows the loading view with its detail', () => {
    const { root } = create({ kind: 'loading', detail: '5 of 13 categories loaded' });

    expect(root.querySelector('mat-progress-bar')).not.toBeNull();
    expect(text(root)).toContain('5 of 13 categories loaded');
  });

  it('shows every error message and a Retry button that reports clicks', () => {
    const { fixture, root } = create({
      kind: 'error',
      messages: ["Couldn't load beer.", "Couldn't load soda."],
    });
    const retried = vi.fn();
    fixture.componentInstance.retry.subscribe(retried);

    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    expect(text(root)).toContain("Couldn't load beer.");
    expect(text(root)).toContain("Couldn't load soda.");
    root.querySelector('button')!.click();

    expect(retried).toHaveBeenCalledTimes(1);
  });

  it('shows the empty message with a Clear filters button that reports clicks', () => {
    const { fixture, root } = create({ kind: 'empty' });
    const cleared = vi.fn();
    fixture.componentInstance.clear.subscribe(cleared);

    expect(text(root)).toContain('No products match these filters.');
    root.querySelector('button')!.click();

    expect(cleared).toHaveBeenCalledTimes(1);
  });

  it('shows the not-found message, with nothing to click', () => {
    const { root } = create({ kind: 'notFound' });

    expect(text(root)).toContain("We couldn't find that product.");
    expect(root.querySelector('button')).toBeNull();
  });

  it('leaves out the Clear filters button when there is nothing to clear', () => {
    const { root } = create({ kind: 'empty', canClear: false });

    expect(root.querySelector('button')).toBeNull();
  });

  it('shows an empty favorites list with a Browse products button that reports clicks', () => {
    const { fixture, root } = create({ kind: 'noFavorites' });
    const browsed = vi.fn();
    fixture.componentInstance.browse.subscribe(browsed);

    expect(text(root)).toContain('You have no favorites yet.');
    root.querySelector('button')!.click();

    expect(browsed).toHaveBeenCalledTimes(1);
  });

  it('uses the detail as the empty-favorites message when given one', () => {
    const { root } = create({ kind: 'noFavorites', detail: 'Nothing in this link.' });

    expect(text(root)).toContain('Nothing in this link.');
    expect(text(root)).not.toContain('You have no favorites yet.');
  });
});

describe('SharedListBanner', () => {
  const create = (inputs: Record<string, unknown>) => {
    const fixture = TestBed.createComponent(SharedListBanner);
    Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const button = (label: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
        text(candidate).includes(label),
      )!;
    return { fixture, root, button };
  };

  it('says how many products the shared list has and that it is read-only', () => {
    const { root } = create({ total: 3, newCount: 2 });

    expect(text(root)).toContain("You're viewing a shared list of 3 products.");
    expect(text(root)).toContain('read-only');
  });

  it('mentions products in the link that could not be found', () => {
    expect(text(create({ total: 3, newCount: 3, unavailable: 1 }).root)).toContain(
      '1 product in the link could not be found.',
    );
    expect(text(create({ total: 1, newCount: 1, unavailable: 4 }).root)).toContain(
      '4 products in the link could not be found.',
    );
  });

  it('reports Add all and Show my favorites clicks', () => {
    const { fixture, button } = create({ total: 2, newCount: 2 });
    const added = vi.fn();
    const shown = vi.fn();
    fixture.componentInstance.addAll.subscribe(added);
    fixture.componentInstance.showMine.subscribe(shown);

    button('Add all to my favorites').click();
    button('Show my favorites').click();

    expect(added).toHaveBeenCalledTimes(1);
    expect(shown).toHaveBeenCalledTimes(1);
  });

  it('disables Add all once every product is already a favorite', () => {
    const { button } = create({ total: 2, newCount: 0 });

    expect(button('All in your favorites').disabled).toBe(true);
  });
});

describe('Pager', () => {
  const create = () => {
    const fixture = TestBed.createComponent(Pager);
    fixture.componentRef.setInput('page', 2);
    fixture.componentRef.setInput('pageSize', 10);
    fixture.componentRef.setInput('total', 55);
    fixture.detectChanges();
    const changes: { page: number; pageSize: number }[] = [];
    fixture.componentInstance.pageChange.subscribe((change) => changes.push(change));
    return { fixture, root: fixture.nativeElement as HTMLElement, changes };
  };

  it('shows the range for the current page, counting from 1', () => {
    const { root } = create();

    expect(text(root.querySelector('.mat-mdc-paginator-range-label') as HTMLElement)).toBe(
      '11 – 20 of 55',
    );
  });

  it('reports the next page as a 1-based page number', () => {
    const { root, changes } = create();

    (root.querySelector('.mat-mdc-paginator-navigation-next') as HTMLElement).click();

    expect(changes).toEqual([{ page: 3, pageSize: 10 }]);
  });

  it('reports the previous page', () => {
    const { root, changes } = create();

    (root.querySelector('.mat-mdc-paginator-navigation-previous') as HTMLElement).click();

    expect(changes).toEqual([{ page: 1, pageSize: 10 }]);
  });
});
