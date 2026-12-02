package dev.denfry.promptcritical.mod.environment;

import dev.denfry.promptcritical.sim.environment.Orography;
import net.minecraft.core.BlockPos;
import net.minecraft.core.SectionPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.Mth;
import net.minecraft.world.level.levelgen.Heightmap;

/**
 * Рельеф для ветра по карте высот (GDD 15 §15.1.2): средняя отметка земли с наветренной стороны — от неё считается
 * высота ступицы в логарифмическом профиле — и обзор формы рельефа восемью лучами для ускорения Taylor & Lee
 * ({@link Orography}). Землёй считается верх всего, что держит движение, кроме листвы (вода — тоже земля для
 * ветра). Незагруженные чанки не читаются и не грузятся: их столбцы пропускаются.
 */
public final class Terrain {
    /** Радиус круга с наветренной стороны и вынос его центра, блоков (GDD 15 §15.1.2). */
    public static final int UPWIND_RADIUS = 32;
    /** Длина лучей обзора рельефа, блоков: вдвое дальше круга, чтобы дотянуться до подножия холма. */
    public static final int SURVEY_RAY = 64;

    private Terrain() {
    }

    /** Отметка земли столбца: первый свободный блок над верхним твёрдым; NaN — чанк не загружен. */
    public static double groundY(ServerLevel level, int x, int z) {
        if (!level.hasChunk(SectionPos.blockToSectionCoord(x), SectionPos.blockToSectionCoord(z))) return Double.NaN;
        return level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x, z);
    }

    /**
     * Средняя отметка земли в круге радиусом {@code radius}, центр которого вынесен на {@code radius} против ветра от
     * {@code foot}: шаг сетки radius/16 (на 32 блоках — через блок), столбец самой башни не в счёт. NaN — ни одного
     * загруженного столбца.
     *
     * @param fromRad направление, откуда дует ветер, рад (0 — с севера, по часовой)
     */
    public static double upwindMeanGroundY(ServerLevel level, BlockPos foot, double fromRad, int radius) {
        double cx = foot.getX() + 0.5 + radius * Math.sin(fromRad), cz = foot.getZ() + 0.5 - radius * Math.cos(fromRad);
        int step = Math.max(1, radius / 16);
        double sum = 0;
        int n = 0;
        for (int dx = -radius; dx <= radius; dx += step)
            for (int dz = -radius; dz <= radius; dz += step) {
                if (dx * dx + dz * dz > radius * radius) continue;
                int x = Mth.floor(cx + dx), z = Mth.floor(cz + dz);
                if (x == foot.getX() && z == foot.getZ()) continue;
                double g = groundY(level, x, z);
                if (Double.isNaN(g)) continue;
                sum += g;
                n++;
            }
        return n == 0 ? Double.NaN : sum / n;
    }

    /**
     * Обзор рельефа вокруг {@code foot} — нижнего блока башни — восемью лучами длиной {@code rayBlocks} с шагом в блок;
     * рельеф с L_h меньше {@code minHalfLengthM} — ровная местность ({@link Orography#MIN_HALF_LENGTH_M} в мире,
     * меньше — на укороченных лучах испытаний).
     */
    public static Orography.Survey survey(ServerLevel level, BlockPos foot, int rayBlocks, double minHalfLengthM) {
        double[][] ground = new double[Orography.RAYS][rayBlocks];
        for (int r = 0; r < Orography.RAYS; r++) {
            double a = r * 2 * Math.PI / Orography.RAYS; // 0 — север (−Z), по часовой
            double sx = Math.sin(a), sz = -Math.cos(a);
            for (int i = 0; i < rayBlocks; i++) {
                int d = i + 1;
                ground[r][i] = groundY(level, foot.getX() + (int) Math.round(d * sx), foot.getZ() + (int) Math.round(d * sz));
            }
        }
        return Orography.survey(foot.getY(), ground, 1, minHalfLengthM);
    }
}
