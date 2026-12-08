import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getMarketingPrincipal } from "@/lib/marketing/auth";
import { parseCampaignEmailList, resolveCampaignSenderEmail } from "@/lib/marketing/campaign-email-options";

const editable = ["title", "body", "target_type", "recipient_group_id", "recipient_group_name", "status", "scheduled_at", "from_email", "cc_emails", "bcc_emails"] as const;
function values(body: any) { const out: any = {}; for (const k of editable) if (k in body) out[k] = body[k]; return out; }
function normalizeEmailOptions(input: any): { error?: string } {
  if ("from_email" in input) {
    input.from_email = resolveCampaignSenderEmail(input.from_email);
  }
  if ("cc_emails" in input) {
    const parsedCc = parseCampaignEmailList(input.cc_emails);
    if (parsedCc.invalid.length > 0) return { error: `Invalid CC email format: ${parsedCc.invalid.join(", ")}` };
    input.cc_emails = parsedCc.emails;
  }
  if ("bcc_emails" in input) {
    const parsedBcc = parseCampaignEmailList(input.bcc_emails);
    if (parsedBcc.invalid.length > 0) return { error: `Invalid BCC email format: ${parsedBcc.invalid.join(", ")}` };
    input.bcc_emails = parsedBcc.emails;
  }
  return {};
}
async function validAudience(id: string) {
  if (id === "manual_emails") return true;
  if (["default_all", "default_verified", "default_unverified", "default_email", "default_google", "default_linkedin"].includes(id)) return true;
  if (id?.startsWith("default_company_")) {
    const { count } = await supabaseAdmin.from("companies").select("id", { count: "exact", head: true }).eq("id", id.slice("default_company_".length));
    return Boolean(count);
  }
  if (id?.startsWith("default_location_")) {
    try {
      const location = decodeURIComponent(id.slice("default_location_".length)).trim();
      if (!location) return false;
      const { count } = await supabaseAdmin.from("users").select("id", { count: "exact", head: true }).eq("is_active", true).eq("city", location);
      return Boolean(count);
    } catch {
      return false;
    }
  }
  const { count } = await supabaseAdmin.from("user_groups").select("id", { count: "exact", head: true }).eq("id", id);
  return Boolean(count);
}

export async function GET() {
  const p = await getMarketingPrincipal(); if (!p) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  let q = supabaseAdmin.from("campaigns").select("*").order("created_at", { ascending: false });
  if (!p.isAdmin) q = q.eq("created_by", p.id);
  const { data, error } = await q; return error ? NextResponse.json({ error: error.message }, { status: 400 }) : NextResponse.json({ campaigns: data });
}
export async function POST(req: Request) {
  const p = await getMarketingPrincipal(); if (!p) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json(); const input = values(body);
  const emailCheck = normalizeEmailOptions(input);
  if (emailCheck.error) return NextResponse.json({ error: emailCheck.error }, { status: 400 });
  if (!input.title || !input.body || !["email", "notification"].includes(input.target_type) || !await validAudience(input.recipient_group_id)) return NextResponse.json({ error: "Invalid campaign" }, { status: 400 });
  const status = input.status === "scheduled" ? "scheduled" : "draft";
  const { data, error } = await supabaseAdmin.from("campaigns").insert({ ...input, status, created_by: p.id }).select().single();
  return error ? NextResponse.json({ error: error.message }, { status: 400 }) : NextResponse.json({ campaign: data }, { status: 201 });
}
export async function PATCH(req: Request) {
  const p = await getMarketingPrincipal(); if (!p) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json(); const input = values(body);
  const emailCheck = normalizeEmailOptions(input);
  if (emailCheck.error) return NextResponse.json({ error: emailCheck.error }, { status: 400 });
  if (input.recipient_group_id && !await validAudience(input.recipient_group_id)) return NextResponse.json({ error: "Invalid audience" }, { status: 400 });
  let q = supabaseAdmin.from("campaigns").update({ ...input, updated_at: new Date().toISOString() }).eq("id", body.id).in("status", ["draft", "scheduled", "rejected", "failed"]);
  if (!p.isAdmin) q = q.eq("created_by", p.id);
  const { data, error } = await q.select().maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (data) return NextResponse.json({ campaign: data });
  let existing = supabaseAdmin.from("campaigns").select("status").eq("id", body.id);
  if (!p.isAdmin) existing = existing.eq("created_by", p.id);
  const { data: current } = await existing.maybeSingle();
  if (!current) return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  return NextResponse.json({
    error: current.status === "sent"
      ? "This campaign has already been sent. Use Reuse to create an editable copy."
      : `Campaign cannot be edited while its status is ${String(current.status).replaceAll("_", " ")}.`,
    status: current.status,
  }, { status: 409 });
}
export async function DELETE(req: Request) {
  const p = await getMarketingPrincipal(); if (!p) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const id = new URL(req.url).searchParams.get("id");
  let q = supabaseAdmin.from("campaigns").delete().eq("id", id || "").neq("status", "sending"); if (!p.isAdmin) q = q.eq("created_by", p.id);
  const { data, error } = await q.select("id").maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return data ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Not found or currently sending" }, { status: 409 });
}
