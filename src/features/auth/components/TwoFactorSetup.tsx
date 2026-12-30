'use client';
import { Check, Copy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { encode } from 'uqr';
import { Button } from '@/components/ui/button';
import { cmsRoutes } from '@/config/routes';
import { authClient } from '@/server/auth/auth-client';
import { authCopy } from '../copy';
import { authErrorMessage, setupPasswordSchema, totpCodeSchema } from '../schema';
import { AuthField, AuthHeading, FormAlert } from './AuthParts';
import { OtpInput } from './OtpInput';

/** QR code dessiné en SVG (modules sombres sur fond clair, lisible par toutes les applications). */
function QrCode({ value }: { value: string }) {
  const { size, data } = useMemo(() => encode(value, { border: 2 }), [value]);
  const path = data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="size-48 rounded-md bg-bone p-0" role="img" aria-label="QR code de configuration" shapeRendering="crispEdges">
      <path d={path} className="fill-inverse-foreground" />
    </svg>
  );
}

const secretOf = (uri: string) => new URL(uri).searchParams.get('secret')?.replace(/(.{4})/g, '$1 ').trim() ?? '';

/**
 * US-012 : configuration de la 2FA (QR code + premier code). Obligatoire pour ADMIN,
 * proposée aux autres rôles. Les 10 codes de secours ne sont affichés qu'ici, une seule fois.
 * Réutilisé par l'acceptation d'invitation (US-022).
 */
export function TwoFactorSetup({ required, onDone }: { required: boolean; onDone?: () => void }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [setup, setSetup] = useState<{ totpURI: string; backupCodes: string[] } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shake, setShake] = useState(0);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!setupPasswordSchema.safeParse({ password }).success) return setError(authCopy.required);
    setPending(true);
    try {
      const { data, error: err } = await authClient.twoFactor.enable({ password });
      if (err || !data || data.method !== 'totp') return setError(authErrorMessage(err, 'setup'));
      setSetup({ totpURI: data.totpURI, backupCodes: data.backupCodes });
      setPassword('');
    } catch {
      setError(authCopy.network);
    } finally {
      setPending(false);
    }
  }

  async function confirm(value: string) {
    if (pending) return;
    setError(null);
    if (!totpCodeSchema.safeParse(value).success) return setError(authCopy.wrongCode);
    setPending(true);
    try {
      const { error: err } = await authClient.twoFactor.verifyTotp({ code: value });
      if (err) {
        setError(authErrorMessage(err, 'verify'));
        setCode('');
        setShake((n) => n + 1);
        return;
      }
      if (onDone) onDone();
      else {
        router.replace(cmsRoutes.dashboard);
        router.refresh();
      }
    } catch {
      setError(authCopy.network);
    } finally {
      setPending(false);
    }
  }

  async function copyCodes() {
    if (!setup) return;
    await navigator.clipboard.writeText(setup.backupCodes.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <AuthHeading title={authCopy.setupTitle} intro={required ? authCopy.setupIntroAdmin : authCopy.setupIntro} />
      <FormAlert message={error} />

      {!setup ? (
        <form onSubmit={start} noValidate>
          <p className="mb-4 text-sm text-muted-foreground">{authCopy.setupPasswordStep}</p>
          <AuthField
            id="setup-password"
            label={authCopy.password}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
          />
          <Button type="submit" className="mt-2 w-full" disabled={pending}>
            {authCopy.setupStart}
          </Button>
          {!required && (
            <Link href={cmsRoutes.dashboard} className="mt-4 block text-center text-xs text-muted-foreground underline underline-offset-4">
              {authCopy.later}
            </Link>
          )}
        </form>
      ) : (
        <div className="flex flex-col gap-6">
          <section className="flex flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">{authCopy.setupScan}</p>
            <QrCode value={setup.totpURI} />
            <p className="text-xs text-muted-foreground">
              {authCopy.setupManual} <code className="font-mono text-foreground select-all">{secretOf(setup.totpURI)}</code>
            </p>
          </section>

          <section aria-labelledby="backup-title" className="rounded-md border border-border bg-surface-2 p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 id="backup-title" className="text-sm font-semibold">
                {authCopy.setupCodes}
              </h2>
              <Button type="button" variant="ghost" size="xs" onClick={copyCodes}>
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                {copied ? authCopy.copied : authCopy.copy}
              </Button>
            </div>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-sm">
              {setup.backupCodes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">{authCopy.setupCodesHint}</p>
          </section>

          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void confirm(code);
            }}
          >
            <p className="mb-3 text-sm text-muted-foreground">{authCopy.setupConfirm}</p>
            <OtpInput label={authCopy.verifyTitle} value={code} onChange={setCode} onComplete={(v) => void confirm(v)} invalid={Boolean(error)} shakeKey={shake} disabled={pending} />
            <Button type="submit" className="mt-6 w-full" disabled={pending}>
              {authCopy.verify}
            </Button>
          </form>
        </div>
      )}
    </>
  );
}
