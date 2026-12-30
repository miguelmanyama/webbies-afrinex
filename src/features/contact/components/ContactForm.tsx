'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { useForm, useWatch, type FieldPath } from 'react-hook-form';
import { cn } from '@/core/utils/cn';
import { submitContact } from '../actions';
import { contactCopy } from '../copy';
import { CONTACT_LIMITS, contactSchema, PHONE_PREFIX, type ContactInput } from '../schema';

type FieldProps = ComponentProps<'input'> & { id: string; label: string; hint?: string; error?: string; multiline?: false };
type AreaProps = ComponentProps<'textarea'> & { id: string; label: string; hint?: string; error?: string; multiline: true };

/** Champ éditorial « en ligne » : libellé toujours visible (US-060 CA4), erreur sous le champ reliée par aria-describedby. */
function Field(props: FieldProps | AreaProps) {
  const { id, label, hint, error, multiline, ...rest } = props;
  const describedBy = error ? `${id}-error` : undefined;
  const control = cn(
    'w-full border-0 border-b bg-transparent px-0 pt-1 pb-2.5 text-base text-foreground outline-none transition-colors placeholder:text-subtle-foreground',
    'focus-visible:border-primary focus-visible:outline-none',
    error ? 'border-destructive' : 'border-border-strong',
  );
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="flex items-baseline gap-2 text-[13px] text-muted-foreground">
        {label}
        {hint && <span className="text-xs text-subtle-foreground">{hint}</span>}
      </label>
      {multiline ? (
        <textarea
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          rows={4}
          className={cn(control, 'resize-y')}
          {...(rest as ComponentProps<'textarea'>)}
        />
      ) : (
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={control}
          {...(rest as ComponentProps<'input'>)}
        />
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

const FIELD_ORDER: Array<FieldPath<ContactInput>> = ['name', 'company', 'email', 'phone', 'message'];

/**
 * Formulaire de contact (US-060 → US-064). Erreurs à la sortie du champ et à l'envoi, focus sur le premier
 * champ invalide ; erreurs serveur réinjectées ; en cas d'échec réseau, la saisie est conservée et le bouton
 * redevient actif. Après succès, la confirmation remplace le formulaire.
 */
export function ContactForm({ id }: { id: string }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const startedAt = useRef(0);
  const honeypot = useRef<HTMLInputElement>(null);
  const thanksRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  useEffect(() => {
    if (sentTo !== null) thanksRef.current?.focus();
  }, [sentTo]);

  const form = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    mode: 'onTouched',
    shouldFocusError: true,
    defaultValues: { name: '', company: '', email: '', phone: PHONE_PREFIX, message: '' },
  });
  const { errors, isSubmitting } = form.formState;
  const message = useWatch({ control: form.control, name: 'message' });

  async function submit(values: ContactInput) {
    setFormError(null);
    try {
      const result = await submitContact({ ...values, website: honeypot.current?.value ?? '', startedAt: startedAt.current });
      if (result.ok) return setSentTo(result.data.firstName);

      const fieldErrors = result.error.fieldErrors ?? {};
      const invalid = FIELD_ORDER.filter((f) => fieldErrors[f]?.length);
      if (invalid.length) {
        invalid.forEach((f) => form.setError(f, { type: 'server', message: fieldErrors[f][0] }));
        form.setFocus(invalid[0]);
        return;
      }
      setFormError(result.error.code === 'RATE_LIMITED' ? result.error.message : contactCopy.networkError);
    } catch {
      // US-063 : réseau coupé ou serveur injoignable — les valeurs restent dans les champs.
      setFormError(contactCopy.networkError);
    }
  }

  if (sentTo !== null) {
    return (
      <div
        className="flex flex-col items-start gap-4 py-6 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-500"
        role="status"
      >
        <h3 ref={thanksRef} tabIndex={-1} className="display text-display-md text-foreground outline-none">
          {contactCopy.thanks(sentTo)}
        </h3>
        <p className="max-w-md text-muted-foreground">{contactCopy.thanksText}</p>
        <a href="#accueil" className="mt-2 border-b border-border-strong pb-0.5 text-sm font-semibold text-foreground hover:border-accent-text">
          {contactCopy.backToStory}
        </a>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void form.handleSubmit(submit)(e)}
      noValidate
      aria-describedby={formError ? `${id}-form-error` : undefined}
      className="flex flex-col gap-7"
    >
      <div className="grid gap-7 sm:grid-cols-2">
        <Field
          id={`${id}-name`}
          label={contactCopy.name}
          autoComplete="name"
          error={errors.name?.message}
          maxLength={CONTACT_LIMITS.name}
          {...form.register('name')}
        />
        <Field
          id={`${id}-company`}
          label={contactCopy.company}
          autoComplete="organization"
          error={errors.company?.message}
          maxLength={CONTACT_LIMITS.company}
          {...form.register('company')}
        />
        <Field
          id={`${id}-email`}
          label={contactCopy.email}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          error={errors.email?.message}
          {...form.register('email')}
        />
        <Field
          id={`${id}-phone`}
          label={contactCopy.phone}
          hint={contactCopy.optional}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          error={errors.phone?.message}
          {...form.register('phone')}
        />
      </div>
      <div>
        <Field id={`${id}-message`} label={contactCopy.message} multiline error={errors.message?.message} {...form.register('message')} />
        <p className="mt-1 text-right font-mono text-[11px] text-subtle-foreground" aria-live="polite">
          {message.length.toLocaleString('fr-FR')} / {CONTACT_LIMITS.message.toLocaleString('fr-FR')}
        </p>
      </div>

      {/* US-064 : champ piège invisible pour les humains (et ignoré des technologies d'assistance). */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-website`}>Site web</label>
        <input ref={honeypot} id={`${id}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      {formError && (
        <p
          id={`${id}-form-error`}
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
        >
          {formError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-xs text-subtle-foreground">
          <ShieldCheck className="size-3.5" aria-hidden />
          {contactCopy.spamProtected}
        </span>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-12 min-w-36 items-center justify-center rounded-full bg-primary px-7 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
        >
          {isSubmitting ? contactCopy.sending : contactCopy.send}
        </button>
      </div>
    </form>
  );
}
