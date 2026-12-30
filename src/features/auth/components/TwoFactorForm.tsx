'use client';
import { ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cmsRoutes } from '@/config/routes';
import { safeNext } from '@/core/utils/safe-next';
import { authClient } from '@/server/auth/auth-client';
import { authCopy } from '../copy';
import { authErrorMessage, backupCodeSchema, totpCodeSchema } from '../schema';
import { AuthField, AuthHeading, AuthSteps, Checkbox, FormAlert } from './AuthParts';
import { OtpInput } from './OtpInput';

/** US-011 : étape 2 — code TOTP ou code de secours, appareil de confiance 30 jours. */
export function TwoFactorForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [mode, setMode] = useState<'totp' | 'backup'>('totp');
  const [code, setCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [pending, setPending] = useState(false);
  const [expired, setExpired] = useState(false);

  async function verify(value: string) {
    if (pending) return;
    setError(null);
    const parsed = mode === 'totp' ? totpCodeSchema.safeParse(value) : backupCodeSchema.safeParse(value);
    if (!parsed.success) {
      setError(authCopy.wrongCode);
      return;
    }
    setPending(true);
    try {
      const res =
        mode === 'totp'
          ? await authClient.twoFactor.verifyTotp({ code: parsed.data, trustDevice })
          : await authClient.twoFactor.verifyBackupCode({ code: parsed.data, trustDevice });
      if (res.error) {
        setError(authErrorMessage(res.error, 'verify'));
        setExpired(res.error.code === 'INVALID_TWO_FACTOR_COOKIE');
        setCode(''); // US-011 CA3 : les cases sont vidées
        setShake((n) => n + 1);
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setError(authCopy.network);
    } finally {
      setPending(false);
    }
  }

  const switchMode = () => {
    setMode((m) => (m === 'totp' ? 'backup' : 'totp'));
    setCode('');
    setError(null);
  };

  return (
    <>
      <AuthSteps current={2} />
      <ShieldCheck className="mb-4 size-6 text-accent-text" aria-hidden />
      <AuthHeading
        title={mode === 'totp' ? authCopy.verifyTitle : authCopy.backupTitle}
        intro={mode === 'totp' ? authCopy.verifyIntro : authCopy.backupIntro}
      />
      <FormAlert message={error} />
      {expired && (
        <p className="mb-4 text-sm">
          <Link href={cmsRoutes.login} className="underline underline-offset-4">
            {authCopy.backToLogin}
          </Link>
        </p>
      )}
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void verify(code);
        }}
      >
        {mode === 'totp' ? (
          <OtpInput
            label={authCopy.verifyTitle}
            value={code}
            onChange={setCode}
            onComplete={(v) => void verify(v)}
            invalid={Boolean(error)}
            shakeKey={shake}
            disabled={pending}
          />
        ) : (
          <AuthField
            id="backup-code"
            label={authCopy.backupLabel}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="one-time-code"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            className="font-mono tracking-widest"
          />
        )}
        <div className="mt-4">
          <Checkbox id="trust-device" label={authCopy.trustDevice} checked={trustDevice} onChange={(e) => setTrustDevice(e.target.checked)} />
        </div>
        <Button type="submit" className="mt-6 w-full" disabled={pending}>
          {authCopy.verify}
        </Button>
      </form>
      <button type="button" onClick={switchMode} className="mt-4 self-start text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
        {mode === 'totp' ? authCopy.useBackup : authCopy.useTotp}
      </button>
    </>
  );
}
