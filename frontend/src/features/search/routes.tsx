// Routes of home and search (section 3.3): / and /search, for everyone. Home has its own page (Daylight design,
// docs/design/10_visual.md, section 7.1); its search goes to /search, where the filters are in the URL.
import type { RouteObject } from 'react-router-dom';
import * as HomePage from './HomePage';

export const searchRoutes: RouteObject[] = [
  // not lazy: the home page is the first page most visitors see, and a lazy route is found only after the entry has run, one more round trip before its paint (NFR-PERF-07)
  { index: true, Component: HomePage.Component },
  { path: '/search', lazy: () => import('./SearchPage') },
];
