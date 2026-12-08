-- Job Matching v2: Indexed 30k-job retrieval, candidate_profiles, and job_matches cache

-- 1. Extend public.jobs with structured matching columns
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS required_skills text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS min_yoe real DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS max_yoe real DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS role_domain text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS work_mode text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS enrichment_version integer NOT NULL DEFAULT 1;

-- Partial GIN index on normalized lowercase canonical skills for active jobs
CREATE INDEX IF NOT EXISTS idx_jobs_required_skills_gin
  ON public.jobs USING GIN (required_skills)
  WHERE is_active = true;

-- Partial B-tree index for fast active + work_mode + recency filtering
CREATE INDEX IF NOT EXISTS idx_jobs_active_workmode_created
  ON public.jobs (work_mode, created_at DESC)
  WHERE is_active = true;

-- 2. Cached candidate profiles (rebuilt on resume save or hash mismatch)
CREATE TABLE IF NOT EXISTS public.candidate_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  resume_id uuid DEFAULT NULL,
  resume_hash text NOT NULL DEFAULT '',
  canonical_skills text[] NOT NULL DEFAULT '{}',
  primary_stack text[] NOT NULL DEFAULT '{}',
  total_yoe real NOT NULL DEFAULT 0,
  seniority_band text NOT NULL DEFAULT 'Mid',
  role_domain text NOT NULL DEFAULT 'general_tech',
  home_city text NOT NULL DEFAULT '',
  profile_version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.candidate_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own candidate profile" ON public.candidate_profiles;
CREATE POLICY "Users can view own candidate profile"
  ON public.candidate_profiles FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can upsert own candidate profile" ON public.candidate_profiles;
CREATE POLICY "Users can upsert own candidate profile"
  ON public.candidate_profiles FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 3. Cached job match scores per (user, job, profile_version, scoring_version)
CREATE TABLE IF NOT EXISTS public.job_matches (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  profile_version integer NOT NULL DEFAULT 1,
  scoring_version integer NOT NULL DEFAULT 2,
  enrichment_version integer NOT NULL DEFAULT 1,
  score integer NOT NULL,
  band text NOT NULL,
  reasons jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, job_id, profile_version, scoring_version)
);

CREATE INDEX IF NOT EXISTS idx_job_matches_lookup
  ON public.job_matches (user_id, profile_version, scoring_version, score DESC);

ALTER TABLE public.job_matches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own job matches" ON public.job_matches;
CREATE POLICY "Users can view own job matches"
  ON public.job_matches FOR SELECT
  USING (auth.uid() = user_id);

-- 4. Indexed 30k candidate pool retrieval RPC
CREATE OR REPLACE FUNCTION public.match_jobs_pool(
  p_primary_skills text[] DEFAULT '{}',
  p_all_skills text[] DEFAULT '{}',
  p_candidate_yoe real DEFAULT 3,
  p_role_domain text DEFAULT 'general_tech',
  p_work_mode text DEFAULT 'all',
  p_location_patterns text[] DEFAULT '{}',
  p_company_patterns text[] DEFAULT '{}',
  p_search_query text DEFAULT '',
  p_since timestamptz DEFAULT (now() - interval '45 days'),
  p_pool_limit integer DEFAULT 400
)
RETURNS TABLE (
  id uuid,
  overlap_count integer,
  yoe_in_range boolean,
  domain_match boolean
)
LANGUAGE sql
STABLE
AS $$
  WITH base AS (
    SELECT
      j.id,
      j.required_skills,
      j.min_yoe,
      j.max_yoe,
      j.role_domain,
      j.created_at
    FROM public.jobs j
    WHERE j.is_active = true
      AND (p_since IS NULL OR j.created_at >= p_since)
      AND (
        p_work_mode = 'all'
        OR j.work_mode = p_work_mode
        OR (p_work_mode = 'remote' AND j.location ILIKE '%remote%')
        OR (p_work_mode = 'hybrid' AND j.location ILIKE '%hybrid%')
      )
      AND (
        cardinality(p_location_patterns) = 0
        OR EXISTS (
          SELECT 1 FROM unnest(p_location_patterns) lp
          WHERE j.location ILIKE lp
        )
      )
      AND (
        cardinality(p_company_patterns) = 0
        OR EXISTS (
          SELECT 1 FROM unnest(p_company_patterns) cp
          WHERE j.company_name ILIKE cp
        )
      )
      AND (
        coalesce(trim(p_search_query), '') = ''
        OR j.title ILIKE '%' || trim(p_search_query) || '%'
        OR j.company_name ILIKE '%' || trim(p_search_query) || '%'
        OR j.category ILIKE '%' || trim(p_search_query) || '%'
        OR j.requirements ILIKE '%' || trim(p_search_query) || '%'
      )
  ),
  primary_hits AS (
    SELECT
      b.id,
      coalesce(
        (SELECT count(*)::int FROM unnest(b.required_skills) rs WHERE rs = ANY(p_all_skills)),
        0
      ) AS overlap_count,
      (
        b.min_yoe IS NULL
        OR (p_candidate_yoe >= b.min_yoe - 1.5 AND (b.max_yoe IS NULL OR p_candidate_yoe <= b.max_yoe + 2.5))
      ) AS yoe_in_range,
      (b.role_domain IS NOT NULL AND b.role_domain = p_role_domain) AS domain_match,
      b.created_at
    FROM base b
    WHERE cardinality(p_primary_skills) > 0
      AND b.required_skills && p_primary_skills
    ORDER BY overlap_count DESC, yoe_in_range DESC, domain_match DESC, b.created_at DESC
    LIMIT greatest(50, p_pool_limit)
  ),
  fallback_hits AS (
    SELECT
      b.id,
      coalesce(
        (SELECT count(*)::int FROM unnest(b.required_skills) rs WHERE rs = ANY(p_all_skills)),
        0
      ) AS overlap_count,
      (
        b.min_yoe IS NULL
        OR (p_candidate_yoe >= b.min_yoe - 1.5 AND (b.max_yoe IS NULL OR p_candidate_yoe <= b.max_yoe + 2.5))
      ) AS yoe_in_range,
      (b.role_domain IS NOT NULL AND b.role_domain = p_role_domain) AS domain_match,
      b.created_at
    FROM base b
    WHERE NOT EXISTS (SELECT 1 FROM primary_hits ph WHERE ph.id = b.id)
      AND (
        cardinality(p_primary_skills) = 0
        OR (SELECT count(*) FROM primary_hits) < 50
        OR (cardinality(p_all_skills) > 0 AND b.required_skills && p_all_skills)
        OR b.role_domain = p_role_domain
      )
    ORDER BY overlap_count DESC, domain_match DESC, b.created_at DESC
    LIMIT 100
  ),
  combined AS (
    SELECT * FROM primary_hits
    UNION ALL
    SELECT * FROM fallback_hits
  )
  SELECT
    c.id,
    c.overlap_count,
    c.yoe_in_range,
    c.domain_match
  FROM combined c
  ORDER BY c.overlap_count DESC, c.yoe_in_range DESC, c.domain_match DESC, c.created_at DESC
  LIMIT greatest(50, p_pool_limit);
$$;
