/**
 * @jest-environment node
 */

import { GET, POST, DELETE } from '@/app/api/admin/campaigns/route';

const mockGetMarketingPrincipal = jest.fn();
jest.mock('@/lib/marketing/auth', () => ({
  getMarketingPrincipal: () => mockGetMarketingPrincipal(),
}));

const mockRequireActiveAdmin = jest.fn().mockResolvedValue({
  user: { id: 'admin-id' },
  profile: { id: 'admin-id', is_admin: true, is_active: true },
});
jest.mock('@/lib/admin/auth', () => ({
  requireActiveAdmin: () => mockRequireActiveAdmin(),
}));

const mockAdminFrom = jest.fn();
jest.mock('@/lib/supabase/admin', () => ({
  supabaseAdmin: { from: (...args: any[]) => mockAdminFrom(...args) },
}));

jest.mock('@/lib/marketing/email-preferences', () => ({
  campaignEmailFooter: () => '<div>Email preferences footer</div>',
  emailPreferenceUrls: () => ({ unsubscribeUrl: 'https://www.vouchins.com/email-preferences?token=test' }),
  getUnsubscribedCampaignEmails: async () => new Set<string>(),
  normalizeCampaignEmail: (email: string) => email.trim().toLowerCase(),
}));

// Mock Next.js Headers & Cookies
const mockCookieStore = {
  get: jest.fn().mockReturnValue({ value: 'mock-cookie-value' }),
  set: jest.fn(),
};

jest.mock('next/headers', () => ({
  cookies: jest.fn().mockImplementation(async () => mockCookieStore),
}));

// Mock Nodemailer Transporter
const mockSendMail = jest.fn();
jest.mock('@/lib/email', () => ({
  transporter: {
    sendMail: (...args: any[]) => mockSendMail(...args),
  },
}));

// Mock Supabase Clients
const mockGetUser = jest.fn();
const mockFrom = jest.fn();
const mockThen = jest.fn();

const mockQuery = {
  select: jest.fn().mockReturnThis(),
  insert: jest.fn().mockReturnThis(),
  single: jest.fn().mockReturnThis(),
  eq: jest.fn().mockReturnThis(),
  in: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  delete: jest.fn().mockReturnThis(),
  then: mockThen,
};

const mockSupabase = {
  auth: {
    getUser: mockGetUser,
  },
  from: mockFrom,
};

jest.mock('@supabase/ssr', () => ({
  createServerClient: jest.fn(() => mockSupabase),
}));

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => mockSupabase),
}));

describe('Campaigns Admin API Endpoint', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFrom.mockReturnValue(mockQuery);
    mockAdminFrom.mockReturnValue(mockQuery);
    mockRequireActiveAdmin.mockResolvedValue({
      user: { id: 'admin-id' },
      profile: { id: 'admin-id', is_admin: true, is_active: true },
    });
    process.env.SES_FROM_EMAIL = 'admin@vouchins.com';
  });

  it('should include draft campaigns created by marketing managers for admins', async () => {
    mockGetMarketingPrincipal.mockResolvedValue({ id: 'admin-id', isAdmin: true });
    const drafts = [{ id: 'campaign-draft', status: 'draft', created_by: 'marketing-manager-id' }];
    const order = jest.fn().mockResolvedValue({ data: drafts, error: null });
    const select = jest.fn().mockReturnValue({ order });
    mockAdminFrom.mockReturnValue({ select });

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, campaigns: drafts });
    expect(mockAdminFrom).toHaveBeenCalledWith('campaigns');
  });

  it('should return 401 if user is not authenticated', async () => {
    mockRequireActiveAdmin.mockResolvedValueOnce({
      response: new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
    });
    const request = new Request('http://localhost/api/admin/campaigns', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Test Subject',
        body: 'Hello {name}',
        targetType: 'email',
        recipientGroupId: 'default_all',
        recipientGroupName: 'All Users',
        status: 'draft',
      }),
    });
    const response = await POST(request);
    expect(response.status).toBe(401);
  });

  it('should send email with replaced placeholders for registered user group', async () => {
    // Mock query calls:
    // 1. campaigns: insert row
    // 2. users: select target users
    // 3. campaigns: update row to sent
    mockThen
      .mockImplementationOnce((resolve) => resolve({ data: { id: 'campaign-1', title: 'Hello {{name}}', body: 'Hi {name}!' }, error: null }))
      .mockImplementationOnce((resolve) => resolve({
        data: [
          { id: 'user-1', email: 'user1@vouchins.com', full_name: 'John Doe' }
        ],
        error: null
      }))
      .mockImplementationOnce((resolve) => resolve({ data: { id: 'campaign-1', sent_count: 1 }, error: null }));

    const request = new Request('http://localhost/api/admin/campaigns', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Hello {{name}}',
        body: 'Hi {name}!',
        targetType: 'email',
        recipientGroupId: 'default_all',
        recipientGroupName: 'All Users',
        status: 'sent',
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    // Verify nodemailer sendMail was called with personalized parameters!
    expect(mockSendMail).toHaveBeenCalled();
    const mailOptions = mockSendMail.mock.calls[0][0];
    expect(mailOptions.to).toBe('user1@vouchins.com');
    expect(mailOptions.subject).toBe('Hello John Doe');
    expect(mailOptions.html).toContain('Hi John Doe!');
  });

  it('should parse manual emails and send personalized templates', async () => {
    // Mock query calls:
    // 1. campaigns: insert row
    // 2. users: parallel check of corporate email
    // 3. users: parallel check of personal email
    // 4. campaigns: update row to sent
    mockThen
      .mockImplementationOnce((resolve) => resolve({ data: { id: 'campaign-2', title: 'Welcome' }, error: null }))
      .mockImplementationOnce((resolve) => resolve({ data: [{ id: 'user-2', email: 'registered@vouchins.com', full_name: 'Alice Smith' }], error: null })) // resEmail
      .mockImplementationOnce((resolve) => resolve({ data: [], error: null })) // resPersonal
      .mockImplementationOnce((resolve) => resolve({ data: { id: 'campaign-2', sent_count: 2 }, error: null }));

    const request = new Request('http://localhost/api/admin/campaigns', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Hello {name}',
        body: 'Email content for {name}',
        targetType: 'email',
        recipientGroupId: 'manual_emails',
        recipientGroupName: 'registered@vouchins.com, unregistered@vouchins.com',
        status: 'sent',
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    // Should send 2 emails (one for Alice, one fallback for unregistered)
    expect(mockSendMail).toHaveBeenCalledTimes(2);

    const call1 = mockSendMail.mock.calls[0][0];
    expect(call1.to).toBe('registered@vouchins.com');
    expect(call1.subject).toBe('Hello Alice Smith');

    const call2 = mockSendMail.mock.calls[1][0];
    expect(call2.to).toBe('unregistered@vouchins.com');
    expect(call2.subject).toBe('Hello there'); // Fallback name
  });

  it('should delete campaign and return 200', async () => {
    // Mock query calls:
    // 1. campaigns: delete query
    mockThen
      .mockImplementationOnce((resolve) => resolve({ data: null, error: null }));

    const request = new Request('http://localhost/api/admin/campaigns?id=campaign-to-delete', {
      method: 'DELETE',
    });

    const response = await DELETE(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.success).toBe(true);
  });

  it('should default sender to connect@vouchins.com and support taher@vouchins.com, CC, and BCC', async () => {
    mockThen
      .mockImplementationOnce((resolve) => resolve({ data: { id: 'campaign-3', title: 'Update' }, error: null }))
      .mockImplementationOnce((resolve) => resolve({
        data: [
          { id: 'user-1', email: 'user1@vouchins.com', full_name: 'Jane Doe' },
        ],
        error: null,
      }))
      .mockImplementationOnce((resolve) => resolve({ data: { id: 'campaign-3', sent_count: 1 }, error: null }));

    const request = new Request('http://localhost/api/admin/campaigns', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Update',
        body: '<p>Check out jobs</p>',
        targetType: 'email',
        recipientGroupId: 'default_all',
        recipientGroupName: 'All Users',
        status: 'sent',
        fromEmail: 'taher@vouchins.com',
        ccEmails: 'ashwaq@vouchins.com, user1@vouchins.com',
        bccEmails: 'connect@vouchins.com',
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const mailOptions = mockSendMail.mock.calls[0][0];
    expect(mailOptions.from).toBe('Vouchins <taher@vouchins.com>');
    expect(mailOptions.to).toBe('user1@vouchins.com');
    expect(mailOptions.cc).toEqual(['ashwaq@vouchins.com']);
    expect(mailOptions.bcc).toEqual(['connect@vouchins.com']);
  });

  it('should reject invalid CC or BCC email addresses with 400', async () => {
    const request = new Request('http://localhost/api/admin/campaigns', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Test',
        body: 'Body',
        targetType: 'email',
        recipientGroupId: 'default_all',
        recipientGroupName: 'All Users',
        status: 'draft',
        ccEmails: 'not-an-email',
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.error).toContain('Invalid CC email format');
  });
});
