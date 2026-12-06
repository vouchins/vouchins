/**
 * @jest-environment node
 */

const mockOr = jest.fn();
const mockSelect = jest.fn();
const mockFrom = jest.fn();

jest.mock("@/lib/jobs/auth-guard", () => ({
  verifyJobsAccess: jest.fn().mockResolvedValue({ allowed: false, userId: null }),
}));

jest.mock("@/lib/jobs/active-resume", () => ({
  getActiveResumeRow: jest.fn().mockResolvedValue({ row: null, error: null }),
}));

jest.mock("@/lib/supabase/admin", () => {
  const createBuilder = () => {
    const builder: any = {
      select: (...args: unknown[]) => {
        mockSelect(...args);
        return builder;
      },
      eq: () => builder,
      neq: () => builder,
      not: () => builder,
      gte: () => builder,
      ilike: () => builder,
      or: (...args: unknown[]) => {
        mockOr(...args);
        return builder;
      },
      order: () => builder,
      range: () => builder,
      limit: () => builder,
      maybeSingle: async () => ({ data: null, error: null }),
      then: (resolve: any) =>
        Promise.resolve({
          data: [
            {
              id: "job-1",
              title: "Senior React Engineer",
              company_name: "Acme",
              company_logo: "",
              location: "Remote",
              job_type: "Full-time",
              experience_level: "Senior",
              category: "Engineering",
              salary_range: "",
              description: "Build React UIs",
              requirements: "React, TypeScript",
              external_apply_url: "https://acme.com/jobs/1",
              ai_extracted_metadata: null,
              created_at: new Date().toISOString(),
            },
          ],
          error: null,
          count: 1,
        }).then(resolve),
    };
    return builder;
  };

  return {
    supabaseAdmin: {
      from: (...args: unknown[]) => {
        mockFrom(...args);
        return createBuilder();
      },
    },
  };
});

import { GET } from "@/app/api/jobs/route";

describe("GET /api/jobs search & performance", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("uses estimated count, skips description.ilike, and preserves work_mode with search", async () => {
    const req = new Request(
      "http://localhost:3000/api/jobs?q=react&work_mode=remote"
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.jobs).toHaveLength(1);
    expect(json.jobs[0].title).toBe("Senior React Engineer");

    expect(mockSelect).toHaveBeenCalledWith(
      expect.stringContaining("id, title"),
      { count: "estimated" }
    );
    expect(mockOr).toHaveBeenCalledTimes(1);
    const orClause = String(mockOr.mock.calls[0][0]);
    expect(orClause).toContain('title.ilike."%react%"');
    expect(orClause).toContain("location.ilike.%remote%");
    expect(orClause).not.toContain("description.ilike");
  });
});
