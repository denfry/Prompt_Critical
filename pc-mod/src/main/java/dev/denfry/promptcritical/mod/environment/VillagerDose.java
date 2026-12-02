package dev.denfry.promptcritical.mod.environment;

import dev.denfry.promptcritical.sim.isotopes.IaeaCategory;
import dev.denfry.promptcritical.sim.radiation.ActivityInventory;
import dev.denfry.promptcritical.sim.radiation.DoseRate;
import dev.denfry.promptcritical.sim.radiation.PointSource;
import dev.denfry.promptcritical.sim.radiation.RadiationSickness;
import java.util.List;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.npc.Villager;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.phys.Vec3;
import org.jetbrains.annotations.Nullable;

/**
 * Жители у брошенного источника (12 §12.3.3): житель ближе {@value #RADIUS_M} м к незащищённому источнику категории
 * МАГАТЭ ≤ {@value #MAX_CATEGORY} — призраку реестра, который излучает из последней точки ({@link SourceLedger}), или
 * предмету с активностью на земле — получает дозу по 04b и слабость, пока стоит рядом. Мощность дозы — от этих
 * источников точечным ядром с ослаблением блоками на прямой до глаз жителя ({@link DoseRate}, {@link ShieldBlocks}),
 * как у игрока на том же месте. Доза копится в данных жителя под тем же тегом, что у игрока (полная и острая, Зв),
 * острая спадает с тем же периодом и даёт те же детерминированные эффекты ({@link RadiationService#sickness}):
 * житель, простоявший у источника категории 1 десятки минут, умирает от лучевой болезни.
 * <p>
 * Источники в руках игроков и в контейнерах жителей не облучают: правило — о брошенном источнике, а не о поле вообще.
 */
public final class VillagerDose {
    /** Радиус, в котором источник облучает жителей, м (12 §12.3.3). */
    public static final double RADIUS_M = 8;
    /** Худшая категория МАГАТЭ, которая ещё облучает жителей (12 §12.3.3: категории ≤ 2). */
    public static final int MAX_CATEGORY = 2;

    /** Открытый источник в точке. */
    public record Spot(Vec3 at, PointSource source) {
    }

    private VillagerDose() {
    }

    /** Раз в секунду: доза жителям у брошенных источников, спад острой дозы и эффекты облучённым раньше. */
    public static void tick(ServerLevel level, long now) {
        List<Spot> ghosts = SourceLedger.ghosts(level, now, MAX_CATEGORY);
        double r2 = RADIUS_M * RADIUS_M;
        for (Villager v : level.getEntities(EntityType.VILLAGER, LivingEntity::isAlive)) {
            Vec3 eye = v.getEyePosition();
            double rate = 0;
            boolean exposed = false;
            for (Spot s : ghosts) {
                if (s.at().distanceToSqr(eye) > r2) continue;
                exposed = true;
                rate += rateSvH(level, s.at(), s.source(), eye);
            }
            for (ItemEntity it : level.getEntitiesOfClass(ItemEntity.class, v.getBoundingBox().inflate(RADIUS_M))) {
                Vec3 at = it.position().add(0, 0.2, 0); // как у предметов на земле в RadiationService
                if (at.distanceToSqr(eye) > r2) continue;
                PointSource src = bare(it.getItem(), now);
                if (src == null) continue;
                exposed = true;
                rate += rateSvH(level, at, src, eye);
            }
            CompoundTag root = v.getPersistentData();
            if (!exposed && !root.contains(RadiationService.TAG)) continue; // не облучался: не трогаем
            if (!root.contains(RadiationService.TAG)) root.put(RadiationService.TAG, new CompoundTag());
            CompoundTag d = root.getCompound(RadiationService.TAG);
            if (exposed) {
                double sv = rate / 3600; // секунда при мощности rate, Зв/ч
                d.putDouble("total", d.getDouble("total") + sv);
                d.putDouble("acute", d.getDouble("acute") + sv);
            }
            double acute = RadiationSickness.recover(d.getDouble("acute"), 20 * RadiationService.GAME_S_PER_TICK / 86400);
            d.putDouble("acute", acute);
            RadiationService.sickness(v, level, acute);
            // слабость, пока житель у источника, — с частицами: игрок видит, что жителям плохо
            if (exposed) v.addEffect(new MobEffectInstance(MobEffects.WEAKNESS, 60, 0, false, true));
        }
    }

    /** Мощность дозы от открытого источника {@code src} в точке {@code at} у глаз {@code eye}, Зв/ч. */
    private static double rateSvH(ServerLevel level, Vec3 at, PointSource src, Vec3 eye) {
        return DoseRate.totalSvH(src, at.distanceTo(eye), ShieldBlocks.between(level, at, eye), e -> 1);
    }

    /**
     * Источник из лежащего на земле стека, если это открытый источник категории ≤ {@value #MAX_CATEGORY}: только своя
     * активность предмета, а не источник в защитном контейнере дефектоскопа.
     */
    @Nullable
    static PointSource bare(ItemStack stack, long now) {
        ActivityData a = stack.get(ActivityData.ACTIVITY.get());
        if (a == null) return null;
        ActivityInventory inv = a.inventory(now);
        if (IaeaCategory.of(IaeaCategory.ratio(inv) * stack.getCount()) > MAX_CATEGORY) return null;
        PointSource s = inv.source();
        return stack.getCount() == 1 ? s : s.scaled(stack.getCount());
    }

    /** Полная доза жителя (или иного существа) от брошенных источников, Зв; 0 — не облучался. */
    public static double totalSv(LivingEntity e) {
        return e.getPersistentData().getCompound(RadiationService.TAG).getDouble("total");
    }

    /** Острая доза жителя, Зв (Гр). */
    public static double acuteSv(LivingEntity e) {
        return e.getPersistentData().getCompound(RadiationService.TAG).getDouble("acute");
    }
}
