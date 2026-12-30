// Copie le moteur WASM de dotLottie dans public/ (US-178) : servi par le site lui-même,
// sans dépendre d'un CDN tiers bloqué par la CSP. Lancé après chaque installation (postinstall).
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve('@lottiefiles/dotlottie-web'));
mkdirSync('public/lottie', { recursive: true });
copyFileSync(join(dist, 'dotlottie-player.wasm'), 'public/lottie/dotlottie-player.wasm');
