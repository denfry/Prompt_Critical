package dev.denfry.promptcritical.sim.acoustics;

import dev.denfry.promptcritical.sim.hydraulics.PumpCavitation;

/**
 * Стетоскоп механика (04a §4a.8.2): пока игрок слушает машину, все прочие голоса на 20 дБ тише, а слои {@code FAULT}
 * и {@code HF} выбранной машины на 15 дБ громче. Так слышны и стадии 1–2 подшипника, которые ухом не взять (§4a.7.4),
 * и начальная кавитация (§4a.3.4).
 *
 * <p>Громкость звука в движке (OpenAL {@code AL_GAIN}) — множитель амплитуды, поэтому дБ переводятся в него как
 * 10^(L/20): −20 дБ — 0,1, +15 дБ — 5,62.
 *
 * <p>Шум исправной машины, с её подшипником, уже звучит в основной петле. Голос дефекта — то, что дефект к нему
 * добавляет, энергетическая сумма трёх слоёв относительно L_W машины:
 * <ul>
 *   <li>слой подшипника сверх исправного: 10^((−20 + 25·h₃ + 10·h₄)/10) − 10^(−20/10) (§4a.7.4);</li>
 *   <li>огибающая ВЧ сверх исправной: a_HF/a_HF0 = 1 + 20·h₁ + 30·κ (§4a.6.2), по энергии — квадрат этого
 *       множителя минус 1, при уровне исправной {@link #HF0_DB};</li>
 *   <li>кавитация: L_W + 15·κ − 6 при κ &gt; 0 (§4a.3.4).</li>
 * </ul>
 */
public final class Stethoscope {
    /** Приглушение всех прочих голосов, дБ. */
    public static final double OTHERS_DB = -20;
    /** Подъём слоёв {@code FAULT} и {@code HF} выбранной машины, дБ. */
    public static final double LAYER_BOOST_DB = 15;
    /**
     * Ударная составляющая ВЧ исправного подшипника относительно L_W машины, дБ [BALANCE]. Без стетоскопа стадии 1–2
     * не слышны (§4a.7.4), значит, к концу стадии 1 (a_HF вырос в 21 раз, +26,4 дБ) слой ВЧ должен остаться хотя бы на
     * 10 дБ ниже основного гула: L_HF0 ≤ −36,4 дБ.
     */
    public static final double HF0_DB = -40;

    private Stethoscope() {
    }

    /** Множитель амплитуды для уровня в дБ; −∞ — 0. */
    public static double gain(double db) {
        return db == Double.NEGATIVE_INFINITY ? 0 : Math.pow(10, db / 20);
    }

    /** Рост огибающей ВЧ a_HF/a_HF0 (04a §4a.6.2). */
    public static double hfFactor(double h1, double kappa) {
        return 1 + 20 * h1 + 30 * kappa;
    }

    /**
     * Голос дефекта относительно L_W машины, дБ; исправная машина без кавитации — −∞.
     *
     * @param h1    функция стадии 1 подшипника, 0–1
     * @param h3    функция стадии 3
     * @param h4    функция стадии 4
     * @param kappa индекс кавитации κ, 0–1; не насос — 0
     */
    public static double defectDb(double h1, double h3, double h4, double kappa) {
        double k = Math.clamp(kappa, 0, 1);
        double e = energy(SoundLevel.bearingLayerDb(h3, h4)) - energy(SoundLevel.bearingLayerDb(0, 0));
        double f = hfFactor(h1, k);
        e += energy(HF0_DB) * (f * f - 1);
        e += energy(PumpCavitation.soundLayerDb(0, k));
        return e > 1e-12 ? 10 * Math.log10(e) : Double.NEGATIVE_INFINITY;
    }

    /** Голос дефекта у машины с подшипником качения (04a §4a.7). */
    public static double defectDb(RollingBearing bearing, double kappa) {
        return defectDb(bearing.h(1), bearing.h(3), bearing.h(4), kappa);
    }

    private static double energy(double db) {
        return db == Double.NEGATIVE_INFINITY ? 0 : Math.pow(10, db / 10);
    }
}
