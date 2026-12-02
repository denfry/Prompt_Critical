package dev.denfry.promptcritical.mod.gametest;

import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.environment.AirQualityService;
import dev.denfry.promptcritical.mod.environment.CoalStockpiles;
import dev.denfry.promptcritical.mod.environment.EmissionFactors;
import dev.denfry.promptcritical.mod.environment.FgdAbsorberBlockEntity;
import dev.denfry.promptcritical.mod.registry.PcBlocks;
import dev.denfry.promptcritical.sim.combustion.CombustionResult;
import dev.denfry.promptcritical.sim.environment.EmissionFactor;
import dev.denfry.promptcritical.sim.environment.EmissionLedger;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import net.minecraft.core.BlockPos;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Blocks;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/**
 * Загрязнение (14): сероочистка рядом с трубой снижает учтённый SO₂, а САКВ у устья переводит учёт в «измерено»;
 * коэффициенты §14.1.3 из датапака, пыль открытого склада угля.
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
     * 14 §14.1.3: неорганизованный выброс (склад, дверь печи) не идёт по тракту — сероочистка рядом его не трогает, САКВ
     * не меряет, а шлейф у земли всё равно есть.
     */
    @GameTest(template = LARGE, timeoutTicks = 100)
    public static void fugitiveReleaseBypassesScrubberAndCems(GameTestHelper h) {
        BlockPos top = new BlockPos(5, 3, 5), fgd = new BlockPos(3, 1, 3);
        h.setBlock(fgd, PcBlocks.FGD_ABSORBER.get());
        h.setBlock(top.below(), PcBlocks.CEMS_ANALYZER.get());
        h.startSequence()
                .thenIdle(2)
                .thenExecute(() -> ((FgdAbsorberBlockEntity) h.getBlockEntity(fgd)).items(null).insertItem(0, new ItemStack(Items.CALCITE, 16), false))
                .thenIdle(2)
                .thenExecute(() -> AirQualityService.emitFugitive(h.getLevel(), h.absolutePos(top), 2, 288, 1, 0.05, 0, 0.01,
                        "test_fugitive", EmissionLedger.Category.FUGITIVE))
                .thenExecute(() -> {
                    EmissionLedger.Source s = AirQualityService.ledger(h.getLevel()).sources().get("test_fugitive");
                    h.assertTrue(s != null, "source recorded");
                    double so2 = s.dayKg(EmissionLedger.Pollutant.SO2), pm = s.dayKg(EmissionLedger.Pollutant.PM);
                    h.assertTrue(Math.abs(so2 - 0.05 * 72) < 1e-9 && Math.abs(pm - 0.01 * 72) < 1e-9,
                            "nothing cleaned: SO₂ " + so2 + " kg, PM " + pm + " kg");
                    h.assertTrue(s.method == EmissionLedger.Method.CALCULATED, "no CEMS on a fugitive source: " + s.method);
                    h.assertTrue(AirQualityService.activeSources(h.getLevel()) >= 1, "plume source registered");
                })
                .thenSucceed();
    }

    /** 14 §14.1.3: коэффициенты источников без модели горения читаются из датапака и совпадают с таблицей. */
    @GameTest(template = LARGE)
    public static void emissionFactorsLoadFromTheDatapack(GameTestHelper h) {
        Map<String, EmissionFactor> table = Map.of(EmissionFactors.COKE_OVEN, EmissionFactor.COKE_OVEN, EmissionFactors.BLAST_FURNACE,
                EmissionFactor.BLAST_FURNACE, EmissionFactors.BOF, EmissionFactor.BOF, EmissionFactors.COAL_STOCKPILE, EmissionFactor.COAL_STOCKPILE);
        for (var e : table.entrySet()) {
            h.assertTrue(EmissionFactors.loadedSources().contains(PromptCritical.MOD_ID + ":" + e.getKey()),
                    "emission_factors/" + e.getKey() + ".json loaded: " + EmissionFactors.loadedSources());
            h.assertTrue(EmissionFactors.get(e.getKey()).equals(e.getValue()), e.getKey() + ": " + EmissionFactors.get(e.getKey()));
        }
        h.succeed();
    }

    /** Открытая масса штабелей в чанках блоков. */
    private static double openTonnes(GameTestHelper h, BlockPos... rel) {
        Set<Long> chunks = new HashSet<>();
        double t = 0;
        for (BlockPos r : rel) {
            BlockPos a = h.absolutePos(r);
            if (!chunks.add(ChunkPos.asLong(a))) continue;
            CoalStockpiles.Pile p = CoalStockpiles.pileAt(h.getLevel(), a);
            if (p != null) t += p.tonnes();
        }
        return t;
    }

    /**
     * 14 §14.1.3: открытый склад угля пылит 0,01 кг на т·сут, пока ветер сильнее 5 м/с. Из четырёх блоков угля три
     * открыты (столбик из двух и блок рядом), четвёртый — под каменной кровлей и не в счёт; при 8 м/с источник склада
     * получает пыль в учёт, при 3 м/с склад не пылит. Небо открыто ({@code skyAccess}): без этого рамка теста кладёт над
     * площадкой потолок из барьеров и склад оказывается под крышей. Подменённый ветер снимается и при провале проверки.
     */
    @GameTest(template = LARGE, timeoutTicks = 200, skyAccess = true)
    public static void openCoalStockpileDustsInStrongWind(GameTestHelper h) {
        BlockPos a = new BlockPos(5, 1, 5), b = a.above(), c = a.east(), covered = new BlockPos(5, 1, 8);
        for (BlockPos p : new BlockPos[] {a, b, c, covered}) h.setBlock(p, Blocks.COAL_BLOCK);
        h.setBlock(covered.above(2), Blocks.STONE);
        double blockT = CoalStockpiles.blockTonnes();
        h.startSequence()
                .thenIdle(2)
                .thenExecute(() -> {
                    // ветер 8 м/с держится до второй проверки: плановый пересчёт между ними не должен его потерять
                    CoalStockpiles.overrideWindForTest(8.0);
                    try {
                        CoalStockpiles.recount(h.getLevel());
                        double t = openTonnes(h, a, c, covered);
                        h.assertTrue(Math.abs(t - 3 * blockT) < 1e-9, "three open blocks: " + t + " t, block " + blockT + " t");
                        CoalStockpiles.Pile p = CoalStockpiles.pileAt(h.getLevel(), h.absolutePos(a));
                        h.assertTrue(p != null, "pile indexed");
                        double expect = EmissionFactors.get(EmissionFactors.COAL_STOCKPILE).storagePmKgS(p.tonnes(), 8);
                        h.assertTrue(expect > 0 && Math.abs(p.pmKgS() - expect) < 1e-15, "dust at 8 m/s: " + p.pmKgS() + " kg/s");
                    } catch (RuntimeException e) {
                        CoalStockpiles.overrideWindForTest(null);
                        throw e;
                    }
                })
                .thenIdle(25)
                .thenExecute(() -> {
                    try {
                        String id = CoalStockpiles.sourceId(ChunkPos.asLong(h.absolutePos(a)));
                        EmissionLedger.Source s = AirQualityService.ledger(h.getLevel()).sources().get(id);
                        h.assertTrue(s != null && s.category == EmissionLedger.Category.FUGITIVE, "stockpile source " + id + " in the ledger");
                        h.assertTrue(s.periodKg(EmissionLedger.Pollutant.PM) > 0, "dust recorded");
                        CoalStockpiles.overrideWindForTest(3.0);
                        CoalStockpiles.recount(h.getLevel());
                        CoalStockpiles.Pile p = CoalStockpiles.pileAt(h.getLevel(), h.absolutePos(a));
                        h.assertTrue(p != null && p.pmKgS() == 0, "calm pile does not dust: " + p);
                    } finally {
                        CoalStockpiles.overrideWindForTest(null);
                    }
                })
                .thenSucceed();
    }
}
