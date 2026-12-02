package dev.denfry.promptcritical.mod.gametest;

import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.environment.AirQualityPanels;
import dev.denfry.promptcritical.mod.environment.AirQualityService;
import dev.denfry.promptcritical.mod.environment.AirQualityStationBlockEntity;
import dev.denfry.promptcritical.mod.environment.FgdAbsorberBlockEntity;
import dev.denfry.promptcritical.mod.registry.PcBlocks;
import dev.denfry.promptcritical.mod.scada.device.DeviceProfile;
import dev.denfry.promptcritical.mod.scada.device.DeviceProfiles;
import dev.denfry.promptcritical.mod.scada.device.DeviceTag;
import dev.denfry.promptcritical.sim.combustion.CombustionResult;
import dev.denfry.promptcritical.sim.environment.EmissionLedger;
import net.minecraft.core.BlockPos;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/**
 * Загрязнение (14): сероочистка рядом с трубой снижает учтённый SO₂, а САКВ у устья переводит учёт в «измерено»; пост
 * наблюдения (§14.10) видит воздух своего чанка.
 */
@GameTestHolder(PromptCritical.MOD_ID)
@PrefixGameTestTemplate(false)
public final class AirQualityGameTests {
    private static final String LARGE = "gametest/empty_12x12x12";

    private AirQualityGameTests() {
    }

    private static CombustionResult coalBoiler() {
        CombustionResult r = new CombustionResult();
        r.fluegasKgS = 60;
        r.so2KgS = 0.05;
        r.noxKgS = 0.02;
        r.pmKgS = 0.01;
        r.co2KgS = 10;
        return r;
    }

    @GameTest(template = LARGE, timeoutTicks = 100)
    public static void scrubberAndCemsChangeTheLedger(GameTestHelper h) {
        BlockPos top = new BlockPos(5, 6, 5), fgd = new BlockPos(3, 1, 3);
        h.setBlock(fgd, PcBlocks.FGD_ABSORBER.get());
        h.setBlock(top.below(), PcBlocks.CEMS_ANALYZER.get());
        h.startSequence()
                .thenIdle(2)
                .thenExecute(() -> ((FgdAbsorberBlockEntity) h.getBlockEntity(fgd)).items(null).insertItem(0, new ItemStack(Items.CALCITE, 16), false))
                .thenIdle(2)
                .thenExecute(() -> AirQualityService.emit(h.getLevel(), h.absolutePos(top), 30, 420, coalBoiler(), "test_boiler",
                        EmissionLedger.Category.BOILER))
                .thenExecute(() -> {
                    EmissionLedger.Source s = AirQualityService.ledger(h.getLevel()).sources().get("test_boiler");
                    h.assertTrue(s != null, "source recorded");
                    double so2 = s.dayKg(EmissionLedger.Pollutant.SO2), raw = 0.05 * 72;
                    h.assertTrue(so2 < 0.1 * raw, "scrubber took most SO₂: " + so2 + " of " + raw);
                    h.assertTrue(s.method == EmissionLedger.Method.MEASURED, "CEMS at the stack: " + s.method);
                    h.assertTrue(AirQualityService.activeSources(h.getLevel()) >= 1, "plume source registered");
                })
                .thenSucceed();
    }

    /**
     * Пост наблюдения (14 §14.10): кольцо низких источников SO₂ в 2–3 чанках вокруг поста — при любом ветре шлейф одного
     * из них ложится на чанк поста. После шага слоя A прибор SO₂ на щите не ноль, периферия — {@code pc_analyzer}
     * {@code AMBIENT}, и SO₂ виден компьютеру тегом {@code env.air.so2}.
     */
    @GameTest(template = LARGE, timeoutTicks = 600)
    public static void airQualityStationReadsChunkAir(GameTestHelper h) {
        BlockPos at = new BlockPos(5, 1, 5);
        h.setBlock(at, PcBlocks.AIR_QUALITY_STATION.get());
        BlockPos abs = h.absolutePos(at);
        int cx = abs.getX() >> 4, cz = abs.getZ() >> 4;
        h.onEachTick(() -> {
            if (h.getLevel().getGameTime() % 20 != 0) return;
            for (int dx = -3; dx <= 3; dx++)
                for (int dz = -3; dz <= 3; dz++) {
                    if (Math.max(Math.abs(dx), Math.abs(dz)) < 2) continue;
                    // труба 1 м, газ почти без перегрева: шлейф у земли уже за два чанка. Точка выброса на 64 блока
                    // выше испытаний (высота факела задана отдельно): сероочистка и САКВ соседних тестов её не видят
                    BlockPos top = new BlockPos((cx + dx) * 16 + 8, abs.getY() + 64, (cz + dz) * 16 + 8);
                    AirQualityService.emit(h.getLevel(), top, 1, 300, 1, 0.2, 0.05, 0.05, 0, 0, "aqs_test_ring",
                            EmissionLedger.Category.BOILER);
                }
        });
        h.succeedWhen(() -> {
            AirQualityStationBlockEntity be = (AirQualityStationBlockEntity) h.getBlockEntity(at);
            int[] v = new int[AirQualityPanels.CHANNELS];
            be.readPanel(v);
            h.assertTrue((v[AirQualityPanels.FLAGS] & 1 << AirQualityPanels.F_POWER) != 0, "station powered");
            h.assertTrue(v[AirQualityPanels.SO2_UG] > 0, "SO₂ on the panel: " + v[AirQualityPanels.SO2_UG] + " µg/m³");
            h.assertTrue(v[AirQualityPanels.WIND_DEG] >= 0 && v[AirQualityPanels.WIND_DEG] < 360, "wind direction " + v[AirQualityPanels.WIND_DEG]);
            DeviceProfile p = DeviceProfiles.of(be);
            h.assertTrue(p != null && "pc_analyzer".equals(p.type) && "AMBIENT".equals(p.subtype),
                    "profile " + (p == null ? null : p.type + "/" + p.subtype));
            h.assertTrue(DeviceTag.of(be.panelLayout()).stream().anyMatch(t -> t.name().equals("env.air.so2")), "tag env.air.so2");
        });
    }
}
