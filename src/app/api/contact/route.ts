import { NextRequest } from 'next/server'
import { contactSchema } from '@/lib/validators/auth'
import { sendContactInquiryEmail } from '@/lib/email'
import { errorResponse, successResponse } from '@/lib/api-response'

// POST /api/contact — Public endpoint for landing page contact form submissions
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = contactSchema.safeParse(body)

    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path.join('.')
        if (!fieldErrors[field]) fieldErrors[field] = []
        fieldErrors[field].push(issue.message)
      }
      return errorResponse('Validation failed', 422, fieldErrors)
    }

    const { name, email, phone, subject, message } = parsed.data

    await sendContactInquiryEmail({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      phone: phone?.trim() || null,
      subject: subject.trim(),
      message: message.trim(),
    })

    return successResponse(
      { received: true },
      'Thank you for reaching out! Our gym enterprise specialist will connect with you shortly.',
      201
    )
  } catch (error) {
    console.error('POST /api/contact error:', error)
    return errorResponse('Failed to submit message. Please try again.', 500)
  }
}
