package dev.denfry.promptcritical.sim.acoustics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

/** Стетоскоп механика (04a §4a.8.2): перевод дБ в громкость движка и голос дефекта по стадиям подшипника и кавитации. */
class StethoscopeTest {
    @Test
    void decibelsBecomeAmplitudeGain() {
        assertThat(Stethoscope.gain(Stethoscope.OTHERS_DB)).isCloseTo(0.1, within(1e-12));
        assertThat(Stethoscope.gain(Stethoscope.LAYER_BOOST_DB)).isCloseTo(5.623, within(1e-3));
        assertThat(Stethoscope.gain(0)).isEqualTo(1);
        assertThat(Stethoscope.gain(Double.NEGATIVE_INFINITY)).isZero();
    }

    @Test
    void healthyMachineHasNoDefectVoice() {
        assertThat(Stethoscope.defectDb(new RollingBearing(1, 0), 0)).isEqualTo(Double.NEGATIVE_INFINITY);
        // стадия 0 до самого её конца: функции стадий ещё нули
        assertThat(Stethoscope.defectDb(new RollingBearing(1, 0.59), 0)).isEqualTo(Double.NEGATIVE_INFINITY);
    }

    @Test
    void stageOneIsHeardOnlyThroughTheStethoscope() {
        // середина стадии 1: h₁ = 0,5, a_HF в 11 раз выше, слой ВЧ −40 + 10·lg(11² − 1) = −19,2 дБ к основному гулу
        double mid = Stethoscope.defectDb(new RollingBearing(1, 0.7), 0);
        assertThat(mid).isCloseTo(-40 + 10 * Math.log10(120), within(1e-9));
        // конец стадии 1, а с ней и вся стадия 2: a_HF в 21 раз, всё ещё на 10+ дБ под основным гулом — ухом не слышно
        double end = Stethoscope.defectDb(new RollingBearing(1, 0.85), 0);
        assertThat(end).isLessThan(-10);
        // со стетоскопом: +15 дБ слою, прочие голоса на 20 дБ тише — дефект слышен над залом и почти вровень с машиной
        assertThat(mid + Stethoscope.LAYER_BOOST_DB).isGreaterThan(Stethoscope.OTHERS_DB + 10);
        assertThat(end + Stethoscope.LAYER_BOOST_DB).isGreaterThan(0);
    }

    @Test
    void voiceGrowsWithDamageAndStageThreeIsLoud() {
        double prev = Double.NEGATIVE_INFINITY;
        for (double d = 0.6; d <= 1.0; d += 0.02) {
            double db = Stethoscope.defectDb(new RollingBearing(1, Math.min(1, d)), 0);
            assertThat(db).isGreaterThanOrEqualTo(prev);
            prev = db;
        }
        // конец стадии 4: слой подшипника −20 + 25 + 10 = +15 дБ, сверх исправного −20 дБ — 10·lg(10^1,5 − 10^−2)
        double seized = Stethoscope.defectDb(new RollingBearing(1, 1), 0);
        double bearing = 10 * Math.log10(Math.pow(10, 1.5) - 0.01);
        double hf = -40 + 10 * Math.log10(21 * 21 - 1);
        assertThat(seized).isCloseTo(SoundLevel.sum(bearing, hf), within(1e-9));
        assertThat(seized).isCloseTo(15.0, within(0.1));
    }

    @Test
    void cavitationAddsItsGravelLayer() {
        // 04a §4a.3.4: при κ = 1 слой кавитации на 9 дБ громче основного шума; огибающая ВЧ растёт в 31 раз
        double full = Stethoscope.defectDb(0, 0, 0, 1);
        assertThat(full).isCloseTo(SoundLevel.sum(9, -40 + 10 * Math.log10(31 * 31 - 1)), within(1e-9));
        // начальная кавитация — слой на 6 дБ ниже основного: со стетоскопом его не пропустить
        assertThat(Stethoscope.defectDb(0, 0, 0, 0.01)).isCloseTo(-5.85, within(0.05));
        assertThat(Stethoscope.defectDb(0, 0, 0, 2)).isEqualTo(full);
    }
}
