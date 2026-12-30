'use server';
import { revalidatePath, updateTag } from 'next/cache';
import { cacheTags, cmsRoutes } from '@/config/routes';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { NotFound, ValidationError } from '@/core/errors';
import { audit } from '@/server/audit';
import { assertCan } from '@/server/auth/guards';
import { db } from '@/server/db';
import { clearMediaUsage, syncMediaUsage } from '@/server/media/usage';
import { campaignsCopy } from './copy';
import { getActiveTokens } from './queries';
import { accentContrast } from './rules';
import { campaignIdSchema, campaignSaveSchema, toggleSchema } from './schema';

/**
 * Campagnes (US-140 → US-146). Une campagne n'a pas de brouillon séparé : son affichage dépend de
 * l'interrupteur et des dates (R5). Toute écriture invalide donc le cache du site (`updateTag`),
 * pour qu'un changement sur une campagne en cours soit visible dès la requête suivante (US-145 CA2).
 */

function invalidate() {
  updateTag(cacheTags.site);
  revalidatePath(cmsRoutes.campaigns);
}

/** Création ou modification (US-141 → US-146) : badges remplacés, usage du visuel synchronisé, journal. */
export async function saveCampaign(raw: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { user } = await assertCan('campaigns');
    const input = campaignSaveSchema.parse(raw);

    // US-142 / US-146 CA3 : token présent dans la palette du thème actif, contraste AA si l'accent est appliqué.
    const tokens = await getActiveTokens();
    if (!tokens.palette[input.accentToken]) throw new ValidationError({ accentToken: [campaignsCopy.unknownToken] });
    if (input.themeAccent && !accentContrast(tokens, input.accentToken).ok) {
      throw new ValidationError({ themeAccent: [campaignsCopy.accentRefused] }, campaignsCopy.accentRefused);
    }

    const productIds = input.badges.map((b) => b.productId);
    if (productIds.length && (await db.product.count({ where: { id: { in: productIds } } })) !== productIds.length) {
      throw new ValidationError({ badges: [campaignsCopy.unknownProduct] }, campaignsCopy.unknownProduct);
    }

    const data = {
      name: input.name,
      format: input.format,
      text: input.text || null,
      link: input.link,
      mediaId: input.mediaId,
      accentToken: input.accentToken,
      themeAccent: input.themeAccent,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      enabled: input.enabled,
    };

    const id = await db.$transaction(async (tx) => {
      let campaignId: string;
      if (input.id) {
        const res = await tx.campaign.updateMany({ where: { id: input.id }, data });
        if (!res.count) throw new NotFound(campaignsCopy.notFound);
        campaignId = input.id;
        await tx.campaignBadge.deleteMany({ where: { campaignId } });
      } else {
        campaignId = (await tx.campaign.create({ data, select: { id: true } })).id;
      }
      if (input.badges.length) {
        await tx.campaignBadge.createMany({ data: input.badges.map((b) => ({ campaignId, productId: b.productId, kind: b.kind })) });
      }
      await syncMediaUsage(tx, 'Campaign', campaignId, input.mediaId ? [{ field: 'mediaId', mediaId: input.mediaId }] : []);
      await audit(tx, {
        userId: user.id,
        action: input.id ? 'UPDATE' : 'CREATE',
        entityType: 'Campaign',
        entityId: campaignId,
        meta: { name: input.name, enabled: input.enabled, startsAt: input.startsAt.toISOString(), endsAt: input.endsAt.toISOString() },
      });
      return campaignId;
    });

    invalidate();
    return ok({ id });
  } catch (error) {
    return fail(error);
  }
}

/** US-145 : interrupteur d'activation, sans ouvrir le formulaire ; effet immédiat sur le site. */
export async function toggleCampaign(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('campaigns');
    const { id, enabled } = toggleSchema.parse(raw);
    await db.$transaction(async (tx) => {
      const res = await tx.campaign.updateMany({ where: { id }, data: { enabled } });
      if (!res.count) throw new NotFound(campaignsCopy.notFound);
      await audit(tx, { userId: user.id, action: 'UPDATE', entityType: 'Campaign', entityId: id, meta: { enabled } });
    });
    invalidate();
    return ok();
  } catch (error) {
    return fail(error);
  }
}

/** Suppression d'une campagne (badges en cascade, usage du visuel libéré). */
export async function deleteCampaign(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('campaigns');
    const { id } = campaignIdSchema.parse(raw);
    await db.$transaction(async (tx) => {
      const c = await tx.campaign.findUnique({ where: { id }, select: { name: true } });
      if (!c) throw new NotFound(campaignsCopy.notFound);
      await clearMediaUsage(tx, 'Campaign', id);
      await tx.campaign.delete({ where: { id } });
      await audit(tx, { userId: user.id, action: 'DELETE', entityType: 'Campaign', entityId: id, meta: { name: c.name } });
    });
    invalidate();
    return ok();
  } catch (error) {
    return fail(error);
  }
}
