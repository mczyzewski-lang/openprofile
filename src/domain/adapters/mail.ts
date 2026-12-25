import { type Db, pool } from "../../lib/db";

export type Mail = { to: string; subject: string; text: string; kind: string };

export interface MailAdapter {
  readonly name: string;
  /** Czy wiadomości faktycznie opuszczają system. */
  readonly delivers: boolean;
  send(mail: Mail, db?: Db): Promise<void>;
}

/** Lokalna skrzynka podglądowa: wiadomość trafia do tabeli email_outbox i NIE jest nigdzie wysyłana. */
export const localMail: MailAdapter = {
  name: "local",
  delivers: false,
  async send(mail, db = pool()) {
    await db.query(`INSERT INTO email_outbox (to_email, subject, body_text, kind) VALUES ($1, $2, $3, $4)`, [mail.to, mail.subject, mail.text, mail.kind]);
  },
};

export function mailer(): MailAdapter {
  // Miejsce na adapter SMTP/API. Bez konfiguracji zawsze lokalna skrzynka — uczciwie oznaczona w interfejsie.
  return localMail;
}

/** Czy wiadomości faktycznie trafiają do adresatów. Dziś istnieje tylko adapter lokalny (skrzynka podglądowa). */
export const mailDelivers = (): boolean => mailer() !== localMail;
