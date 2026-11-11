import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavBar } from './components/nav-bar';
import { FavoritesStore } from './services/favorites-store';

/**
 * The shell around every page: the nav bar and the router outlet. It is a container, so it is
 * the one that reads the favorites count and hands it to the plain NavBar.
 */
@Component({
  imports: [RouterOutlet, NavBar],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly favorites = inject(FavoritesStore);
}
