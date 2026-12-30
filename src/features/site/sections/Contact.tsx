import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { contactCopy } from '@/features/contact/copy';
import { ContactForm } from '@/features/contact/components/ContactForm';
import { SectionHeading } from '../components/RichTitle';
import type { SiteSettings } from '../queries';
import type { SectionData } from '../schema';

type Props = { id: string; number: number; data: SectionData<'CONTACT'>; settings: SiteSettings };

const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
const waHref = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;

/**
 * Section Contact (US-060 → US-065). Coordonnées issues des réglages du site (CA4) : `tel:`, `mailto:`,
 * WhatsApp si renseigné, adresse en texte. Sur mobile, « Appeler » et « Écrire » au-dessus du formulaire.
 */
export function Contact({ id, number, data, settings }: Props) {
  const { phone, contactEmail, whatsapp, address } = settings;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-border py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 md:px-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        <div>
          <SectionHeading id={`${id}-title`} number={number} eyebrow={data.eyebrow} title={data.title} intro={data.intro} />

          {/* US-065 CA3 : boutons d'action rapide sur mobile. */}
          <div className="grid grid-cols-2 gap-3 lg:hidden">
            {phone && (
              <a
                href={telHref(phone)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border-strong text-sm font-semibold text-foreground"
              >
                <Phone className="size-4" aria-hidden />
                {contactCopy.call}
              </a>
            )}
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border-strong text-sm font-semibold text-foreground"
              >
                <Mail className="size-4" aria-hidden />
                {contactCopy.write}
              </a>
            )}
          </div>

          <address className="mt-8 hidden flex-col gap-4 text-sm not-italic lg:flex">
            {contactEmail && (
              <a href={`mailto:${contactEmail}`} className="inline-flex items-center gap-3 text-foreground hover:text-accent-text">
                <Mail className="size-4 text-muted-foreground" aria-hidden />
                {contactEmail}
              </a>
            )}
            {phone && (
              <a href={telHref(phone)} className="inline-flex items-center gap-3 text-foreground hover:text-accent-text">
                <Phone className="size-4 text-muted-foreground" aria-hidden />
                {phone}
              </a>
            )}
            {whatsapp && (
              <a
                href={waHref(whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-3 text-foreground hover:text-accent-text"
              >
                <MessageCircle className="size-4 text-muted-foreground" aria-hidden />
                {contactCopy.whatsapp}
              </a>
            )}
            {address && (
              <span className="inline-flex items-center gap-3 text-muted-foreground">
                <MapPin className="size-4" aria-hidden />
                {address}
              </span>
            )}
          </address>
        </div>

        <div data-anim="form" className="relative">
          <ContactForm id={`${id}-form`} />
          {(whatsapp || address) && (
            <div className="mt-10 flex flex-col gap-2 text-sm text-muted-foreground lg:hidden">
              {whatsapp && (
                <a href={waHref(whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-3">
                  <MessageCircle className="size-4" aria-hidden />
                  {contactCopy.whatsapp}
                </a>
              )}
              {address && <span>{address}</span>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
