package dev.denfry.promptcritical.sim.environment;

/**
 * Коэффициенты выбросов источника без модели горения (14 §14.1.3), кг на единицу деятельности: тонну кокса, чугуна,
 * стали или тонну угля на складе в сутки. Порядки величин — EMEP/EEA Air Pollutant Emission Inventory Guidebook,
 * уровень 1; все значения [BALANCE], датапак {@code emission_factors/*.json} их переопределяет.
 *
 * @param pmKg            PM₁₀, кг на единицу
 * @param so2Kg           SO₂, кг на единицу
 * @param noxKg           NOx (как NO₂), кг на единицу
 * @param windThresholdMs источник пылит только при среднем ветре выше порога, м/с (0 — при любом)
 */
public record EmissionFactor(double pmKg, double so2Kg, double noxKg, double windThresholdMs) {
    /** Коксовая батарея, на т кокса: SO₂ — коксовый газ без сероочистки. */
    public static final EmissionFactor COKE_OVEN = new EmissionFactor(0.5, 1.0, 0.4, 0);
    /** Домна и литейный двор, на т чугуна. */
    public static final EmissionFactor BLAST_FURNACE = new EmissionFactor(0.3, 0.1, 0.05, 0);
    /** Кислородный конвертер, на т стали, после газоочистки. */
    public static final EmissionFactor BOF = new EmissionFactor(0.15, 0, 0, 0);
    /** Открытый склад угля, на т·сут при ветре сильнее 5 м/с. */
    public static final EmissionFactor COAL_STOCKPILE = new EmissionFactor(0.01, 0, 0, 5);

    /** Сутки, с физ. */
    public static final double DAY_S = 86_400;

    public EmissionFactor {
        if (!(pmKg >= 0 && so2Kg >= 0 && noxKg >= 0 && windThresholdMs >= 0)
                || !Double.isFinite(pmKg + so2Kg + noxKg + windThresholdMs))
            throw new IllegalArgumentException("emission factors must be finite and non-negative");
    }

    /**
     * Пыль открытого склада, кг/с физ.: {@code pmKg} на тонну за сутки, пока средний ветер выше порога; в штиль
     * склад не пылит.
     *
     * @param tonnes     масса угля под открытым небом, т
     * @param meanWindMs средний ветер на 10 м, м/с
     */
    public double storagePmKgS(double tonnes, double meanWindMs) {
        return tonnes > 0 && meanWindMs > windThresholdMs ? pmKg * tonnes / DAY_S : 0;
    }
}
