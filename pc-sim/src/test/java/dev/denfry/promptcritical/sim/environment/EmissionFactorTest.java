package dev.denfry.promptcritical.sim.environment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

/** Коэффициенты выбросов 14 §14.1.3. */
class EmissionFactorTest {
    /** Значения таблицы §14.1.3 — запасные, если датапака нет. */
    @Test
    void defaultsFollowTheTable() {
        assertThat(EmissionFactor.COKE_OVEN).isEqualTo(new EmissionFactor(0.5, 1.0, 0.4, 0));
        assertThat(EmissionFactor.BLAST_FURNACE).isEqualTo(new EmissionFactor(0.3, 0.1, 0.05, 0));
        assertThat(EmissionFactor.BOF).isEqualTo(new EmissionFactor(0.15, 0, 0, 0));
        assertThat(EmissionFactor.COAL_STOCKPILE).isEqualTo(new EmissionFactor(0.01, 0, 0, 5));
    }

    /** Склад 1000 т за сутки при ветре 6 м/с теряет 10 кг пыли; при 5 м/с и в штиль — ничего. */
    @Test
    void stockpileDustsOnlyAboveTheWindThreshold() {
        EmissionFactor f = EmissionFactor.COAL_STOCKPILE;
        assertThat(f.storagePmKgS(1000, 6) * EmissionFactor.DAY_S).isCloseTo(10, within(1e-12));
        assertThat(f.storagePmKgS(1000, 5)).isZero();
        assertThat(f.storagePmKgS(1000, 0)).isZero();
        assertThat(f.storagePmKgS(0, 12)).isZero();
    }

    @Test
    void rejectsNegativeOrNonFiniteFactors() {
        assertThatThrownBy(() -> new EmissionFactor(-0.1, 0, 0, 0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new EmissionFactor(Double.NaN, 0, 0, 0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new EmissionFactor(0, Double.POSITIVE_INFINITY, 0, 0)).isInstanceOf(IllegalArgumentException.class);
    }
}
