package dev.denfry.promptcritical.sim.manufacturing;

/**
 * Ацетилен для газовой сварки (18 §18.6.10, «ацетилен 10»). В главе 10 цепочки ацетилена нет, поэтому он идёт
 * историческим путём: карбид кальция плавят в рудно-термической печи из извести и кокса (CaO + 3C → CaC₂ + CO),
 * генератор разлагает карбид водой (CaC₂ + 2H₂O → C₂H₂ + Ca(OH)₂).
 */
public final class Acetylene {
    private Acetylene() {}

    /** Низшая теплота сгорания ацетилена, Дж/нм³: 48,2 МДж/кг × 1,171 кг/нм³. */
    public static final double LHV_J_PER_NM3 = 56.4e6;
    /** Литраж технического карбида, нм³ C₂H₂ на кг [сверить: ГОСТ 1460, 1-й сорт, 25–80 мм, ≥ 0,285]. */
    public static final double YIELD_NM3_PER_KG = 0.285;
    /** Воды на кг карбида в генераторе «карбид в воду»: на реакцию 0,56 кг, остальное уносит тепло [сверить: 5–10 л/кг]. */
    public static final double WATER_L_PER_KG = 5;
    /** Электроэнергия на кг технического карбида в печи, кВт·ч [сверить: Ullmann «Calcium Carbide», 2,9–3,2 МВт·ч/т]. */
    public static final double FURNACE_KWH_PER_KG = 3.0;
    /** Производительность генератора низкого давления, нм³/ч [сверить: ГВР-1,25]. */
    public static final double GENERATOR_NM3_PER_H = 1.25;
    /** Газгольдер генератора: полный — корзина с карбидом поднимается из воды, нм³ [BALANCE]. */
    public static final double GENERATOR_HOLDER_NM3 = 2;

    /** Ацетилен из {@code carbideKg} карбида, нм³. */
    public static double fromCarbide(double carbideKg) {
        return YIELD_NM3_PER_KG * carbideKg;
    }

    /** Мощность пламени при расходе {@code nm3PerS}, Вт. */
    public static double flameW(double nm3PerS) {
        return LHV_J_PER_NM3 * nm3PerS;
    }
}
