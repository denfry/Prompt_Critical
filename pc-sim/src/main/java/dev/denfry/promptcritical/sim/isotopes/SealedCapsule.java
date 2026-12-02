package dev.denfry.promptcritical.sim.isotopes;

/**
 * Целостность капсулы закрытого источника под пожаром и ударом (12 §12.3.1, §12.5.6).
 *
 * <p>Капсула особой формы проходит испытания SSR-6 для материала особого вида: падение с 9 м на жёсткую мишень, удар
 * бойком 1,4 кг с высоты 1 м, нагрев на воздухе до 800 °C в течение 10 мин — и остаётся герметичной. Поэтому огонь и
 * лава её не вскрывают, а удар не повреждает, пока его урон не превысит порог {@code isotopes.capsule_impact_threshold}
 * [BALANCE]; каждая единица урона сверх порога снимает 1/порог целостности. У обычной формы таких гарантий нет: огонь
 * вскрывает её сразу, удар повреждает с первой единицы урона. Целостность ниже {@link #BREACH} — разгерметизация:
 * содержимое выходит в среду и ложится загрязнением (04b §4b.9).
 *
 * <p>Урон — в условных единицах игры, как и порог в GDD (12 §12.12): взрыв динамита вплотную — 57, заряженного крипера —
 * 85, касание кактуса — 1. С порогом 50 капсула особой формы переживает взрыв динамита рядом с ней (целостность 0,86) и
 * разрушается от взрыва в 1,8 раза сильнее порога.
 */
public final class SealedCapsule {
    /** Целостность, ниже которой капсула разрушена (12 §12.3.1). */
    public static final double BREACH = 0.2;
    /** Порог удара для особой формы по умолчанию, условные единицы урона (12 §12.12) [BALANCE]. */
    public static final double DEFAULT_IMPACT_THRESHOLD = 50;

    /** Что досталось капсуле. */
    public enum Insult {
        /** Пожар или лава: нагрев выше 800 °C испытания особой формы. */
        HEAT,
        /** Удар: взрыв, падение, раздавливание. */
        IMPACT
    }

    private SealedCapsule() {
    }

    /**
     * Целостность капсулы после воздействия.
     *
     * @param integrity целостность до воздействия, 0…1
     * @param damage    урон удара, условные единицы; для {@link Insult#HEAT} не используется
     * @param threshold порог удара для особой формы, условные единицы, больше нуля
     * @return целостность после воздействия, 0…1
     */
    public static double integrityAfter(CapsuleForm form, double integrity, Insult insult, double damage, double threshold) {
        if (!(threshold > 0)) throw new IllegalArgumentException("impact threshold must be positive: " + threshold);
        double d = damage > 0 ? damage : 0;
        double loss = switch (insult) {
            case HEAT -> form == CapsuleForm.SPECIAL_FORM ? 0 : 1;
            case IMPACT -> Math.max(0, d - (form == CapsuleForm.SPECIAL_FORM ? threshold : 0)) / threshold;
        };
        return clamp(clamp(integrity) - loss);
    }

    /** Разрушена ли капсула: целостность ниже {@link #BREACH} (или не число). */
    public static boolean breached(double integrity) {
        return !(integrity >= BREACH);
    }

    private static double clamp(double v) {
        return v > 1 ? 1 : v > 0 ? v : 0;
    }
}
