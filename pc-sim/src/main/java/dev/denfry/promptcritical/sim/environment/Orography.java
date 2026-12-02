package dev.denfry.promptcritical.sim.environment;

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
 * стороны — уступ; превышение меньше {@link #MIN_RELIEF_M} — ровная местность.
 */
public final class Orography {
    /** Предел ускорения ΔS (GDD 15 §15.1.2). */
    public static final double MAX_SPEED_UP = 0.8;
    /** Превышение меньше этого, м, — ровная местность: бугры и ямы мельче не разгоняют ветер на высоте оси. */
    public static final double MIN_RELIEF_M = 3;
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

    /**
     * Обзор рельефа вокруг основания по отметкам земли вдоль {@link #RAYS} лучей.
     *
     * <p>Окружающая местность луча — средняя отметка на его последней четверти, за подножием склона (одиночный столб
     * или ствол дерева её не сдвигают); луч «падает», если земля там ниже основания хотя бы на половину наибольшего перепада. H_h — средний
     * перепад падающих лучей. L_h — по самому крутому падающему лучу: Taylor & Lee меряют его по сечению поперёк
     * склона, а косые лучи пересекают хребет и уступ под углом и удлиняют склон в 1/cos раз.
     *
     * @param baseM  отметка земли у основания, м
     * @param ground отметки земли: {@code ground[r][i]} — луч r (0 — север, дальше по часовой через 45°) на расстоянии
     *               (i + 1)·stepM; NaN — неизвестно (чанк не загружен), такие точки и лучи пропускаются
     * @param stepM  шаг по лучу, м
     */
    public static Survey survey(double baseM, double[][] ground, double stepM) {
        if (ground.length != RAYS) throw new IllegalArgumentException("need " + RAYS + " rays, got " + ground.length);
        double[] drop = new double[RAYS];
        double maxDrop = Double.NEGATIVE_INFINITY;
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
            if (n > 0) maxDrop = Math.max(maxDrop, drop[r]);
        }
        if (!(maxDrop >= MIN_RELIEF_M)) return Survey.FLAT;

        boolean[] falls = new boolean[RAYS], high = new boolean[RAYS];
        double dropSum = 0;
        int falling = 0;
        for (int r = 0; r < RAYS; r++) {
            if (Double.isNaN(drop[r])) continue;
            falls[r] = drop[r] >= maxDrop / 2;
            high[r] = !falls[r];
            if (falls[r]) {
                dropSum += drop[r];
                falling++;
            }
        }
        double h = dropSum / falling;
        double l = Double.POSITIVE_INFINITY;
        for (int r = 0; r < RAYS; r++) {
            if (!falls[r]) continue;
            double[] g = ground[r];
            double half = g.length * stepM;
            for (int i = 0; i < g.length; i++)
                if (g[i] <= baseM - h / 2) {
                    half = (i + 1) * stepM;
                    break;
                }
            l = Math.min(l, half);
        }

        boolean fallsAcross = false, highAlong = false;
        for (int r = 0; r < RAYS / 2; r++) {
            fallsAcross |= falls[r] && falls[r + RAYS / 2];
            highAlong |= high[r] && high[r + RAYS / 2];
        }
        Relief relief = !fallsAcross ? Relief.ESCARPMENT : highAlong ? Relief.RIDGE : Relief.HILL;
        return new Survey(relief, h, l);
    }
}
