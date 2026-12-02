package dev.denfry.promptcritical.mod.gametest;

import com.simibubi.create.AllBlocks;
import com.simibubi.create.content.kinetics.motor.CreativeMotorBlockEntity;
import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.environment.EnvironmentService;
import dev.denfry.promptcritical.mod.environment.Terrain;
import dev.denfry.promptcritical.mod.grid.ConsumerBlockEntity;
import dev.denfry.promptcritical.mod.grid.ShaftGeneratorBlockEntity;
import dev.denfry.promptcritical.mod.powerhouse.WindTurbineBlockEntity;
import dev.denfry.promptcritical.mod.registry.PcBlocks;
import dev.denfry.promptcritical.sim.environment.Environment;
import dev.denfry.promptcritical.sim.environment.Orography;
import dev.denfry.promptcritical.sim.grid.ConsumerUnit;
import dev.denfry.promptcritical.sim.grid.GeneratorUnit;
import dev.denfry.promptcritical.sim.grid.WindTurbineUnit;
import dev.denfry.promptcritical.sim.wind.WindTurbine;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/**
 * Ветроэлектростанция в мире: генератор на валу 0,4 кВ держит напряжение и частоту, потребитель берёт 200 кВт;
 * ВЭУ вплотную к генератору при ровном ветре 9 м/с разгоняется, включается у синхронной скорости и отдаёт мощность
 * в сеть, разгружая генератор.
 *
 * <p>Раскладка (фасадом на север): потребитель 3×3×3 с центром (2, 2, 5), генератор (4, 1, 5) с возбудителем сверху и
 * творческим мотором сзади, башня ВЭУ (5, 1…9, 5) — контроллер (5, 2, 5), нижний блок касается генератора западной
 * гранью.
 */
@GameTestHolder(PromptCritical.MOD_ID)
@PrefixGameTestTemplate(false)
public final class WindGameTests {
    private static final String LARGE = "gametest/empty_12x12x12", TALL = "gametest/empty_16x24x16";
    /** Высота уступа над площадкой по x, блоков: плато до x = 7, терраса, ступень и низ с x = 13. */
    private static final int[] SCARP = {4, 4, 4, 4, 4, 4, 4, 4, 3, 3, 3, 3, 2, 0, 0, 0};
    private static final BlockPos LOAD = new BlockPos(2, 2, 5), GEN = new BlockPos(4, 1, 5), WT = new BlockPos(5, 2, 5);

    private WindGameTests() {
    }

    private static BlockState north(BlockState s) {
        return s.setValue(BlockStateProperties.HORIZONTAL_FACING, Direction.NORTH);
    }

    private static GeneratorUnit gen(GameTestHelper h) {
        GeneratorUnit u = ((ShaftGeneratorBlockEntity) h.getBlockEntity(GEN)).unit();
        h.assertTrue(u != null, "generator twin");
        return u;
    }

    private static WindTurbineUnit wind(GameTestHelper h) {
        WindTurbineUnit u = ((WindTurbineBlockEntity) h.getBlockEntity(WT)).unit();
        h.assertTrue(u != null, "wind turbine twin");
        return u;
    }

    @GameTest(template = LARGE, timeoutTicks = 3600)
    public static void windTurbineExportsPowerIntoTheGrid(GameTestHelper h) {
        h.setBlock(LOAD, north(PcBlocks.GRID_CONSUMER.get().defaultBlockState()));
        h.setBlock(GEN, north(PcBlocks.SHAFT_GENERATOR.get().defaultBlockState()));
        h.setBlock(GEN.above(), north(PcBlocks.GENERATOR_EXCITER.get().defaultBlockState()));
        BlockPos motor = GEN.south();
        h.setBlock(motor, AllBlocks.CREATIVE_MOTOR.getDefaultState().setValue(BlockStateProperties.FACING, Direction.NORTH));
        h.setBlock(WT, north(PcBlocks.WIND_TURBINE.get().defaultBlockState()));
        h.runAfterDelay(1, () -> ((CreativeMotorBlockEntity) h.getBlockEntity(motor)).generatedSpeed.setValue(64));
        double[] loadW = {0};
        h.startSequence()
                .thenWaitUntil(() -> {
                    gen(h);
                    wind(h);
                    h.assertTrue(((ConsumerBlockEntity) h.getBlockEntity(LOAD)).unit() != null, "consumer twin");
                })
                .thenExecute(() -> {
                    h.assertBlockPresent(PcBlocks.MULTIBLOCK_PART.get(), WT.above(7)); // башня собрана целиком, до оголовка
                    ((WindTurbineBlockEntity) h.getBlockEntity(WT)).setTestWind(9);
                    GeneratorUnit g = gen(h);
                    while (g.gearRpm() != 64) g.cycleGear();
                    g.setFieldOn(true);
                    ConsumerUnit c = ((ConsumerBlockEntity) h.getBlockEntity(LOAD)).unit();
                    c.setDemandKw(200);
                    c.setSwitchedOn(true);
                    wind(h).setEnabled(true);
                })
                .thenWaitUntil(() -> h.assertTrue(gen(h).speedPu() > 0.95 && gen(h).terminalVoltageV() > 360, "station runs"))
                .thenWaitUntil(() -> {
                    WindTurbineUnit w = wind(h);
                    h.assertTrue(w.turbine().state() == WindTurbine.State.GENERATING && w.contactorClosed(),
                            "wind turbine on the grid: " + w.turbine().state() + " " + Math.round(w.rotorRpm()) + " rpm, pitch "
                                    + Math.round(w.turbine().pitchDeg()));
                })
                .thenIdle(200) // 10 с на установившийся режим
                .thenExecute(() -> {
                    WindTurbineUnit w = wind(h);
                    loadW[0] = ((ConsumerBlockEntity) h.getBlockEntity(LOAD)).unit().powerW();
                    h.assertTrue(Math.abs(Math.toDegrees(w.turbine().yawErrorRad())) < 10, "rotor faces the wind");
                    // номинал D-30 — 100 кВт, выше него мощность ограничивает поворот лопастей; в плотном холодном воздухе
                    // (плотность — из окружения, меняется с погодой и временем суток) за 10 с регулятор шага ещё дотягивает
                    // её к номиналу: допуск +25 %
                    double rho = w.turbine().densityKgM3();
                    h.assertTrue(w.exportW() > 60e3 && w.exportW() < 125e3, "wind export at 9 m/s: " + Math.round(w.exportW() / 1e3)
                            + " kW at " + String.format(java.util.Locale.ROOT, "%.3f", rho) + " kg/m3");
                    h.assertTrue(w.slip() < 0, "negative slip: " + w.slip());
                    h.assertTrue(w.reactiveVar() > 0, "draws magnetising reactive power");
                    h.assertTrue(gen(h).electricalPowerW() < loadW[0] - 0.5 * w.exportW(),
                            "the station generator is relieved: gen " + Math.round(gen(h).electricalPowerW() / 1e3) + " kW, load "
                                    + Math.round(loadW[0] / 1e3) + " kW");
                    h.assertTrue(h.getBlockState(WT).getValue(dev.denfry.promptcritical.mod.block.PcProperties.RUNNING), "running lamp");
                })
                .thenSucceed();
    }

    /**
     * Рельеф для ветра по карте высот (GDD 15 §15.1.2): ровная площадка — ровная местность; насыпанный хребет
     * север—юг (гребень 3 блока шириной на 6 выше площадки, плечи на 3) уже порога {@link Orography#MIN_HALF_LENGTH_M}
     * и в мире рельефом не считается, а на лучах, укороченных до 5 блоков, с порогом 2 м — хребет высотой 6 м; средняя
     * земля с наветренной стороны при ветре вдоль хребта выше, чем при ветре поперёк. Лучи и круг укорочены, чтобы не
     * выходить за расчищенную площадку теста.
     */
    @GameTest(template = LARGE)
    public static void narrowRidgeSurveyAndUpwindGround(GameTestHelper h) {
        ServerLevel level = h.getLevel();
        BlockPos centre = h.absolutePos(new BlockPos(6, 0, 6));
        double ground = Terrain.groundY(level, centre.getX(), centre.getZ());
        h.assertTrue(!Double.isNaN(ground), "test pad is loaded");
        int g0 = (int) ground - h.absolutePos(BlockPos.ZERO).getY(); // отметка площадки в координатах теста

        Orography.Survey flat = Terrain.survey(level, new BlockPos(centre.getX(), (int) ground, centre.getZ()), 5, 2);
        h.assertTrue(flat.relief() == Orography.Relief.FLAT && flat.factor() == 1, "flat pad: " + flat);

        for (int x = 0; x < 12; x++) {
            int rise = Math.abs(x - 6) <= 1 ? 6 : Math.abs(x - 6) == 2 ? 3 : 0;
            for (int z = 0; z < 12; z++)
                for (int y = 0; y < rise; y++) h.setBlock(new BlockPos(x, g0 + y, z), Blocks.STONE);
        }
        BlockPos crest = h.absolutePos(new BlockPos(6, g0 + 6, 6));
        Orography.Survey world = Terrain.survey(level, crest, 5, Orography.MIN_HALF_LENGTH_M);
        h.assertTrue(world.equals(Orography.Survey.FLAT), "a bank 5 blocks wide is no relief for a 30 m hub: " + world);
        Orography.Survey ridge = Terrain.survey(level, crest, 5, 2);
        h.assertTrue(ridge.relief() == Orography.Relief.RIDGE, "ridge expected: " + ridge);
        h.assertTrue(Math.abs(ridge.hillHeightM() - 6) < 1e-9 && Math.abs(ridge.halfLengthM() - 2) < 1e-9,
                "ridge rises 6 m, half-height 2 m out: " + ridge);

        double along = Terrain.upwindMeanGroundY(level, crest, 0, 3) - ground; // ветер с севера — вдоль гребня
        double across = Terrain.upwindMeanGroundY(level, crest, Math.PI / 2, 3) - ground; // с востока — поперёк
        h.assertTrue(along > across + 1, String.format(java.util.Locale.ROOT,
                "upwind ground along the ridge %.2f m, across %.2f m", along, across));
        h.succeed();
    }

    private static WindTurbineBlockEntity turbineAt(GameTestHelper h, BlockPos controller) {
        WindTurbineBlockEntity be = (WindTurbineBlockEntity) h.getBlockEntity(controller);
        h.assertTrue(be != null && be.unit() != null, "wind turbine twin at " + controller);
        return be;
    }

    /**
     * Ветер у оси колеса в мире на рельефе (GDD 15 §15.1.2). Поперёк площадки 16×16 насыпан уступ: плато на 4 блока
     * до x = 7, к востоку терраса на 3, ступень на 2 у x = 12 и низ с x = 13. ВЭУ у бровки (7, 8) и ВЭУ на ровном плато
     * (2, 2) стоят на ветре мира. Обзор уменьшен под площадку: у бровки лучи 7 блоков и круг с наветренной стороны
     * радиусом 3, на плато 2 и 1, порог L_h 4 м, повторный обзор через 40 тиков. Проверяется: у бровки — уступ H 4 м,
     * L 5 м и множитель 1 + 0,8·4/5, на плато — ровная местность; высота оси = 30 м + основание − средняя земля с
     * наветренной стороны; двойник получает ускоренный средний ветер с порывом как есть, и у бровки ветер сильнее, чем
     * на плато; после засыпки низа рельеф держится до повторного обзора и затем становится ровным.
     */
    @GameTest(template = TALL, timeoutTicks = 300)
    public static void windTurbineSpeedsUpAtTheEscarpmentEdge(GameTestHelper h) {
        ServerLevel level = h.getLevel();
        BlockPos origin = h.absolutePos(BlockPos.ZERO);
        double ground = Terrain.groundY(level, origin.getX() + 8, origin.getZ() + 8);
        h.assertTrue(!Double.isNaN(ground), "test pad is loaded");
        int g0 = (int) ground - origin.getY();
        for (int x = 0; x < SCARP.length; x++)
            for (int z = 0; z < SCARP.length; z++)
                for (int y = 0; y < SCARP[x]; y++) h.setBlock(new BlockPos(x, g0 + y, z), Blocks.STONE);
        // контроллер на блок выше основания башни, основание стоит на земле
        BlockPos edge = new BlockPos(7, g0 + SCARP[7] + 1, 8), plateau = new BlockPos(2, g0 + SCARP[2] + 1, 2);
        h.setBlock(edge, north(PcBlocks.WIND_TURBINE.get().defaultBlockState()));
        h.setBlock(plateau, north(PcBlocks.WIND_TURBINE.get().defaultBlockState()));
        WindTurbineBlockEntity.TerrainScale edgeScale = new WindTurbineBlockEntity.TerrainScale(7, 3, 4, 40),
                plateauScale = new WindTurbineBlockEntity.TerrainScale(2, 1, 4, 40);

        h.startSequence()
                .thenWaitUntil(() -> {
                    turbineAt(h, edge);
                    turbineAt(h, plateau);
                })
                .thenExecute(() -> {
                    turbineAt(h, edge).setTestTerrainScale(edgeScale);
                    turbineAt(h, plateau).setTestTerrainScale(plateauScale);
                })
                .thenIdle(3)
                .thenExecute(() -> {
                    WindTurbineBlockEntity e = turbineAt(h, edge), p = turbineAt(h, plateau);
                    Orography.Survey s = e.terrain();
                    h.assertTrue(s.relief() == Orography.Relief.ESCARPMENT && Math.abs(s.hillHeightM() - 4) < 1e-9
                            && Math.abs(s.halfLengthM() - 5) < 1e-9, "escarpment 4 m high, half-height 5 m out: " + s);
                    h.assertTrue(Math.abs(s.factor() - (1 + 0.8 * 4 / 5)) < 1e-9, "Taylor & Lee speed-up: " + s.factor());
                    h.assertTrue(p.terrain().equals(Orography.Survey.FLAT), "flat plateau: " + p.terrain());

                    WindTurbineBlockEntity[] bes = {e, p};
                    int[] radius = {edgeScale.upwindRadius(), plateauScale.upwindRadius()};
                    double[] fed = new double[2];
                    for (int i = 0; i < 2; i++) {
                        WindTurbineBlockEntity be = bes[i];
                        BlockPos foot = be.getBlockPos().below();
                        h.assertTrue(!Double.isNaN(be.upwindDirRad()), "upwind ground measured");
                        double expectHub = WindTurbineUnit.SPEC.hubHeightM() + foot.getY()
                                - Terrain.upwindMeanGroundY(level, foot, be.upwindDirRad(), radius[i]);
                        h.assertTrue(Math.abs(be.hubAboveGroundM() - expectHub) < 1e-9, String.format(java.util.Locale.ROOT,
                                "hub %.3f m above the upwind ground, expected %.3f", be.hubAboveGroundM(), expectHub));
                        // ветер мира в этот же тик: двойник должен получить ускоренное среднее и порыв как есть
                        BlockPos hub = be.getBlockPos().above((int) Math.round(WindTurbineBlockEntity.HUB_ABOVE_CONTROLLER));
                        Environment.Sample w = EnvironmentService.sample(level, hub, be.hubAboveGroundM());
                        double expectWind = Math.max(0, w.meanWindMs() * be.terrain().factor() + (w.windMs() - w.meanWindMs()));
                        fed[i] = be.unit().windMs();
                        h.assertTrue(Math.abs(fed[i] - expectWind) < 1e-9, String.format(java.util.Locale.ROOT,
                                "wind at the hub %.4f m/s, expected the sped-up mean plus the gust %.4f", fed[i], expectWind));
                    }
                    h.assertTrue(Math.abs(p.hubAboveGroundM() - WindTurbineUnit.SPEC.hubHeightM()) < 1e-9,
                            "on the flat plateau the hub is at its 30 m: " + p.hubAboveGroundM());
                    h.assertTrue(fed[0] > fed[1], String.format(java.util.Locale.ROOT,
                            "more wind at the edge %.3f m/s than on the plateau %.3f m/s", fed[0], fed[1]));

                    for (int x = 8; x < SCARP.length; x++) // засыпать низ вровень с плато
                        for (int z = 0; z < SCARP.length; z++)
                            for (int y = SCARP[x]; y < SCARP[7]; y++) h.setBlock(new BlockPos(x, g0 + y, z), Blocks.STONE);
                })
                .thenIdle(10)
                .thenExecute(() -> h.assertTrue(turbineAt(h, edge).terrain().relief() == Orography.Relief.ESCARPMENT,
                        "the survey holds until the next one"))
                .thenWaitUntil(() -> h.assertTrue(turbineAt(h, edge).terrain().equals(Orography.Survey.FLAT),
                        "re-surveyed flat after the fill: " + turbineAt(h, edge).terrain()))
                .thenSucceed();
    }
}
