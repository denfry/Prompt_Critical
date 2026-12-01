package dev.denfry.promptcritical.sim.manufacturing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

/** Дуговая и газовая сварка (18 §18.6.10) и ацетилен из карбида. */
class ArcGasWeldingTest {
    @Test
    void electrodeCurrentAndArcFollowTheHandbookFormulas() {
        assertThat(Welding.electrodeAmps(4)).isEqualTo(176, within(1e-9));
        assertThat(Welding.arcVolts(176)).isEqualTo(27.04, within(1e-9));
        assertThat(Welding.arcSupplyW(176)).isEqualTo(27.04 * 176 / 0.8, within(1e-6));
        assertThat(Welding.ELECTRODE_ROD_G).isEqualTo(39.5, within(0.1));
    }

    @Test
    void thickJointsTakePassesAndElectrodes() {
        assertThat(Welding.arcPasses(0.004)).isEqualTo(1);
        assertThat(Welding.arcPasses(0.0041)).isEqualTo(2);
        assertThat(Welding.arcPasses(0.020)).isEqualTo(5);
        // минута дуги током 176 А плавит ≈ 29 г — три четверти электрода
        assertThat(Welding.electrodesBurnt(60, 176)).isEqualTo(0.74, within(0.01));
    }

    @Test
    void ratedArcOnA20mmBarIsSoundAndHalfTheEnergyIsNot() {
        double t = 0.020, l = 0.020, amps = 176;
        double seconds = Welding.arcPasses(t) * l / 0.003;
        double energy = Welding.arcVolts(amps) * amps * seconds;
        assertThat(Welding.arcWeld(t, l, energy, 1.0)).isEqualTo(Welding.Joint.SOUND);
        assertThat(Welding.arcWeld(t, l, energy / 2, 1.0).lackOfFusion()).isEqualTo(1.0);
        assertThat(Welding.arcWeld(t, l, energy, 1.5).porosity()).isGreaterThan(0.5);
    }

    @Test
    void gasWeldingFollowsTheLitresPerMillimetreRule() {
        double t = 0.003, l = 0.030, seconds = Welding.gasSeconds(t, l);
        assertThat(seconds).isEqualTo(27, within(1e-9));
        java.util.function.DoubleFunction<Welding.Joint> at = lph -> Welding.gasWeld(t, l, lph / 3600e3 * seconds, 1.15);
        assertThat(at.apply(330)).isEqualTo(Welding.Joint.SOUND);
        assertThat(at.apply(150).lackOfFusion()).isGreaterThan(0.5);
        assertThat(at.apply(700).porosity()).isGreaterThan(0.3);
        // правило держится на любой толщине: 110 л/ч на миллиметр
        for (double mm : new double[] {1, 2, 6, 10}) {
            double s = mm / 1000, sec = Welding.gasSeconds(s, 0.05);
            assertThat(Welding.gasWeld(s, 0.05, 110 * mm / 3600e3 * sec, 1.15)).as("%s mm", mm).isEqualTo(Welding.Joint.SOUND);
        }
        double nm3 = 330 / 3600e3 * seconds;
        assertThat(Welding.gasWeld(t, l, nm3, 0.8).porosity()).isGreaterThan(0.5);
        assertThat(Welding.gasWeld(t, l, nm3, 1.7).porosity()).isGreaterThan(0.5);
    }

    @Test
    void carbideGivesAcetyleneAndTheFlameBurnsIt() {
        assertThat(Acetylene.fromCarbide(4)).isEqualTo(1.14, within(1e-9));
        // 330 л/ч — 5,2 кВт пламени
        assertThat(Acetylene.flameW(330 / 3600e3)).isEqualTo(5170, within(10.0));
    }
}
