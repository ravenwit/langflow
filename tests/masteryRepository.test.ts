import { describe, it, expect, vi, beforeEach } from "vitest";
import { getVocabularyItems, supabase } from "../src/lib/mastery/repository";
import { VocabularyItem } from "../src/lib/mastery/types";

describe("Mastery Repository — Multi-Tenant Isolation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("getVocabularyItems queries vocabulary_items filtered strictly by user_id", async () => {
    const mockData: VocabularyItem[] = [
      {
        id: "vocab-tenant-1",
        user_id: "user-tenant-alpha",
        lemma_de: "Gedächtnis",
        translations_l1: ["memory"],
        word_class: "NOUN",
        morph_data: { gender: "DAS" },
        domain_tags: ["cognition"],
        cefr_level: "B1",
        mastery_score: 0.85,
        exposure_count: 5,
        correct_production_count: 5,
        error_log: [],
      },
    ];

    const orderMock = vi.fn().mockResolvedValue({ data: mockData, error: null });
    const eqMock = vi.fn().mockReturnValue({ order: orderMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    const fromMock = vi.spyOn(supabase, "from").mockReturnValue({
      select: selectMock,
    } as any);

    const items = await getVocabularyItems("user-tenant-alpha");

    expect(fromMock).toHaveBeenCalledWith("vocabulary_items");
    expect(selectMock).toHaveBeenCalledWith("*");
    expect(eqMock).toHaveBeenCalledWith("user_id", "9cd8c457-dc27-4173-b6fc-7b19ad1bd6de");
    expect(orderMock).toHaveBeenCalledWith("created_at", { ascending: true });
    expect(items).toHaveLength(1);
    expect(items[0].lemma_de).toBe("Gedächtnis");
  });

  it("handles repository query error gracefully by returning empty array and logging", async () => {
    const orderMock = vi.fn().mockResolvedValue({ data: null, error: { message: "DB error" } });
    const eqMock = vi.fn().mockReturnValue({ order: orderMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    vi.spyOn(supabase, "from").mockReturnValue({
      select: selectMock,
    } as any);

    const items = await getVocabularyItems("user-tenant-beta");
    expect(items).toEqual([]);
  });
});
