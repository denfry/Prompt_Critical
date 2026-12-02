package dev.denfry.promptcritical.sim.isotopes;

import static dev.denfry.promptcritical.sim.isotopes.CapsuleForm.NORMAL_FORM;
import static dev.denfry.promptcritical.sim.isotopes.CapsuleForm.SPECIAL_FORM;
import static dev.denfry.promptcritical.sim.isotopes.SealedCapsule.Insult.HEAT;
import static dev.denfry.promptcritical.sim.isotopes.SealedCapsule.Insult.IMPACT;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

/** Капсула закрытого источника (12 §12.3.1, §12.5.6): особая форма держит пожар и удар до порога, обычная — нет. */
class SealedCapsuleTest {
    private static final double T = SealedCapsule.DEFAULT_IMPACT_THRESHOLD;

    @Test
    void specialFormKeepsItsIntegrityInFire() {
        assertThat(SealedCapsule.integrityAfter(SPECIAL_FORM, 1, HEAT, 0, T)).isEqualTo(1);
        // и уже помятая капсула от огня хуже не становится
        assertThat(SealedCapsule.integrityAfter(SPECIAL_FORM, 0.5, HEAT, 1000, T)).isEqualTo(0.5);
    }

    @Test
    void normalFormBreachesInFire() {
        double after = SealedCapsule.integrityAfter(NORMAL_FORM, 1, HEAT, 0, T);
        assertThat(after).isLessThan(SealedCapsule.BREACH);
        assertThat(SealedCapsule.breached(after)).isTrue();
    }

    @Test
    void specialFormIgnoresImpactsUpToTheThreshold() {
        assertThat(SealedCapsule.integrityAfter(SPECIAL_FORM, 1, IMPACT, 1, T)).isEqualTo(1);   // кактус
        assertThat(SealedCapsule.integrityAfter(SPECIAL_FORM, 1, IMPACT, 43, T)).isEqualTo(1);  // крипер вплотную
        assertThat(SealedCapsule.integrityAfter(SPECIAL_FORM, 1, IMPACT, T, T)).isEqualTo(1);
    }

    @Test
    void explosionAboveTheThresholdDentsTheSpecialForm() {
        // динамит вплотную: 1 + 3,5·8·(1 + 1) = 57 единиц, сверх порога 7 → −0,14
        double tnt = SealedCapsule.integrityAfter(SPECIAL_FORM, 1, IMPACT, 57, T);
        assertThat(tnt).isCloseTo(0.86, within(1e-12));
        assertThat(SealedCapsule.breached(tnt)).isFalse();
        // заряженный крипер вплотную: 85 → 0,3, второй такой же — разгерметизация
        double creeper = SealedCapsule.integrityAfter(SPECIAL_FORM, 1, IMPACT, 85, T);
        assertThat(creeper).isCloseTo(0.3, within(1e-12));
        assertThat(SealedCapsule.breached(SealedCapsule.integrityAfter(SPECIAL_FORM, creeper, IMPACT, 85, T))).isTrue();
        // разрушение одним ударом — с 1,8 порога
        assertThat(SealedCapsule.breached(SealedCapsule.integrityAfter(SPECIAL_FORM, 1, IMPACT, 1.79 * T, T))).isFalse();
        assertThat(SealedCapsule.breached(SealedCapsule.integrityAfter(SPECIAL_FORM, 1, IMPACT, 1.81 * T, T))).isTrue();
    }

    @Test
    void normalFormIsDamagedFromTheFirstUnit() {
        assertThat(SealedCapsule.integrityAfter(NORMAL_FORM, 1, IMPACT, 1, T)).isCloseTo(0.98, within(1e-12));
        assertThat(SealedCapsule.breached(SealedCapsule.integrityAfter(NORMAL_FORM, 1, IMPACT, 43, T))).isTrue();
    }

    @Test
    void integrityStaysWithinZeroAndOne() {
        assertThat(SealedCapsule.integrityAfter(SPECIAL_FORM, 1, IMPACT, 1e6, T)).isZero();
        assertThat(SealedCapsule.integrityAfter(SPECIAL_FORM, 7, IMPACT, 0, T)).isEqualTo(1);
        assertThat(SealedCapsule.integrityAfter(NORMAL_FORM, 1, IMPACT, Double.NaN, T)).isEqualTo(1);
        assertThat(SealedCapsule.breached(Double.NaN)).isTrue();
        assertThatThrownBy(() -> SealedCapsule.integrityAfter(SPECIAL_FORM, 1, IMPACT, 10, 0))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
