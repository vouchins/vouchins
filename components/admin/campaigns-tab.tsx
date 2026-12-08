"use client";

import { useState, useEffect, useRef } from "react";
import {
  Mail,
  Bell,
  Users,
  Plus,
  Send,
  FileText,
  Search,
  CheckCircle,
  HelpCircle,
  AlertCircle,
  Trash2,
  Edit3,
  Heading,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Link2,
  RemoveFormatting,
  Building,
  ShieldCheck,
  Check,
  Building2,
  ChevronDown,
  Code2,
  ArrowLeft,
  Eye,
  MoreHorizontal,
  Copy,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from "sonner";
import {
  CAMPAIGN_SENDER_EMAILS,
  DEFAULT_CAMPAIGN_SENDER_EMAIL,
  parseCampaignEmailList,
  resolveCampaignSenderEmail,
} from "@/lib/marketing/campaign-email-options";

interface UserGroup {
  id: string;
  name: string;
  description: string;
  is_system: boolean;
  member_count: number;
  member_ids?: string[];
  rules?: any;
}

interface Campaign {
  id: string;
  title: string;
  body: string;
  target_type: "email" | "notification";
  recipient_group_id: string;
  recipient_group_name: string;
  from_email?: string | null;
  cc_emails?: string[] | null;
  bcc_emails?: string[] | null;
  status: "draft" | "scheduled" | "pending_approval" | "rejected" | "sending" | "sent" | "failed";
  sent_count: number;
  scheduled_at?: string | null;
  sent_at?: string | null;
  created_at: string;
}

interface User {
  id: string;
  full_name: string;
  email: string;
  city?: string | null;
  is_verified: boolean;
  company?: { id: string; name: string } | null;
}

// Predefined Email Templates
const EMAIL_TEMPLATES = {
  welcome: {
    name: "Welcome Onboarding",
    subject: "Welcome to Vouchins!",
    html: `<p>Dear {name},</p>
<h3 style="color: #0f172a; font-weight: 800; font-size: 18px; margin-top: 24px;">Welcome to Vouchins!</h3>
<p>We are thrilled to have you join our verified professional community. Vouchins is built on trust, designed to help professionals connect, vouch for each other, and discover opportunities.</p>
<p>Here are a few ways to get started:</p>
<ul style="padding-left: 20px; color: #475569;">
  <li style="margin-bottom: 8px;"><strong>Complete Your Profile:</strong> Add your experience and link your public profiles to build trust.</li>
  <li style="margin-bottom: 8px;"><strong>Vouch for Colleagues:</strong> Exchange vouches with coworkers to enhance your profile's credibility.</li>
  <li style="margin-bottom: 8px;"><strong>Browse Opportunities:</strong> Check our <a href="https://www.vouchins.com/jobs" style="color: #0A1B5C; font-weight: 600; text-decoration: underline;">Jobs Board</a> to find companies hiring in your network.</li>
</ul>
<div style="margin: 24px 0;">
  <a href="https://www.vouchins.com/jobs" style="display: inline-block; background-color: #0A1B5C; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 22px; border-radius: 8px;">Explore Open Jobs</a>
</div>
<p>If you have any questions or feedback, just reply to this email.</p>
<p style="margin-top: 24px;">Best regards,<br/><strong>The Vouchins Team</strong></p>`,
  },
  update: {
    name: "Weekly Platform Update",
    subject: "What's new on Vouchins this week",
    html: `<p>Hi {name},</p>
<h3 style="color: #0f172a; font-weight: 800; font-size: 18px; margin-top: 24px;">Weekly Community Update</h3>
<p>Here is what has been happening in the community this past week:</p>
<ul style="padding-left: 20px; color: #475569;">
  <li style="margin-bottom: 8px;"><strong>Improved Navigation:</strong> We updated our navigation panel so you can jump between posts, jobs, and admin sections faster.</li>
  <li style="margin-bottom: 8px;"><strong>Network Growth:</strong> Verified members from over 15 new companies joined this week, expanding our collective reach.</li>
  <li style="margin-bottom: 8px;"><strong>Active Job Boards:</strong> New positions in Engineering, Product, and Sales have been posted by our partners. <a href="https://www.vouchins.com/jobs" style="color: #0A1B5C; font-weight: 600; text-decoration: underline;">Browse matching jobs</a>.</li>
</ul>
<div style="margin: 24px 0;">
  <a href="https://www.vouchins.com/jobs" style="display: inline-block; background-color: #0A1B5C; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 22px; border-radius: 8px;">View Jobs on Vouchins</a>
</div>
<p>Keep your profile updated to stay visible to potential recruiters!</p>
<p style="margin-top: 24px;">Best regards,<br/><strong>The Vouchins Team</strong></p>`,
  },
  announcement: {
    name: "Important Announcement",
    subject: "Important Service Announcement",
    html: `<p>Dear {name},</p>
<h3 style="color: #0f172a; font-weight: 800; font-size: 18px; margin-top: 24px;">Important Platform Notice</h3>
<p>Please be advised that we will be performing routine database optimization on <strong>Sunday between 2:00 AM and 2:30 AM UTC</strong>.</p>
<p>During this brief window, you might experience temporary intermittent connection delays when accessing the feed or messaging. All features will remain fully functional immediately afterwards.</p>
<p>We appreciate your patience as we continue to scale the infrastructure.</p>
<p style="margin-top: 24px;">Best regards,<br/><strong>The Vouchins Team</strong></p>`,
  },
  verification: {
    name: "Verification Reminder",
    subject: "Verify your Vouchins profile to unlock full access",
    html: `<p>Hi {name},</p>
<h3 style="color: #0f172a; font-weight: 800; font-size: 18px; margin-top: 24px;">Complete Your Profile Verification</h3>
<p>You are one step away from unlocking the full Vouchins experience. Verifying your corporate email builds trust across the community and gives you access to:</p>
<ul style="padding-left: 20px; color: #475569;">
  <li style="margin-bottom: 8px;"><strong>Verified Badge:</strong> Stand out to peers, hiring teams, and recruiters with a verified company badge.</li>
  <li style="margin-bottom: 8px;"><strong>Colleague Vouches:</strong> Request and exchange trusted vouches with coworkers.</li>
  <li style="margin-bottom: 8px;"><strong>Matching Jobs:</strong> Discover curated roles tailored to your profile on our <a href="https://www.vouchins.com/jobs" style="color: #0A1B5C; font-weight: 600; text-decoration: underline;">Jobs Board</a>.</li>
</ul>
<div style="margin: 24px 0;">
  <a href="https://www.vouchins.com/verify-email" style="display: inline-block; background-color: #0A1B5C; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 22px; border-radius: 8px;">Verify Your Account Now</a>
</div>
<p>It only takes a minute to verify your email. If you need any help, just reply to this email.</p>
<p style="margin-top: 24px;">Best regards,<br/><strong>The Vouchins Team</strong></p>`,
  },
};

export function CampaignsTab() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [groups, setGroups] = useState<UserGroup[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // View states
  const [viewMode, setViewMode] = useState<"dashboard" | "create">("dashboard");
  const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [submittingCampaign, setSubmittingCampaign] = useState(false);
  const [submittingGroup, setSubmittingGroup] = useState(false);
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);
  const [isReusingCampaign, setIsReusingCampaign] = useState(false);
  const [busyCampaignId, setBusyCampaignId] = useState<string | null>(null);
  const [viewingCampaign, setViewingCampaign] = useState<Campaign | null>(null);

  // Campaign Form State
  const [campaignTitle, setCampaignTitle] = useState("");
  const [campaignBody, setCampaignBody] = useState("");
  const [campaignTargetType, setCampaignTargetType] = useState<"email" | "notification">("email");
  const [campaignGroupId, setCampaignGroupId] = useState("");
  const [manualEmails, setManualEmails] = useState("");
  const [fromEmail, setFromEmail] = useState<string>(DEFAULT_CAMPAIGN_SENDER_EMAIL);
  const [ccEmails, setCcEmails] = useState("");
  const [bccEmails, setBccEmails] = useState("");
  const [sendMode, setSendMode] = useState<"now" | "schedule">("now");
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");
  const editorRef = useRef<HTMLDivElement>(null);
  const [isCodeView, setIsCodeView] = useState(false);

  const resetCampaignForm = () => {
    setEditingCampaignId(null);
    setIsReusingCampaign(false);
    setCampaignTitle("");
    setCampaignBody("");
    setCampaignTargetType("email");
    setCampaignGroupId("");
    setManualEmails("");
    setFromEmail(DEFAULT_CAMPAIGN_SENDER_EMAIL);
    setCcEmails("");
    setBccEmails("");
    setSendMode("now");
    setScheduledDate("");
    setScheduledTime("");
    if (editorRef.current) editorRef.current.innerHTML = "";
  };

  const handleEditCampaign = (campaign: Campaign) => {
    setIsReusingCampaign(false);
    setEditingCampaignId(campaign.id);
    setCampaignTitle(campaign.title);
    setCampaignBody(campaign.body);
    setCampaignTargetType(campaign.target_type);
    setCampaignGroupId(campaign.recipient_group_id);
    setManualEmails(campaign.recipient_group_id === "manual_emails" ? campaign.recipient_group_name : "");
    setFromEmail(resolveCampaignSenderEmail(campaign.from_email));
    setCcEmails((campaign.cc_emails || []).join(", "));
    setBccEmails((campaign.bcc_emails || []).join(", "));
    if (campaign.scheduled_at) {
      const scheduled = new Date(campaign.scheduled_at);
      setSendMode("schedule");
      setScheduledDate(scheduled.toISOString().slice(0, 10));
      setScheduledTime(scheduled.toISOString().slice(11, 16));
    } else {
      setSendMode("now");
      setScheduledDate("");
      setScheduledTime("");
    }
    setViewMode("create");
  };

  const handleReuseCampaign = (campaign: Campaign) => {
    setEditingCampaignId(null);
    setIsReusingCampaign(true);
    setCampaignTitle(campaign.title);
    setCampaignBody(campaign.body);
    setCampaignTargetType(campaign.target_type);
    setCampaignGroupId(campaign.recipient_group_id);
    setManualEmails(campaign.recipient_group_id === "manual_emails" ? campaign.recipient_group_name : "");
    setFromEmail(resolveCampaignSenderEmail(campaign.from_email));
    setCcEmails((campaign.cc_emails || []).join(", "));
    setBccEmails((campaign.bcc_emails || []).join(", "));
    setSendMode("now");
    setScheduledDate("");
    setScheduledTime("");
    setViewMode("create");
  };

  // Sync visual editor content when switching back from code view
  useEffect(() => {
    if (!isCodeView && editorRef.current && editorRef.current.innerHTML !== campaignBody) {
      editorRef.current.innerHTML = campaignBody;
    }
  }, [isCodeView, campaignBody]);

  // Group Form State
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [groupSearchTerm, setGroupSearchTerm] = useState("");
  const [filterCompanyId, setFilterCompanyId] = useState<string>("all");
  const [filterCity, setFilterCity] = useState<string>("all");
  const [filterVerified, setFilterVerified] = useState<boolean>(false);

  // Search states for dropdowns
  const [groupSearch, setGroupSearch] = useState("");
  const [isGroupComboOpen, setIsGroupComboOpen] = useState(false);
  const [companySearch, setCompanySearch] = useState("");
  const [isCompanyComboOpen, setIsCompanyComboOpen] = useState(false);
  const [groupsListSearch, setGroupsListSearch] = useState("");

  const resetGroupForm = () => {
    setEditingGroupId(null);
    setGroupName("");
    setGroupDescription("");
    setSelectedUserIds([]);
    setGroupSearchTerm("");
    setFilterCompanyId("all");
    setFilterCity("all");
    setFilterVerified(false);
  };

  const handleOpenCreateGroup = () => {
    resetGroupForm();
    setIsGroupDialogOpen(true);
  };

  const handleEditGroup = (group: UserGroup) => {
    setEditingGroupId(group.id);
    setGroupName(group.name);
    setGroupDescription(group.description || "");
    setSelectedUserIds(group.member_ids || []);
    setIsGroupDialogOpen(true);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [campaignsRes, groupsRes, optionsRes] = await Promise.all([
        fetch("/api/admin/campaigns"),
        fetch("/api/admin/user-groups"),
        fetch("/api/admin/dashboard?resource=campaign-options", { cache: "no-store" }),
      ]);

      const cData = await campaignsRes.json();
      const gData = await groupsRes.json();
      const optionsData = await optionsRes.json();

      if (!campaignsRes.ok) {
        throw new Error(cData.error || "Failed to load campaigns");
      }
      if (!groupsRes.ok) {
        throw new Error(gData.error || "Failed to load user groups");
      }
      if (!optionsRes.ok) {
        throw new Error(optionsData.error || "Failed to load campaign options");
      }

      setCampaigns(cData.campaigns || []);
      setGroups(gData.groups || []);
      const formattedUsers = (optionsData.users || []).map((u: any) => {
        const comp = Array.isArray(u.company) ? u.company[0] : u.company;
        return {
          id: u.id,
          full_name: u.full_name,
          email: u.email,
          city: u.city,
          is_verified: u.is_verified,
          company: comp ? { id: comp.id, name: comp.name } : null,
        };
      });
      setUsers(formattedUsers);
      setCompanies(optionsData.companies || []);
    } catch (e) {
      console.error("Failed to load campaign data", e);
      toast.error("Failed to load campaigns and user groups");
    } finally {
      setLoading(false);
    }
  };

  // ContentEditable Editor Helper commands
  const execEditorCommand = (command: string, value: string = "") => {
    document.execCommand(command, false, value);
    if (editorRef.current) {
      setCampaignBody(editorRef.current.innerHTML);
    }
  };

  const handleLinkCommand = () => {
    const url = prompt("Enter the URL:");
    if (url) execEditorCommand("createLink", url);
  };

  // Sync state when typing in editor
  const handleEditorInput = () => {
    if (editorRef.current) {
      setCampaignBody(editorRef.current.innerHTML);
    }
  };

  // Template select handler
  const handleSelectTemplate = (templateKey: string) => {
    if (templateKey === "custom") {
      setCampaignTitle("");
      setCampaignBody("");
      if (editorRef.current) editorRef.current.innerHTML = "";
      return;
    }

    const template = EMAIL_TEMPLATES[templateKey as keyof typeof EMAIL_TEMPLATES];
    if (template) {
      setCampaignTitle(template.subject);
      setCampaignBody(template.html);
      if (editorRef.current) {
        editorRef.current.innerHTML = template.html;
      }
    }
  };

  // Send / Save Campaign Handler
  const handleCreateCampaign = async (statusToSet: "draft" | "sent" | "scheduled") => {
    if (!campaignTitle.trim()) {
      toast.error("Please enter a campaign title / subject");
      return;
    }
    const finalBody = (!isCodeView && editorRef.current) ? editorRef.current.innerHTML : campaignBody;
    if (!finalBody.trim() || finalBody === "<br>" || finalBody === "<div><br></div>") {
      toast.error("Please compose a campaign message body");
      return;
    }
    if (!campaignGroupId) {
      toast.error("Please select a recipient group");
      return;
    }
    if (statusToSet === "scheduled" && (!scheduledDate || !scheduledTime)) {
      toast.error("Please choose a date and time for the scheduled send");
      return;
    }

    let recipientGroupName = "";
    if (campaignGroupId === "manual_emails") {
      if (!manualEmails.trim()) {
        toast.error("Please enter at least one target email address");
        return;
      }
      const emailsList = manualEmails
        .split(",")
        .map((e) => e.trim())
        .filter((e) => e.length > 0);

      const invalidEmails = emailsList.filter((e) => !e.includes("@"));
      if (invalidEmails.length > 0) {
        toast.error(`Invalid email format: ${invalidEmails.join(", ")}`);
        return;
      }
      recipientGroupName = manualEmails.trim();
    } else {
      const recipientGroup = groups.find((g) => g.id === campaignGroupId);
      if (!recipientGroup) {
        toast.error("Invalid recipient group selected");
        return;
      }
      recipientGroupName = recipientGroup.name;
    }

    let parsedCcEmails: string[] = [];
    let parsedBccEmails: string[] = [];
    if (campaignTargetType === "email") {
      const ccResult = parseCampaignEmailList(ccEmails);
      if (ccResult.invalid.length > 0) {
        toast.error(`Invalid CC email format: ${ccResult.invalid.join(", ")}`);
        return;
      }
      const bccResult = parseCampaignEmailList(bccEmails);
      if (bccResult.invalid.length > 0) {
        toast.error(`Invalid BCC email format: ${bccResult.invalid.join(", ")}`);
        return;
      }
      parsedCcEmails = ccResult.emails;
      parsedBccEmails = bccResult.emails;
    }

    setSubmittingCampaign(true);
    try {
      const scheduledAt = statusToSet === "scheduled"
        ? new Date(`${scheduledDate}T${scheduledTime}:00`).toISOString()
        : null;
      const res = await fetch(editingCampaignId ? "/api/marketing/campaigns" : "/api/admin/campaigns", {
        method: editingCampaignId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingCampaignId ? {
          id: editingCampaignId, title: campaignTitle, body: finalBody,
          target_type: campaignTargetType, recipient_group_id: campaignGroupId,
          recipient_group_name: recipientGroupName, scheduled_at: scheduledAt, status: statusToSet,
          ...(campaignTargetType === "email" ? {
            from_email: fromEmail,
            cc_emails: parsedCcEmails,
            bcc_emails: parsedBccEmails,
          } : {}),
        } : {
          title: campaignTitle, body: finalBody, targetType: campaignTargetType,
          recipientGroupId: campaignGroupId, recipientGroupName, status: statusToSet, scheduledAt,
          ...(campaignTargetType === "email" ? {
            fromEmail,
            ccEmails: parsedCcEmails,
            bccEmails: parsedBccEmails,
          } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create campaign");

      let finalCampaign = data.campaign;
      if (editingCampaignId && statusToSet === "sent") {
        const publishRes = await fetch("/api/marketing/campaigns/action", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingCampaignId, action: "publish" }),
        });
        const publishData = await publishRes.json();
        if (!publishRes.ok) throw new Error(publishData.error || "Failed to publish campaign");
        finalCampaign = publishData.campaign;
      }
      toast.success(statusToSet === "sent"
        ? `Campaign sent successfully to ${finalCampaign.sent_count} users!`
        : statusToSet === "scheduled"
          ? "Campaign scheduled successfully!"
        : editingCampaignId ? "Campaign draft updated!" : "Campaign draft saved!");
      setViewMode("dashboard");
      resetCampaignForm();
      fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error("Error: " + err.message);
    } finally {
      setSubmittingCampaign(false);
    }
  };

  const handlePublishCampaign = async (id: string) => {
    if (!window.confirm("Publish and send this campaign now?")) return;
    setBusyCampaignId(id);
    try {
      const res = await fetch("/api/marketing/campaigns/action", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "publish" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to publish campaign");
      toast.success(`Campaign sent successfully to ${data.campaign.sent_count} users!`);
      await fetchData();
    } catch (err: any) {
      toast.error("Error publishing campaign: " + err.message);
    } finally {
      setBusyCampaignId(null);
    }
  };

  // Delete Campaign Handler
  const handleDeleteCampaign = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this campaign log? This action cannot be undone.")) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/campaigns?id=${id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete campaign");

      toast.success("Campaign log deleted successfully!");
      fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error("Error deleting campaign: " + err.message);
    }
  };

  // Group Create handler
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!groupName.trim()) {
      toast.error("Please enter a group name");
      return;
    }

    setSubmittingGroup(true);
    try {
      const res = await fetch("/api/admin/user-groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: editingGroupId ? "update" : "create",
          groupId: editingGroupId,
          name: groupName,
          description: groupDescription,
          userIds: selectedUserIds,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create group");

      toast.success(`User group "${groupName}" ${editingGroupId ? "updated" : "created"} successfully!`);
      setIsGroupDialogOpen(false);
      resetGroupForm();
      fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error("Error: " + err.message);
    } finally {
      setSubmittingGroup(false);
    }
  };

  const handleDeleteGroup = async (groupId: string, name: string) => {
    if (!confirm(`Are you sure you want to delete the group "${name}"?`)) return;

    try {
      const res = await fetch("/api/admin/user-groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          groupId,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete group");
      }

      toast.success("Group deleted successfully");
      fetchData();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  // Search filters for dropdowns
  const manualEmailsGroup = {
    id: "manual_emails",
    name: "Individual Email Address(es)",
    description: "Send to a comma-separated list of individual email addresses",
    is_system: true,
    member_count: 0,
  };

  const filteredGroups = [
    ...(campaignTargetType === "email" ? [manualEmailsGroup] : []),
    ...groups,
  ].filter((g) =>
    g.name.toLowerCase().includes(groupSearch.toLowerCase())
  );

  const filteredCompaniesForFilter = companies.filter((c) =>
    c.name.toLowerCase().includes(companySearch.toLowerCase())
  );

  const availableCities = Array.from(new Set(users.map((u) => u.city?.trim()).filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b));

  const filteredGroupsList = groups.filter((g) =>
    g.name.toLowerCase().includes(groupsListSearch.toLowerCase()) ||
    (g.description || "").toLowerCase().includes(groupsListSearch.toLowerCase())
  );

  // Filter users list dynamically for custom group selector
  const filteredUsers = users.filter((u) => {
    const matchesSearch = u.full_name.toLowerCase().includes(groupSearchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(groupSearchTerm.toLowerCase());

    const matchesCompany = filterCompanyId === "all" || u.company?.id === filterCompanyId;
    const matchesCity = filterCity === "all" || u.city === filterCity;
    const matchesVerified = !filterVerified || u.is_verified;

    return matchesSearch && matchesCompany && matchesCity && matchesVerified;
  });

  const toggleUserSelection = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredUsers.map((u) => u.id);
    setSelectedUserIds((prev) => {
      const added = filteredIds.filter((id) => !prev.includes(id));
      return [...prev, ...added];
    });
  };

  const handleClearAllFiltered = () => {
    const filteredIds = filteredUsers.map((u) => u.id);
    setSelectedUserIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
  };

  return (
    <div className="space-y-8 animate-in fade-in-50 duration-300">
      {viewMode === "dashboard" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        {/* Campaign Table (Col span 7) */}
        <div className="xl:col-span-8 bg-white border border-neutral-200/70 shadow-sm rounded-2xl overflow-hidden flex flex-col">
          <div className="px-6 py-5 border-b border-neutral-100 flex justify-between items-center bg-neutral-50/50">
            <div>
              <h3 className="text-lg font-bold text-neutral-950">Campaign History</h3>
              <p className="text-xs text-neutral-500 mt-0.5">Logs of emails and notifications sent to users.</p>
            </div>
            <Button
              onClick={() => { resetCampaignForm(); setViewMode("create"); }}
              className="flex items-center gap-1 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold rounded-lg h-9 px-3.5 shadow-sm"
            >
              <Plus className="h-4 w-4" /> Create Campaign
            </Button>
          </div>

          <div className="overflow-x-auto flex-1">
            {loading ? (
              <div className="py-20 flex justify-center items-center text-sm text-neutral-400">Loading campaign logs...</div>
            ) : campaigns.length === 0 ? (
              <div className="py-20 flex flex-col items-center justify-center text-center px-4">
                <FileText className="h-10 w-10 text-neutral-300 mb-3" />
                <h4 className="font-bold text-neutral-800">No campaigns found</h4>
                <p className="text-xs text-neutral-500 max-w-xs mt-1">Create your first email or notification campaign to reach your users.</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50/80 border-b border-neutral-100 text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
                    <th className="px-6 py-3.5">Campaign Name / Subject</th>
                    <th className="px-6 py-3.5">Channel</th>
                    <th className="px-6 py-3.5">Recipient Group</th>
                    <th className="px-6 py-3.5 text-center">Status</th>
                    <th className="px-6 py-3.5 text-center">Delivered</th>
                    <th className="px-6 py-3.5">Date</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-xs">
                  {campaigns.map((c) => (
                    <tr key={c.id} className="hover:bg-neutral-50/40 transition-colors">
                      <td className="px-6 py-4 font-semibold text-neutral-900 max-w-xs truncate" title={c.title}>
                        {c.title}
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1">
                          {c.target_type === "email" ? (
                            <>
                              <Mail className="h-3.5 w-3.5 text-indigo-500" /> Email
                            </>
                          ) : (
                            <>
                              <Bell className="h-3.5 w-3.5 text-emerald-500" /> In-App
                            </>
                          )}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-neutral-600 truncate max-w-[150px]" title={c.recipient_group_name}>
                        {c.recipient_group_name}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <Badge
                          variant="secondary"
                          className={`font-semibold capitalize text-[10px] rounded-full px-2 py-0.5 ${
                            c.status === "sent"
                              ? "bg-green-50 text-green-700 border-green-200"
                              : c.status === "sending"
                              ? "bg-blue-50 text-blue-700 border-blue-200 animate-pulse"
                              : c.status === "failed"
                              ? "bg-red-50 text-red-700 border-red-200"
                              : "bg-neutral-50 text-neutral-700 border-neutral-200"
                          }`}
                        >
                          {c.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-center font-bold text-neutral-800">
                        {c.sent_count}
                      </td>
                      <td className="px-6 py-4 text-neutral-500">
                        <div className="space-y-0.5">
                          <div>
                            {new Date(c.scheduled_at || c.created_at).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                          {c.status === "scheduled" && (
                            <div className="text-[10px] font-semibold text-amber-600">
                              (scheduled)
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" disabled={busyCampaignId === c.id}
                              className="h-8 w-8 rounded-lg text-neutral-500" aria-label={`Actions for ${c.title}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onSelect={() => setViewingCampaign(c)} className="gap-2 cursor-pointer">
                              <Eye className="h-4 w-4" /> View
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => handleReuseCampaign(c)} className="gap-2 cursor-pointer">
                              <Copy className="h-4 w-4" /> Reuse
                            </DropdownMenuItem>
                            {["draft", "rejected", "failed"].includes(c.status) && (
                              <DropdownMenuItem onSelect={() => handleEditCampaign(c)} className="gap-2 cursor-pointer">
                                <Edit3 className="h-4 w-4" /> Edit
                              </DropdownMenuItem>
                            )}
                            {["draft", "rejected", "failed"].includes(c.status) && (
                              <DropdownMenuItem onSelect={() => void handlePublishCampaign(c.id)} className="gap-2 cursor-pointer text-green-700 focus:text-green-700">
                                <Send className="h-4 w-4" /> Publish
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => void handleDeleteCampaign(c.id)} disabled={c.status === "sending"}
                              className="gap-2 cursor-pointer text-red-600 focus:text-red-600">
                              <Trash2 className="h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* User Groups Table (Col span 5) */}
        <div className="xl:col-span-4 bg-white border border-neutral-200/70 shadow-sm rounded-2xl overflow-hidden flex flex-col">
          <div className="px-6 py-5 border-b border-neutral-100 flex justify-between items-center bg-neutral-50/50">
            <div>
              <h3 className="text-lg font-bold text-neutral-950">User Groups</h3>
              <p className="text-xs text-neutral-500 mt-0.5">Manage system and custom recipient list groupings.</p>
            </div>
            <Button
              onClick={handleOpenCreateGroup}
              variant="outline"
              className="flex items-center gap-1 text-neutral-700 border-neutral-200 text-xs font-bold rounded-lg h-9 px-3 hover:bg-neutral-50"
            >
              <Plus className="h-4 w-4" /> Create Group
            </Button>
          </div>
          {/* Search groups bar */}
          <div className="p-4 border-b border-neutral-100 bg-neutral-50/20">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
              <Input
                placeholder="Search user groups..."
                value={groupsListSearch}
                onChange={(e) => setGroupsListSearch(e.target.value)}
                className="pl-9 h-9 text-xs rounded-xl border-neutral-200 bg-white focus-visible:ring-1 focus-visible:ring-indigo-500"
              />
            </div>
          </div>

          <div className="overflow-y-auto max-h-[500px]">
            {loading ? (
              <div className="py-20 flex justify-center items-center text-sm text-neutral-400">Loading groups...</div>
            ) : filteredGroupsList.length === 0 ? (
              <div className="py-12 text-center text-xs text-neutral-400">No user groups found</div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {filteredGroupsList.map((g) => (
                  <div key={g.id} className="p-5 hover:bg-neutral-50/40 transition-colors flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-neutral-900 text-sm leading-none">{g.name}</h4>
                        {g.is_system ? (
                          <Badge className="bg-neutral-100 text-neutral-600 hover:bg-neutral-100 border-none text-[9px] font-bold py-0 px-1.5 h-4">
                            Default
                          </Badge>
                        ) : (
                          <Badge className="bg-indigo-50 text-indigo-600 hover:bg-indigo-50 border-none text-[9px] font-bold py-0 px-1.5 h-4">
                            Custom
                          </Badge>
                        )}
                      </div>
                      <p className="text-neutral-500 text-[11px] leading-normal">{g.description}</p>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-700 bg-neutral-50 px-2 py-0.5 rounded border border-neutral-200/50">
                        <Users className="h-3 w-3" /> {g.member_count} active users
                      </span>
                    </div>

                    {!g.is_system && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="icon" variant="ghost" className="text-neutral-500 h-8 w-8 rounded-lg self-center shrink-0" aria-label={`Actions for ${g.name}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-36">
                          <DropdownMenuItem onSelect={() => handleEditGroup(g)} className="gap-2 cursor-pointer"><Edit3 className="h-4 w-4"/>Edit</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => void handleDeleteGroup(g.id, g.name)} className="gap-2 cursor-pointer text-red-600 focus:text-red-600"><Trash2 className="h-4 w-4"/>Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      <Dialog open={Boolean(viewingCampaign)} onOpenChange={(open) => { if (!open) setViewingCampaign(null); }}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Campaign details</DialogTitle>
          </DialogHeader>
          {viewingCampaign && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xl font-bold text-neutral-950">{viewingCampaign.title}</h3>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-neutral-600">
                  <Badge variant="secondary" className="capitalize">{viewingCampaign.status.replaceAll("_", " ")}</Badge>
                  <Badge variant="outline" className="capitalize">{viewingCampaign.target_type === "notification" ? "In-app notification" : "Email"}</Badge>
                </div>
              </div>
              <div className="grid gap-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm sm:grid-cols-3">
                <div><div className="text-xs font-semibold text-neutral-500">Audience</div><div className="mt-1 font-medium break-words">{viewingCampaign.recipient_group_name}</div></div>
                <div><div className="text-xs font-semibold text-neutral-500">Delivered</div><div className="mt-1 font-medium">{viewingCampaign.sent_count ?? 0}</div></div>
                <div><div className="text-xs font-semibold text-neutral-500">Created</div><div className="mt-1 font-medium">{new Date(viewingCampaign.created_at).toLocaleString()}</div></div>
              </div>
              <div>
                <div className="mb-2 text-xs font-semibold text-neutral-500">Message</div>
                {viewingCampaign.target_type === "email" ? (
                  <div className="prose prose-sm max-w-none rounded-xl border border-neutral-200 bg-white p-5"
                    dangerouslySetInnerHTML={{ __html: viewingCampaign.body }} />
                ) : (
                  <div className="whitespace-pre-wrap rounded-xl border border-neutral-200 bg-white p-5 text-sm">{viewingCampaign.body}</div>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewingCampaign(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Campaign Creator - Full View */}
      {viewMode === "create" && (
        <div className="bg-white border border-neutral-200/70 shadow-sm rounded-2xl p-8 max-w-4xl mx-auto space-y-6">
          <div className="flex flex-col gap-4 border-b border-neutral-100 pb-6">
            <Button
              variant="ghost"
              onClick={() => { resetCampaignForm(); setViewMode("dashboard"); }}
              className="flex items-center gap-2 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-50 self-start text-xs font-semibold px-3 h-8 -ml-3"
            >
              <ArrowLeft className="h-4 w-4" /> Back to campaigns
            </Button>
            <div>
              <h3 className="text-xl font-black text-neutral-950 flex items-center gap-2">
                <Send className="h-5 w-5 text-indigo-600" /> {editingCampaignId ? "Edit Campaign Draft" : isReusingCampaign ? "Reuse Campaign" : "Create Announcement Campaign"}
              </h3>
              <p className="text-xs text-neutral-500 mt-1">Compose and target announcement campaigns for your user base.</p>
            </div>
          </div>

          <form onSubmit={(e) => e.preventDefault()} className="space-y-6">
            {/* 1. Channel Selector */}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-neutral-700">Delivery Channel</Label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setCampaignTargetType("email")}
                  className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all ${
                    campaignTargetType === "email"
                      ? "border-neutral-950 bg-neutral-50"
                      : "border-neutral-100 hover:border-neutral-200"
                  }`}
                >
                  <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Mail className="h-5 w-5" />
                  </div>
                  <div>
                    <h5 className="text-sm font-bold text-neutral-900">Email Campaign</h5>
                    <p className="text-[11px] text-neutral-500">Rich HTML email sent directly via SES / SMTP</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCampaignTargetType("notification");
                    setCampaignBody("");
                    if (campaignGroupId === "manual_emails") {
                      setCampaignGroupId("");
                    }
                  }}
                  className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all ${
                    campaignTargetType === "notification"
                      ? "border-neutral-950 bg-neutral-50"
                      : "border-neutral-100 hover:border-neutral-200"
                  }`}
                >
                  <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Bell className="h-5 w-5" />
                  </div>
                  <div>
                    <h5 className="text-sm font-bold text-neutral-900">In-App Notification</h5>
                    <p className="text-[11px] text-neutral-500">Short message, triggers mobile & web push alerts</p>
                  </div>
                </button>
              </div>
            </div>

            {/* 2. Recipient Selector */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <Label htmlFor="campaign-group" className="text-xs font-bold text-neutral-700">Recipient Group</Label>
                <Popover open={isGroupComboOpen} onOpenChange={setIsGroupComboOpen} modal={true}>
                  <PopoverTrigger asChild>
                    <Button
                      id="campaign-group"
                      variant="outline"
                      role="combobox"
                      aria-expanded={isGroupComboOpen}
                      className="w-full justify-between h-10 border-neutral-200 text-xs text-neutral-700 bg-white hover:bg-neutral-50/50 hover:text-neutral-900 rounded-lg px-3 font-normal"
                    >
                      <span className="truncate">
                        {campaignGroupId === "manual_emails"
                          ? "Individual Email Address(es)"
                          : campaignGroupId
                            ? groups.find((g) => g.id === campaignGroupId)?.name
                            : "Select target group..."}
                      </span>
                      <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[340px] p-2 bg-white border border-neutral-200 shadow-lg rounded-xl z-50">
                    <div className="flex items-center border-b border-neutral-100 pb-2 mb-2">
                      <Search className="mr-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                      <Input
                        placeholder="Search group..."
                        value={groupSearch}
                        onChange={(e) => setGroupSearch(e.target.value)}
                        className="h-8 border-none focus-visible:ring-0 focus-visible:ring-offset-0 text-xs px-0"
                      />
                    </div>
                    <div className="max-h-[200px] overflow-y-auto space-y-0.5" onWheel={(e) => e.stopPropagation()}>
                      {filteredGroups.length === 0 ? (
                        <div className="text-neutral-400 text-xs py-4 text-center">No group found.</div>
                      ) : (
                        filteredGroups.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              setCampaignGroupId(g.id);
                              setIsGroupComboOpen(false);
                              setGroupSearch("");
                              // Pre-populate salutation if editor is currently empty
                              const isEmpty = !campaignBody || campaignBody === "<br>" || campaignBody === "<div><br></div>" || campaignBody === "";
                              if (isEmpty) {
                                const greeting = g.id === "manual_emails" ? "<p>Hi {name},</p><br>" : "<p>Hi {name},</p><br>";
                                setCampaignBody(greeting);
                                if (editorRef.current) {
                                  editorRef.current.innerHTML = greeting;
                                }
                              }
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg text-xs hover:bg-neutral-50 flex items-center justify-between ${
                              campaignGroupId === g.id ? "bg-indigo-50/50 text-indigo-700 font-semibold" : "text-neutral-700"
                            }`}
                          >
                            <span className="truncate">{g.name}</span>
                            {g.id !== "manual_emails" && (
                              <span className="text-[10px] text-neutral-400 font-normal shrink-0 ml-2">({g.member_count} users)</span>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>

              {campaignTargetType === "email" && (
                <div className="space-y-2">
                  <Label htmlFor="template-select" className="text-xs font-bold text-neutral-700">Predefined Layout Template</Label>
                  <Select onValueChange={handleSelectTemplate} defaultValue="custom">
                    <SelectTrigger id="template-select" className="h-10 rounded-lg border-neutral-200">
                      <SelectValue placeholder="Custom layout (blank)..." />
                    </SelectTrigger>
                    <SelectContent className="bg-white border shadow-md">
                      <SelectItem value="custom" className="text-xs py-2">Custom (Blank Canvas)</SelectItem>
                      <SelectItem value="welcome" className="text-xs py-2">Welcome Onboarding Email</SelectItem>
                      <SelectItem value="update" className="text-xs py-2">Weekly Platform Update</SelectItem>
                      <SelectItem value="announcement" className="text-xs py-2">Important Announcement Notice</SelectItem>
                      <SelectItem value="verification" className="text-xs py-2">Verification Reminder (Unverified Users)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-3 rounded-xl border border-neutral-200 bg-neutral-50/40 p-4">
                <Label className="text-xs font-bold text-neutral-700">Delivery timing</Label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant={sendMode === "now" ? "default" : "outline"}
                    className="h-9 rounded-lg text-xs font-bold"
                    onClick={() => setSendMode("now")}
                  >
                    Send now
                  </Button>
                  <Button
                    type="button"
                    variant={sendMode === "schedule" ? "default" : "outline"}
                    className="h-9 rounded-lg text-xs font-bold"
                    onClick={() => setSendMode("schedule")}
                  >
                    Schedule for later
                  </Button>
                </div>
                {sendMode === "schedule" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="scheduled-date" className="text-[11px] font-bold text-neutral-600">Date</Label>
                      <Input
                        id="scheduled-date"
                        type="date"
                        value={scheduledDate}
                        onChange={(e) => setScheduledDate(e.target.value)}
                        className="h-10 rounded-lg border-neutral-200 text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="scheduled-time" className="text-[11px] font-bold text-neutral-600">Time</Label>
                      <Input
                        id="scheduled-time"
                        type="time"
                        value={scheduledTime}
                        onChange={(e) => setScheduledTime(e.target.value)}
                        className="h-10 rounded-lg border-neutral-200 text-xs"
                      />
                    </div>
                  </div>
                )}
                {sendMode === "schedule" && scheduledDate && scheduledTime && (
                  <p className="text-[11px] text-neutral-500">
                    Scheduled for <span className="font-semibold text-neutral-700">{new Date(`${scheduledDate}T${scheduledTime}:00`).toLocaleString()}</span> in your local timezone.
                  </p>
                )}
              </div>
            </div>

            {campaignGroupId === "manual_emails" && (
              <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                <Label htmlFor="manual-emails" className="text-xs font-bold text-neutral-700">Target Email Addresses (comma separated)</Label>
                <Input
                  id="manual-emails"
                  placeholder="e.g. user1@company.com, user2@personal.com"
                  value={manualEmails}
                  onChange={(e) => setManualEmails(e.target.value)}
                  className="h-10 rounded-lg border-neutral-200 text-xs"
                />
              </div>
            )}

            {campaignTargetType === "email" && (
              <div className="grid gap-4 md:grid-cols-3 rounded-xl border border-neutral-200 bg-neutral-50/40 p-4">
                <div className="space-y-1.5">
                  <Label htmlFor="sender-email-select" className="text-xs font-bold text-neutral-700">Send From Email</Label>
                  <Select value={fromEmail} onValueChange={setFromEmail}>
                    <SelectTrigger id="sender-email-select" className="h-10 rounded-lg border-neutral-200 bg-white text-xs">
                      <SelectValue placeholder="Select sender email..." />
                    </SelectTrigger>
                    <SelectContent className="bg-white border shadow-md">
                      {CAMPAIGN_SENDER_EMAILS.map((sender) => (
                        <SelectItem key={sender.email} value={sender.email} className="text-xs py-2">
                          {sender.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-cc-emails" className="text-xs font-bold text-neutral-700">CC (comma separated, optional)</Label>
                  <Input
                    id="campaign-cc-emails"
                    placeholder="e.g. taher@vouchins.com, team@vouchins.com"
                    value={ccEmails}
                    onChange={(e) => setCcEmails(e.target.value)}
                    className="h-10 rounded-lg border-neutral-200 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-bcc-emails" className="text-xs font-bold text-neutral-700">BCC (comma separated, optional)</Label>
                  <Input
                    id="campaign-bcc-emails"
                    placeholder="e.g. ashwaq@vouchins.com"
                    value={bccEmails}
                    onChange={(e) => setBccEmails(e.target.value)}
                    className="h-10 rounded-lg border-neutral-200 bg-white text-xs"
                  />
                </div>
              </div>
            )}

            {/* 3. Title / Subject */}
            <div className="space-y-2">
              <Label htmlFor="campaign-title" className="text-xs font-bold text-neutral-700">
                {campaignTargetType === "email" ? "Email Subject Line" : "Notification Title Header"}
              </Label>
              <Input
                id="campaign-title"
                value={campaignTitle}
                onChange={(e) => setCampaignTitle(e.target.value)}
                placeholder={campaignTargetType === "email" ? "e.g. Welcome to Vouchins Network!" : "e.g. Database scheduled maintenance notice"}
                className="h-10 rounded-lg border-neutral-200"
              />
            </div>

            {/* 4. Body Content (Adapts depending on type) */}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-neutral-700">
                {campaignTargetType === "email" ? "Email Body (HTML Rich Text)" : "Notification Message Content"}
              </Label>

              {campaignTargetType === "notification" ? (
                <div className="space-y-1">
                  <Textarea
                    value={campaignBody}
                    onChange={(e) => setCampaignBody(e.target.value.slice(0, 160))}
                    placeholder="Type the short message alert here (max 160 characters)..."
                    className="min-h-[80px] rounded-lg border-neutral-200 text-xs"
                  />
                  <p className="text-[10px] text-neutral-400 font-bold text-right">
                    {campaignBody.length}/160 characters
                  </p>
                </div>
              ) : (
                /* visual HTML editor wrapper */
                <div className="border border-neutral-200 rounded-xl overflow-hidden shadow-sm flex flex-col bg-white">
                  {/* Visual Editor Toolbar */}
                  <div className="bg-neutral-50 border-b border-neutral-100 p-2 flex flex-wrap gap-1 items-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:bg-neutral-200/50 rounded text-neutral-600"
                      onClick={() => execEditorCommand("bold")}
                      title="Bold"
                    >
                      <Bold className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:bg-neutral-200/50 rounded text-neutral-600"
                      onClick={() => execEditorCommand("italic")}
                      title="Italic"
                    >
                      <Italic className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:bg-neutral-200/50 rounded text-neutral-600"
                      onClick={() => execEditorCommand("underline")}
                      title="Underline"
                    >
                      <Underline className="h-4 w-4" />
                    </Button>
                    <div className="h-4 w-[1px] bg-neutral-200 mx-1" />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:bg-neutral-200/50 rounded text-neutral-600"
                      onClick={() => execEditorCommand("formatBlock", "h3")}
                      title="Heading"
                    >
                      <Heading className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:bg-neutral-200/50 rounded text-neutral-600"
                      onClick={() => execEditorCommand("insertUnorderedList")}
                      title="Bullet List"
                    >
                      <List className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:bg-neutral-200/50 rounded text-neutral-600"
                      onClick={() => execEditorCommand("insertOrderedList")}
                      title="Numbered List"
                    >
                      <ListOrdered className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:bg-neutral-200/50 rounded text-neutral-600"
                      onClick={handleLinkCommand}
                      title="Insert Link"
                    >
                      <Link2 className="h-4 w-4" />
                    </Button>
                    <div className="h-4 w-[1px] bg-neutral-200 mx-1" />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:bg-neutral-200/50 rounded text-neutral-600"
                      onClick={() => execEditorCommand("removeFormat")}
                      title="Clear Formatting"
                    >
                      <RemoveFormatting className="h-4 w-4" />
                    </Button>
                    <div className="h-4 w-[1px] bg-neutral-200 mx-1" />
                    <Button
                      type="button"
                      variant={isCodeView ? "secondary" : "ghost"}
                      size="icon"
                      className={`h-8 w-8 rounded ${isCodeView ? 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100' : 'hover:bg-neutral-200/50 text-neutral-600'}`}
                      onClick={() => {
                        if (!isCodeView) {
                          // Switching to code view: sync contentEditable innerHTML to state first
                          if (editorRef.current) {
                            setCampaignBody(editorRef.current.innerHTML);
                          }
                        }
                        setIsCodeView(!isCodeView);
                      }}
                      title="HTML Source Code View"
                    >
                      <Code2 className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Editor Content Area */}
                  {isCodeView ? (
                    <Textarea
                      value={campaignBody}
                      onChange={(e) => setCampaignBody(e.target.value)}
                      placeholder="Paste your custom HTML layout template here..."
                      className="min-h-[220px] font-mono text-xs focus-visible:ring-1 focus-visible:ring-offset-0 border-none rounded-none border-t border-neutral-100 resize-none p-4"
                      style={{ minHeight: "220px" }}
                    />
                  ) : (
                    <div
                      ref={editorRef}
                      contentEditable
                      onInput={handleEditorInput}
                      placeholder="Compose your rich text email layout here..."
                      className="min-h-[220px] p-4 text-xs focus:outline-none overflow-y-auto prose max-w-none prose-sm"
                      style={{ minHeight: "220px" }}
                    />
                  )}
                </div>
              )}
            </div>

            <DialogFooter className="mt-6 border-t border-neutral-100 pt-4 flex gap-2 justify-end">
              <Button
                type="button"
                variant="ghost"
                onClick={() => { resetCampaignForm(); setViewMode("dashboard"); }}
                className="text-xs font-bold text-neutral-600 h-10"
              >
                Cancel
              </Button>
              {campaignTargetType === "email" && (
                <Button
                  type="button"
                  onClick={() => setIsPreviewDialogOpen(true)}
                  variant="outline"
                  className="text-xs font-bold text-indigo-700 border-indigo-200 hover:!bg-indigo-50 hover:!text-indigo-700 h-10 px-4 rounded-lg"
                >
                  Preview Email
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                disabled={submittingCampaign}
                onClick={() => handleCreateCampaign(sendMode === "schedule" ? "scheduled" : "draft")}
                className="text-xs font-bold text-neutral-700 border-neutral-200 hover:!bg-neutral-100 hover:!text-neutral-900 h-10 px-4 rounded-lg"
              >
                {submittingCampaign ? "Saving..." : sendMode === "schedule" ? "Save Scheduled" : "Save as Draft"}
              </Button>
              {sendMode === "now" && (
                <Button
                  type="button"
                  disabled={submittingCampaign}
                  onClick={() => handleCreateCampaign("sent")}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 h-10 rounded-lg flex items-center gap-1.5"
                >
                  {submittingCampaign ? (
                    "Sending..."
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" /> Send Immediately
                    </>
                  )}
                </Button>
              )}
            </DialogFooter>
          </form>
        </div>
      )}

      {/* Visual Email Preview Dialog */}
      <Dialog open={isPreviewDialogOpen} onOpenChange={setIsPreviewDialogOpen}>
        <DialogContent className="max-w-2xl bg-neutral-50 rounded-2xl p-6 border shadow-2xl overflow-y-auto max-h-[85vh] z-[100]">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-sm font-bold text-neutral-500 uppercase tracking-wide">
              Visual Email Live Preview
            </DialogTitle>
          </DialogHeader>

          {/* Render exact visual container layout matching backend SMTP templates */}
          <div className="my-2 select-none pointer-events-none">
            {(() => {
              const mockName = "John Doe";
              const rawBody = (!isCodeView && editorRef.current) ? editorRef.current.innerHTML : campaignBody;

              const personalizedBody = (rawBody || "<p>Please compose email content...</p>")
                .replace(/\{\{name\}\}/gi, mockName)
                .replace(/\{name\}/gi, mockName)
                .replace(/\{\{full_name\}\}/gi, mockName)
                .replace(/\{full_name\}/gi, mockName);

              return (
                <div style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif", maxWidth: "600px", margin: "auto", color: "#334155", lineHeight: "1.7", border: "1px solid #e2e8f0", borderRadius: "16px", overflow: "hidden", backgroundColor: "#ffffff", boxShadow: "0 4px 20px rgba(0,0,0,0.03)" }}>
                  <div style={{ backgroundColor: "#ffffff", padding: "24px", textAlign: "center", borderBottom: "3px solid #4FD1C5" }}>
                    <img 
                      src="https://raw.githubusercontent.com/vouchins/vouchins/main/public/images/logo.png" 
                      alt="Vouchins" 
                      style={{ height: "36px", maxHeight: "36px", display: "block", margin: "auto", border: "0", backgroundColor: "#ffffff" }} 
                    />
                  </div>
                  <div style={{ padding: "40px 32px", backgroundColor: "#ffffff" }}>
                    <div 
                      style={{ color: "#334155", fontSize: "15px", lineHeight: "1.7", fontWeight: "400" }} 
                      dangerouslySetInnerHTML={{ __html: personalizedBody }}
                    />
                  </div>
                  <div style={{ backgroundColor: "#f8fafc", padding: "24px", textAlign: "center", borderTop: "1px solid #f1f5f9", fontSize: "11px", color: "#94a3b8", fontWeight: "500" }}>
                    {campaignGroupId === "manual_emails" ? <p style={{ margin: "0 0 8px" }}><span style={{ color: "#0A1B5C", fontWeight: 600 }}>Browse Jobs</span> &middot; <span style={{ color: "#475569" }}>How it works</span> &middot; <span style={{ color: "#475569" }}>Blogs</span></p> : <><p style={{ margin: "0 0 8px 0", color: "#64748b" }}>You’re receiving this email because you’re a member of the Vouchins community.</p><p style={{ margin: "0 0 8px" }}><span style={{ color: "#0A1B5C", fontWeight: 600 }}>Browse Jobs</span> &middot; <span style={{ color: "#475569" }}>Manage email preferences</span> &middot; <span style={{ color: "#475569" }}>Unsubscribe</span> &middot; <span style={{ color: "#475569" }}>Privacy Policy</span></p></>}
                    <p style={{ margin: "0" }}>&copy; 2026 Vouchins. All rights reserved.</p>
                  </div>
                </div>
              );
            })()}
          </div>

          <DialogFooter className="mt-4 border-t border-neutral-100 pt-4">
            <Button
              type="button"
              onClick={() => setIsPreviewDialogOpen(false)}
              className="bg-neutral-900 hover:bg-neutral-950 text-white text-xs font-bold px-4 h-10 rounded-lg"
            >
              Close Preview
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* dialog for Custom Group Creator */}
      <Dialog open={isGroupDialogOpen} onOpenChange={(open) => { setIsGroupDialogOpen(open); if (!open) resetGroupForm(); }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto bg-white rounded-2xl p-6 border shadow-xl">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-xl font-black text-neutral-950 flex items-center gap-2">
              {editingGroupId ? <Edit3 className="h-5 w-5 text-indigo-600" /> : <Plus className="h-5 w-5 text-indigo-600" />} {editingGroupId ? "Edit Custom User Group" : "Create Custom User Group"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateGroup} className="space-y-5">
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="group-name" className="text-xs font-bold text-neutral-700">Group Name</Label>
                <Input
                  id="group-name"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Platform beta testers, Local members"
                  className="h-10 rounded-lg border-neutral-200 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="group-desc" className="text-xs font-bold text-neutral-700">Description</Label>
                <Input
                  id="group-desc"
                  value={groupDescription}
                  onChange={(e) => setGroupDescription(e.target.value)}
                  placeholder="Describe the purpose or filter rules of this group..."
                  className="h-10 rounded-lg border-neutral-200 text-xs"
                />
              </div>
            </div>

            {/* Selector Filter tools */}
            <div className="border border-neutral-200/80 rounded-xl overflow-hidden bg-white">
              <div className="bg-neutral-50 p-4 border-b border-neutral-200/50 space-y-3">
                <Label className="text-xs font-bold text-neutral-700">Filter Professionals List</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* search */}
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-neutral-400" />
                    <Input
                      placeholder="Search name or email..."
                      value={groupSearchTerm}
                      onChange={(e) => setGroupSearchTerm(e.target.value)}
                      className="pl-8 h-9 text-xs rounded-lg border-neutral-200"
                    />
                  </div>

                  {/* Company filter */}
                  <Popover open={isCompanyComboOpen} onOpenChange={setIsCompanyComboOpen} modal={true}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={isCompanyComboOpen}
                        className="w-full justify-between h-9 border-neutral-200 text-xs text-neutral-700 bg-white hover:bg-neutral-50/50 hover:text-neutral-900 rounded-lg px-3 font-normal"
                      >
                        <span className="truncate">
                          {filterCompanyId === "all"
                            ? "All Companies"
                            : companies.find((c) => c.id === filterCompanyId)?.name || "All Companies"}
                        </span>
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[200px] p-2 bg-white border border-neutral-200 shadow-lg rounded-xl z-50">
                      <div className="flex items-center border-b border-neutral-100 pb-2 mb-2">
                        <Search className="mr-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                        <Input
                          placeholder="Search company..."
                          value={companySearch}
                          onChange={(e) => setCompanySearch(e.target.value)}
                          className="h-8 border-none focus-visible:ring-0 focus-visible:ring-offset-0 text-xs px-0"
                        />
                      </div>
                      <div className="max-h-[200px] overflow-y-auto space-y-0.5" onWheel={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setFilterCompanyId("all");
                            setIsCompanyComboOpen(false);
                            setCompanySearch("");
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-neutral-50 ${
                            filterCompanyId === "all" ? "bg-indigo-50/50 text-indigo-700 font-semibold" : "text-neutral-700"
                          }`}
                        >
                          All Companies
                        </button>
                        {filteredCompaniesForFilter.length === 0 && companySearch ? (
                          <div className="text-neutral-400 text-xs py-4 text-center">No company found.</div>
                        ) : (
                          filteredCompaniesForFilter.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setFilterCompanyId(c.id);
                                setIsCompanyComboOpen(false);
                                setCompanySearch("");
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-neutral-50 truncate ${
                                filterCompanyId === c.id ? "bg-indigo-50/50 text-indigo-700 font-semibold" : "text-neutral-700"
                              }`}
                            >
                              {c.name}
                            </button>
                          ))
                        )}
                      </div>
                    </PopoverContent>
                  </Popover>

                  {/* City filter */}
                  <Select value={filterCity} onValueChange={setFilterCity}>
                    <SelectTrigger className="h-9 rounded-lg border-neutral-200 bg-white text-xs text-neutral-700">
                      <SelectValue placeholder="All Cities" />
                    </SelectTrigger>
                    <SelectContent className="max-h-[260px] bg-white">
                      <SelectItem value="all" className="text-xs">All Cities</SelectItem>
                      {availableCities.map((city) => (
                        <SelectItem key={city} value={city} className="text-xs">{city}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Verification filter */}
                  <div className="flex items-center gap-2 bg-white px-3 rounded-lg border border-neutral-200 h-9">
                    <input
                      type="checkbox"
                      id="filter-verified"
                      checked={filterVerified}
                      onChange={(e) => setFilterVerified(e.target.checked)}
                      className="h-4 w-4 rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <Label htmlFor="filter-verified" className="text-[11px] font-bold text-neutral-600 cursor-pointer">
                      Verified only
                    </Label>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-2">
                  <span className="text-[10px] text-neutral-500 font-semibold">
                    Showing {filteredUsers.length} of {users.length} users ({selectedUserIds.length} selected)
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleSelectAllFiltered}
                      className="text-[10px] font-bold text-indigo-600 hover:bg-indigo-50/50 h-7"
                    >
                      Select All Filtered
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleClearAllFiltered}
                      className="text-[10px] font-bold text-neutral-500 hover:bg-neutral-100 h-7"
                    >
                      Clear Filtered
                    </Button>
                  </div>
                </div>
              </div>

              {/* Users list scroller */}
              <div className="divide-y divide-neutral-100 max-h-[220px] overflow-y-auto p-2">
                {filteredUsers.length === 0 ? (
                  <div className="py-8 text-center text-xs text-neutral-400">No users match the active filters</div>
                ) : (
                  filteredUsers.map((u) => {
                    const isSelected = selectedUserIds.includes(u.id);
                    return (
                      <div
                        key={u.id}
                        onClick={() => toggleUserSelection(u.id)}
                        className={`flex items-center justify-between p-2.5 rounded-lg hover:bg-neutral-50 cursor-pointer transition-colors ${
                          isSelected ? "bg-neutral-50/50" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            readOnly
                            className="h-4 w-4 rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          />
                          <div className="space-y-0.5">
                            <h6 className="font-bold text-neutral-900 text-xs flex items-center gap-1.5">
                              {u.full_name}
                              {u.is_verified && (
                                <ShieldCheck className="h-3.5 w-3.5 text-blue-500 fill-blue-50/30" />
                              )}
                            </h6>
                            <p className="text-[10px] text-neutral-500 font-semibold">{u.email}</p>
                          </div>
                        </div>

                        {u.company && (
                          <span className="text-[10px] font-semibold text-neutral-600 bg-neutral-100/70 border px-1.5 py-0.5 rounded flex items-center gap-1">
                            <Building className="h-3 w-3" /> {u.company.name}
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <DialogFooter className="mt-6 border-t border-neutral-100 pt-4 flex gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => { setIsGroupDialogOpen(false); resetGroupForm(); }}
                className="text-xs font-bold text-neutral-600"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submittingGroup}
                className="bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold px-4 h-10 rounded-lg shadow-sm"
              >
                {submittingGroup ? (editingGroupId ? "Saving..." : "Creating...") : (editingGroupId ? "Save Changes" : "Create Group")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
