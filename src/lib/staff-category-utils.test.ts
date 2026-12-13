import { describe, expect, it } from "vitest";

import { resolveStaffJobPreferences } from "./staff-category-utils";

describe("resolveStaffJobPreferences", () => {
  const categories = [
    { id: "accounts-id", name: "Accounts" },
    { id: "field-id", name: "Field Work" },
    { id: "support-id", name: "Customer Support" },
  ];

  it("keeps every selected category in selection order and removes duplicates", () => {
    expect(
      resolveStaffJobPreferences(["field-id", "accounts", "accounts-id"], categories),
    ).toEqual({
      selected: [categories[1], categories[0]],
      unmatched: [],
    });
  });

  it("reports preferences that do not match an available category", () => {
    expect(resolveStaffJobPreferences(["not-available"], categories)).toEqual({
      selected: [],
      unmatched: ["not-available"],
    });
  });
});