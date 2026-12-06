/**
 * @jest-environment node
 */

const mockSendMail = jest.fn().mockResolvedValue({});

jest.mock("nodemailer", () => ({
  __esModule: true,
  default: {
    createTransport: jest.fn(() => ({
      sendMail: (...args: unknown[]) => mockSendMail(...args),
    })),
  },
}));

import {
  FOUNDER_FEEDBACK_EMAILS,
  sendFeedbackNotificationEmail,
} from "@/lib/email";

describe("sendFeedbackNotificationEmail", () => {
  const originalFromEmail = process.env.SES_FROM_EMAIL;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.SES_FROM_EMAIL = "noreply@vouchins.com";
  });

  afterAll(() => {
    if (originalFromEmail === undefined) {
      delete process.env.SES_FROM_EMAIL;
    } else {
      process.env.SES_FROM_EMAIL = originalFromEmail;
    }
  });

  it("sends feedback email to both founder email addresses", async () => {
    expect(FOUNDER_FEEDBACK_EMAILS).toEqual([
      "taher@vouchins.com",
      "ashwaq@vouchins.com",
    ]);

    await sendFeedbackNotificationEmail({
      id: "fb-1",
      name: "Alice <script>",
      email: "alice@example.com",
      type: "Bug Report",
      message: "Line 1\nLine 2 & more",
    });

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const mailArgs = mockSendMail.mock.calls[0][0];
    expect(mailArgs.to).toEqual(["taher@vouchins.com", "ashwaq@vouchins.com"]);
    expect(mailArgs.replyTo).toBe("alice@example.com");
    expect(mailArgs.subject).toBe("[Vouchins Feedback] Bug Report - Alice <script>");
    expect(mailArgs.html).toContain("Alice &lt;script&gt;");
    expect(mailArgs.html).toContain("Line 1<br />Line 2 &amp; more");
  });
});
