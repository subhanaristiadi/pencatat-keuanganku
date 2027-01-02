import { describe, expect, it } from "vitest";
import {
  CATEGORY_NAME_MAX_LENGTH,
  categoriesForType,
  categoryNamesForType,
  describeCategoryError,
  optionsWithCurrent,
  parseCategoryRow,
  pickCategoryForType,
  validateCategoryName,
  type Category,
} from "./categories";

function makeCategory(overrides: Partial<Category>): Category {
  return {
    id: "category-1",
    userId: "user-1",
    tipe: "pengeluaran",
    name: "Makanan",
    systemKey: "makanan",
    sortOrder: 1,
    ...overrides,
  };
}

describe("parseCategoryRow", () => {
  it("parses a valid category row", () => {
    expect(
      parseCategoryRow({
        id: "category-1",
        user_id: "user-1",
        tipe: "pengeluaran",
        name: "  Makanan ",
        system_key: "makanan",
        sort_order: "2",
      })
    ).toEqual({
      id: "category-1",
      userId: "user-1",
      tipe: "pengeluaran",
      name: "Makanan",
      systemKey: "makanan",
      sortOrder: 2,
    });
  });

  it("rejects unknown types and empty names", () => {
    expect(
      parseCategoryRow({
        id: "category-1",
        user_id: "user-1",
        tipe: "lain",
        name: "Makanan",
        system_key: null,
        sort_order: 1,
      })
    ).toBeNull();

    expect(
      parseCategoryRow({
        id: "category-1",
        user_id: "user-1",
        tipe: "pemasukan",
        name: "   ",
        system_key: null,
        sort_order: 1,
      })
    ).toBeNull();
  });
});

describe("validateCategoryName", () => {
  it("trims valid names", () => {
    expect(validateCategoryName("  Kopi ", ["Makanan"])).toEqual({
      valid: true,
      name: "Kopi",
    });
  });

  it("rejects empty names", () => {
    expect(validateCategoryName("   ", [])).toEqual({
      valid: false,
      message: "Nama kategori wajib diisi.",
    });
  });

  it("enforces maximum length", () => {
    expect(
      validateCategoryName("a".repeat(CATEGORY_NAME_MAX_LENGTH), []).valid
    ).toBe(true);
    expect(
      validateCategoryName("a".repeat(CATEGORY_NAME_MAX_LENGTH + 1), []).valid
    ).toBe(false);
  });

  it("rejects duplicates case-insensitively", () => {
    expect(validateCategoryName("makanan", ["Makanan"])).toEqual({
      valid: false,
      message: "Nama kategori sudah ada.",
    });
  });

  it("allows the same name in another type when checked against that type only", () => {
    expect(validateCategoryName("Lainnya", ["Gaji"])).toEqual({
      valid: true,
      name: "Lainnya",
    });
  });

  it("rejects control characters", () => {
    expect(validateCategoryName("Makan\nan", []).valid).toBe(false);
  });
});

describe("categoryNamesForType", () => {
  const categories = [
    makeCategory({ id: "1", tipe: "pengeluaran", name: "Makanan" }),
    makeCategory({ id: "2", tipe: "pengeluaran", name: "Kopi" }),
    makeCategory({ id: "3", tipe: "pemasukan", name: "Gaji" }),
  ];

  it("filters categories by type", () => {
    expect(categoriesForType(categories, "pengeluaran").map((c) => c.name)).toEqual([
      "Makanan",
      "Kopi",
    ]);
    expect(categoriesForType(categories, "pemasukan").map((c) => c.name)).toEqual([
      "Gaji",
    ]);
  });

  it("returns names for the requested type only", () => {
    expect(categoryNamesForType(categories, "pengeluaran")).toEqual([
      "Makanan",
      "Kopi",
    ]);
    expect(categoryNamesForType(categories, "pemasukan")).toEqual(["Gaji"]);
  });

  it("falls back to defaults when the list is empty", () => {
    expect(categoryNamesForType([], "pengeluaran")).toEqual([
      "Makanan",
      "Transport",
      "Belanja",
      "Tagihan",
      "Lainnya",
    ]);
    expect(categoryNamesForType([], "pemasukan")).toEqual(["Gaji", "Lainnya"]);
  });
});

describe("optionsWithCurrent", () => {
  it("keeps the list when the current value exists", () => {
    expect(optionsWithCurrent(["Makanan", "Kopi"], "Kopi")).toEqual([
      "Makanan",
      "Kopi",
    ]);
  });

  it("appends a missing current value", () => {
    expect(optionsWithCurrent(["Makanan"], "Makanan lama")).toEqual([
      "Makanan",
      "Makanan lama",
    ]);
  });

  it("ignores an empty current value", () => {
    expect(optionsWithCurrent(["Makanan"], "")).toEqual(["Makanan"]);
  });
});

describe("pickCategoryForType", () => {
  it("keeps the current category when it exists in the target type", () => {
    expect(pickCategoryForType(["Gaji", "Lainnya"], "Lainnya")).toBe(
      "Lainnya"
    );
  });

  it("falls back to the first category when the current one is missing", () => {
    expect(pickCategoryForType(["Gaji", "Lainnya"], "Makanan")).toBe("Gaji");
  });
});

describe("describeCategoryError", () => {
  it("maps duplicate names from RPC errors and unique violations", () => {
    expect(
      describeCategoryError({ message: "category_name_taken" })
    ).toBe("Nama kategori sudah ada.");
    expect(
      describeCategoryError({
        message: "duplicate key value violates unique constraint",
        code: "23505",
      })
    ).toBe("Nama kategori sudah ada.");
  });

  it("maps last-category, in-use, and invalid-target errors", () => {
    expect(describeCategoryError({ message: "last_category" })).toContain(
      "Minimal harus ada satu kategori"
    );
    expect(describeCategoryError({ message: "category_in_use" })).toContain(
      "Pilih kategori tujuan"
    );
    expect(
      describeCategoryError({ message: "invalid_reassign_target" })
    ).toBe("Kategori tujuan tidak valid.");
  });

  it("explains when the schema has not been migrated", () => {
    expect(
      describeCategoryError({
        message: "Could not find the function public.create_category",
      })
    ).toContain("skema database terbaru");
  });
});
