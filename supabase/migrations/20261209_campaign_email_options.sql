-- Add sender address and CC/BCC recipient lists to email campaigns
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS from_email text DEFAULT 'connect@vouchins.com',
  ADD COLUMN IF NOT EXISTS cc_emails text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS bcc_emails text[] DEFAULT '{}';
