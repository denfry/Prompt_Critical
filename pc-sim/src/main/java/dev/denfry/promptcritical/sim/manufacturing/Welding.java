package dev.denfry.promptcritical.sim.manufacturing;

import java.util.ArrayList;
import java.util.List;

/**
 * Сварка (18 §18.6.10): кузнечная в горне, газовая и дуговая. Шов оценивается погонной энергией q, Дж/м, против
 * нужной для провара толщины: недогрев — непровар, перегрев — пористость. Кузнечная сварка идёт при белом калении с
 * флюсом; без флюса окалина мешает сплавлению.
 */
public final class Welding {
    private Welding() {}

    /** Температура кузнечной сварки, К (≈ 1300 °C) [сверить]. */
    public static final double FORGE_WELD_K = 1573.15;
    /** Ниже FORGE_WELD_K на столько кельвинов куски уже не схватываются [BALANCE]. */
    public static final double FORGE_WELD_MARGIN_K = 150;
    /** Непровар кузнечной сварки без флюса [BALANCE]. */
    public static final double NO_FLUX_FUSION_DEFECT = 0.5;
    /** Сечения стыкуемых частей не должны различаться больше чем на эту долю [моё]. */
    public static final double SECTION_TOLERANCE = 0.25;
    /** Нужная для провара погонная энергия, Дж/м на миллиметр толщины (0,25 кДж/мм на мм) [BALANCE]. */
    public static final double HEAT_INPUT_PER_MM = 250e3;
    /** КПД дуги покрытым электродом и газового пламени [сверить: Николаев «Сварка в машиностроении», 1978]. */
    public static final double ARC_EFFICIENCY = 0.75, GAS_EFFICIENCY = 0.3;
    /** Выше этой доли нужной энергии шов пористый и прожжён [BALANCE]. */
    public static final double OVERHEAT_RATIO = 1.6;

    /** Качество шва: тяжесть непровара и пористости 0..1. */
    public record Joint(double lackOfFusion, double porosity) {
        public static final Joint SOUND = new Joint(0, 0);
    }

    /** Итог сварки: сваренная заготовка (или null, если не сварено) и события. */
    public record Result(Workpiece piece, List<ForgeEvent> events) {}

    /** Погонная энергия дуги q = η·U·I/v, Дж/м. */
    public static double arcHeatInput(double volts, double amps, double speedMs) {
        return ARC_EFFICIENCY * volts * amps / speedMs;
    }

    /** Погонная энергия пламени q = η·P/v, Дж/м. */
    public static double gasHeatInput(double flameW, double speedMs) {
        return GAS_EFFICIENCY * flameW / speedMs;
    }

    /** Нужная погонная энергия для провара толщины, Дж/м. */
    public static double requiredHeatInput(double thicknessM) {
        return HEAT_INPUT_PER_MM * thicknessM * 1000;
    }

    /** Шов газовой или дуговой сварки по погонной энергии и толщине. */
    public static Joint bead(double thicknessM, double heatInputJm) {
        return beadRatio(heatInputJm / requiredHeatInput(thicknessM));
    }

    /** Шов по доле нужной погонной энергии: недогрев — непровар, перегрев — пористость. */
    private static Joint beadRatio(double ratio) {
        return new Joint(clamp01((1 - ratio) / 0.4), clamp01((ratio - OVERHEAT_RATIO) / 0.8));
    }

    // --- дуговая сварка покрытым электродом (18 §18.6.10, ток от сети 07) ---

    /** Диаметр покрытого электрода, мм: один типоразмер поста (Э42, 4 мм). */
    public static final double ELECTRODE_MM = 4;
    /** КПД сварочного трансформатора [сверить: паспорт ТД-306, ≈ 0,8]. */
    public static final double TRANSFORMER_EFFICIENCY = 0.8;
    /** Без разделки кромок одним проходом проваривают до 4 мм; толще — проход за проходом [сверить: ГОСТ 5264, C2]. */
    public static final double ARC_PASS_M = 0.004;
    /** Ниже этой доли рекомендуемого тока дуга рвётся и электрод залипает [BALANCE]. */
    public static final double ARC_MIN_CURRENT = 0.6;
    /** Выше этой доли рекомендуемого тока покрытие перегревается: брызги и поры [BALANCE]. */
    public static final double ARC_MAX_CURRENT = 1.3;
    /** Коэффициент расплавления электрода, г/(А·ч) [сверить: Э42, 8–11 г/(А·ч)]. */
    public static final double MELT_G_PER_AH = 10;
    /** Металл, который даёт один электрод 4 мм: стержень 450 мм без огарка 50 мм, г. */
    public static final double ELECTRODE_ROD_G = 7850 * Math.PI * 0.002 * 0.002 * 0.4 * 1000;

    /** Рекомендуемый ток покрытого электрода диаметром d мм: I = (20 + 6d)·d, А (справочная формула). */
    public static double electrodeAmps(double dMm) {
        return (20 + 6 * dMm) * dMm;
    }

    /** Напряжение дуги при условной нагрузке ручной сварки U = 20 + 0,04·I, В (IEC 60974-1). */
    public static double arcVolts(double amps) {
        return 20 + 0.04 * amps;
    }

    /** Мощность, которую пост берёт из сети при токе I, Вт. */
    public static double arcSupplyW(double amps) {
        return arcVolts(amps) * amps / TRANSFORMER_EFFICIENCY;
    }

    /** Число проходов по толщине стыка. */
    public static int arcPasses(double thicknessM) {
        return Math.max(1, (int) Math.ceil(thicknessM / ARC_PASS_M - 1e-9));
    }

    /** Электродов на столько секунд горения дуги током I. */
    public static double electrodesBurnt(double arcSeconds, double amps) {
        return MELT_G_PER_AH * amps * arcSeconds / 3600 / ELECTRODE_ROD_G;
    }

    /**
     * Шов дуговой сварки стыка толщиной {@code thicknessM} и длиной {@code lengthM}: энергия дуги делится на проходы,
     * каждый проход проваривает свою долю толщины. Ток выше {@link #ARC_MAX_CURRENT} рекомендуемого даёт поры.
     */
    public static Joint arcWeld(double thicknessM, double lengthM, double arcEnergyJ, double ampsOverRated) {
        int n = arcPasses(thicknessM);
        Joint j = bead(thicknessM / n, ARC_EFFICIENCY * arcEnergyJ / (n * lengthM));
        double spatter = clamp01((ampsOverRated - ARC_MAX_CURRENT) / 0.3);
        return new Joint(j.lackOfFusion(), Math.max(j.porosity(), spatter));
    }

    // --- газовая сварка ацетиленом (18 §18.6.10) ---

    /** Нормальное пламя: кислорода на объём ацетилена [сверить: Глизманенко, Евсеев «Газовая сварка и резка», 1961, 1,1–1,2]. */
    public static final double NEUTRAL_O2_MIN = 1.05, NEUTRAL_O2_MAX = 1.25;
    /** Время газовой сварки на метр шва и миллиметр толщины, с: v ≈ 12 / s м/ч левым способом [сверить: там же]. */
    public static final double GAS_S_PER_M_MM = 300;
    /**
     * Нужная для провара газом погонная энергия, Дж/м на квадрат миллиметра толщины. Медленное пламя греет и
     * околошовную зону, поэтому требование растёт как s², а не как у дуги: при v = 12/s м/ч и расходе 110 л/ч на
     * миллиметр погонная энергия тоже растёт как s², и правило даёт здоровый шов при любой толщине [BALANCE].
     */
    public static final double GAS_HEAT_INPUT_PER_MM2 = 130e3;

    /** Время газовой сварки стыка толщиной {@code thicknessM} и длиной {@code lengthM}, с. */
    public static double gasSeconds(double thicknessM, double lengthM) {
        return GAS_S_PER_M_MM * lengthM * thicknessM * 1000;
    }

    /**
     * Шов газовой сварки: тепло пламени из сожжённого ацетилена, один проход. Науглероживающее пламя ({@code β} ниже
     * {@link #NEUTRAL_O2_MIN}) и окислительное (выше {@link #NEUTRAL_O2_MAX}) оставляют поры в шве.
     */
    public static Joint gasWeld(double thicknessM, double lengthM, double acetyleneNm3, double oxygenRatio) {
        double mm = thicknessM * 1000;
        Joint j = beadRatio(GAS_EFFICIENCY * acetyleneNm3 * Acetylene.LHV_J_PER_NM3 / lengthM / (GAS_HEAT_INPUT_PER_MM2 * mm * mm));
        double off = oxygenRatio < NEUTRAL_O2_MIN ? (NEUTRAL_O2_MIN - oxygenRatio) / 0.3
                : (oxygenRatio - NEUTRAL_O2_MAX) / 0.4;
        return new Joint(j.lackOfFusion(), Math.max(j.porosity(), clamp01(off)));
    }

    /** Шов кузнечной сварки по температуре стыка и флюсу. Холоднее порога — null: куски не схватились. */
    public static Joint forgeJoint(double tempK, boolean flux) {
        if (tempK < FORGE_WELD_K - FORGE_WELD_MARGIN_K) return null;
        double cold = clamp01((FORGE_WELD_K - tempK) / FORGE_WELD_MARGIN_K);
        return new Joint(clamp01((flux ? 0 : NO_FLUX_FUSION_DEFECT) + 0.6 * cold), 0);
    }

    /**
     * Стыковой шов двух частей одной стали и формы сечения с площадями в допуске. Объём сохраняется, сечение — по
     * средней площади, температура — средняя по массе; дефекты частей берутся по максимуму, к ним добавляется шов.
     */
    public static Result join(Workpiece a, Workpiece b, Joint joint) {
        if (joint == null) return new Result(null, List.of(ForgeEvent.TOO_COLD));
        if (a.grade().family() != b.grade().family() || a.section() != b.section()
                || Math.abs(a.areaM2() - b.areaM2()) > SECTION_TOLERANCE * Math.max(a.areaM2(), b.areaM2())) {
            return new Result(null, List.of(ForgeEvent.MISMATCH));
        }
        double length = a.lengthM() + b.lengthM();
        double volume = a.volumeM3() + b.volumeM3();
        double scale = Math.sqrt(volume / length / a.areaM2());
        Workpiece p = a.withSection(a.aM() * scale, a.bM() * scale, length)
                .withTemp((a.tempK() * a.volumeM3() + b.tempK() * b.volumeM3()) / volume);
        for (var e : b.defects().entrySet()) {
            double more = e.getValue() - p.severity(e.getKey());
            if (more > 0) p = p.withDefect(e.getKey(), more);
        }
        var events = new ArrayList<ForgeEvent>();
        if (joint.lackOfFusion() > 0) {
            p = p.withDefect(PartDefect.LACK_OF_FUSION, joint.lackOfFusion());
            events.add(ForgeEvent.POOR_FUSION);
        }
        if (joint.porosity() > 0) p = p.withDefect(PartDefect.POROSITY, joint.porosity());
        if (events.isEmpty()) events.add(ForgeEvent.OK);
        return new Result(p, List.copyOf(events));
    }

    private static double clamp01(double x) {
        return Math.max(0, Math.min(1, x));
    }
}
