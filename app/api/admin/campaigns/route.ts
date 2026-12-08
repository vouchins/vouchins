import { NextResponse } from "next/server";
import { requireActiveAdmin } from "@/lib/admin/auth";
import { transporter } from "@/lib/email";
import { getTargetNotificationEmail } from "@/lib/email-notifications";
import { getMarketingPrincipal } from "@/lib/marketing/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { campaignEmailFooter, emailPreferenceUrls, getUnsubscribedCampaignEmails, normalizeCampaignEmail } from "@/lib/marketing/email-preferences";
import { parseCampaignEmailList, resolveCampaignSenderEmail } from "@/lib/marketing/campaign-email-options";
export async function GET() {
  try {
    const principal = await getMarketingPrincipal();
    if (!principal?.isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Use the same service-role client as the marketing workspace. Besides
    // bypassing campaign RLS for admins, this guarantees drafts created by a
    // marketing manager are read from the same configured Supabase project.
    const { data: campaigns, error: fetchError } = await supabaseAdmin
      .from("campaigns")
      .select("*")
      .order("created_at", { ascending: false });

    if (fetchError) throw fetchError;

    return NextResponse.json({ success: true, campaigns });
  } catch (err: any) {
    console.error("Error fetching campaigns:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireActiveAdmin();
    if (auth.response) return auth.response;
    const { user } = auth;

    const {
      title,
      body,
      targetType,
      recipientGroupId,
      recipientGroupName,
      status,
      scheduledAt,
      fromEmail,
      from_email,
      ccEmails,
      cc_emails,
      bccEmails,
      bcc_emails,
    } = await req.json();

    if (!title || !body || !targetType || !recipientGroupId || !recipientGroupName) {
      return NextResponse.json({ error: "Missing required campaign fields" }, { status: 400 });
    }

    const parsedCc = parseCampaignEmailList(ccEmails ?? cc_emails);
    if (parsedCc.invalid.length > 0) {
      return NextResponse.json(
        { error: `Invalid CC email format: ${parsedCc.invalid.join(", ")}` },
        { status: 400 }
      );
    }

    const parsedBcc = parseCampaignEmailList(bccEmails ?? bcc_emails);
    if (parsedBcc.invalid.length > 0) {
      return NextResponse.json(
        { error: `Invalid BCC email format: ${parsedBcc.invalid.join(", ")}` },
        { status: 400 }
      );
    }

    const resolvedFromEmail = resolveCampaignSenderEmail(fromEmail ?? from_email);

    const parsedScheduledAt = typeof scheduledAt === "string" && scheduledAt.trim() ? new Date(scheduledAt) : null;
    const isScheduled = status === "scheduled";
    if (isScheduled && (!parsedScheduledAt || Number.isNaN(parsedScheduledAt.getTime()))) {
      return NextResponse.json({ error: "A valid scheduled date/time is required" }, { status: 400 });
    }

    const baseCampaignPayload = {
      title: title.trim(),
      body: body.trim(),
      target_type: targetType,
      recipient_group_id: recipientGroupId,
      recipient_group_name: recipientGroupName,
      status: isScheduled ? "scheduled" : status === "sent" ? "sending" : "draft",
      scheduled_at: parsedScheduledAt?.toISOString() || null,
      created_by: user.id,
    };

    const extendedCampaignPayload =
      targetType === "email"
        ? {
            ...baseCampaignPayload,
            from_email: resolvedFromEmail,
            cc_emails: parsedCc.emails,
            bcc_emails: parsedBcc.emails,
          }
        : baseCampaignPayload;

    // Create campaign record (fall back if migration columns are not yet applied)
    let { data: campaign, error: createError } = await supabaseAdmin
      .from("campaigns")
      .insert(extendedCampaignPayload)
      .select()
      .single();

    if (
      createError &&
      (createError.code === "42703" || createError.message?.includes("from_email") || createError.message?.includes("cc_emails"))
    ) {
      const retry = await supabaseAdmin
        .from("campaigns")
        .insert(baseCampaignPayload)
        .select()
        .single();
      campaign = retry.data;
      createError = retry.error;
    }

    if (createError) throw createError;

    // If it's a draft or scheduled send, stop here
    if (status === "draft" || isScheduled) {
      return NextResponse.json({ success: true, campaign });
    }

    // 2. Resolve users for target group
    let targetUsers: any[] = [];

    if (recipientGroupId === "default_all") {
      const { data } = await supabaseAdmin
        .from("users")
        .select("id, email, personal_email, full_name, company:companies(domain)")
        .eq("is_active", true);
      targetUsers = data || [];
    } else if (recipientGroupId === "default_verified") {
      const { data } = await supabaseAdmin
        .from("users")
        .select("id, email, personal_email, full_name, company:companies(domain)")
        .eq("is_active", true)
        .eq("is_verified", true);
      targetUsers = data || [];
    } else if (recipientGroupId === "default_unverified") {
      const { data } = await supabaseAdmin
        .from("users")
        .select("id, email, personal_email, full_name, company:companies(domain)")
        .eq("is_active", true)
        .eq("is_verified", false);
      targetUsers = data || [];
    } else if (recipientGroupId === "default_email") {
      // Find users with 'email' provider
      const { data: providers } = await supabaseAdmin
        .from("user_identity_providers")
        .select("user_id")
        .eq("provider", "email");
      const userIds = providers?.map((p: any) => p.user_id) || [];
      if (userIds.length > 0) {
        const { data } = await supabaseAdmin
          .from("users")
          .select("id, email, personal_email, full_name, company:companies(domain)")
          .eq("is_active", true)
          .in("id", userIds);
        targetUsers = data || [];
      }
    } else if (recipientGroupId === "default_google") {
      // Find users with 'google' provider
      const { data: providers } = await supabaseAdmin
        .from("user_identity_providers")
        .select("user_id")
        .eq("provider", "google");
      const userIds = providers?.map((p: any) => p.user_id) || [];
      if (userIds.length > 0) {
        const { data } = await supabaseAdmin
          .from("users")
          .select("id, email, personal_email, full_name, company:companies(domain)")
          .eq("is_active", true)
          .in("id", userIds);
        targetUsers = data || [];
      }
    } else if (recipientGroupId === "default_linkedin") {
      // Find users with 'linkedin' or 'linkedin_oidc' provider
      const { data: providers } = await supabaseAdmin
        .from("user_identity_providers")
        .select("user_id")
        .ilike("provider", "linkedin%");
      const userIds = providers?.map((p: any) => p.user_id) || [];
      if (userIds.length > 0) {
        const { data } = await supabaseAdmin
          .from("users")
          .select("id, email, personal_email, full_name, company:companies(domain)")
          .eq("is_active", true)
          .in("id", userIds);
        targetUsers = data || [];
      }
    } else if (recipientGroupId.startsWith("default_company_")) {
      const companyId = recipientGroupId.replace("default_company_", "");
      const { data } = await supabaseAdmin
        .from("users")
        .select("id, email, personal_email, full_name, company:companies(domain)")
        .eq("is_active", true)
        .eq("company_id", companyId);
      targetUsers = data || [];
    } else if (recipientGroupId === "manual_emails") {
      const emails = (recipientGroupName || "")
        .split(",")
        .map((e: string) => e.trim())
        .filter((e: string) => e.includes("@"));

      if (emails.length > 0) {
        // Query users matching these email addresses in parallel to pull their names and details if registered
        const [resEmail, resPersonal] = await Promise.all([
          supabaseAdmin
            .from("users")
            .select("id, email, personal_email, full_name, company:companies(domain)")
            .eq("is_active", true)
            .in("email", emails),
          supabaseAdmin
            .from("users")
            .select("id, email, personal_email, full_name, company:companies(domain)")
            .eq("is_active", true)
            .in("personal_email", emails),
        ]);

        const dbUsers = [...(resEmail.data || []), ...(resPersonal.data || [])];

        targetUsers = emails.map((email: string) => {
          const match = dbUsers.find(
            (u: any) =>
              u.email?.toLowerCase() === email.toLowerCase() ||
              u.personal_email?.toLowerCase() === email.toLowerCase()
          );
          return {
            id: match?.id || null,
            email: email,
            full_name: match?.full_name || "",
            company: match?.company || null,
          };
        });
      }
    } else {
      // Custom Group (UUID)
      const { data: members } = await supabaseAdmin
        .from("user_group_members")
        .select("user_id")
        .eq("group_id", recipientGroupId);
      const userIds = members?.map((m: any) => m.user_id) || [];
      if (userIds.length > 0) {
        const { data } = await supabaseAdmin
          .from("users")
          .select("id, email, personal_email, full_name, company:companies(domain)")
          .eq("is_active", true)
          .in("id", userIds);
        targetUsers = data || [];
      }
    }

    if (targetUsers.length === 0) {
      await supabaseAdmin
        .from("campaigns")
        .update({ status: "sent", sent_count: 0, updated_at: new Date().toISOString() })
        .eq("id", campaign.id);
      return NextResponse.json({ success: true, campaign: { ...campaign, status: "sent", sent_count: 0 } });
    }

    // 3. Dispatch deliveries in background / chunks to prevent API timeout
    // For notifications: Batch insert
    if (targetType === "notification") {
      const notificationRows = targetUsers
        .filter((targetUser: any) => !!targetUser.id) // Only registered users can get in-app notifications
        .map((targetUser: any) => {
          const userFullName = targetUser.full_name || "there";
          const personalizedTitle = title.trim()
            .replace(/\{\{name\}\}/gi, userFullName)
            .replace(/\{name\}/gi, userFullName)
            .replace(/\{\{full_name\}\}/gi, userFullName)
            .replace(/\{full_name\}/gi, userFullName);

          const personalizedBody = body.trim()
            .replace(/\{\{name\}\}/gi, userFullName)
            .replace(/\{name\}/gi, userFullName)
            .replace(/\{\{full_name\}\}/gi, userFullName)
            .replace(/\{full_name\}/gi, userFullName);

          return {
            user_id: targetUser.id,
            actor_id: user.id, // Admin who sent it
            type: "SYSTEM_ANNOUNCEMENT",
            entity_id: campaign.id,
            entity_type: "campaign",
            metadata: {
              title: personalizedTitle,
              message: personalizedBody,
            },
            is_read: false,
          };
        });

      // Insert notifications in batches of 50
      const batchSize = 50;
      for (let i = 0; i < notificationRows.length; i += batchSize) {
        const chunk = notificationRows.slice(i, i + batchSize);
        const { error: notifErr } = await supabaseAdmin
          .from("notifications")
          .insert(chunk);
        if (notifErr) {
          console.error("Error inserting notification batch:", notifErr);
        }
      }
    }

    let sentCount = targetUsers.length;

    // For emails: SMTP sending
    if (targetType === "email") {
      const sesFromEmail = process.env.SES_FROM_EMAIL;
      if (!sesFromEmail) {
        throw new Error("SES_FROM_EMAIL is not configured on the server.");
      }

      const addressedTargets = targetUsers.map((targetUser) => ({
        targetUser,
        targetEmail: getTargetNotificationEmail(targetUser) || targetUser.email,
      })).filter(({ targetEmail }) => Boolean(targetEmail));
      const unsubscribed = await getUnsubscribedCampaignEmails(addressedTargets.map(({ targetEmail }) => targetEmail));
      sentCount = 0;

      // Dispatch emails sequentially to prevent overloading/timeouts
      for (const { targetUser, targetEmail } of addressedTargets) {
        if (!targetEmail || unsubscribed.has(normalizeCampaignEmail(targetEmail))) continue;

        const userFullName = targetUser.full_name || "there";
        const personalizedSubject = title.trim()
          .replace(/\{\{name\}\}/gi, userFullName)
          .replace(/\{name\}/gi, userFullName)
          .replace(/\{\{full_name\}\}/gi, userFullName)
          .replace(/\{full_name\}/gi, userFullName);

        const personalizedBody = body
          .replace(/\{\{name\}\}/gi, userFullName)
          .replace(/\{name\}/gi, userFullName)
          .replace(/\{\{full_name\}\}/gi, userFullName)
          .replace(/\{full_name\}/gi, userFullName);

        // Resolve application base URL to load the public logo image dynamically
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.vouchins.com";
        // If appUrl points to localhost, fall back to Github raw content URL so logo displays in test emails
        const logoUrl = (appUrl.includes("localhost") || appUrl.includes("127.0.0.1"))
          ? "https://raw.githubusercontent.com/vouchins/vouchins/main/public/images/logo.png"
          : `${appUrl}/images/logo.png`;

        // Wrap email in visual container matching Vouchins branding (pure white logo image on Vouchins brand blue background)
        const formattedHtml = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: auto; color: #334155; line-height: 1.7; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.03);">
            <div style="background-color: #ffffff; padding: 24px; text-align: center; border-bottom: 3px solid #4FD1C5;">
              <img src="${logoUrl}" alt="Vouchins" style="height: 36px; max-height: 36px; display: block; margin: auto; border: 0; background-color: #ffffff;" />
            </div>
            <div style="padding: 40px 32px; background-color: #ffffff;">
              <div style="color: #334155; font-size: 15px; line-height: 1.7; font-weight: 400;">
                ${personalizedBody}
              </div>
            </div>
            ${campaignEmailFooter(targetEmail, targetUser.id)}
          </div>
        `;

        try {
          const normalizedTarget = normalizeCampaignEmail(targetEmail);
          const ccForRecipient = parsedCc.emails.filter((email) => email !== normalizedTarget);
          const bccForRecipient = parsedBcc.emails.filter((email) => email !== normalizedTarget);
          await transporter.sendMail({
            from: `Vouchins <${resolvedFromEmail}>`,
            to: targetEmail,
            ...(ccForRecipient.length > 0 ? { cc: ccForRecipient } : {}),
            ...(bccForRecipient.length > 0 ? { bcc: bccForRecipient } : {}),
            subject: personalizedSubject,
            html: formattedHtml,
            headers: targetUser.id
              ? { "List-Unsubscribe": `<${emailPreferenceUrls(targetEmail, targetUser.id).unsubscribeUrl}>` }
              : undefined,
          });
          sentCount += 1;
        } catch (mailErr) {
          console.error(`Failed to send email to ${targetEmail}:`, mailErr);
          // Continue to next user even if one fails
        }
      }
    }

    // Update campaign status
    const { data: finalCampaign, error: updateError } = await supabaseAdmin
      .from("campaigns")
        .update({
          status: "sent",
          sent_count: sentCount,
          sent_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
      .eq("id", campaign.id)
      .select()
      .single();

    if (updateError) throw updateError;

    return NextResponse.json({ success: true, campaign: finalCampaign });
  } catch (err: any) {
    console.error("Error creating/sending campaign:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await requireActiveAdmin();
    if (auth.response) return auth.response;

    // 2. Extract id from search parameters
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing campaign id" }, { status: 400 });
    }

    // 3. Delete campaign row
    const { error: deleteError } = await supabaseAdmin
      .from("campaigns")
      .delete()
      .eq("id", id);

    if (deleteError) {
      throw deleteError;
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Error deleting campaign:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
