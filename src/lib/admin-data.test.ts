import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSupabase } = vi.hoisted(() => ({
  mockSupabase: { from: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: mockSupabase }));

import { locationsQueryOptions } from "./admin-data";

describe("locations query", () => {
  beforeEach(() => {
    mockSupabase.from.mockImplementation((table: string) => {
      const builder = { select: vi.fn(), order: vi.fn() };
      builder.select.mockReturnValue(builder);
      builder.order.mockResolvedValue({
        data:
          table === "panchayaths"
            ? [
                {
                  id: "panchayath-1",
                  name: "North",
                  district: "Malappuram",
                  ward_count: 1,
                  is_active: true,
                  is_demo: false,
                },
              ]
            : [
                {
                  id: "ward-1",
                  panchayath_id: "panchayath-1",
                  ward_number: 1,
                  ward_name: "Ward 1",
                  is_active: true,
                },
              ],
        error: null,
      });
      return builder;
    });
  });

  it("returns ward records alongside panchayaths", async () => {
    const queryClient = new QueryClient();
    const locations = await queryClient.fetchQuery(locationsQueryOptions);

    expect(mockSupabase.from).toHaveBeenCalledWith("wards");
    expect(locations.wards).toEqual([
      {
        id: "ward-1",
        panchayath_id: "panchayath-1",
        ward_number: 1,
        ward_name: "Ward 1",
        is_active: true,
      },
    ]);
  });
});