package dev.denfry.promptcritical.sim.grid;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.data.Offset.offset;

import dev.denfry.promptcritical.sim.core.ExternalInputs;
import dev.denfry.promptcritical.sim.core.GridPos;
import dev.denfry.promptcritical.sim.core.SimConfig;
import dev.denfry.promptcritical.sim.core.SimulationWorld;
import dev.denfry.promptcritical.sim.core.exec.WorkerPool;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/**
 * Доля инверторов в острове (07 §7.7.1, 15 §15.9.3): экспорт FE и инверторы без синтетической инерции против всей
 * мощности источников острова; выше {@code grid.fe_max_share} = 0,5 диспетчер получает предупреждение.
 */
class GridSourceMixTest {
    private static final long BUS = 31;
    private static final double MAX_SHARE = 0.5;
    private final WorkerPool pool = WorkerPool.direct();
    private SimulationWorld w;
    private GridSubsystem grid;
    private GeneratorUnit gen;
    private int x;

    @AfterEach
    void close() {
        if (w != null) w.close();
        pool.close();
    }

    /** Цифры из 07 §7.7.1: 1 МВт синхронной генерации и 0,6 МВт инверторов — 0,375; с 1,5 МВт — 0,6. */
    @Test
    void shareIsInverterPowerOverAllSources() {
        SourceMix low = new SourceMix(0, 0.6e6, 1.6e6), high = new SourceMix(0, 1.5e6, 2.5e6);
        assertThat(low.lowInertiaShare()).isCloseTo(0.375, offset(1e-12));
        assertThat(low.lowInertia(MAX_SHARE)).isFalse();
        assertThat(high.lowInertiaShare()).isCloseTo(0.6, offset(1e-12));
        assertThat(high.lowInertia(MAX_SHARE)).isTrue();
        assertThat(new SourceMix(1.5e6, 1.5e6, 2.5e6).feShare()).isCloseTo(0.6, offset(1e-12));
        assertThat(SourceMix.NONE.lowInertiaShare()).as("a dead island has no share").isZero();
    }

    /**
     * Генератор на валу с потребителем 150 кВт и батарейный инвертор: 30 кВт экспорта — доля ≈ 0,2, без
     * предупреждения; 110 кВт — генератор несёт лишь остаток, доля ≈ 0,7, предупреждение. Тот же инвертор в
     * регулировании частоты с синтетической инерцией 2 с в долю без инерции не входит, но остаётся источником острова.
     */
    @Test
    void batteryExportAboveHalfOfTheIslandWarnsUnlessItGivesSyntheticInertia() {
        station(150);
        InverterUnit inv = grid.inverter(w.topology().addDevice("promptcritical:battery_inverter", new GridPos(x++, 64, 0)));
        inv.configure(500e3, 0.97);
        inv.setNodes(BUS);
        inv.setDispatch(30e3, 30e3, 0);
        run(40);
        assertThat(inv.source().connected()).as("the inverter joins the island").isTrue();
        SourceMix mix = mainIsland();
        assertThat(mix.lowInertiaW()).as("the measured export").isCloseTo(inv.powerW(), offset(1e3)).isGreaterThan(25e3);
        assertThat(mix.supplyW()).as("generator and inverter").isCloseTo(gen.electricalPowerW() + inv.powerW(), offset(2e3));
        assertThat(mix.feExportW()).isZero();
        assertThat(mix.lowInertiaShare()).isBetween(0.1, 0.3);
        assertThat(mix.lowInertia(MAX_SHARE)).isFalse();

        inv.setDispatch(110e3, 110e3, 0);
        run(10);
        mix = mainIsland();
        assertThat(inv.powerW()).isGreaterThan(100e3);
        assertThat(mix.lowInertiaShare()).as("the generator carries only the rest")
                .isCloseTo(inv.powerW() / (gen.electricalPowerW() + inv.powerW()), offset(0.02)).isGreaterThan(0.6);
        assertThat(mix.lowInertia(MAX_SHARE)).isTrue();

        inv.source().setSyntheticH(2);
        run(2);
        mix = mainIsland();
        assertThat(mix.lowInertiaW()).as("synthetic inertia takes it out of the share").isZero();
        assertThat(mix.supplyW()).as("still a source of the island").isGreaterThan(inv.powerW() + 0.5 * gen.electricalPowerW());
        assertThat(mix.lowInertia(MAX_SHARE)).isFalse();
    }

    /** FE-интерфейс на экспорте 120 кВт при нагрузке 150 кВт: и доля FE, и доля без инерции ≈ 0,8 (07 §7.7.1). */
    @Test
    void feExportCountsInBothShares() {
        station(150);
        FeInterfaceUnit fe = grid.feInterface(w.topology().addDevice("promptcritical:grid_fe_interface", new GridPos(x++, 64, 0)));
        fe.configure(FeInterface.Spec.standard(1e6));
        fe.setNodes(BUS);
        fe.iface().setMode(FeInterface.Mode.EXPORT);
        fe.iface().setSetpointW(120e3);
        for (int i = 0; i < 30 * 20; i++) {
            fe.iface().receive(Double.MAX_VALUE, false);
            tick();
        }
        assertThat(fe.iface().connected()).isTrue();
        assertThat(fe.powerW()).as("the cabinet feeds the grid").isLessThan(-100e3);
        SourceMix mix = mainIsland();
        assertThat(mix.feExportW()).isCloseTo(-fe.powerW(), offset(1e3));
        assertThat(mix.lowInertiaW()).isEqualTo(mix.feExportW());
        assertThat(mix.feShare()).isCloseTo(-fe.powerW() / (gen.electricalPowerW() - fe.powerW()), offset(0.02)).isGreaterThan(0.6);
        assertThat(mix.lowInertia(MAX_SHARE)).isTrue();
    }

    private void station(int loadKw) {
        w = new SimulationWorld(SimConfig.defaults(), 7, 0, pool);
        w.register(new GridSubsystem(GridConfig.defaults()));
        grid = w.subsystem(GridSubsystem.class);
        gen = grid.generator(w.topology().addDevice("promptcritical:shaft_generator", new GridPos(x++, 64, 0)));
        gen.setVoltageClass(VoltageClass.MV_6_3);
        gen.setNodes(BUS);
        gen.setExciterPresent(true);
        while (gen.gearRpm() != 64) gen.cycleGear();
        gen.setFieldOn(true);
        ConsumerUnit c = grid.consumer(w.topology().addDevice("promptcritical:grid_consumer", new GridPos(x++, 64, 0)));
        c.setNodes(BUS);
        c.setDemandKw(loadKw);
    }

    private void tick() {
        gen.shaft.sample(64, true, w.clock().tick());
        w.tick(ExternalInputs.NONE);
    }

    private void run(int seconds) {
        for (int i = 0; i < seconds * 20; i++) tick();
    }

    /** Остров генератора: он под напряжением, и других с источниками нет. */
    private SourceMix mainIsland() {
        IslandView best = null;
        for (IslandView v : grid.islandViews()) if (v.energized() && (best == null || v.generationW() > best.generationW())) best = v;
        assertThat(best).as("an energized island").isNotNull();
        return grid.sourceMixes().get(best.id());
    }
}
