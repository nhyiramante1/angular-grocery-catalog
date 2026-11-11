import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { FavoritesStore } from './services/favorites-store';

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('shows the nav bar with links to both pages', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const links = [...(fixture.nativeElement as HTMLElement).querySelectorAll('nav a')];

    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/products', '/favs']);
    expect(links[0]?.textContent?.trim()).toBe('Products');
    expect(links[1]?.getAttribute('aria-label')).toBe('Favorites, 0 saved');
  });

  it('shows the live favorites count in the nav badge', () => {
    const fixture = TestBed.createComponent(App);
    const store = TestBed.inject(FavoritesStore);
    fixture.detectChanges();
    const badge = () =>
      (fixture.nativeElement as HTMLElement).querySelector('.mat-badge-content')?.textContent;

    store.toggle({ category: 'soda', id: '1' });
    store.toggle({ category: 'beer', id: '2' });
    fixture.detectChanges();

    expect(badge()?.trim()).toBe('2');
    // A "small" Material badge is a bare dot with the number hidden, so it must not be small.
    expect((fixture.nativeElement as HTMLElement).querySelector('.mat-badge-small')).toBeNull();
  });
});
