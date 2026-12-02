package dev.denfry.promptcritical.sim.production;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import dev.denfry.promptcritical.sim.drilling.FormationFluid;
import dev.denfry.promptcritical.sim.drilling.Trap;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Автомат состояний скважины в эксплуатации (09 §9.6.8): глушение, освоение, открытый фонтан, ликвидация. */
class ProductionWellTest {
    private static final double SEP = 0.6e6, G = 9.806_65;
    /** Рассол NaCl, пластовая вода и рассол CaCl₂ — плотности жидкостей глушения, кг/м³. */
    private static final double NACL = 1200, PRODUCED = 1030, CACL2 = 1390;

    private static ProductionWell well(double crestM, double gradientPaM) {
        Trap t = new Trap(0, 0, 100, crestM, 80, crestM + 60, 20, 0.22, 300, FormationFluid.OIL, gradientPaM);
        return new ProductionWell(ProducingReservoir.perforate(t, crestM));
    }

    /** Ствол для раствора — НКТ 62 мм изнутри и затрубье между НКТ 73 мм и колонной 130,6 мм: 12,23 л/м. */
    @Test
    void boreCapacity() {
        assertThat(ProductionWell.boreAreaM2() * 1000).isCloseTo(12.23, within(0.01));
        ProductionWell w = well(900, 10_200);
        assertThat(w.boreVolumeM3()).isCloseTo(ProductionWell.boreAreaM2() * 910, within(1e-9));
    }

    /**
     * Пласт с гидростатическим давлением на 900 м (≈ 9,3 МПа) глушат рассолом 1200 кг/м³ (столб 10,7 МПа): пока ствол
     * не полон, скважина закрыта и давление на устье падает; полный ствол — KILLED, притока нет, ремонт разрешён.
     */
    @Test
    void brineKillsANormallyPressuredWellAndOnlyThenAllowsWorkover() {
        ProductionWell w = well(900, 10_200);
        w.step(1, true, 0, SEP);
        assertThat(w.workoverAllowed()).isFalse();
        w.step(1, false, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.SHUT_IN);
        double sitp = w.wellheadPa();
        assertThat(sitp).isPositive();
        double bore = w.boreVolumeM3();
        assertThat(w.pumpKill(NACL, bore / 2)).isCloseTo(bore / 2, within(1e-12));
        w.step(1, false, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.SHUT_IN);
        assertThat(w.wellheadPa()).isLessThan(sitp);
        assertThat(w.workoverAllowed()).isFalse();
        assertThat(w.pumpKill(NACL, bore)).isCloseTo(bore / 2, within(1e-12));
        assertThat(w.pumpKill(NACL, 1)).isZero();
        w.step(1, true, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.KILLED);
        assertThat(w.oilM3s()).isZero();
        assertThat(w.wellheadPa()).isZero();
        assertThat(w.killHeadPa()).isCloseTo(NACL * G * w.reservoir().datumM(), within(1.0));
        assertThat(w.killHeadPa()).isGreaterThan(w.reservoir().pressurePa());
        assertThat(w.workoverAllowed()).isTrue();
        // закрытая заглушенная скважина остаётся заглушенной
        w.step(1, false, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.KILLED);
    }

    /**
     * АВПД ≈ 19,6 МПа на 1500 м: рассол NaCl 1200 кг/м³ даёт 17,8 МПа и пласт не держит — на устье остаётся давление,
     * открытая скважина фонтанирует, но сначала выносит раствор, водой и без нефти; нужен рассол CaCl₂ 1390 кг/м³.
     */
    @Test
    void lightBrineDoesNotHoldAnOverpressuredPay() {
        ProductionWell w = well(1500, 12_800);
        double pr = w.reservoir().pressurePa();
        assertThat(pr).isBetween(19e6, 20.5e6);
        assertThat(w.killDensityNeededKgM3()).isBetween(NACL, CACL2);
        assertThat(w.killDensityNeededKgM3()).isCloseTo(pr / (G * w.reservoir().datumM()), within(1e-9));
        double bore = w.boreVolumeM3();
        w.pumpKill(NACL, bore);
        w.step(1, false, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.SHUT_IN);
        assertThat(w.wellheadPa()).isCloseTo(pr - NACL * G * w.reservoir().datumM(), within(1e3));
        assertThat(w.workoverAllowed()).isFalse();
        w.step(1, true, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.FLOWING);
        assertThat(w.oilM3s()).isZero();
        assertThat(w.waterM3s()).isPositive();
        assertThat(w.killM3()).isCloseTo(bore - w.waterM3s(), within(1e-9));
        double returned = w.waterM3s();
        for (int i = 0; i < 100_000 && w.killM3() > 0; i++) {
            w.step(60, true, 0, SEP);
            assertThat(w.mode()).isEqualTo(ProductionWell.Mode.FLOWING);
            assertThat(w.oilM3s()).isZero();
            returned += w.waterM3s() * 60;
        }
        assertThat(w.killM3()).isZero();
        assertThat(returned).isCloseTo(bore, within(1e-6));
        w.step(1, true, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.FLOWING);
        assertThat(w.oilM3s()).isPositive();

        ProductionWell heavy = well(1500, 12_800);
        heavy.pumpKill(CACL2, heavy.boreVolumeM3());
        heavy.step(1, true, 0, SEP);
        assertThat(heavy.mode()).isEqualTo(ProductionWell.Mode.KILLED);
    }

    /**
     * Освоение пласта с пониженным давлением, заглушенного пластовой водой: рейс сваба выносит столб в НКТ над свабом;
     * качалка откачивает весь раствор (нефти нет, пока он в стволе), потом качается нефть. Весь раствор возвращается.
     * Пласт 9,4 МПа под рассолом 1200 кг/м³: после трёх рейсов 762 м раствора (≈ 9 МПа) пласт уже не держат, но с
     * нефтью над ними и давлением сепаратора столб тяжелее — скважина стоит, сваб продолжают, пока она не пойдёт сама.
     */
    @Test
    void swabAndPumpjackUnloadTheKillColumn() {
        ProductionWell w = well(900, 8_000);
        double bore = w.boreVolumeM3();
        w.pumpKill(PRODUCED, bore);
        w.step(1, true, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.KILLED);
        double run = w.swab();
        assertThat(run).isCloseTo(Math.PI / 4 * Tubing.DIAMETER_M * Tubing.DIAMETER_M * 200, within(1e-12));
        assertThat(run).isCloseTo(0.604, within(0.001));
        w.step(1, true, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.KILLED);

        double lifted = 0;
        for (int i = 0; i < 2000 && w.killM3() > 0; i++) {
            double before = w.killM3();
            w.step(60, true, 8, SEP);
            assertThat(w.mode()).isEqualTo(ProductionWell.Mode.PUMPING);
            assertThat(w.oilM3s()).isZero();
            assertThat(w.card()).isNotNull();
            assertThat(w.workoverAllowed()).isFalse();
            assertThat(w.waterM3s() * 60).isCloseTo(before - w.killM3(), within(1e-9));
            lifted += w.waterM3s() * 60;
        }
        assertThat(w.killM3()).isZero();
        assertThat(w.gearboxBroken()).isFalse();
        assertThat(run + lifted).isCloseTo(bore, within(1e-6));
        w.step(60, true, 8, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.PUMPING);
        assertThat(w.oilM3s()).isPositive();

        ProductionWell part = well(900, 10_200);
        double pr = part.reservoir().pressurePa(), full = part.boreVolumeM3();
        part.pumpKill(NACL, full);
        part.step(1, true, 0, SEP);
        assertThat(part.mode()).isEqualTo(ProductionWell.Mode.KILLED);
        double swabbed = 0;
        for (int i = 0; i < 3; i++) {
            swabbed += part.swab();
            part.step(1, true, 0, SEP);
        }
        assertThat(part.killColumnM()).isCloseTo(762, within(1.0));
        assertThat(part.killHeadPa()).isLessThan(pr);
        assertThat(part.mode()).isEqualTo(ProductionWell.Mode.DEAD);
        assertThat(part.oilM3s()).isZero();
        assertThat(part.waterM3s()).isZero();
        assertThat(part.killM3()).isCloseTo(full - swabbed, within(1e-9));
        assertThat(part.workoverAllowed()).isFalse();
        // заглохшая скважина без арматуры не фонтанирует (09 §9.6.8: из DEAD в BLOWOUT перехода нет)
        assertThat(part.loseWellhead()).isFalse();
        part.step(1, false, 0, SEP);
        assertThat(part.wellheadPa()).isLessThanOrEqualTo(SEP);
        part.step(1, true, 0, SEP);
        assertThat(part.mode()).isEqualTo(ProductionWell.Mode.DEAD);
        int runs = 3;
        while (part.mode() == ProductionWell.Mode.DEAD && runs < 40) {
            assertThat(part.swabbable()).isTrue();
            swabbed += part.swab();
            runs++;
            part.step(1, true, 0, SEP);
        }
        assertThat(part.mode()).isEqualTo(ProductionWell.Mode.FLOWING);
        assertThat(part.killM3()).isPositive();
        assertThat(part.swabbable()).isFalse();
        assertThat(part.oilM3s()).isZero();
        double out = part.waterM3s();
        for (int i = 0; i < 100_000 && part.killM3() > 0; i++) {
            part.step(60, true, 0, SEP);
            assertThat(part.oilM3s()).isZero();
            out += part.waterM3s() * 60;
        }
        assertThat(part.killM3()).isZero();
        assertThat(swabbed + out).isCloseTo(full, within(1e-6));
        part.step(60, true, 0, SEP);
        assertThat(part.mode()).isEqualTo(ProductionWell.Mode.FLOWING);
        assertThat(part.oilM3s()).isPositive();
    }

    /** Газлифт выносит раствор: газ 0,3 нм³/с оттесняет раствор до клапана на 600 м, 200 нм³ газа на 1 м³ раствора. */
    @Test
    void gasLiftUnloadsAKilledWell() {
        ProductionWell w = well(900, 8_000);
        w.pumpKill(PRODUCED, w.boreVolumeM3());
        w.setGasLiftValves(List.of(new GasLift.Valve(600, 6e6)));
        w.setGasInjectionStdM3s(0.3);
        w.step(60, true, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.GAS_LIFT);
        assertThat(w.oilM3s()).isZero();
        assertThat(w.waterM3s()).isCloseTo(0.3 / ProductionWell.UNLOAD_GLR, within(1e-12));
        assertThat(w.gasStdM3s()).isCloseTo(0.3, within(1e-12));
        assertThat(w.killM3()).isCloseTo(w.boreVolumeM3() - 60 * 0.3 / ProductionWell.UNLOAD_GLR, within(1e-9));
    }

    /**
     * Сорванная арматура на фонтанирующей скважине — открытый фонтан: дебит больше, чем через штуцер, закрыть нечем;
     * глушение рассолом CaCl₂ его прекращает. Заглушенная скважина и скважина без давления на устье не фонтанируют.
     */
    @Test
    void lostTreeOnALiveWellBlowsOutUntilKilled() {
        ProductionWell w = well(900, 12_500);
        w.step(1, true, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.FLOWING);
        double choked = w.oilM3s();
        assertThat(w.loseWellhead()).isTrue();
        w.step(1, false, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.BLOWOUT);
        assertThat(w.oilM3s()).isGreaterThan(choked);
        assertThat(w.wellheadPa()).isZero();
        assertThat(w.workoverAllowed()).isFalse();
        assertThat(w.abandon()).isFalse();
        // перевод под закачку фонтан не прекращает
        assertThat(w.inject(1, true, 5e6, 1010, 2, 10)).isZero();
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.BLOWOUT);
        assertThat(w.inject(1, false, 5e6, 1010, 2, 10)).isZero();
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.BLOWOUT);
        w.step(1, false, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.BLOWOUT);
        w.pumpKill(CACL2, w.boreVolumeM3());
        w.step(1, false, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.KILLED);
        assertThat(w.oilM3s()).isZero();
        assertThat(w.loseWellhead()).isFalse();

        // истощённый пласт 7 кПа/м: столб нефти без потока тяжелее пласта, уровень ниже устья
        ProductionWell dead = well(900, 7_000);
        dead.step(1, false, 0, SEP);
        assertThat(dead.wellheadPa()).isZero();
        assertThat(dead.loseWellhead()).isFalse();
        assertThat(dead.mode()).isEqualTo(ProductionWell.Mode.SHUT_IN);
    }

    /** Ликвидация — из закрытой скважины, мост 40 м × 13,4 л/м × 1,2 × 1224 кг/м³ ≈ 787 кг цемента; состояние конечное. */
    @Test
    void abandonmentIsTerminal() {
        ProductionWell w = well(900, 12_500);
        w.step(1, true, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.FLOWING);
        assertThat(w.abandon()).isFalse();
        assertThat(w.abandonCementKg()).isCloseTo(Math.PI / 4 * 0.1306 * 0.1306 * 40 * 1.2 * 1224, within(1e-9));
        assertThat(w.abandonCementKg()).isCloseTo(787, within(1.0));
        w.step(1, false, 0, SEP);
        assertThat(w.abandon()).isTrue();
        w.step(1, true, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.ABANDONED);
        assertThat(w.oilM3s()).isZero();
        w.step(1, true, 8, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.ABANDONED);
        assertThat(w.card()).isNull();
        assertThat(w.pumpKill(CACL2, 1)).isZero();
        assertThat(w.loseWellhead()).isFalse();
        assertThat(w.inject(1, true, 5e6, 1010, 2, 10)).isZero();

        ProductionWell restored = new ProductionWell(w.reservoir());
        restored.restoreWellState(w.exportWellState());
        assertThat(restored.mode()).isEqualTo(ProductionWell.Mode.ABANDONED);
    }

    /** Раствор и плотность переживают сохранение: заглушенная скважина после загрузки сразу KILLED. */
    @Test
    void killSurvivesSaveAndLoad() {
        ProductionWell w = well(900, 10_200);
        w.pumpKill(NACL, w.boreVolumeM3());
        w.step(1, false, 0, SEP);
        assertThat(w.mode()).isEqualTo(ProductionWell.Mode.KILLED);
        ProductionWell restored = new ProductionWell(w.reservoir());
        restored.restoreWellState(w.exportWellState());
        assertThat(restored.mode()).isEqualTo(ProductionWell.Mode.KILLED);
        assertThat(restored.killM3()).isCloseTo(w.killM3(), within(1e-12));
        assertThat(restored.killKgM3()).isCloseTo(NACL, within(1e-9));
        assertThat(restored.workoverAllowed()).isTrue();
    }
}
