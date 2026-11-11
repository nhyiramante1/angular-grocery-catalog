import { Routes } from '@angular/router';
import { FavoritesPage } from './pages/favorites-page';
import { ProductDetailPage } from './pages/product-detail-page';
import { ProductsPage } from './pages/products-page';

/**
 * Anything that is not a known page, including hand-typed paths, lands on the products view.
 * Query parameters survive a redirect, so a mistyped path keeps its filters.
 */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'products' },
  { path: 'products', component: ProductsPage, title: 'Products | Grocery Catalog' },
  { path: 'product/:id', component: ProductDetailPage, title: 'Product | Grocery Catalog' },
  { path: 'favs', component: FavoritesPage, title: 'Favorites | Grocery Catalog' },
  { path: '**', redirectTo: 'products' },
];
