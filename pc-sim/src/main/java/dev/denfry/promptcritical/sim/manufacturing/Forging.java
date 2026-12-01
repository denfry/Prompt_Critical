package dev.denfry.promptcritical.sim.manufacturing;

import dev.denfry.promptcritical.sim.metallurgy.SteelFamily;
import dev.denfry.promptcritical.sim.metallurgy.SteelGrade;
import java.util.ArrayList;
import java.util.List;

/**
 * Горячая ковка: сопротивление деформации по температуре и скорости, протяжка и осадка по энергии
 * серии ударов с сохранением объёма, потеря устойчивости длинной осадки, трещины ниже ковочного интервала.
 */
public final class Forging {
    private Forging() {}

    /** Минимальное сечение заготовки, м: тоньше уже не поковка, а проволока [BALANCE]. */
    public static final double MIN_SECTION_M = 0.003;
    /** Проковка крицы — только при сварочном (белом) калении, от 1200 °C [сверить: Колчин «Чёрная металлургия и металлообработка в древней Руси», 1953]. */
    public static final double SLAG_SQUEEZE_MIN_K = 1473.15;
    /** Доля шлака, выдавливаемая одной серией ударов [BALANCE]. */
    public static final double SLAG_SQUEEZE_PER_SERIES = 0.15;
    /** Ниже этой тяжести шлак считается выкованным: кричное железо, а не крица [BALANCE]. */
    public static final double SLAG_CLEAN = 0.05;
    /** КПД удара: доля энергии бойка, ушедшая в пластическую деформацию [сверить]. */
    public static final double EFFICIENCY = 0.7;
    /** Предельное отношение длины к стороне при осадке без потери устойчивости (правило кузнеца L/a ≤ 2,5) [сверить]. */
    public static final double UPSET_MAX_LD = 2.5;
    /** Энергия удара ручника, Дж [BALANCE]. */
    public static final double HAND_BLOW_J = 60;
    /** Ударов в серии ручной ковки [BALANCE]. */
    public static final int HAND_BLOWS = 8;
    /** Скорость деформации при ручной ковке, 1/с [моё]. */
    public static final double HAND_STRAIN_RATE = 10;
    /** Длительность серии ручной ковки, с [BALANCE]. */
    public static final double HAND_SERIES_S = 5;
    /** Отрубленная часть не короче этой доли стороны сечения: тоньше зубило сминает, а не рубит [моё]. */
    public static final double CUT_MIN_LENGTH_SIDES = 0.5;
    /** Ударов в минуту механического молота [сверить: пневматические молоты МА41 — 100–200 уд/мин]. */
    public static final double POWER_BLOWS_PER_MIN = 120;
    /** Скорость деформации под механическим молотом, 1/с [моё]. */
    public static final double POWER_STRAIN_RATE = 20;
    /** КПД привода молота от вала до бойка [сверить]. */
    public static final double POWER_DRIVE_EFFICIENCY = 0.6;

    /** Ходов в минуту кривошипного пресса [сверить: КГШП 40–100 ходов/мин, ручная подача — реже]. */
    public static final double PRESS_STROKES_PER_MIN = 30;
    /** Скорость деформации под прессом, 1/с: медленное сжатие, металл течёт легче [моё]. */
    public static final double PRESS_STRAIN_RATE = 2;

    /** Энергия удара механического молота от мощности на валу, Дж: η·P·(60 / ударов в минуту). */
    public static double poweredBlowJ(double shaftW) {
        return strokeJ(shaftW, POWER_BLOWS_PER_MIN);
    }

    /** Энергия хода машины на валу, Дж: η·P·(60 / ходов в минуту). */
    public static double strokeJ(double shaftW, double strokesPerMin) {
        if (!(strokesPerMin > 0)) throw new IllegalArgumentException("strokes per minute must be positive");
        return POWER_DRIVE_EFFICIENCY * Math.max(0, shaftW) * 60 / strokesPerMin;
    }

    /** Тяжесть трещины от серии ниже нижней границы интервала [BALANCE]. */
    public static final double CRACK_PER_COLD_SERIES = 0.25;
    /** Тяжесть трещины от серии при температуре более чем на 100 К ниже нижней границы [BALANCE]. */
    public static final double CRACK_PER_VERY_COLD_SERIES = 0.6;
    /** Тяжесть дефекта BUCKLED от одной серии осадки длинной заготовки [BALANCE]. */
    public static final double BUCKLING_PER_SERIES = 0.5;

    /** Коэффициент температурной чувствительности сопротивления деформации, 1/К [сверить]. */
    private static final double BETA_PER_K = 0.0035;
    /** Показатель скоростного упрочнения при горячей деформации [сверить]. */
    private static final double RATE_EXPONENT = 0.15;
    /** Опорная температура σ_ref, К (1000 °C). */
    private static final double REF_TEMP_K = 1273.15;
    /** Ниже этой температуры (600 °C) формула не экстраполируется: сопротивление ограничено сверху. */
    private static final double MIN_FLOW_TEMP_K = 873.15;
    /** Запас по температуре для «очень холодного» удара, К. */
    private static final double VERY_COLD_MARGIN_K = 100;

    /** Вид операции серии ударов. */
    public enum Op { DRAW, UPSET, BEND }

    /** Ковочный интервал: верхняя и нижняя граница, К. */
    public record Range(double upperK, double lowerK) {}

    /** Итог рубки: две части, или исходная заготовка и {@code second == null}, если рубка не принята. */
    public record Split(Workpiece first, Workpiece second, ForgeEvent event) {
        public boolean done() {
            return second != null;
        }
    }

    /** Итог серии: новая заготовка и события. */
    public record Result(Workpiece piece, List<ForgeEvent> events) {}

    /** Ковочный интервал по семейству стали («Справочник кузнеца-штамповщика» [сверить]). */
    public static Range range(SteelFamily f) {
        return switch (f) {
            case CARBON -> new Range(1573, 1023);
            case MEDIUM_CARBON, CHROMIUM -> new Range(1473, 1073);
            case BEARING -> new Range(1423, 1073);
            case WROUGHT_IRON -> new Range(1573, 1073);
            default -> new Range(1473, 1123);
        };
    }

    /** σ_ref при 1273 К и 1/с, МПа (Полухин, «Сопротивление пластической деформации металлов и сплавов», 1983 [сверить]). */
    private static double referenceStressMpa(SteelFamily f) {
        return switch (f) {
            case CARBON -> 90;
            case MEDIUM_CARBON -> 110;
            case CHROMIUM -> 125;
            case BEARING -> 140;
            case WROUGHT_IRON -> 70;
            default -> 110;
        };
    }

    /**
     * Сопротивление деформации, Па: σ_ref·exp(β·(1273,15 − T))·ε̇^m. Температура снизу ограничена
     * 873,15 К, чтобы холодный удар не давал бесконечного сопротивления.
     */
    public static double flowStressPa(SteelGrade g, double tK, double strainRate) {
        double t = Math.max(tK, MIN_FLOW_TEMP_K);
        return referenceStressMpa(g.family()) * 1e6 * Math.exp(BETA_PER_K * (REF_TEMP_K - t))
                * Math.pow(strainRate, RATE_EXPONENT);
    }

    /**
     * Серия ударов: Δε = η·E·n / (σ·V), затем геометрия по операции, трещины по температуре
     * удара и остывание за {@code seriesSeconds}. Если протяжка дала бы сечение, а осадка длину тоньше
     * {@link #MIN_SECTION_M}, геометрия не меняется, событие только TOO_THIN (трещины не проверяются).
     */
    public static Result series(Workpiece w, Op op, double blowEnergyJ, int blows, double strainRate,
            double seriesSeconds, double ambientK) {
        if (!Double.isFinite(blowEnergyJ) || blowEnergyJ < 0 || blows < 0
                || !Double.isFinite(strainRate) || !(strainRate > 0)) {
            throw new IllegalArgumentException("blow energy and blows must be non-negative, strain rate positive");
        }
        double strain = EFFICIENCY * blowEnergyJ * blows
                / (flowStressPa(w.grade(), w.tempK(), strainRate) * w.volumeM3());
        var events = new ArrayList<ForgeEvent>();
        Workpiece p = w;
        switch (op) {
            case DRAW -> {
                double area = w.areaM2() * Math.exp(-strain);
                double a = sideFor(w, area);
                double b = secondSide(w, a);
                if (Math.min(a, b) < MIN_SECTION_M) {
                    return new Result(ForgeHeating.cool(w, ambientK, seriesSeconds), List.of(ForgeEvent.TOO_THIN));
                }
                p = w.withSection(a, b, w.volumeM3() / area);
            }
            case UPSET -> {
                if (w.lengthM() / w.aM() > UPSET_MAX_LD) {
                    p = w.withDefect(PartDefect.BUCKLED, BUCKLING_PER_SERIES);
                    events.add(ForgeEvent.BUCKLED);
                } else {
                    double length = w.lengthM() * Math.exp(-strain);
                    if (length < MIN_SECTION_M) {
                        return new Result(ForgeHeating.cool(w, ambientK, seriesSeconds),
                                List.of(ForgeEvent.TOO_THIN));
                    }
                    double a = sideFor(w, w.volumeM3() / length);
                    p = w.withSection(a, secondSide(w, a), length);
                }
            }
            case BEND -> { }
        }
        double lower = range(w.grade().family()).lowerK();
        if (w.tempK() < lower - VERY_COLD_MARGIN_K) {
            p = p.withDefect(PartDefect.CRACK, CRACK_PER_VERY_COLD_SERIES);
            events.add(ForgeEvent.CRACKED);
        } else if (w.tempK() < lower) {
            p = p.withDefect(PartDefect.CRACK, CRACK_PER_COLD_SERIES);
            events.add(ForgeEvent.CRACKED);
        }
        // проковка крицы (18 §18.6.1): обжатие при белом калении выдавливает шлак, ниже — шлак остаётся в металле
        double slag = p.severity(PartDefect.SLAG_INCLUSION);
        if (slag > 0 && op != Op.BEND && w.tempK() >= SLAG_SQUEEZE_MIN_K) {
            double left = slag * (1 - SLAG_SQUEEZE_PER_SERIES);
            p = left < SLAG_CLEAN ? p.withoutDefect(PartDefect.SLAG_INCLUSION)
                    : p.withoutDefect(PartDefect.SLAG_INCLUSION).withDefect(PartDefect.SLAG_INCLUSION, left);
        }
        if (events.isEmpty()) {
            events.add(ForgeEvent.OK);
        }
        // удар сбивает окалину: следующий нагрев начинает её заново
        return new Result(ForgeHeating.cool(p.withOxide(0), ambientK, seriesSeconds), List.copyOf(events));
    }

    /**
     * Горячая рубка зубилом (18 §18.6.3): заготовку делят по длине, первая часть получает долю {@code fraction}.
     * Рубят в ковочном интервале (холодную сталь зубило не берёт — TOO_COLD); обе части не короче половины стороны
     * (иначе TOO_THIN). Объём и дефекты сохраняются, рубка занимает одну серию, заготовка остывает.
     */
    public static Split cut(Workpiece w, double fraction, double seriesSeconds, double ambientK) {
        if (!(fraction > 0 && fraction < 1)) {
            throw new IllegalArgumentException("fraction must be in (0, 1): " + fraction);
        }
        if (w.tempK() < range(w.grade().family()).lowerK()) {
            return new Split(w, null, ForgeEvent.TOO_COLD);
        }
        double l1 = w.lengthM() * fraction, l2 = w.lengthM() - l1;
        if (Math.min(l1, l2) < Math.max(CUT_MIN_LENGTH_SIDES * w.aM(), MIN_SECTION_M)) {
            return new Split(w, null, ForgeEvent.TOO_THIN);
        }
        Workpiece rest = ForgeHeating.cool(w, ambientK, seriesSeconds);
        return new Split(rest.withSection(w.aM(), w.bM(), l1), rest.withSection(w.aM(), w.bM(), l2), ForgeEvent.OK);
    }

    /** Отверстие пробойника — треть наружного размера: ступица шестерни под вал [моё]. */
    public static final double PUNCH_HOLE_FRACTION = 1.0 / 3;
    /**
     * Прошивают осаженную шайбу: высота не больше наружного размера, на высокой заготовке пробойник уводит в сторону
     * [сверить: Охрименко «Технология кузнечно-штамповочного производства», прошивка сплошным прошивнем, H ≤ D].
     */
    public static final double PUNCH_MAX_HEIGHT = 1.0;

    /** Итог прошивки: заготовка с отверстием (выдра ушла) или прежняя и причина отказа. */
    public record Punched(Workpiece piece, ForgeEvent event) {
        public boolean done() {
            return event == ForgeEvent.OK;
        }
    }

    /**
     * Прошивка (18 §18.6.3): сплошной прошивень пробивает осаженную круглую или квадратную шайбу насквозь, выдра
     * диаметром {@link #PUNCH_HOLE_FRACTION} наружного размера уходит в отход. Только в ковочном интервале
     * (TOO_COLD) и только по шайбе не выше своего размера (NOT_UPSET). Дефекты остаются, прошивка занимает одну серию.
     */
    public static Punched punch(Workpiece w, double seriesSeconds, double ambientK) {
        if (w.tempK() < range(w.grade().family()).lowerK()) return new Punched(w, ForgeEvent.TOO_COLD);
        if (w.section() == Workpiece.Section.FLAT || w.lengthM() > PUNCH_MAX_HEIGHT * w.aM()) return new Punched(w, ForgeEvent.NOT_UPSET);
        double hole = Math.PI * Math.pow(PUNCH_HOLE_FRACTION * w.aM(), 2) / 4;
        Workpiece rest = ForgeHeating.cool(w, ambientK, seriesSeconds);
        return new Punched(rest.withSection(w.aM(), w.bM(), w.lengthM() * (1 - hole / w.areaM2())), ForgeEvent.OK);
    }

    /** Диаметр, сторона или толщина сечения заданной площади; FLAT сохраняет отношение b/a заготовки. */
    private static double sideFor(Workpiece w, double area) {
        return switch (w.section()) {
            case ROUND -> Math.sqrt(4 * area / Math.PI);
            case SQUARE -> Math.sqrt(area);
            case FLAT -> Math.sqrt(area * w.aM() / w.bM());
        };
    }

    /** Вторая сторона: для ROUND и SQUARE равна первой, для FLAT сохраняет отношение b/a. */
    private static double secondSide(Workpiece w, double a) {
        return w.section() == Workpiece.Section.FLAT ? a * w.bM() / w.aM() : a;
    }
}
