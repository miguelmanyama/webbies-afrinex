import { SiteMedia } from '../components/SiteMedia';
import type { MediaAsset } from '../media';

/**
 * Rendu de secours d'une scène 3D (R12, US-182) : image ou vidéo de la médiathèque, affichée
 * sans message d'erreur — sans WebGL, en qualité basse, pendant le chargement ou après un échec.
 */
export function SceneFallback({ asset }: { asset: MediaAsset | undefined }) {
  return (
    <div className="absolute inset-0">
      <SiteMedia asset={asset} sizes="100vw" />
    </div>
  );
}
