export const TRANSACTIONS_PER_PAGE = 10;
export const PAGE_BUTTON_LIMIT = 5;

export function getTotalPages(
  totalItems: number,
  pageSize = TRANSACTIONS_PER_PAGE
): number {
  if (pageSize <= 0) return 1;
  return Math.max(1, Math.ceil(Math.max(0, totalItems) / pageSize));
}

export function clampPage(page: number, totalPages: number): number {
  const lastPage = Math.max(1, totalPages);
  if (!Number.isFinite(page)) return 1;
  return Math.min(Math.max(1, Math.trunc(page)), lastPage);
}

export function getPageWindow(
  currentPage: number,
  totalPages: number,
  maxButtons = PAGE_BUTTON_LIMIT
): number[] {
  const lastPage = Math.max(1, totalPages);
  const buttonCount = Math.max(1, Math.min(maxButtons, lastPage));
  const activePage = clampPage(currentPage, lastPage);
  let start = Math.max(1, activePage - Math.floor(buttonCount / 2));
  const end = Math.min(lastPage, start + buttonCount - 1);
  start = end - buttonCount + 1;

  return Array.from({ length: buttonCount }, (_, index) => start + index);
}

export function paginate<T>(
  items: readonly T[],
  page: number,
  pageSize = TRANSACTIONS_PER_PAGE
): T[] {
  if (pageSize <= 0) return [];
  const totalPages = getTotalPages(items.length, pageSize);
  const activePage = clampPage(page, totalPages);
  const start = (activePage - 1) * pageSize;

  return items.slice(start, start + pageSize);
}
