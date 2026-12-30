import type { TemplateKind } from './rules';

/**
 * Contenu d'exemple de chaque modèle (US-222 CA3), valide pour `sectionSchemas` : la section
 * s'affiche correctement en prévisualisation avant même d'être remplie. Les médias sont laissés vides
 * (la galerie reçoit les dernières images de la médiathèque, voir `addFromTemplate`).
 */
export function templateData(kind: TemplateKind, imageIds: string[] = []): Record<string, unknown> {
  switch (kind) {
    case 'CHAPTER':
      return { label: 'Nouveau chapitre', title: 'Un titre avec *emphase*', paragraph: 'Remplacez ce paragraphe par le récit du chapitre.', mediaId: null };
    case 'TEXT_MEDIA':
      return {
        eyebrow: 'Rubrique',
        title: 'Titre de la *section*',
        text: 'Remplacez ce texte : présentez l’idée en deux ou trois phrases.',
        mediaId: null,
        mediaPosition: 'right',
        cta: null,
      };
    case 'GRID3':
      return {
        eyebrow: 'Rubrique',
        title: 'Trois idées *clés*',
        items: [1, 2, 3].map((n) => ({ title: `Carte ${n}`, text: 'Remplacez ce texte court.', mediaId: null })),
      };
    case 'QUOTE':
      return { quote: 'Remplacez cette citation par le témoignage d’un client ou d’un partenaire.', author: 'Nom de l’auteur', role: 'Fonction, entreprise', mediaId: null };
    case 'STATS':
      return {
        eyebrow: 'En chiffres',
        title: 'Nos résultats',
        items: [
          { value: '00', label: 'Premier chiffre' },
          { value: '00', label: 'Deuxième chiffre' },
          { value: '00', label: 'Troisième chiffre' },
        ],
      };
    case 'VIDEO_FULL':
      return { title: 'Titre de la vidéo', caption: 'Remplacez cette légende.', videoMediaId: null, posterMediaId: null };
    case 'GALLERY':
      return { eyebrow: 'Galerie', title: 'Titre de la *galerie*', mediaIds: imageIds.slice(0, 3) };
  }
}
