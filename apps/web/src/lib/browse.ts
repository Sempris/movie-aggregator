import type { RouteLocationRaw } from 'vue-router';

/** One link in the header's genre or decade row. */
export interface BrowseItem {
  key: string;
  label: string;
  to: RouteLocationRaw;
  active: boolean;
}
