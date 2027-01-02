export interface SendEmailResult {
  sent: boolean
  configured: boolean
  error?: string
}

/**
 * Send a transactional password reset email via Resend REST API.
 * Requires RESEND_API_KEY (and optional EMAIL_FROM) env vars in Vercel.
 * Never logs or returns raw reset tokens in production responses.
 */
export async function sendPasswordResetEmail(
  to: string,
  name: string,
  resetUrl: string
): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.EMAIL_FROM?.trim() || 'Vyayam AI <onboarding@resend.dev>'

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Dev Password Reset] Email not configured. Reset link generated for ${to}: ${resetUrl}`)
    }
    return { sent: false, configured: false }
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: process.env.CONTACT_TO_EMAIL?.trim() || 'support@vyayamai.logicpoint.in',
        subject: 'Reset your Vyayam AI Admin password',
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111827;">
            <h2 style="margin: 0 0 12px; color: #111827;">Reset your password</h2>
            <p style="margin: 0 0 16px; color: #4b5563; line-height: 1.5;">
              Hi ${escapeHtml(name)}, we received a request to reset your Vyayam AI Executive Portal password. Click the button below to choose a new password. This link expires in 30 minutes.
            </p>
            <p style="margin: 24px 0;">
              <a href="${escapeHtml(resetUrl)}" style="display: inline-block; background: #858500; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 24px; border-radius: 8px;">
                Reset Password
              </a>
            </p>
            <p style="margin: 0 0 8px; font-size: 13px; color: #6b7280;">
              If you didn't request this, you can safely ignore this email. Your password will remain unchanged.
            </p>
          </div>
        `,
      }),
      cache: 'no-store',
    })

    if (!response.ok) {
      const errText = await response.text().catch(() => '')
      console.error('[Email] Resend API error:', response.status, errText.slice(0, 200))
      return { sent: false, configured: true, error: 'Email provider rejected the request.' }
    }

    return { sent: true, configured: true }
  } catch (err) {
    console.error('[Email] Failed to send password reset email:', err)
    return { sent: false, configured: true, error: 'Email service unavailable.' }
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export interface ContactInquiryEmailInput {
  name: string
  email: string
  phone?: string | null
  subject: string
  message: string
}

/**
 * Forward a landing page contact inquiry via Resend when RESEND_API_KEY is configured.
 * Gracefully returns { sent: false, configured: false } when email delivery is not configured.
 */
export async function sendContactInquiryEmail(
  inquiry: ContactInquiryEmailInput
): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.EMAIL_FROM?.trim() || 'Vyayam AI <onboarding@resend.dev>'
  const recipient = process.env.CONTACT_TO_EMAIL?.trim() || 'support@vyayamai.logicpoint.in'

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Dev Contact Inquiry] ${inquiry.name} <${inquiry.email}> — ${inquiry.subject}`)
    }
    return { sent: false, configured: false }
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        reply_to: inquiry.email,
        subject: `[Vyayam AI Inquiry] ${inquiry.subject}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #111827;">
            <h2 style="margin: 0 0 12px;">New Landing Page Inquiry</h2>
            <p style="margin: 4px 0;"><strong>Name:</strong> ${escapeHtml(inquiry.name)}</p>
            <p style="margin: 4px 0;"><strong>Email:</strong> ${escapeHtml(inquiry.email)}</p>
            ${inquiry.phone ? `<p style="margin: 4px 0;"><strong>Phone:</strong> ${escapeHtml(inquiry.phone)}</p>` : ''}
            <p style="margin: 4px 0;"><strong>Subject:</strong> ${escapeHtml(inquiry.subject)}</p>
            <div style="margin-top: 16px; padding: 14px; background: #f3f4f6; border-radius: 8px; white-space: pre-wrap;">${escapeHtml(inquiry.message)}</div>
          </div>
        `,
      }),
      cache: 'no-store',
    })

    if (!response.ok) {
      const errText = await response.text().catch(() => '')
      console.error('[Email] Contact Resend error:', response.status, errText.slice(0, 200))
      return { sent: false, configured: true, error: 'Email provider rejected the request.' }
    }

    return { sent: true, configured: true }
  } catch (err) {
    console.error('[Email] Failed to forward contact inquiry:', err)
    return { sent: false, configured: true, error: 'Email service unavailable.' }
  }
}
