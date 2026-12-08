import { NextResponse } from 'next/server';
import { verifyJobsAccess, checkIsUserPro } from '@/lib/jobs/auth-guard';
import { ResumeDocumentSchema } from '@/lib/jobs/types';
import { computeContentHash } from '@/lib/jobs/cost-guard';
import { evaluateResumeHeuristically, parseRawTextToDocument, sanitizeBulletText, detectResumeDomain } from '@/lib/jobs/xyz-evaluator';
import { deriveCandidateProfileFromDoc } from '@/lib/jobs/ai-client';
import { supabaseAdmin } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function formatTimeAgo(dateStr: string) {
  if (!dateStr) return 'Recently';
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export async function GET(request: Request) {
  try {
    const authCheck = await verifyJobsAccess(request);
    if (!authCheck.allowed || !authCheck.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Resilient query: Try querying with custom_slug; if column is missing in DB, fallback gracefully
    let resumes: any[] | null = null;
    let { data: primaryData, error: primaryErr } = await supabaseAdmin
      .from('job_resumes')
      .select('id, title, file_name, file_size, custom_slug, document_schema, raw_text, created_at, updated_at')
      .eq('user_id', authCheck.userId)
      .order('updated_at', { ascending: false });

    if (primaryErr && (primaryErr.code === '42703' || primaryErr.message?.includes('custom_slug'))) {
      const fallback = await supabaseAdmin
        .from('job_resumes')
        .select('id, title, file_name, file_size, document_schema, raw_text, created_at, updated_at')
        .eq('user_id', authCheck.userId)
        .order('updated_at', { ascending: false });

      if (fallback.error) throw fallback.error;
      resumes = fallback.data;
    } else if (primaryErr) {
      throw primaryErr;
    } else {
      resumes = primaryData;
    }

    // Fetch latest evaluations for these resumes
    const resumeIds = (resumes || []).map((r) => r.id);
    const evaluationsMap: Record<string, any> = {};

    if (resumeIds.length > 0) {
      const { data: evals } = await supabaseAdmin
        .from('job_evaluations')
        .select('*')
        .in('resume_id', resumeIds)
        .order('created_at', { ascending: false });

      if (evals) {
        for (const ev of evals) {
          if (!evaluationsMap[ev.resume_id]) {
            evaluationsMap[ev.resume_id] = {
              overallScore: ev.overall_score,
              pillarScores: ev.pillar_scores,
              detectedSeniority: ev.detected_seniority,
              targetRole: ev.target_role,
              strengths: ev.strengths,
              missingKeywords: ev.missing_keywords,
              suggestions: ev.suggestions,
              jobMatchVectors: ev.job_match_vectors,
            };
          }
        }
      }
    }

    // Find candidate's active custom vanity slug across all resumes
    const candidateCustomSlug =
      (resumes || []).find((r: any) => r.custom_slug)?.custom_slug ||
      (resumes || []).find((r: any) => (r.document_schema as any)?.customSlug)?.document_schema?.customSlug ||
      null;

    const formattedResumes = (resumes || []).map((r, index) => {
      let doc = r.document_schema;
      const isPrimary = index === 0;
      const isTainted =
        doc?.experience?.some((e: any) => e.company === 'Leading Tech Organization') ||
        doc?.projects?.some((p: any) => p.title === 'Distributed Real-Time Processing Engine');

      const isHollow =
        (!doc?.experience || doc.experience.length === 0) &&
        (!doc?.skills || doc.skills.length === 0) &&
        Boolean(r.raw_text && r.raw_text.trim().length > 100);

      if ((isTainted || isHollow) && r.raw_text) {
        try {
          doc = parseRawTextToDocument(r.raw_text);
          if ((r as any).custom_slug) {
            (doc as any).customSlug = (r as any).custom_slug;
          }
          // Auto-heal legacy or hollow database record in background
          supabaseAdmin
            .from('job_resumes')
            .update({
              document_schema: doc,
              title: doc.contact?.fullName && doc.contact.fullName !== 'Candidate Profile'
                ? `${doc.contact.fullName} - Resume`
                : r.title,
            })
            .eq('id', r.id)
            .then(() => {});
        } catch {
          // Keep existing doc on parse error
        }
      }

      let evaluation = evaluationsMap[r.id] || null;
      if (doc) {
        const docDomain = detectResumeDomain(r.raw_text || '', doc);
        const isHealthcareDoc = docDomain === 'healthcare';

        const expList = Array.isArray(doc.experience) ? doc.experience : [];
        expList.forEach((e: any) => {
          if (Array.isArray(e?.bullets)) {
            e.bullets = e.bullets.map((b: string) => sanitizeBulletText(b, docDomain));
          }
        });

        const docBullets = new Set(
          expList.flatMap((e: any) => (Array.isArray(e?.bullets) ? e.bullets : []))
        );
        const hasLegacyPlaceholder = evaluation?.suggestions?.some(
          (s: any) =>
            s.originalText?.includes('1.5M daily active requests') ||
            s.originalText?.includes('Spearheaded frontend migration to Next.js and TypeScript, reducing page load latency by 45%')
        );

        // Check if a healthcare candidate has stale/hallucinated tech suggestions or tech seniority
        const hasMismatchedTechSuggestions = isHealthcareDoc && (
          evaluation?.suggestions?.some(
            (s: any) =>
              s.suggestedRewrite?.includes('mobile users') ||
              s.suggestedRewrite?.includes('compute latency') ||
              s.suggestedRewrite?.includes('production workloads') ||
              s.suggestedRewrite?.includes('API response latency') ||
              s.rationale?.includes('engineering bars (Google, Meta, Uber)')
          ) ||
          evaluation?.detectedSeniority?.includes('Software Engineer')
        );

        const isHollowEvaluation = isHollow || !evaluation?.suggestions || evaluation.suggestions.length === 0;

        if (hasLegacyPlaceholder || hasMismatchedTechSuggestions || isHollowEvaluation || !evaluation) {
          // Stale evaluation from legacy placeholder document or domain mismatch or hollow doc: generate fresh
          try {
            evaluation = evaluateResumeHeuristically(doc, r.raw_text);
            supabaseAdmin
              .from('job_evaluations')
              .insert({
                resume_id: r.id,
                user_id: authCheck.userId,
                overall_score: evaluation.overallScore,
                pillar_scores: evaluation.pillarScores,
                detected_seniority: evaluation.detectedSeniority,
                target_role: evaluation.targetRole,
                strengths: evaluation.strengths,
                missing_keywords: evaluation.missingKeywords,
                suggestions: evaluation.suggestions,
                job_match_vectors: evaluation.jobMatchVectors,
              })
              .then(() => {});
          } catch (evalErr) {
            console.warn('Error during heuristic evaluation:', evalErr);
          }
        } else if (evaluation) {
          try {
            const fresh = evaluateResumeHeuristically(doc, r.raw_text);
            if (evaluation.suggestions && Array.isArray(evaluation.suggestions)) {
              // Sync applied status with current doc: if doc has suggestedRewrite, mark applied=true
              evaluation.suggestions = evaluation.suggestions.map((s: any) => {
                const isNowInDoc = docBullets.has(s.suggestedRewrite);
                if (isNowInDoc) {
                  return { ...s, applied: true };
                }
                return s;
              });
            }
            // Calibrate score with current state of document so applied suggestions maintain improved score
            evaluation.overallScore = Math.max(evaluation.overallScore || 0, fresh?.overallScore || 0);
            evaluation.pillarScores = {
              impact: Math.max(evaluation.pillarScores?.impact || 0, fresh?.pillarScores?.impact || 0),
              relevance: Math.max(evaluation.pillarScores?.relevance || 0, fresh?.pillarScores?.relevance || 0),
              brevity: Math.max(evaluation.pillarScores?.brevity || 0, fresh?.pillarScores?.brevity || 0),
            };
            if (!evaluation.strengths || evaluation.strengths.length === 0) {
              evaluation.strengths = fresh?.strengths || [];
            }
            if (fresh?.targetRole) {
              evaluation.targetRole = fresh.targetRole;
            }
            evaluation.missingDetails = fresh?.missingDetails || [];
            if (fresh?.detectedSeniority) {
              evaluation.detectedSeniority = fresh.detectedSeniority;
            }
            if (fresh?.jobMatchVectors) {
              evaluation.jobMatchVectors = fresh.jobMatchVectors;
            }
          } catch (freshErr) {
            console.warn('Error during fresh evaluation sync:', freshErr);
          }
        }
      }

      const activeTargetRole = evaluation?.targetRole || doc?.experience?.[0]?.roleTitle || evaluationsMap[r.id]?.targetRole || 'Software Engineer';

      return {
        id: r.id,
        name: r.title || r.file_name || 'Master Resume',
        // In Vouchins, only the Primary Master Resume holds the public shareable custom vanity slug
        customSlug: isPrimary ? (candidateCustomSlug || (r as any).custom_slug || (doc as any)?.customSlug || null) : null,
        targetJobTitle: activeTargetRole,
        lastModified: formatTimeAgo(r.updated_at),
        created: formatTimeAgo(r.created_at),
        isPrimary,
        status: 'Analysis Complete' as const,
        initialLetter: (r.title || 'R').charAt(0).toUpperCase(),
        document: doc,
        evaluation,
        updatedAt: r.updated_at,
      };
    });

    // Overall ATS score of the user's Primary Master Resume
    const primaryResume = formattedResumes.find((r) => r.isPrimary) || formattedResumes[0];
    const latestScore =
      primaryResume && primaryResume.evaluation
        ? primaryResume.evaluation.overallScore
        : null;

    return NextResponse.json({
      success: true,
      resumes: formattedResumes,
      rawCount: resumes?.length || 0,
      latestScore,
    });
  } catch (err: any) {
    console.error('List resumes error:', err);
    return NextResponse.json({ error: err.message || 'Failed to list resumes' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const authCheck = await verifyJobsAccess(request);
    if (!authCheck.allowed || !authCheck.userId) {
      return NextResponse.json({ error: 'Subscription required' }, { status: 403 });
    }

    const body = await request.json();
    const { title, document, evaluation, resumeId, changeSummary } = body;

    const validatedDoc = ResumeDocumentSchema.safeParse(document);
    if (!validatedDoc.success) {
      return NextResponse.json(
        { error: 'Invalid resume document schema', details: validatedDoc.error.issues },
        { status: 400 }
      );
    }

    const isUuid = (id?: string | null): boolean =>
      Boolean(id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));

    const idem = (await import('@/lib/jobs/entitlements')).resolveIdempotencyKey(request);
    if (!idem.ok) {
      return NextResponse.json({ error: idem.error }, { status: 400 });
    }
    const requestId = idem.key;

    let savedId = isUuid(resumeId) ? resumeId : null;

    if (savedId) {
      // Atomic ownership-verified update: if 0 rows affected (stale/deleted/foreign), fall through to new-resume path with consume
      const { data: updatedRow, error: updateErr } = await supabaseAdmin
        .from('job_resumes')
        .update({
          title: title || `${validatedDoc.data.contact.fullName || 'Candidate'} - Resume`,
          document_schema: validatedDoc.data,
          updated_at: new Date().toISOString(),
        })
        .eq('id', savedId)
        .eq('user_id', authCheck.userId)
        .select('id')
        .maybeSingle();

      if (updateErr) throw updateErr;

      if (!updatedRow) {
        savedId = null;
      } else {
        // Create version snapshot
        await supabaseAdmin.from('job_resume_versions').insert({
          resume_id: savedId,
          user_id: authCheck.userId,
          document_schema: validatedDoc.data,
          change_summary: changeSummary || 'Manual update via interactive editor',
        });

        // If user is explicitly setting this resume as primary, migrate any existing custom slug to it
        if (changeSummary === 'Set as primary Master Resume') {
          try {
            const { data: previousSlugRows } = await supabaseAdmin
              .from('job_resumes')
              .select('id, custom_slug')
              .eq('user_id', authCheck.userId)
              .not('custom_slug', 'is', null);

            const existingSlug = previousSlugRows?.find((r) => r.custom_slug)?.custom_slug;
            if (existingSlug) {
              await supabaseAdmin
                .from('job_resumes')
                .update({ custom_slug: null })
                .eq('user_id', authCheck.userId);

              await supabaseAdmin
                .from('job_resumes')
                .update({ custom_slug: existingSlug })
                .eq('id', savedId);
            }
          } catch {
            // non-fatal
          }
        }
      }
    }

    if (!savedId) {
      // Enforce non-bypassable resume_upload quota before creating a new row
      const {
        consumeEntitlement,
        markUsageCompleted,
        quotaDeniedResponse,
        refundEntitlement,
      } = await import('@/lib/jobs/entitlements');

      const uploadGate = await consumeEntitlement(authCheck.userId, 'resume_upload', requestId);
      if (!uploadGate.allowed) {
        return quotaDeniedResponse(uploadGate);
      }

      const extractedProfile = body.extractedProfile || deriveCandidateProfileFromDoc(validatedDoc.data);

      // Insert new (resilient if extracted_profile column isn't migrated yet)
      let insertRes = await supabaseAdmin
        .from('job_resumes')
        .insert({
          user_id: authCheck.userId,
          title: title || `${validatedDoc.data.contact.fullName || 'Candidate'} - Resume`,
          document_schema: validatedDoc.data,
          extracted_profile: extractedProfile,
          ai_extracted_at: new Date().toISOString(),
        })
        .select('id')
        .single();

      if (insertRes.error && (insertRes.error.code === '42703' || insertRes.error.message?.includes('extracted_profile'))) {
        insertRes = await supabaseAdmin
          .from('job_resumes')
          .insert({
            user_id: authCheck.userId,
            title: title || `${validatedDoc.data.contact.fullName || 'Candidate'} - Resume`,
            document_schema: validatedDoc.data,
          })
          .select('id')
          .single();
      }

      if (insertRes.error) {
        await refundEntitlement(authCheck.userId, 'resume_upload', requestId, 'db_insert_error');
        throw insertRes.error;
      }
      savedId = insertRes.data.id;
      await markUsageCompleted(authCheck.userId, 'resume_upload', requestId);

      await supabaseAdmin.from('job_resume_versions').insert({
        resume_id: savedId,
        user_id: authCheck.userId,
        document_schema: validatedDoc.data,
        change_summary: 'Initial resume creation',
      });
    }

    // Persist latest evaluation record
    let finalEvaluation = evaluation;
    if (!finalEvaluation) {
      finalEvaluation = evaluateResumeHeuristically(validatedDoc.data);
    }

    if (savedId && finalEvaluation) {
      const contentHash = computeContentHash(JSON.stringify(validatedDoc.data));
      await supabaseAdmin.from('job_evaluations').insert({
        resume_id: savedId,
        user_id: authCheck.userId,
        content_hash: contentHash,
        overall_score: finalEvaluation.overallScore,
        pillar_scores: finalEvaluation.pillarScores,
        detected_seniority: finalEvaluation.detectedSeniority,
        target_role: finalEvaluation.targetRole,
        strengths: finalEvaluation.strengths || [],
        missing_keywords: finalEvaluation.missingKeywords || [],
        suggestions: finalEvaluation.suggestions || [],
        job_match_vectors: finalEvaluation.jobMatchVectors || {},
      });
    }

    if (savedId) {
      const { syncCandidateProfileToDb } = await import('@/lib/jobs/matching-v2');
      await syncCandidateProfileToDb(supabaseAdmin, authCheck.userId, savedId, validatedDoc.data);
    }

    return NextResponse.json({
      success: true,
      resumeId: savedId,
      evaluation: finalEvaluation,
    });
  } catch (err: any) {
    console.error('Save resume error:', err);
    return NextResponse.json({ error: err.message || 'Failed to save resume' }, { status: 500 });
  }
}
