package dev.denfry.promptcritical.sim.environment;

import java.util.Arrays;

/**
 * Ускорение ветра рельефом (GDD 15 §15.1.2): воздух, переваливая через хребет, холм или бровку уступа, сжимается
 * над вершиной и разгоняется. По Taylor & Lee («Simple guidelines for estimating wind speed variations due to
 * small-scale topographic features», Climatological Bulletin 18 (2), 1984) U_hill = U·(1 + ΔS), ΔS = B·H_h/L_h, где
 * H_h — превышение вершины над окружающей местностью, L_h — расстояние от вершины до половины высоты склона, B = 2,0
 * для хребта, 1,6 для отдельного холма, 0,8 для уступа. Формулы выведены для пологих склонов, поэтому ΔS ограничено
 * 0,8: круче поток отрывается и больше не разгоняется.
 *
 * <p>Форму рельефа определяет {@link #survey}: восемь лучей от основания ВЭУ по карте высот. Земля, уходящая вниз
 * в обе стороны поперёк и остающаяся высокой вдоль, — хребет; вниз со всех сторон — холм; вниз только с одной
 * стороны — уступ. Ровная местность — превышение меньше {@link #MIN_RELIEF_M}, рельеф уже {@link #MIN_HALF_LENGTH_M}
 * (столб, дом, фундамент) или основание не на вершине, а на склоне или в долине.
 */
public final class Orography {
    /** Предел ускорения ΔS (GDD 15 §15.1.2). */
    public static final double MAX_SPEED_UP = 0.8;
    /** Превышение меньше этого, м, — ровная местность: бугры и ямы мельче не разгоняют ветер на высоте оси. */
    public static final double MIN_RELIEF_M = 3;
    /**
     * Наименьшее L_h, м [BALANCE]: у Taylor & Lee разгон гаснет с высотой как exp(−A·z/L_h), и то, что от вершины до
     * половины высоты уже 8 м (верх уже ~16 м на половине высоты), — столб, дом или фундамент, а не местность: на
     * оси в 30 м такое ветер не разгоняет. В GDD 15 §15.1.2 порога нет.
     */
    public static final double MIN_HALF_LENGTH_M = 8;
    /**
     * Отметку вершины берут по земле в этом радиусе от основания, м (медиана): башня на столбе или фундаменте стоит
     * выше вершины, но вершиной от этого не становится. На том же отрезке склон должен держаться ниже половины
     * высоты, чтобы засчитать L_h: колодец или шурф у вершины склоном не считается.
     */
    public static final double NEAR_M = 3;
    /** Лучей обзора: север и дальше по часовой через 45°. */
    public static final int RAYS = 8;

    private Orography() {
    }

    /** Форма рельефа и коэффициент B Taylor & Lee. */
    public enum Relief {
        FLAT(0), ESCARPMENT(0.8), HILL(1.6), RIDGE(2.0);

        private final double b;

        Relief(double b) {
            this.b = b;
        }

        public double b() {
            return b;
        }
    }

    /**
     * Множитель ветра над вершиной 1 + min(0,8; B·H_h/L_h).
     *
     * @param hillHeightM  превышение вершины над окружающей местностью H_h, м
     * @param halfLengthM  расстояние от вершины до половины высоты склона L_h, м
     */
    public static double speedUp(Relief relief, double hillHeightM, double halfLengthM) {
        if (relief == Relief.FLAT || !(hillHeightM > 0)) return 1;
        double ds = halfLengthM > 0 ? relief.b * hillHeightM / halfLengthM : MAX_SPEED_UP;
        return 1 + Math.min(MAX_SPEED_UP, ds);
    }

    /** Итог обзора рельефа: форма, H_h и L_h, м. */
    public record Survey(Relief relief, double hillHeightM, double halfLengthM) {
        public static final Survey FLAT = new Survey(Relief.FLAT, 0, 0);

        /** Множитель ветра над этой точкой. */
        public double factor() {
            return speedUp(relief, hillHeightM, halfLengthM);
        }
    }

    /** Обзор рельефа с наименьшим L_h {@link #MIN_HALF_LENGTH_M}. */
    public static Survey survey(double footM, double[][] ground, double stepM) {
        return survey(footM, ground, stepM, MIN_HALF_LENGTH_M);
    }

    /**
     * Обзор рельефа вокруг основания по отметкам земли вдоль {@link #RAYS} лучей.
     *
     * <p>Вершина — медиана земли в {@link #NEAR_M} от основания. Окружающая местность луча — средняя отметка на его
     * последней четверти, за подножием склона (одиночный столб или ствол дерева её не сдвигают); перепад луча —
     * вершина минус она. Луч «падает», если перепад не меньше половины наибольшего и земля по противоположному лучу
     * не поднимается больше чем на max({@link #MIN_RELIEF_M}; половина перепада): на склоне горы и на дне долины
     * основание не вершина, и Taylor & Lee там не работают. H_h — средний перепад падающих лучей. L_h — по самому
     * крутому падающему лучу: Taylor & Lee меряют его по сечению поперёк склона, а косые лучи пересекают хребет и
     * уступ под углом и удлиняют склон в 1/cos раз.
     *
     * @param footM          отметка основания башни, м: вершиной берётся, только если земли рядом не видно
     * @param ground         отметки земли: {@code ground[r][i]} — луч r (0 — север, дальше по часовой через 45°) на
     *                       расстоянии (i + 1)·stepM; NaN — неизвестно (чанк не загружен), такие точки и лучи
     *                       пропускаются
     * @param stepM          шаг по лучу, м
     * @param minHalfLengthM наименьшее L_h, м ({@link #MIN_HALF_LENGTH_M}; испытания на укороченных лучах берут меньше)
     */
    public static Survey survey(double footM, double[][] ground, double stepM, double minHalfLengthM) {
        if (ground.length != RAYS) throw new IllegalArgumentException("need " + RAYS + " rays, got " + ground.length);
        double baseM = crestM(footM, ground, stepM);
        double[] drop = new double[RAYS];
        for (int r = 0; r < RAYS; r++) {
            double[] g = ground[r];
            double sum = 0;
            int n = 0;
            for (int i = 0; i < g.length; i++) {
                if (4 * (i + 1) < 3 * g.length || Double.isNaN(g[i])) continue; // последняя четверть луча
                sum += g[i];
                n++;
            }
            drop[r] = n == 0 ? Double.NaN : baseM - sum / n;
        }

        // луч в счёт, только если напротив земля не поднимается: иначе основание на склоне, а не на вершине
        boolean[] topside = new boolean[RAYS];
        double maxDrop = Double.NEGATIVE_INFINITY;
        for (int r = 0; r < RAYS; r++) {
            if (Double.isNaN(drop[r])) continue;
            double opposite = drop[(r + RAYS / 2) % RAYS];
            topside[r] = Double.isNaN(opposite) || opposite > -Math.max(MIN_RELIEF_M, drop[r] / 2);
            if (topside[r]) maxDrop = Math.max(maxDrop, drop[r]);
        }
        if (!(maxDrop >= MIN_RELIEF_M)) return Survey.FLAT;

        boolean[] falls = new boolean[RAYS], high = new boolean[RAYS];
        double dropSum = 0;
        int falling = 0;
        for (int r = 0; r < RAYS; r++) {
            if (Double.isNaN(drop[r])) continue;
            falls[r] = topside[r] && drop[r] >= maxDrop / 2;
            high[r] = !falls[r];
            if (falls[r]) {
                dropSum += drop[r];
                falling++;
            }
        }
        double h = dropSum / falling;
        double l = Double.POSITIVE_INFINITY;
        int hold = Math.max(1, (int) Math.round(NEAR_M / stepM));
        for (int r = 0; r < RAYS; r++)
            if (falls[r]) l = Math.min(l, halfLengthM(ground[r], baseM - h / 2, stepM, hold));
        if (!(l >= minHalfLengthM)) return Survey.FLAT;

        boolean fallsAcross = false, highAlong = false;
        for (int r = 0; r < RAYS / 2; r++) {
            fallsAcross |= falls[r] && falls[r + RAYS / 2];
            highAlong |= high[r] && high[r + RAYS / 2];
        }
        Relief relief = !fallsAcross ? Relief.ESCARPMENT : highAlong ? Relief.RIDGE : Relief.HILL;
        return new Survey(relief, h, l);
    }

    /** Отметка вершины: медиана известной земли в {@link #NEAR_M} от основания; без неё — само основание. */
    private static double crestM(double footM, double[][] ground, double stepM) {
        double[] near = new double[RAYS * ((int) Math.floor(NEAR_M / stepM) + 1)];
        int n = 0;
        for (double[] g : ground)
            for (int i = 0; i < g.length && (i + 1) * stepM <= NEAR_M; i++)
                if (!Double.isNaN(g[i])) near[n++] = g[i];
        if (n == 0) return footM;
        Arrays.sort(near, 0, n);
        return n % 2 == 1 ? near[n / 2] : (near[n / 2 - 1] + near[n / 2]) / 2;
    }

    /**
     * Расстояние до первой точки луча, с которой земля {@code hold} отсчётов подряд не выше {@code halfM}, м; не
     * нашлось — длина луча.
     */
    private static double halfLengthM(double[] g, double halfM, double stepM, int hold) {
        for (int i = 0; i < g.length; i++) {
            if (!(g[i] <= halfM)) continue;
            boolean stays = true;
            for (int j = i + 1; j < Math.min(g.length, i + hold); j++)
                stays &= Double.isNaN(g[j]) || g[j] <= halfM;
            if (stays) return (i + 1) * stepM;
        }
        return g.length * stepM;
    }
}
