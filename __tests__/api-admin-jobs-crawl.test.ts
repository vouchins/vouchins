/**
 * @jest-environment node
 */

import { GET, POST } from "@/app/api/admin/jobs/crawl/route";

jest.mock("@/lib/admin/auth", () => ({
  requireActiveAdmin: jest.fn().mockResolvedValue({ response: null }),
}));

const mockCrawlAndSyncTechJobs = jest.fn().mockResolvedValue({
  success: true,
  batchIndex: 0,
  batchSize: 10,
  totalBatches: 1,
  totalCompanies: 2,
  nextBatchIndex: 0,
  companiesProcessed: ["Acme"],
  crawled: 5,
  inserted: 2,
  skippedDuplicates: 3,
  sources: [],
  importedJobs: [],
});

jest.mock("@/lib/jobs/crawler", () => ({
  crawlAndSyncTechJobs: (...args: unknown[]) => mockCrawlAndSyncTechJobs(...args),
}));

const mockFrom = jest.fn();
jest.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

describe("Admin Jobs Crawl API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("GET returns lastCrawledAt from the latest crawled job", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "companies") {
        return {
          select: () => ({
            order: async () => ({
              data: [{ id: "1", name: "Acme", domain: "acme.com" }],
              count: 1,
            }),
          }),
        };
      }
      if (table === "crawl_restricted_companies") {
        return {
          select: () => ({
            order: async () => ({ data: [] }),
          }),
        };
      }
      if (table === "jobs") {
        return {
          select: () => ({
            not: () => ({
              order: () => ({
                limit: () => ({
                  maybeSingle: async () => ({
                    data: { updated_at: "2026-12-06T09:30:00.000Z" },
                  }),
                }),
              }),
            }),
          }),
        };
      }
      return {};
    });

    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.lastCrawledAt).toBe("2026-12-06T09:30:00.000Z");
  });

  it("POST returns lastCrawledAt ISO timestamp after running crawl", async () => {
    const req = new Request("http://localhost:3000/api/admin/jobs/crawl", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchIndex: 0 }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(typeof json.lastCrawledAt).toBe("string");
    expect(Number.isNaN(Date.parse(json.lastCrawledAt))).toBe(false);
  });
});
