import { base32 } from '@better-auth/utils/base32';
import { createOTP } from '@better-auth/utils/otp';
import { expect, test as setup, type APIRequestContext } from '@playwright/test';
import { accounts, E2E_PASSWORD, roles, storageOf } from './fixtures';

/**
 * Une session par rôle, enregistrée dans `tests/e2e/.auth/<rôle>.json`.
 * Éditeur et designer : e-mail + mot de passe. Administrateur : 2FA obligatoire (US-012) — activée par l'API,
 * code TOTP calculé à partir de l'URI `otpauth://` renvoyée, exactement comme une application d'authentification.
 */
async function signIn(request: APIRequestContext, baseURL: string, email: string) {
  const res = await request.post('/api/auth/sign-in/email', { data: { email, password: E2E_PASSWORD }, headers: { origin: baseURL } });
  expect(res.ok(), `connexion ${email} : ${res.status()}`).toBeTruthy();
}

async function enableTotp(request: APIRequestContext, baseURL: string) {
  const res = await request.post('/api/auth/two-factor/enable', { data: { password: E2E_PASSWORD }, headers: { origin: baseURL } });
  expect(res.ok(), `activation 2FA : ${res.status()}`).toBeTruthy();
  const { totpURI } = (await res.json()) as { totpURI: string };
  const secret = new URL(totpURI).searchParams.get('secret');
  expect(secret).toBeTruthy();
  const code = await createOTP(base32.decode(secret!)).totp();
  const verify = await request.post('/api/auth/two-factor/verify-totp', { data: { code }, headers: { origin: baseURL } });
  expect(verify.ok(), `vérification TOTP : ${verify.status()}`).toBeTruthy();
}

for (const role of roles) {
  setup(`session ${role}`, async ({ playwright, baseURL }) => {
    const request = await playwright.request.newContext({ baseURL });
    await signIn(request, baseURL!, accounts[role].email);
    if (role === 'admin') await enableTotp(request, baseURL!);
    await request.storageState({ path: storageOf(role) });
    await request.dispose();
  });
}
