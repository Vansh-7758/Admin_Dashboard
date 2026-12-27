'use client'

import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Mail, Phone, MapPin, MessageSquare, Clock, Send, CheckCircle2 } from 'lucide-react'
import { contactSchema, type ContactInput } from '@/lib/validators/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/components/ui/toast'
import type { LandingContactInfoDTO } from '@/lib/landing-data'

interface ContactSectionProps {
  contactInfo: LandingContactInfoDTO
}

export function ContactSection({ contactInfo }: ContactSectionProps) {
  const { toast } = useToast()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedSuccess, setSubmittedSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      subject: '',
      message: '',
    },
  })

  const onSubmit = async (data: ContactInput) => {
    setIsSubmitting(true)
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      const result = await res.json()

      if (!res.ok) {
        toast({
          title: 'Submission Failed',
          description: result.message || 'Please check the highlighted fields.',
          variant: 'error',
        })
        return
      }

      setSubmittedSuccess(true)
      reset()
      toast({
        title: 'Inquiry Sent',
        description: result.message || 'Our team will reach out shortly.',
        variant: 'success',
      })
    } catch {
      toast({
        title: 'Error',
        description: 'Network error while submitting your inquiry.',
        variant: 'error',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section id="contact" className="py-24 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-card/60 backdrop-blur-md text-xs font-bold text-primary uppercase tracking-widest">
            <MessageSquare className="h-3.5 w-3.5" />
            Get in Touch
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-foreground font-display">
            Speak with our Gym Automation Specialists
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground">
            Have questions about franchise deployment, hardware integrations, or migrating your existing members? We&apos;re here to help.
          </p>
        </div>

        {/* Contact Info Cards */}
        <div className="mt-16 max-w-5xl mx-auto space-y-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* 1. Email Inquiries */}
            <a
              href={`mailto:${contactInfo.email}`}
              className="flex flex-col p-6 rounded-2xl bg-card/80 border border-border/70 hover:border-primary/50 transition-all duration-200 backdrop-blur-xl shadow-lg group"
            >
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors shrink-0 mb-4">
                <Mail className="h-6 w-6" />
              </div>
              <span className="text-xs text-muted-foreground font-medium block">Email Inquiries</span>
              <span className="text-base font-bold text-foreground mt-1 break-all">{contactInfo.email}</span>
              <span className="text-xs text-primary mt-auto pt-4 font-semibold group-hover:underline">
                Send an email →
              </span>
            </a>

            {/* 2. Direct Phone & WhatsApp */}
            <a
              href={`tel:${contactInfo.phone.replace(/\s+/g, '')}`}
              className="flex flex-col p-6 rounded-2xl bg-card/80 border border-border/70 hover:border-primary/50 transition-all duration-200 backdrop-blur-xl shadow-lg group"
            >
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors shrink-0 mb-4">
                <Phone className="h-6 w-6" />
              </div>
              <span className="text-xs text-muted-foreground font-medium block">Direct Phone & WhatsApp</span>
              <span className="text-base font-bold text-foreground mt-1">{contactInfo.phone}</span>
              <span className="text-xs text-primary mt-auto pt-4 font-semibold group-hover:underline">
                Call our team →
              </span>
            </a>

            {/* 3. Headquarters & Tech Center */}
            <div className="flex flex-col p-6 rounded-2xl bg-card/80 border border-border/70 backdrop-blur-xl shadow-lg">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0 mb-4">
                <MapPin className="h-6 w-6" />
              </div>
              <span className="text-xs text-muted-foreground font-medium block">Headquarters & Tech Center</span>
              <span className="text-base font-bold text-foreground mt-1">{contactInfo.location}</span>
              <span className="text-xs text-muted-foreground mt-auto pt-4">Central Innovation Hub</span>
            </div>

            {/* 4. Operating Hours */}
            <div className="flex flex-col p-6 rounded-2xl bg-card/80 border border-border/70 backdrop-blur-xl shadow-lg">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0 mb-4">
                <Clock className="h-6 w-6" />
              </div>
              <span className="text-xs text-muted-foreground font-medium block">Operating Hours</span>
              <span className="text-base font-bold text-foreground mt-1">{contactInfo.hours}</span>
              <span className="text-xs text-muted-foreground mt-auto pt-4">Indian Standard Time (IST)</span>
            </div>
          </div>

          {/* Interactive Inquiry Form */}
          <div className="rounded-3xl border border-border/70 bg-card/85 backdrop-blur-xl p-5 sm:p-8 lg:p-10 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
              <div>
                <h3 className="text-xl sm:text-2xl font-bold text-foreground">
                  Send Us a Message
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                  Submit your gym inquiry or request a live walkthrough with our onboarding team.
                </p>
              </div>
              {submittedSuccess && (
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1.5 text-xs font-semibold text-emerald-500">
                  <CheckCircle2 className="h-4 w-4" />
                  Inquiry Received
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="contact-name">Your Name *</Label>
                  <Input
                    id="contact-name"
                    placeholder="e.g., Rohan Deshmukh"
                    {...register('name')}
                  />
                  {errors.name && (
                    <p className="text-xs text-destructive">{errors.name.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contact-email">Work / Gym Email *</Label>
                  <Input
                    id="contact-email"
                    type="email"
                    placeholder="owner@yourgym.com"
                    {...register('email')}
                  />
                  {errors.email && (
                    <p className="text-xs text-destructive">{errors.email.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contact-phone">Phone / WhatsApp</Label>
                  <Input
                    id="contact-phone"
                    placeholder="+91 98765 43210"
                    {...register('phone')}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contact-subject">Subject *</Label>
                  <Input
                    id="contact-subject"
                    placeholder="Enterprise Demo / Member Migration"
                    {...register('subject')}
                  />
                  {errors.subject && (
                    <p className="text-xs text-destructive">{errors.subject.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="contact-message">Message *</Label>
                <Textarea
                  id="contact-message"
                  rows={4}
                  placeholder="Tell us about your gym branches, active member count, or questions..."
                  {...register('message')}
                />
                {errors.message && (
                  <p className="text-xs text-destructive">{errors.message.message}</p>
                )}
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto bg-primary text-primary-foreground hover:bg-primary/90 font-bold px-8 py-5"
                >
                  {isSubmitting ? 'Sending...' : 'Submit Inquiry'}
                  <Send className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  )
}
