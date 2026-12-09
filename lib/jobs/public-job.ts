import * as React from 'react';
import { supabaseAdmin } from '@/lib/supabase/admin';

const cacheFn: <T extends (...args: any[]) => any>(fn: T) => T =
  typeof (React as any).cache === 'function'
    ? (React as any).cache
    : (fn) => fn;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface PublicJobSummary {
  id: string;
  title: string;
  company_name: string;
  company_logo?: string | null;
  location: string | null;
  workplace_type?: string | null;
  job_type?: string | null;
  experience_level?: string | null;
  salary_range?: string | null;
  description?: string | null;
  requirements?: string | null;
  external_apply_url?: string | null;
  is_internal?: boolean | null;
  created_at?: string | null;
  is_active?: boolean | null;
}

export function isValidJobUuid(id: string): boolean {
  return UUID_REGEX.test((id || '').trim());
}

export function cleanJobSnippet(text?: string | null, maxLength = 140): string {
  if (!text) return '';
  const cleaned = text
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_`>~]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 3).trimEnd()}...`;
}

export const getPublicJobById = cacheFn(async (id: string): Promise<PublicJobSummary | null> => {
  const normalizedId = (id || '').trim();
  if (!isValidJobUuid(normalizedId)) {
    return null;
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('jobs')
      .select(
        'id, title, company_name, company_logo, location, workplace_type, job_type, experience_level, salary_range, description, requirements, external_apply_url, is_internal, created_at, is_active'
      )
      .eq('id', normalizedId)
      .eq('is_active', true)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return data as PublicJobSummary;
  } catch {
    return null;
  }
});
