import { FIXED_CATEGORIES, SANITY_CATEGORIES } from "./categories";

describe("categories", () => {
  it("provides six categories with matching slugs", () => {
    expect(SANITY_CATEGORIES).toHaveLength(6);
    for (const category of SANITY_CATEGORIES) {
      expect(category.slug).toBe(category.name.toLowerCase());
    }
  });

  it("exposes a copy so consumers cannot mutate the canonical list", () => {
    expect(FIXED_CATEGORIES).toEqual(SANITY_CATEGORIES);
    expect(FIXED_CATEGORIES).not.toBe(SANITY_CATEGORIES);
  });
});
