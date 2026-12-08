/**
 * Batched, resumable backfill for Job Matching v2 columns on public.jobs.
 * Usage: npx tsx --env-file=.env.local scripts/backfill-jobs-v2.ts
 */
import { createClient } from '@supabase/supabase-js';
import { extractJobMetadataDeterministic } from '../lib/jobs/job-ai-extractor';
import { ENRICHMENT_VERSION, extractJobEnrichment } from '../lib/jobs/matching-v2';

const BATCH_SIZE = 250;

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
  }

  const supabase = createClient(url, serviceKey);
  let lastId: string | null = null;
  let processed = 0;
  let updated = 0;

  while (true) {
    let query = supabase
      .from('jobs')
      .select('id, title, company_name, location, job_type, experience_level, description, requirements, ai_extracted_metadata')
      .eq('is_active', true)
      .order('id', { ascending: true })
      .limit(BATCH_SIZE);

    if (lastId) {
      query = query.gt('id', lastId);
    }

    const { data: rows, error } = await query;
    if (error) throw error;
    if (!rows || rows.length === 0) break;

    for (const row of rows) {
      const aiMeta = row.ai_extracted_metadata || extractJobMetadataDeterministic(row);
      const v2 = extractJobEnrichment({ ...row, ai_extracted_metadata: aiMeta });

      const { error: upErr } = await supabase
        .from('jobs')
        .update({
          ai_extracted_metadata: aiMeta,
          required_skills: v2.requiredSkills,
          min_yoe: v2.minYoe,
          max_yoe: v2.maxYoe,
          role_domain: v2.roleDomain,
          work_mode: v2.workMode,
          enrichment_version: ENRICHMENT_VERSION,
        })
        .eq('id', row.id);

      if (!upErr) updated++;
      processed++;
    }

    lastId = rows[rows.length - 1].id;
    console.log(`Processed ${processed} jobs (${updated} updated)...`);
  }

  console.log(`Backfill complete: ${updated}/${processed} jobs enriched.`);
}

main().catch((err) => {
  console.error('Backfill failed:', err);
  process.exit(1);
});
