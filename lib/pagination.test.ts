import { describe, expect, it } from "vitest";
import {
  clampPage,
  getPageWindow,
  getTotalPages,
  paginate,
  TRANSACTIONS_PER_PAGE,
} from "./pagination";

const numbers = (count: number) =>
  Array.from({ length: count }, (_, index) => index + 1);

describe("getTotalPages", () => {
  it("returns 1 when there are no items", () => {
    expect(getTotalPages(0)).toBe(1);
  });

  it("groups transactions by 10 per page", () => {
    expect(TRANSACTIONS_PER_PAGE).toBe(10);
    expect(getTotalPages(1)).toBe(1);
    expect(getTotalPages(10)).toBe(1);
    expect(getTotalPages(11)).toBe(2);
    expect(getTotalPages(23)).toBe(3);
  });
});

describe("clampPage", () => {
  it("keeps the page within the available range", () => {
    expect(clampPage(0, 3)).toBe(1);
    expect(clampPage(2, 3)).toBe(2);
    expect(clampPage(9, 3)).toBe(3);
    expect(clampPage(Number.NaN, 3)).toBe(1);
  });
});

describe("getPageWindow", () => {
  it("shows every page when there are five or fewer", () => {
    expect(getPageWindow(1, 1)).toEqual([1]);
    expect(getPageWindow(2, 3)).toEqual([1, 2, 3]);
    expect(getPageWindow(5, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("slides a five-page window around the current page", () => {
    expect(getPageWindow(1, 8)).toEqual([1, 2, 3, 4, 5]);
    expect(getPageWindow(4, 8)).toEqual([2, 3, 4, 5, 6]);
    expect(getPageWindow(7, 8)).toEqual([4, 5, 6, 7, 8]);
    expect(getPageWindow(8, 8)).toEqual([4, 5, 6, 7, 8]);
  });
});

describe("paginate", () => {
  it("returns 10 items per page", () => {
    const items = numbers(23);

    expect(paginate(items, 1)).toEqual(numbers(10));
    expect(paginate(items, 2)).toEqual(numbers(10).map((n) => n + 10));
    expect(paginate(items, 3)).toEqual([21, 22, 23]);
  });

  it("clamps out-of-range pages to the last page", () => {
    const items = numbers(23);

    expect(paginate(items, 99)).toEqual([21, 22, 23]);
    expect(paginate(items, 0)).toEqual(numbers(10));
  });

  it("returns an empty list when there are no items", () => {
    expect(paginate([], 1)).toEqual([]);
  });
});
