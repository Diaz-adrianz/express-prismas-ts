import handlebars from 'handlebars';
import nodemailer from 'nodemailer';
import { promises as fs } from 'fs';
import type SMTPTransport from 'nodemailer/lib/smtp-transport/index.js';
import { env } from '../../config/env.js';
import { logger } from '../logger/logger.js';

class Mail {
  private transport: nodemailer.Transporter;
  private options: SMTPTransport.Options;

  constructor(options: SMTPTransport.Options) {
    this.options = options;
    this.transport = nodemailer.createTransport(options);
  }

  async render(templateName: string, payload: Record<string, any> = {}) {
    try {
      const file = await fs.readFile(`src/templates/${templateName}`, {
        encoding: 'utf-8',
      });
      const template = handlebars.compile(file);
      const rendered = template(payload);

      return rendered;
    } catch (error) {
      logger.error(error);
    }
  }

  async send({
    from = this.options.auth?.user,
    to,
    subject,
    content,
  }: {
    from?: string;
    to: string;
    subject: string;
    content: string;
  }) {
    try {
      await this.transport.sendMail({
        from,
        to,
        subject,
        html: content,
      });
    } catch (error) {
      logger.error(error);
    }
  }
}

const mail = new Mail({
  host: env.MAIL_HOST,
  port: env.MAIL_PORT,
  secure: env.MAIL_SECURE,
  auth: {
    user: env.MAIL_USER,
    pass: env.MAIL_PASS,
  },
});

export { mail, Mail };
