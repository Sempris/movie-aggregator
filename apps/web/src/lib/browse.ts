import type { RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router';

/** One link in the header's genre or decade row. */
export interface BrowseItem {
  key: string;
  label: string;
  to: RouteLocationRaw;
  active: boolean;
  /** The link takes this filter away and keeps the other row's. */
  removes: boolean;
}

/** The genre and decade a list is filtered by; "1980s" is written as in the URL. */
export interface BrowseSelection {
  genre: string | null;
  decade: string | null;
}

export function browseSelection(route: RouteLocationNormalizedLoaded): BrowseSelection {
  const onGenre = route.name === 'genre';
  const decade = onGenre || route.name === 'decade' ? route.params['decade'] : null;
  return {
    genre: onGenre ? String(route.params['slug']) : null,
    decade: decade ? String(decade) : null,
  };
}

/** The page for a genre, a decade or both. The sorting carries over from the list on screen. */
export function browseLink(
  selection: BrowseSelection,
  route: RouteLocationNormalizedLoaded,
): RouteLocationRaw {
  const onList = route.name === 'genre' || route.name === 'decade';
  const query = onList && route.query['sort'] === 'popular' ? { sort: 'popular' } : {};
  if (selection.genre) {
    const params = { slug: selection.genre, decade: selection.decade ?? '' };
    return { name: 'genre', params, query };
  }
  if (selection.decade) return { name: 'decade', params: { decade: selection.decade }, query };
  return { name: 'home' };
}

/**
 * Header items for one row. Picking an item keeps the other row's choice; picking the current one
 * again removes it, as long as the other row still has a choice to show.
 */
export function browseItems(
  row: 'genre' | 'decade',
  options: ReadonlyArray<{ value: string; label: string }>,
  route: RouteLocationNormalizedLoaded,
): BrowseItem[] {
  const selection = browseSelection(route);
  const both = selection.genre !== null && selection.decade !== null;
  return options.map(({ value, label }) => {
    const active = selection[row] === value;
    const removes = active && both;
    return {
      key: value,
      label,
      to: browseLink({ ...selection, [row]: removes ? null : value }, route),
      active,
      removes,
    };
  });
}
