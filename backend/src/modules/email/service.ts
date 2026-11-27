import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"
import { Logger, ProviderSendNotificationDTO, ProviderSendNotificationResultsDTO } from "@medusajs/framework/types"
import nodemailer, { Transporter } from "nodemailer"

type Options = {
  host?: string
  port?: number
  secure?: boolean
  user?: string
  pass?: string
  from?: string // e.g. "KeenCares <orders@keencares.com>"
  reply_to?: string
}

/**
 * E-mail over any SMTP server (your domain mailbox, Gmail/Workspace, Zoho, Brevo, Amazon SES…).
 * Without SMTP_HOST it only logs, so development works offline.
 * Callers pass `data.subject`, `data.html` and optional `data.text` (see src/lib/emails.ts).
 */
class EmailProviderService extends AbstractNotificationProviderService {
  static identifier = "email"
  protected logger_: Logger
  protected options_: Options
  protected transport_: Transporter | null = null

  constructor({ logger }: { logger: Logger }, options: Options) {
    super()
    this.logger_ = logger
    this.options_ = options
    if (options.host) {
      this.transport_ = nodemailer.createTransport({
        host: options.host,
        port: Number(options.port) || 587,
        secure: !!options.secure,
        auth: options.user ? { user: options.user, pass: options.pass } : undefined,
        // nodemailer waits up to 10 minutes on a silent mail server by default; an order e-mail is sent inside the order's lock, so a stuck
        // server froze that order. Give up after 10 s to connect and 20 s without data.
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      })
    }
  }

  async send(n: ProviderSendNotificationDTO): Promise<ProviderSendNotificationResultsDTO> {
    const d = (n.data || {}) as { subject?: string; html?: string; text?: string }
    if (!n.to || !d.subject || !d.html) throw new MedusaError(MedusaError.Types.INVALID_DATA, "E-mail needs to, subject and html")
    if (!this.transport_) {
      this.logger_.info(`[email:dev] to ${n.to}: ${d.subject}`)
      return { id: `dev-${Date.now()}` }
    }
    const info = await this.transport_.sendMail({
      from: this.options_.from || this.options_.user,
      replyTo: this.options_.reply_to || undefined,
      to: n.to,
      subject: d.subject,
      html: d.html,
      text: d.text,
    })
    return { id: info.messageId }
  }
}

export default EmailProviderService
