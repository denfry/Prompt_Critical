package dev.denfry.promptcritical.mod.registry;

import dev.denfry.promptcritical.mod.ops.HydrotestPumpBlockEntity;
import dev.denfry.promptcritical.mod.ops.MaintenancePanelBlockEntity;
import dev.denfry.promptcritical.mod.ops.RecordingGaugeBlockEntity;
import dev.denfry.promptcritical.mod.ops.WaterTreatmentBlockEntity;
import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.block.CanaryCageBlock;
import dev.denfry.promptcritical.mod.content.DecorBlock;
import dev.denfry.promptcritical.mod.content.DocumentLecternBlock;
import dev.denfry.promptcritical.mod.content.WallClockBlock;
import dev.denfry.promptcritical.mod.boiler.FireTubeBoilerBlock;
import dev.denfry.promptcritical.mod.boiler.GrateStokerBlockEntity;
import dev.denfry.promptcritical.mod.boiler.KineticPortBlock;
import dev.denfry.promptcritical.mod.boiler.PressureGaugeBlock;
import dev.denfry.promptcritical.mod.boiler.SteamEngineBlock;
import dev.denfry.promptcritical.mod.block.ChimneyBlock;
import dev.denfry.promptcritical.mod.block.HeadframeBlock;
import dev.denfry.promptcritical.mod.block.MineDispatchCabinetBlock;
import dev.denfry.promptcritical.mod.block.PcBlock;
import dev.denfry.promptcritical.mod.block.PcBlock.Spec;
import dev.denfry.promptcritical.mod.block.PcDeviceBlock;
import dev.denfry.promptcritical.mod.block.PcProperties;
import dev.denfry.promptcritical.mod.block.VentilationDoorBlock;
import dev.denfry.promptcritical.mod.foundry.CoalJigBlockEntity;
import dev.denfry.promptcritical.mod.foundry.CrucibleBlockEntity;
import dev.denfry.promptcritical.mod.foundry.CupolaBlockEntity;
import dev.denfry.promptcritical.mod.foundry.FoundryBlock;
import dev.denfry.promptcritical.mod.foundry.KineticMachineBlock;
import dev.denfry.promptcritical.mod.ironworks.BakingFurnaceBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.BlastBlowerBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.BlastFurnaceControllerBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.BlastFurnaceTopBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.ByproductPlantBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.CastHouseMachineBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.CokeOvenBlock;
import dev.denfry.promptcritical.mod.ironworks.DustCatcherBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.ElectrodeExtruderBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.FurnacePartBlock;
import dev.denfry.promptcritical.mod.ironworks.GasExhausterBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.GasMainBlock;
import dev.denfry.promptcritical.mod.ironworks.HotBlastStoveBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.IronRunnerBlock;
import dev.denfry.promptcritical.mod.ironworks.LadleBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.MagneticSeparatorBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.QuenchTowerBlockEntity;
import dev.denfry.promptcritical.mod.ironworks.SinterStrandBlock;
import dev.denfry.promptcritical.mod.ironworks.SlagGranulatorBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.AirSeparatorBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.AsuCompressorBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.BofVesselBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.CryoTankBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.HeatTreatFurnaceBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.HydrotestBenchBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.IngotMoldBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.LadleStationBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.MillStandBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.OxygenLanceBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.PiercingMillBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.PipeWelderBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.PortMachineBlock;
import dev.denfry.promptcritical.mod.steelworks.QuenchTankBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.ReheatingFurnaceBlockEntity;
import dev.denfry.promptcritical.mod.steelworks.RollerTableBlockEntity;
import dev.denfry.promptcritical.mod.mine.DegasificationPumpBlockEntity;
import dev.denfry.promptcritical.mod.mine.LongwallShearerBlock;
import dev.denfry.promptcritical.mod.mine.MainMineFanBlock;
import dev.denfry.promptcritical.mod.mine.MineCageBlock;
import dev.denfry.promptcritical.mod.mine.MineDrainagePumpBlockEntity;
import dev.denfry.promptcritical.mod.mine.MineHoistBlock;
import dev.denfry.promptcritical.mod.mine.PoweredRoofSupportBlock;
import dev.denfry.promptcritical.mod.foundry.KineticMachineBlock.ShaftSide;
import dev.denfry.promptcritical.mod.foundry.MachineToolBlockEntity;
import dev.denfry.promptcritical.mod.foundry.ProductionToolBlockEntity;
import dev.denfry.promptcritical.mod.grid.BreakerCellBlockEntity;
import dev.denfry.promptcritical.mod.grid.CableBlock;
import dev.denfry.promptcritical.mod.grid.ConnectorBlockEntity;
import dev.denfry.promptcritical.mod.grid.ConsumerBlockEntity;
import dev.denfry.promptcritical.mod.grid.DisconnectorBlockEntity;
import dev.denfry.promptcritical.mod.grid.DistributionBoxBlockEntity;
import dev.denfry.promptcritical.mod.grid.ElectricMotorBlockEntity;
import dev.denfry.promptcritical.mod.grid.GridMountedBlock;
import dev.denfry.promptcritical.mod.grid.LampBlock;
import dev.denfry.promptcritical.mod.grid.LampKind;
import dev.denfry.promptcritical.mod.grid.LightingBoardBlockEntity;
import dev.denfry.promptcritical.mod.grid.InstrumentBlockEntity;
import dev.denfry.promptcritical.mod.grid.PoleBlock;
import dev.denfry.promptcritical.mod.grid.RelayCabinetBlockEntity;
import dev.denfry.promptcritical.mod.grid.ShaftGeneratorBlockEntity;
import dev.denfry.promptcritical.mod.grid.TransformerBlockEntity;
import dev.denfry.promptcritical.mod.foundry.MoldingStationBlockEntity;
import dev.denfry.promptcritical.mod.foundry.SandMoldBlock;
import dev.denfry.promptcritical.mod.foundry.ShakeoutGrateBlockEntity;
import dev.denfry.promptcritical.mod.multiblock.Footprint;
import dev.denfry.promptcritical.mod.multiblock.Footprint.Segment;
import dev.denfry.promptcritical.mod.multiblock.MultiblockPartBlock;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.BiFunction;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.LiquidBlock;
import net.minecraft.world.level.block.SlabBlock;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.StairBlock;
import net.minecraft.world.level.block.WallBlock;
import net.minecraft.world.level.block.state.BlockBehaviour.Properties;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.NoteBlockInstrument;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.level.material.PushReaction;
import net.neoforged.neoforge.registries.DeferredBlock;
import net.neoforged.neoforge.registries.DeferredRegister;

/**
 * Блоки вех M2–M3 (эпохи I0–I1): реестры 07 §7.22 и 08 §8.20, состояния — по арт-реестрам. Поведение устройств добавляют
 * этапы 6–8; здесь — свойства, объём ({@link Footprint}) и доменный двойник.
 */
public final class PcBlocks {
    public static final DeferredRegister.Blocks BLOCKS = DeferredRegister.createBlocks(PromptCritical.MOD_ID);

    /** Все блоки мода с предметами, в порядке вкладки. */
    private static final List<DeferredBlock<? extends Block>> WITH_ITEMS = new ArrayList<>();
    /** Блок руды → id сырого предмета (выпадение). */
    private static final Map<DeferredBlock<? extends Block>, String> ORE_DROPS = new LinkedHashMap<>();
    private static final List<DeferredBlock<PcDeviceBlock>> DEVICES = new ArrayList<>();
    private static final List<DeferredBlock<PcBlock>> GEOLOGY = new ArrayList<>();
    /** Руды 02, выпадающие сами собой (с анализом). */
    private static final List<DeferredBlock<PcBlock>> SELF_ASSAYED = new ArrayList<>();
    /** Декор (11 §11.6): в топологию не входит. */
    private static final List<DeferredBlock<? extends Block>> DECOR = new ArrayList<>();
    /** Ванильные формы декора: плита, ступени, стенка → вид и базовый блок (текстура). */
    private static final Map<DeferredBlock<? extends Block>, Form> DECOR_FORMS = new LinkedHashMap<>();
    /** Светильники с питанием от щитка освещения (один тип BE на все). */
    public static final List<DeferredBlock<LampBlock>> LAMPS = new ArrayList<>();

    public record Form(String kind, String base) {
    }

    // --- свойства по материалам ---
    private static Properties ore() {
        return Properties.of().mapColor(MapColor.STONE).instrument(NoteBlockInstrument.BASEDRUM)
                .requiresCorrectToolForDrops().strength(3.0f, 3.0f);
    }

    private static Properties machine() {
        return Properties.of().mapColor(MapColor.METAL).requiresCorrectToolForDrops().strength(3.5f, 6.0f)
                .sound(SoundType.METAL).noOcclusion().pushReaction(PushReaction.BLOCK);
    }

    private static Properties containment() {
        return Properties.of().mapColor(MapColor.STONE).instrument(NoteBlockInstrument.BASEDRUM)
                .requiresCorrectToolForDrops().strength(50.0f, 1200.0f).pushReaction(PushReaction.BLOCK);
    }

    private static Properties brick() {
        return Properties.of().mapColor(MapColor.COLOR_RED).instrument(NoteBlockInstrument.BASEDRUM)
                .requiresCorrectToolForDrops().strength(2.0f, 6.0f).noOcclusion();
    }

    private static Properties wood() {
        return Properties.of().mapColor(MapColor.WOOD).instrument(NoteBlockInstrument.BASS).strength(2.0f, 3.0f)
                .sound(SoundType.WOOD).noOcclusion().ignitedByLava();
    }

    private static Properties tile(MapColor color) {
        return Properties.of().mapColor(color).instrument(NoteBlockInstrument.BASEDRUM).requiresCorrectToolForDrops()
                .strength(1.5f, 6.0f);
    }

    private static Properties sheet(MapColor color) {
        return Properties.of().mapColor(color).requiresCorrectToolForDrops().strength(3.0f, 6.0f).sound(SoundType.METAL)
                .noOcclusion();
    }

    /**
     * Стеновая обшивка из листа, которая закрывает клетку целиком: как {@link #sheet}, но заслоняет соседей, поэтому
     * стена или кровля из неё не пропускает свет внутрь цеха и прячет прижатые к ней грани.
     */
    private static Properties cladding(MapColor color) {
        return Properties.of().mapColor(color).requiresCorrectToolForDrops().strength(3.0f, 6.0f).sound(SoundType.METAL);
    }

    private static Properties glassBlock() {
        return Properties.of().mapColor(MapColor.NONE).instrument(NoteBlockInstrument.HAT).strength(1.5f, 6.0f)
                .sound(SoundType.GLASS).noOcclusion().isViewBlocking((st, l, p) -> false).isSuffocating((st, l, p) -> false);
    }

    /** Щитовой прибор, изолятор: снимается рукой, разрушается поршнем. */
    private static Properties instrument() {
        return Properties.of().mapColor(MapColor.METAL).strength(1.0f).sound(SoundType.COPPER).noOcclusion()
                .pushReaction(PushReaction.DESTROY);
    }

    private static Properties plate() {
        return Properties.of().mapColor(MapColor.METAL).strength(1.0f).sound(SoundType.METAL).noOcclusion().noCollission();
    }

    /** Клёпаный кожух печи: непрозрачный, поршнем не двигается. */
    private static Properties shell() {
        return Properties.of().mapColor(MapColor.COLOR_GRAY).requiresCorrectToolForDrops().strength(5.0f, 12.0f)
                .sound(SoundType.METAL).pushReaction(PushReaction.BLOCK);
    }

    /** Машина, которую возят контрапции Create (штанга выталкивателя, ковш). */
    private static Properties movable() {
        return Properties.of().mapColor(MapColor.METAL).requiresCorrectToolForDrops().strength(3.5f, 6.0f)
                .sound(SoundType.METAL).noOcclusion();
    }

    /** Графит ядерной чистоты: кладка котла, колется киркой. */
    private static Properties graphite() {
        return Properties.of().mapColor(MapColor.COLOR_BLACK).instrument(NoteBlockInstrument.BASEDRUM)
                .requiresCorrectToolForDrops().strength(2.0f, 6.0f).sound(SoundType.STONE).noOcclusion();
    }

    private static Properties lit(Properties p) {
        return p.lightLevel(s -> s.hasProperty(BlockStateProperties.LIT) && s.getValue(BlockStateProperties.LIT) ? 13 : 0);
    }

    // --- объёмы (модельные координаты, фасад на север) ---
    private static final Segment CUBE3 = Segment.box(-1, 1, -1, 1, -1, 1);
    static final Footprint FP_BOILER = Footprint.of(CUBE3, CUBE3.at(0, 0, 3));
    /** Машина 3×3×5 (арт 07 §7.23): цилиндр 3×3×3 и рама 3×2×2 с коленвалом на якоре рамы. */
    public static final Footprint FP_ENGINE = Footprint.of(CUBE3, Segment.box(-1, 1, -1, 0, 0, 1).at(0, 0, 2));
    private static final Footprint FP_CUBE3 = Footprint.of(CUBE3);
    private static final Footprint FP_TALL3 = Footprint.of(Segment.box(0, 0, -1, 1, 0, 0));
    private static final Footprint FP_TALL2 = Footprint.of(Segment.box(0, 0, 0, 1, 0, 0));
    private static final Footprint FP_WIDE2 = Footprint.of(Segment.box(0, 1, 0, 0, 0, 0));
    /** Башня 1×9×1 из трёх секций по три блока; контроллер — средний блок нижней. */
    private static final Segment TOWER3 = Segment.box(0, 0, -1, 1, 0, 0);
    private static final Footprint FP_WIND_TOWER = Footprint.of(TOWER3, TOWER3.at(0, 3, 0), TOWER3.at(0, 6, 0));
    /** Печь 3×2×3 (обжиговая, агломашина, колошник). */
    private static final Footprint FP_FURNACE3 = Footprint.of(Segment.box(-1, 1, 0, 1, -1, 1));

    // --- котельная I0 (07) ---
    public static final DeferredBlock<PcDeviceBlock> FIRE_TUBE_BOILER = device("fire_tube_boiler", lit(machine()),
            Spec.facing(BlockStateProperties.LIT, PcProperties.LOW_WATER, PcProperties.EXPLODED)
                    .segments(PcProperties.BOILER_SEGMENT, FP_BOILER), FireTubeBoilerBlock::create);
    /** Ланкаширский котёл в кирпичной кладке, реальный масштаб: 5 × 4 × 10 за лобовой стенкой (07 §7.9.4). */
    public static final Footprint FP_LANCASHIRE_BOILER = Footprint.tiled(-2, 2, 0, 3, 0, 9);
    public static final DeferredBlock<PcDeviceBlock> LANCASHIRE_BOILER = device("lancashire_boiler", lit(brick()),
            Spec.facing(BlockStateProperties.LIT, PcProperties.LOW_WATER, PcProperties.EXPLODED)
                    .segments(PcProperties.wholeSegments(FP_LANCASHIRE_BOILER.segments().size()), FP_LANCASHIRE_BOILER),
            FireTubeBoilerBlock::create);
    public static final DeferredBlock<PcDeviceBlock> GRATE_STOKER = device("grate_stoker", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.LEFT, GrateStokerBlockEntity::new));
    /** Механические забрасыватели ланкаширского котла: рама 3×3×2 перед лобовой стенкой (lancashire_stoker-dimensions.md). */
    public static final Footprint FP_LANCASHIRE_STOKER = Footprint.tiled(-1, 1, 0, 2, -1, 0);
    public static final DeferredBlock<PcDeviceBlock> LANCASHIRE_STOKER = device("lancashire_stoker", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_LANCASHIRE_STOKER.segments().size()), FP_LANCASHIRE_STOKER),
            dev.denfry.promptcritical.mod.boiler.LancashireStokerBlock::create);
    public static final DeferredBlock<ChimneyBlock> CHIMNEY = withItem(BLOCKS.registerBlock("chimney", ChimneyBlock::create, brick()));
    /** Кирпичная труба котельной реального масштаба: звенья 3 × 3 × 3 друг на друге (07 §7.9.2). */
    public static final DeferredBlock<dev.denfry.promptcritical.mod.block.ChimneyStackBlock> CHIMNEY_STACK = withItem(BLOCKS.registerBlock(
            "chimney_stack", dev.denfry.promptcritical.mod.block.ChimneyStackBlock::create, brick()));
    public static final DeferredBlock<PcDeviceBlock> STEAM_ENGINE_CYLINDER = device("steam_engine_cylinder", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.ENGINE_SEGMENT, FP_ENGINE), SteamEngineBlock::create);
    /**
     * Горизонтальная одноцилиндровая машина с маховиком (Tangye, станина-балка), реальный масштаб: 3 × 3 × 5 от крышки
     * цилиндра до маховика (07 §7.9.7, docs/research/mill_engine-dimensions.md).
     */
    public static final Footprint FP_MILL_ENGINE = Footprint.tiled(0, 2, 0, 2, 0, 4);
    public static final DeferredBlock<PcDeviceBlock> MILL_ENGINE = device("mill_engine", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_MILL_ENGINE.segments().size()), FP_MILL_ENGINE),
            SteamEngineBlock::create);
    /** Местный манометр A0 (11 §11.5.4) на любой грани котла или машины. */
    public static final DeferredBlock<PressureGaugeBlock> INSTRUMENT_PRESSURE = withItem(BLOCKS.registerBlock("instrument_pressure",
            PressureGaugeBlock::create, Properties.of().mapColor(MapColor.METAL).strength(1.0f).sound(SoundType.COPPER)
                    .noOcclusion().pushReaction(PushReaction.DESTROY)));

    /** Вибродатчик на грани машины Create: общий уровень виброскорости — аналоговым редстоуном (04a §4a.8.3). */
    public static final DeferredBlock<dev.denfry.promptcritical.mod.acoustics.VibrationTransmitterBlock> INSTRUMENT_VIBRATION = withItem(
            BLOCKS.registerBlock("instrument_vibration", dev.denfry.promptcritical.mod.acoustics.VibrationTransmitterBlock::create,
                    Properties.of().mapColor(MapColor.METAL).strength(1.0f).sound(SoundType.COPPER).noOcclusion()
                            .pushReaction(PushReaction.DESTROY)));

    /** Реле на DIN-рейке: корпус у стены (модель {@code relay}). */
    private static final double[] RELAY_BOX = {0.5, 1, 5.9, 15.5, 15, 16};

    // --- электросеть I1 (07 §7.3–7.6, этап 8 M3) ---
    private static final Footprint FP_DISCONNECTOR = Footprint.of(Segment.box(-1, 1, 0, 1, 0, 0));
    /** Пульт диспетчера энергосистемы (07 §7.6.6), CC-периферия {@code pc_grid}: стол и экраны 3 × 2 × 1, контроллер внизу в середине. */
    private static final Footprint FP_DISPATCH_CENTER = Footprint.of(Segment.box(-1, 1, 0, 1, 0, 0));
    public static final DeferredBlock<PcDeviceBlock> GRID_DISPATCH_CENTER = device("grid_dispatch_center", instrument(),
            Spec.facing(PcProperties.ALARM).footprint(FP_DISPATCH_CENTER), FoundryBlock.with(dev.denfry.promptcritical.mod.grid.GridDispatchCenterBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> SHAFT_GENERATOR = device("shaft_generator", machine(),
            Spec.facing(PcProperties.RUNNING), KineticMachineBlock.with(ShaftSide.BACK, ShaftGeneratorBlockEntity::new));
    /** Возбудитель 1 × 2 × 1: контроллер на оси генератора (1,5 м), литой постамент — клетка под ним. */
    public static final DeferredBlock<PcBlock> GENERATOR_EXCITER = block("generator_exciter", machine(),
            Spec.facing().footprint(Footprint.of(Segment.box(0, 0, -1, 0, 0, 0))));
    public static final DeferredBlock<PcDeviceBlock> INSTRUMENT_SYNCHROSCOPE = device("instrument_synchroscope", instrument(),
            Spec.facing(), GridMountedBlock.wall(InstrumentBlockEntity::synchroscope, 2, 2, 10.9, 14, 14, 16));
    public static final DeferredBlock<PcDeviceBlock> ELECTRIC_MOTOR = device("electric_motor", machine(),
            Spec.facing(PcProperties.RUNNING, PcProperties.MEDIUM_VOLTAGE),
            KineticMachineBlock.with(ShaftSide.FRONT, ElectricMotorBlockEntity::new));
    public static final DeferredBlock<CableBlock> BUSBAR = withItem(BLOCKS.registerBlock("busbar", CableBlock::create,
            sheet(MapColor.METAL)));
    public static final DeferredBlock<PcDeviceBlock> DISCONNECTOR = device("disconnector", machine(),
            Spec.facing(BlockStateProperties.OPEN, PcProperties.EARTHED).footprint(FP_DISCONNECTOR),
            FoundryBlock.with(DisconnectorBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> SWITCHGEAR_CELL = device("switchgear_cell", machine(),
            Spec.facing(BlockStateProperties.OPEN, PcProperties.ALARM).footprint(FP_TALL3), FoundryBlock.with(BreakerCellBlockEntity::mv));
    public static final DeferredBlock<PcDeviceBlock> LV_SWITCHBOARD = device("lv_switchboard", machine(),
            Spec.facing(BlockStateProperties.OPEN, PcProperties.ALARM).footprint(FP_TALL2), FoundryBlock.with(BreakerCellBlockEntity::lv));
    public static final DeferredBlock<PcDeviceBlock> RELAY_CABINET = device("relay_cabinet", machine(),
            Spec.facing(PcProperties.ALARM).footprint(FP_TALL2), FoundryBlock.with(RelayCabinetBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> DISTRIBUTION_TRANSFORMER = device("distribution_transformer", machine(),
            Spec.facing().footprint(Footprint.of(Segment.box(0, 1, 0, 1, 0, 0))), FoundryBlock.with(TransformerBlockEntity::new));
    public static final DeferredBlock<PoleBlock> WOODEN_POLE = withItem(BLOCKS.registerBlock("wooden_pole",
            p -> PoleBlock.create(p, 2.5), wood()));
    public static final DeferredBlock<PoleBlock> CONCRETE_POLE = withItem(BLOCKS.registerBlock("concrete_pole",
            p -> PoleBlock.create(p, 3), Properties.of().mapColor(MapColor.STONE).requiresCorrectToolForDrops().strength(2.0f, 6.0f)
                    .noOcclusion()));
    public static final DeferredBlock<CableBlock> POWER_CABLE = withItem(BLOCKS.registerBlock("power_cable", CableBlock::create,
            Properties.of().mapColor(MapColor.COLOR_BLACK).strength(0.6f).sound(SoundType.WOOL).noOcclusion()));
    public static final DeferredBlock<PcDeviceBlock> GRID_CONSUMER = device("grid_consumer", brick(),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_CUBE3), FoundryBlock.with(ConsumerBlockEntity::new));
    /** Граница сети и Forge Energy (07 §7.7.1): шкаф преобразователя 100 кВт, 1 и 10 МВт. */
    public static final DeferredBlock<PcDeviceBlock> GRID_FE_INTERFACE_SMALL = device("grid_fe_interface_small", machine(),
            Spec.facing(PcProperties.RUNNING), FoundryBlock.with(dev.denfry.promptcritical.mod.grid.FeInterfaceBlockEntity::small));
    public static final DeferredBlock<PcDeviceBlock> GRID_FE_INTERFACE = device("grid_fe_interface", machine(),
            Spec.facing(PcProperties.RUNNING), FoundryBlock.with(dev.denfry.promptcritical.mod.grid.FeInterfaceBlockEntity::standard));
    public static final DeferredBlock<PcDeviceBlock> GRID_FE_INTERFACE_LARGE = device("grid_fe_interface_large", machine(),
            Spec.facing(PcProperties.RUNNING), FoundryBlock.with(dev.denfry.promptcritical.mod.grid.FeInterfaceBlockEntity::large));
    /** Батарея статических конденсаторов 6 кВ: ступени по 150 квар. */
    public static final DeferredBlock<PcDeviceBlock> CAPACITOR_BANK = device("capacitor_bank", machine().noOcclusion(),
            Spec.facing(BlockStateProperties.LIT), FoundryBlock.with(dev.denfry.promptcritical.mod.grid.CapacitorBankBlockEntity::new));
    /** Дуговая печь ДСП-6: корпус 3×3×3, свод сверху; 6 кВ — кабелем к корпусу, ковш — перед носком. */
    public static final DeferredBlock<PcDeviceBlock> ELECTRIC_ARC_FURNACE = device("electric_arc_furnace", machine().noOcclusion(),
            Spec.facing(BlockStateProperties.LIT).segments(PcProperties.ARC_FURNACE_SEGMENT,
                    Footprint.of(CUBE3, Segment.box(-1, 1, -1, 0, -1, 1).at(0, 3, 0))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.steelworks.ArcFurnaceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> ENERGY_METER = device("energy_meter", instrument(), Spec.facing(),
            GridMountedBlock.wall(InstrumentBlockEntity::meter, 3, 0.5, 10.9, 13, 15, 16));
    public static final DeferredBlock<PcDeviceBlock> WIRE_CONNECTOR_LV = device("wire_connector_lv", instrument(), Spec.facing(),
            GridMountedBlock.wall(ConnectorBlockEntity::lv, 6, 4, 5.4, 10, 10, 16));
    public static final DeferredBlock<PcDeviceBlock> WIRE_CONNECTOR_MV = device("wire_connector_mv", instrument(), Spec.of(),
            GridMountedBlock.floor(ConnectorBlockEntity::mv, 5.5, 0, 5.5, 10.5, 12, 10.5));
    public static final DeferredBlock<PcDeviceBlock> LIGHTING_BOARD = device("lighting_board", machine(),
            Spec.facing(BlockStateProperties.LIT), GridMountedBlock.wall(LightingBoardBlockEntity::new, 3, 1, 12.5, 13, 15, 16));
    public static final DeferredBlock<PcDeviceBlock> LV_DISTRIBUTION_BOX = device("lv_distribution_box", machine(),
            Spec.facing(PcProperties.ALARM), GridMountedBlock.wall(DistributionBoxBlockEntity::new, 2, 0.5, 10.4, 14, 14, 16));
    /** Питание машин от сети 0,4 кВ: розетки 16 и 32 А, силовой щит и ИБП (MachinePower). */
    public static final DeferredBlock<PcDeviceBlock> POWER_SOCKET = device("power_socket", instrument(),
            Spec.facing(BlockStateProperties.LIT), GridMountedBlock.wall(dev.denfry.promptcritical.mod.grid.PowerBoardBlockEntity::socket, 4, 2, 14, 12, 13, 16));
    public static final DeferredBlock<PcDeviceBlock> POWER_SOCKET_3P = device("power_socket_3p", instrument(),
            Spec.facing(BlockStateProperties.LIT), GridMountedBlock.wall(dev.denfry.promptcritical.mod.grid.PowerBoardBlockEntity::socket3p, 3, 2, 12.2, 13, 14, 16));
    public static final DeferredBlock<PcDeviceBlock> POWER_BOARD = device("power_board", machine(),
            Spec.facing(BlockStateProperties.LIT), GridMountedBlock.wall(dev.denfry.promptcritical.mod.grid.PowerBoardBlockEntity::board, 1.5, 0.5, 10.8, 14.5, 15.5, 16));
    /** Солнечная энергетика и сетевая батарея (15 §15.5, §15.7.1): панели и стеллажи собирает инвертор рядом. */
    public static final DeferredBlock<DecorBlock> SOLAR_PANEL = decor("solar_panel", sheet(MapColor.COLOR_BLUE), Spec.of(), 0, 0, 0, 16, 8, 16);
    public static final DeferredBlock<DecorBlock> SOLAR_PANEL_TRACKER = decor("solar_panel_tracker", sheet(MapColor.COLOR_BLUE), Spec.of(), 0, 0, 0, 16, 8, 16);
    public static final DeferredBlock<PcDeviceBlock> SOLAR_TRACKER_DRIVE = device("solar_tracker_drive", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.grid.SolarTrackerDriveBlockEntity::new));
    public static final DeferredBlock<DecorBlock> GRID_BATTERY_RACK = decor("grid_battery_rack", sheet(MapColor.COLOR_GRAY),
            Spec.facing().footprint(FP_TALL2), 1, 0, 1, 15, 16, 15);   // стеллаж 1 × 2 × 1 по модели, верх — часть
    /**
     * Молниезащита (07 §7.15.1): стержень заземлителя 3 м ⌀ 16 мм — под основанием опоры (до трёх блоков вниз, в
     * квадрате 3 × 3), сопротивление по грунту вокруг; ОПН (вентильный разрядник I1) — вплотную к трансформатору.
     */
    public static final DeferredBlock<DecorBlock> GROUND_ELECTRODE = decor("ground_electrode", sheet(MapColor.COLOR_ORANGE), Spec.of(),
            6, 0, 6, 10, 16, 10);
    public static final DeferredBlock<DecorBlock> SURGE_ARRESTER = decor("surge_arrester", sheet(MapColor.TERRACOTTA_WHITE), Spec.of(),
            4.5, 0, 4.5, 11.5, 16, 11.5);
    public static final DeferredBlock<PcDeviceBlock> SOLAR_INVERTER = device("solar_inverter", machine(),
            Spec.facing(BlockStateProperties.LIT), FoundryBlock.with(dev.denfry.promptcritical.mod.grid.SolarInverterBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> BATTERY_INVERTER = device("battery_inverter", machine(),
            Spec.facing(BlockStateProperties.LIT), FoundryBlock.with(dev.denfry.promptcritical.mod.grid.BatteryInverterBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> UPS_CABINET = device("ups_cabinet", machine(),
            Spec.facing(BlockStateProperties.LIT, PcProperties.ALARM).footprint(FP_TALL2), FoundryBlock.with(dev.denfry.promptcritical.mod.grid.PowerBoardBlockEntity::ups));

    // --- руды и пласты (08 §8.1) ---
    public static final DeferredBlock<PcBlock> MAGNETITE_ORE = ore("magnetite_ore", "raw_magnetite");
    public static final DeferredBlock<PcBlock> HEMATITE_ORE = ore("hematite_ore", "raw_hematite");
    public static final DeferredBlock<PcBlock> PYROLUSITE_ORE = ore("pyrolusite_ore", "raw_pyrolusite");
    public static final DeferredBlock<PcBlock> COAL_SEAM = oreBlock("coal_seam", "raw_coal",
            Spec.of(PcProperties.HOST, PcProperties.RANK));
    public static final DeferredBlock<PcBlock> FIRECLAY = block("fireclay",
            Properties.of().mapColor(MapColor.CLAY).instrument(NoteBlockInstrument.FLUTE).strength(0.6f).sound(SoundType.GRAVEL), Spec.of());
    public static final DeferredBlock<PcBlock> PENTLANDITE_ORE = ore("pentlandite_ore", "raw_pentlandite");
    public static final DeferredBlock<PcBlock> CHALCOPYRITE_ORE = ore("chalcopyrite_ore", "raw_chalcopyrite");
    public static final DeferredBlock<PcBlock> SPERRYLITE_ORE = ore("sperrylite_ore", "raw_sperrylite");
    public static final DeferredBlock<PcBlock> MOLYBDENITE_ORE = ore("molybdenite_ore", "raw_molybdenite");
    public static final DeferredBlock<PcBlock> SPHALERITE_ORE = ore("sphalerite_ore", "raw_sphalerite");
    public static final DeferredBlock<PcBlock> CHROMITE_ORE = ore("chromite_ore", "raw_chromite");
    public static final DeferredBlock<PcBlock> VEIN_QUARTZ = block("vein_quartz",
            Properties.of().mapColor(MapColor.QUARTZ).requiresCorrectToolForDrops().strength(1.5f, 6.0f), Spec.of());
    public static final DeferredBlock<PcBlock> CASSITERITE_ORE = ore("cassiterite_ore", "raw_cassiterite");
    public static final DeferredBlock<PcBlock> BAUXITE_ORE = oreBlock("bauxite_ore", "raw_bauxite", Spec.of());
    // руды 02 в жилах 08 (отдельные ID глубинного сланца, как в 02 §2.1.2): выпадает сам блок с ore_assay
    public static final DeferredBlock<PcBlock> PYRITE_ORE = ore02("pyrite_ore");
    public static final DeferredBlock<PcBlock> DEEPSLATE_PYRITE_ORE = ore02("deepslate_pyrite_ore");
    public static final DeferredBlock<PcBlock> GALENA_ORE = ore02("galena_ore");
    public static final DeferredBlock<PcBlock> DEEPSLATE_GALENA_ORE = ore02("deepslate_galena_ore");
    public static final DeferredBlock<PcBlock> FLUORITE_ORE = ore02("fluorite_ore");
    // урановая смолка в гидротермальных жилах (уранинит, I1): выпадает сырой уранинит
    public static final DeferredBlock<PcBlock> URANINITE_ORE = oreBlock("uraninite_ore", "raw_uraninite", Spec.of());
    public static final DeferredBlock<PcBlock> DEEPSLATE_URANINITE_ORE = oreBlock("deepslate_uraninite_ore", "raw_uraninite",
            Spec.of());

    // --- графитовый котёл T0 (I1, 01 §1.14.4) ---
    public static final DeferredBlock<PcBlock> MODERATOR_BLOCK_GRAPHITE = block("moderator_block_graphite", graphite(), Spec.of());
    public static final DeferredBlock<PcDeviceBlock> FUEL_CHANNEL = device("fuel_channel", graphite(), Spec.of(),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.reactor.FuelChannelBlockEntity::new));
    public static final DeferredBlock<PcBlock> CONTROL_ROD_CHANNEL = block("control_rod_channel", graphite(), Spec.of());
    public static final DeferredBlock<PcBlock> STARTUP_SOURCE = block("startup_source", instrument(), Spec.of());
    // --- изотопы (12): канал облучения в кладке T0 или у корпуса T1, термоэлектрический РИТЭГ ---
    public static final DeferredBlock<PcDeviceBlock> IRRADIATION_CHANNEL = device("irradiation_channel", graphite(), Spec.of(PcProperties.FILLED),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.isotopes.IrradiationChannelBlockEntity::new));
    // --- кремний и микросхемы (11 §11.5): печь, хлорсиланы, Сименс, Чохральский, резка, чистая комната ---
    public static final DeferredBlock<PcDeviceBlock> SUBMERGED_ARC_FURNACE = device("submerged_arc_furnace", lit(brick()),
            Spec.facing(BlockStateProperties.LIT),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.electronics.SubmergedArcFurnaceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> TRICHLOROSILANE_REACTOR = device("trichlorosilane_reactor", machine(), Spec.facing(),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.electronics.TrichlorosilaneReactorBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> SIEMENS_REACTOR = device("siemens_reactor", machine(), Spec.facing(PcProperties.RUNNING),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.electronics.SiemensReactorBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> CZOCHRALSKI_PULLER = device("czochralski_puller", machine(),
            Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.electronics.CzochralskiPullerBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> WAFER_SAW = device("wafer_saw", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.electronics.WaferSawBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> CLEANROOM_AIRLOCK = device("cleanroom_airlock", machine(),
            Spec.facing(BlockStateProperties.OPEN, PcProperties.RUNNING),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.electronics.CleanroomAirlockBlockEntity::new));
    public static final DeferredBlock<PcBlock> CLEANROOM_PANEL = block("cleanroom_panel", machine(), Spec.of());
    public static final DeferredBlock<PcBlock> CLEANROOM_WINDOW = block("cleanroom_window", glassBlock(), Spec.of());
    public static final DeferredBlock<PcBlock> HEPA_FILTER = block("hepa_filter", machine(), Spec.of());
    /** Вытяжка реакторного зала со спецфильтрами (03a §3a.9.1, §3a.9.3): йодный угольный фильтр и вентиляционная труба. */
    public static final DeferredBlock<PcBlock> CHARCOAL_FILTER = block("charcoal_filter", machine(), Spec.of());
    /** Звено 3 × 3 × 3 трубы реального масштаба; звенья — друг на друге, узел вытяжки — нижнее ({@code VentStackBlock}). */
    public static final DeferredBlock<PcDeviceBlock> VENT_STACK = device("vent_stack", machine().noOcclusion(),
            Spec.facing(PcProperties.RUNNING, PcProperties.CHIMNEY_PART).footprint(dev.denfry.promptcritical.mod.block.ChimneyStackBlock.FP_SEGMENT),
            dev.denfry.promptcritical.mod.safety.VentStackBlock::create);
    // --- очистка дымовых газов и САКВ (14 §14.2) ---
    public static final DeferredBlock<PcDeviceBlock> ELECTROSTATIC_PRECIPITATOR = device("electrostatic_precipitator", machine(),
            Spec.facing(BlockStateProperties.POWERED),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.environment.ElectrostaticPrecipitatorBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> FGD_ABSORBER = device("fgd_absorber", machine(), Spec.of(),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.environment.FgdAbsorberBlockEntity::new));
    public static final DeferredBlock<PcBlock> CEMS_ANALYZER = block("cems_analyzer", instrument(), Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> RTG_THERMOELECTRIC = device("rtg_thermoelectric", machine(),
            Spec.of(net.minecraft.world.level.block.state.properties.BlockStateProperties.LIT),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.isotopes.RtgBlockEntity::new));
    // --- исследовательский реактор TRIGA (12 §12.6.1): мост с приводом импульсного стержня над бассейном ---
    public static final DeferredBlock<PcDeviceBlock> TRANSIENT_ROD_DRIVE = device("transient_rod_drive", machine(),
            Spec.facing(BlockStateProperties.ENABLED, BlockStateProperties.TRIGGERED).footprint(FP_TALL2),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.isotopes.TrigaBlockEntity::new));
    // --- биржа (14 §14.6): терминал продажи товара NPC-рынку ---
    public static final DeferredBlock<PcDeviceBlock> MARKET_TERMINAL = device("market_terminal", instrument(), Spec.facing(),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.market.MarketTerminalBlockEntity::new));
    public static final DeferredBlock<PcBlock> CONTROL_ROD_DRIVE = block("control_rod_drive", machine(), Spec.facing());
    public static final DeferredBlock<PcBlock> ZIP_ROD_WINCH = block("zip_rod_winch", machine(), Spec.facing());
    public static final DeferredBlock<PcBlock> NEUTRON_DETECTOR = block("neutron_detector", instrument(), Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> REACTOR_CONTROLLER = device("reactor_controller", machine(), Spec.facing(),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.reactor.PileControllerBlockEntity::new));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.reactor.ScramButtonBlock> SCRAM_BUTTON = withItem(BLOCKS.registerBlock(
            "scram_button", p -> dev.denfry.promptcritical.mod.reactor.ScramButtonBlock.create(p, Spec.facing(BlockStateProperties.POWERED)),
            instrument()));
    public static final DeferredBlock<PcDeviceBlock> ACHESON_FURNACE = device("acheson_furnace", lit(brick()),
            Spec.facing(BlockStateProperties.LIT),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.reactor.AchesonFurnaceBlockEntity::new));
    /**
     * Печь графитации Ачесона реального масштаба (art/blockbench/fuel_fabrication/acheson_furnace_real.author.js): открытая
     * кирпичная ванна с торцевыми электродами, 12 × 2 × 3, контроллер у северного края середины. Тот же BE и нагрузка
     * сети 6 кВ, что у {@link #ACHESON_FURNACE}; шихту грузят и выгружают сверху.
     */
    public static final Footprint FP_ACHESON_FURNACE_REAL = Footprint.tiled(-6, 5, 0, 1, 0, 2);
    public static final DeferredBlock<PcDeviceBlock> ACHESON_FURNACE_REAL = device("acheson_furnace_real", lit(brick()),
            Spec.facing(BlockStateProperties.LIT).segments(PcProperties.wholeSegments(FP_ACHESON_FURNACE_REAL.segments().size()),
                    FP_ACHESON_FURNACE_REAL),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.reactor.AchesonFurnaceBlockEntity::new));

    // --- шахта (08 §8.2) ---
    public static final DeferredBlock<dev.denfry.promptcritical.mod.mine.MineSupportBlock> MINE_SUPPORT = withItem(BLOCKS.registerBlock("mine_support",
            p -> dev.denfry.promptcritical.mod.mine.MineSupportBlock.create(p,
                    Spec.facing(PcProperties.SUPPORT_KIND, PcProperties.DAMAGED).footprint(FP_TALL3)), wood()));
    public static final DeferredBlock<PcDeviceBlock> POWERED_ROOF_SUPPORT = device("powered_roof_support", machine(),
            Spec.facing(BlockStateProperties.EXTENDED).footprint(Footprint.of(Segment.box(0, 0, -1, 1, 0, 1))),
            PoweredRoofSupportBlock::create);
    /**
     * Двухстоечная щитовая секция крепи реального масштаба для пласта 2 м (08 §8.2.2–8.2.3,
     * art/blockbench/mining/powered_roof_support_real.author.js): шаг 2 м, перекрытие 1,85 × 4 м, 2 × 2 × 4, контроллер
     * на почве у забоя, фасад (север) — к конвейеру. Тот же блок и BE, что {@link #POWERED_ROOF_SUPPORT}.
     */
    public static final Footprint FP_POWERED_ROOF_SUPPORT_REAL = Footprint.tiled(0, 1, 0, 1, 0, 3);
    public static final DeferredBlock<PcDeviceBlock> POWERED_ROOF_SUPPORT_REAL = device("powered_roof_support_real", machine(),
            Spec.facing(BlockStateProperties.EXTENDED).segments(PcProperties.wholeSegments(FP_POWERED_ROOF_SUPPORT_REAL.segments().size()),
                    FP_POWERED_ROOF_SUPPORT_REAL), PoweredRoofSupportBlock::create);
    public static final DeferredBlock<PcDeviceBlock> LONGWALL_SHEARER = device("longwall_shearer", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 0, 0, 0))), LongwallShearerBlock::create);
    /**
     * Двухшнековый очистной комбайн реального масштаба на забойном конвейере (08 §8.2.3,
     * docs/research/longwall_shearer-dimensions.md): 12 × 2 × 2, контроллер посередине в ряду шнеков у забоя, шнеки
     * ⌀1,6 м на поворотных рукоятях у концов. Тот же блок и BE, что {@link #LONGWALL_SHEARER}: везёт контрапция Create
     * на gantry, режет {@link dev.denfry.promptcritical.mod.mine.ShearerMovementBehaviour}.
     */
    public static final Footprint FP_LONGWALL_SHEARER_REAL = Footprint.tiled(-6, 5, 0, 1, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> LONGWALL_SHEARER_REAL = device("longwall_shearer_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_LONGWALL_SHEARER_REAL.segments().size()),
                    FP_LONGWALL_SHEARER_REAL), LongwallShearerBlock::create);
    public static final DeferredBlock<PcDeviceBlock> MAIN_MINE_FAN = device("main_mine_fan", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_CUBE3), MainMineFanBlock::create);
    /**
     * Центробежный вентилятор Guibal реального масштаба (08 §8.2.7, docs/research/guibal_fan-dimensions.md): ротор
     * ⌀9,1 м в кирпичном кожухе, наполовину в приямке, эвазе с шибером, паровая машина на кривошипе оси. Контроллер на
     * земле под серединой оси, фасад (север) — глаз, к нему подводят канал от ствола.
     */
    public static final Footprint FP_GUIBAL_FAN = Footprint.tiled(-5, 7, -3, 16, -2, 3);
    public static final DeferredBlock<PcDeviceBlock> GUIBAL_FAN = device("guibal_fan", brick(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_GUIBAL_FAN.segments().size()), FP_GUIBAL_FAN),
            MainMineFanBlock::create);
    public static final DeferredBlock<VentilationDoorBlock> VENTILATION_DOOR = withItem(BLOCKS.registerBlock("ventilation_door",
            p -> VentilationDoorBlock.create(p, Spec.facing(PcProperties.DOOR_KIND, BlockStateProperties.OPEN, PcProperties.WINDOW).footprint(FP_TALL2)), wood()));
    public static final DeferredBlock<PcBlock> EXPLOSION_BARRIER = block("explosion_barrier", wood(), Spec.of(PcProperties.BARRIER_KIND));
    public static final DeferredBlock<PcDeviceBlock> DEGASIFICATION_BOREHOLE = device("degasification_borehole", machine(), Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> DEGASIFICATION_PUMP = device("degasification_pump", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.BACK, DegasificationPumpBlockEntity::new));
    /**
     * Водокольцевой вакуум-насос дегазации реального масштаба (тип ВВН-25) с сепаратором газ-вода, 2 × 2 × 3
     * (art/blockbench/mining/degasification_pump_real.author.js). Тот же BE, что {@link #DEGASIFICATION_PUMP}; вал Create —
     * в южную грань клетки (1, 0, 2), всас метана — северная грань клетки (1, 1, 0).
     */
    public static final Footprint FP_DEGASIFICATION_PUMP_REAL = Footprint.tiled(0, 1, 0, 1, 0, 2);
    public static final DeferredBlock<PcDeviceBlock> DEGASIFICATION_PUMP_REAL = device("degasification_pump_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_DEGASIFICATION_PUMP_REAL.segments().size()),
                    FP_DEGASIFICATION_PUMP_REAL),
            dev.denfry.promptcritical.mod.foundry.PortedKineticMachineBlock.with(new BlockPos(1, 0, 2),
                    net.minecraft.core.Direction.Axis.Z, DegasificationPumpBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> MINE_DISPATCH_CABINET = device("mine_dispatch_cabinet", machine(),
            Spec.facing(PcProperties.ALARM).footprint(FP_TALL2), MineDispatchCabinetBlock::create);
    public static final DeferredBlock<PcDeviceBlock> MINE_HOIST = device("mine_hoist", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, -1, 0, -1, 1))), MineHoistBlock::create);
    /**
     * Паровая подъёмная машина реального масштаба: пара горизонтальных машин прямого действия на барабан ⌀4,6 м
     * (Parkfield Colliery), 7 × 5 × 9 от каната на север до цилиндров на юг (08 §8.2.8,
     * docs/research/winding_engine-dimensions.md). Тот же подъём, что {@link #MINE_HOIST}; вал Create — с запада.
     */
    public static final Footprint FP_WINDING_ENGINE = Footprint.tiled(-3, 3, 0, 4, -3, 5);
    public static final DeferredBlock<PcDeviceBlock> WINDING_ENGINE = device("winding_engine", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_WINDING_ENGINE.segments().size()), FP_WINDING_ENGINE),
            MineHoistBlock::create);
    /** Стальной копёр реального масштаба: 16 м до оси шкива, стойки и подкосы вокруг ствола 3×3 (08 §8.2.8). */
    public static final Footprint FP_HEADFRAME_STEEL = Footprint.tiledAroundShaft(-3, 2, -4, 12, -2, 9);
    public static final DeferredBlock<PcDeviceBlock> HEADFRAME_STEEL = device("headframe_steel", machine(),
            Spec.facing().segments(PcProperties.wholeSegments(FP_HEADFRAME_STEEL.segments().size()), FP_HEADFRAME_STEEL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.mine.HeadframeSteelBlockEntity::new));
    public static final DeferredBlock<HeadframeBlock> HEADFRAME = withItem(BLOCKS.registerBlock("headframe", HeadframeBlock::create, machine()));
    /** Встроенный путь в полу клети: клетка конструкции клети, своего предмета нет. */
    public static final DeferredBlock<dev.denfry.promptcritical.mod.mine.CageTrackBlock> CAGE_TRACK = BLOCKS.registerBlock("cage_track",
            dev.denfry.promptcritical.mod.mine.CageTrackBlock::new, Properties.of().mapColor(MapColor.METAL).strength(3.5f, 6.0f)
                    .noOcclusion().noLootTable().pushReaction(PushReaction.BLOCK).sound(SoundType.METAL));
    public static final DeferredBlock<MineCageBlock> MINE_CAGE = withItem(BLOCKS.registerBlock("mine_cage",
            p -> MineCageBlock.create(p, Spec.facing(BlockStateProperties.OPEN).footprint(Footprint.of(Segment.box(0, 1, -1, 1, 0, 1)))),
            machine()));
    /** Стволовой сигнальный аппарат посадки: вызов клети и сигнал «клеть здесь» редстоуном (08 §8.2.8). */
    public static final DeferredBlock<dev.denfry.promptcritical.mod.mine.ShaftSignalBlock> SHAFT_SIGNAL = withItem(BLOCKS.registerBlock(
            "shaft_signal", p -> dev.denfry.promptcritical.mod.mine.ShaftSignalBlock.create(p, Spec.facing(BlockStateProperties.POWERED)),
            instrument()));
    /** Зарядный стеллаж ламповой на 12 головных светильников: кабель 0,4 кВ — к любой грани, кроме фасада. */
    public static final DeferredBlock<PcDeviceBlock> LAMP_RACK = device("lamp_rack", machine().noOcclusion(),
            Spec.facing(BlockStateProperties.LIT), FoundryBlock.with(dev.denfry.promptcritical.mod.mine.LampRackBlockEntity::new));
    /** Свет фары у головы игрока — без предмета, ставит и снимает только {@code CapLampService}. */
    public static final DeferredBlock<dev.denfry.promptcritical.mod.mine.CapLampLightBlock> CAP_LAMP_LIGHT = BLOCKS.registerBlock(
            "cap_lamp_light", dev.denfry.promptcritical.mod.mine.CapLampLightBlock::new, Properties.of().replaceable().noCollission()
                    .noLootTable().air().instabreak().noOcclusion().pushReaction(PushReaction.DESTROY)
                    .lightLevel(s -> s.getValue(dev.denfry.promptcritical.mod.mine.CapLampLightBlock.LEVEL)));
    public static final DeferredBlock<PcDeviceBlock> MINE_DRAINAGE_PUMP = device("mine_drainage_pump", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_WIDE2),
            KineticMachineBlock.with(ShaftSide.LEFT, MineDrainagePumpBlockEntity::new));
    /**
     * Трёхплунжерный насос водоотлива с зубчатой передачей реального масштаба: 3 × 2 × 2, вал Create — в клетку-порт на
     * восточной грани (08 §8.2.9, docs/research/mine_drainage_pump-dimensions.md).
     */
    public static final Footprint FP_DRAINAGE_PUMP_GEARED = Footprint.tiled(0, 2, 0, 1, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> MINE_DRAINAGE_PUMP_GEARED = device("mine_drainage_pump_geared", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_DRAINAGE_PUMP_GEARED.segments().size()),
                    FP_DRAINAGE_PUMP_GEARED),
            dev.denfry.promptcritical.mod.mine.GearedDrainagePumpBlock.create());

    // --- нефть и газ I2: геология, сейсморазведка, буровая ---
    public static final DeferredBlock<PcBlock> RESERVOIR_SANDSTONE = geology("reservoir_sandstone", MapColor.TERRACOTTA_ORANGE);
    public static final DeferredBlock<PcBlock> RESERVOIR_SANDSTONE_GAS = geology("reservoir_sandstone_gas", MapColor.TERRACOTTA_YELLOW);
    public static final DeferredBlock<PcBlock> RESERVOIR_SANDSTONE_WATER = geology("reservoir_sandstone_water", MapColor.TERRACOTTA_LIGHT_GRAY);
    public static final DeferredBlock<PcBlock> CAP_ROCK_SHALE = geology("cap_rock_shale", MapColor.TERRACOTTA_GRAY);
    public static final DeferredBlock<PcBlock> BARITE_ORE = geology("barite_ore", MapColor.QUARTZ);
    public static final DeferredBlock<PcBlock> OIL_SEEP = geologyOf(block("oil_seep",
            Properties.of().mapColor(MapColor.COLOR_BLACK).strength(0.6f).sound(SoundType.MUD).noOcclusion().speedFactor(0.4f), Spec.of()));
    // находки мира 11 §11.4: асфальтовое озеро, горящий газовый кратер, природный реактор, станция пробирного анализа
    public static final DeferredBlock<dev.denfry.promptcritical.mod.worldgen.WorldBlocks.NaturalBitumenBlock> NATURAL_BITUMEN = withItem(
            BLOCKS.registerBlock("natural_bitumen", dev.denfry.promptcritical.mod.worldgen.WorldBlocks.NaturalBitumenBlock::new,
                    Properties.of().mapColor(MapColor.COLOR_BLACK).strength(0.8f).sound(SoundType.HONEY_BLOCK).speedFactor(0.3f)
                            .jumpFactor(0.5f)));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.worldgen.WorldBlocks.GasSeepVentBlock> GAS_SEEP_VENT = withItem(
            BLOCKS.registerBlock("gas_seep_vent", dev.denfry.promptcritical.mod.worldgen.WorldBlocks.GasSeepVentBlock::new,
                    Properties.of().mapColor(MapColor.TERRACOTTA_BROWN).strength(1.5f).requiresCorrectToolForDrops()
                            .lightLevel(s -> s.getValue(BlockStateProperties.LIT) ? 15 : 0)));
    /**
     * Уранинит природного реактора (11 §11.4.2, {@code natural_reactor_oklo}): с виду — обычная руда в глубинном сланце,
     * но выпадает сырьё с обеднённым U-235 (6000 ppm вместо 7200) — это видно только на станции пробирного анализа.
     */
    public static final DeferredBlock<PcBlock> OKLO_URANINITE_ORE = block("oklo_uraninite_ore", ore(), Spec.of());
    public static final DeferredBlock<PcBlock> ASSAY_STATION = block("assay_station", instrument(), Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> SEISMIC_RECORDER = device("seismic_recorder", instrument(),
            Spec.facing(BlockStateProperties.LIT), FoundryBlock.with(dev.denfry.promptcritical.mod.drilling.SeismicRecorderBlockEntity::new));
    public static final DeferredBlock<PcBlock> GEOPHONE = block("geophone", instrument().noCollission(), Spec.of());
    // каротаж и керн 09 §9.2.5–9.2.6
    public static final DeferredBlock<PcDeviceBlock> LOGGING_UNIT = device("logging_unit", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 1, 0, 1))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.drilling.LoggingUnitBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> CORE_ANALYSIS_STATION = device("core_analysis_station", instrument(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_WIDE2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.drilling.CoreAnalysisStationBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> DRILLERS_CONSOLE = device("drillers_console", machine(),
            Spec.facing(BlockStateProperties.LIT, PcProperties.ALARM).footprint(FP_TALL2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.drilling.DrillersConsoleBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> ROTARY_TABLE = device("rotary_table", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.LEFT, dev.denfry.promptcritical.mod.drilling.RotaryTableBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> MUD_PUMP = device("mud_pump", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 1, 0, 1))),
            dev.denfry.promptcritical.mod.drilling.MudPumpBlock::create);
    public static final DeferredBlock<PcBlock> DRAWWORKS = block("drawworks", machine(),
            Spec.facing().footprint(Footprint.of(Segment.box(-1, 1, 0, 1, 0, 1))));
    public static final DeferredBlock<PcBlock> DERRICK_SEGMENT = block("derrick_segment", machine(), Spec.facing().footprint(FP_CUBE3));
    /**
     * Буровая I2 реального масштаба (09 §9.5, art/blockbench/drilling/*_real.author.js): те же BE и симуляция, что у
     * старых блоков, пульт бурильщика узнаёт и те, и другие. Ротор Р-560 3 × 1 × 2 на оси скважины, вал Create — в
     * южную грань клетки (0, 0, 1); лебёдка У2-5-5 6 × 3 × 3; насос У8-6М 6 × 3 × 3, вал — в северную грань клетки
     * (−2, 0, −1); секция вышки 3 × 3 × 3 над ротором, нижняя и верхняя рисуются по соседям.
     */
    public static final Footprint FP_ROTARY_TABLE_REAL = Footprint.tiled(-1, 1, 0, 0, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> ROTARY_TABLE_REAL = device("rotary_table_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_ROTARY_TABLE_REAL),
            dev.denfry.promptcritical.mod.foundry.PortedKineticMachineBlock.with(new BlockPos(0, 0, 1), net.minecraft.core.Direction.Axis.Z,
                    dev.denfry.promptcritical.mod.drilling.RotaryTableBlockEntity::new));
    public static final Footprint FP_DRAWWORKS_REAL = Footprint.tiled(-2, 3, 0, 2, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> DRAWWORKS_REAL = device("drawworks_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_DRAWWORKS_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.drilling.DrawworksRealBlockEntity::new));
    public static final Footprint FP_MUD_PUMP_REAL = Footprint.tiled(-2, 3, 0, 2, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> MUD_PUMP_REAL = device("mud_pump_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_MUD_PUMP_REAL), dev.denfry.promptcritical.mod.drilling.MudPumpBlock::createReal);
    public static final DeferredBlock<PcDeviceBlock> DERRICK_SEGMENT_REAL = device("derrick_segment_real", machine(),
            real(Spec.facing(), FP_CUBE3), FoundryBlock.with(dev.denfry.promptcritical.mod.drilling.DerrickRealBlockEntity::new));
    public static final DeferredBlock<PcBlock> BOP_ANNULAR = block("bop_annular", machine(), Spec.facing(PcProperties.SHUT));
    // стек ПВО 09 §9.5.7: плашечный превентор (вид плашек — пустой рукой на открытом) и аккумуляторная установка
    public static final DeferredBlock<PcDeviceBlock> BOP_RAM = device("bop_ram", machine(), Spec.facing(PcProperties.RAM_KIND, PcProperties.SHUT),
            FoundryBlock.with(dev.denfry.promptcritical.mod.drilling.BopRamBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> BOP_ACCUMULATOR = device("bop_accumulator", machine(),
            Spec.facing(PcProperties.CHARGED).footprint(FP_WIDE2), dev.denfry.promptcritical.mod.drilling.BopAccumulatorBlock::create);
    public static final DeferredBlock<PcBlock> CHOKE_MANIFOLD = block("choke_manifold", machine(), Spec.facing().footprint(FP_WIDE2));
    public static final DeferredBlock<PcBlock> MUD_TANK = block("mud_tank", machine(), Spec.facing(PcProperties.MUD_LEVEL));
    public static final DeferredBlock<PcDeviceBlock> MUD_MIXING_HOPPER = device("mud_mixing_hopper", machine(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.drilling.MudHopperBlockEntity::new));

    // --- нефть и газ I2: добыча, подготовка, атмосферная перегонка ---
    public static final DeferredBlock<PcDeviceBlock> WELLHEAD = device("wellhead", machine(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.production.WellheadBlockEntity::new));
    public static final DeferredBlock<PcBlock> CHRISTMAS_TREE = block("christmas_tree", machine(),
            Spec.facing(BlockStateProperties.OPEN).footprint(FP_TALL2));
    public static final DeferredBlock<PcDeviceBlock> PUMPJACK = device("pumpjack", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 0, -1, 1))),
            dev.denfry.promptcritical.mod.production.PumpjackBlock::create);
    /**
     * Качалка СК-8 реального масштаба 9 × 7 × 3 (art/blockbench/oil_production/pumpjack_real.author.js), тот же BE и
     * сим, что у {@link #PUMPJACK}: объём без колонны x 4, y 0…2 под головкой балансира — туда ставят устье.
     */
    public static final Footprint FP_PUMPJACK_REAL = pumpjackRealFootprint();
    public static final DeferredBlock<PcDeviceBlock> PUMPJACK_REAL = device("pumpjack_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_PUMPJACK_REAL), dev.denfry.promptcritical.mod.production.PumpjackBlock::createReal);
    public static final DeferredBlock<PcDeviceBlock> THREE_PHASE_SEPARATOR = device("three_phase_separator", machine(),
            Spec.facing().footprint(Footprint.of(Segment.box(-1, 1, 0, 1, 0, 1))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.production.SeparatorBlockEntity::new));
    /**
     * Трёхфазный сепаратор НГС-1,6-2000 реального масштаба 11 × 3 × 3
     * (art/blockbench/oil_production/three_phase_separator_real.author.js), тот же BE, что у {@link #THREE_PHASE_SEPARATOR}.
     */
    public static final Footprint FP_THREE_PHASE_SEPARATOR_REAL = Footprint.tiled(-5, 5, 0, 2, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> THREE_PHASE_SEPARATOR_REAL = device("three_phase_separator_real", machine(),
            real(Spec.facing(), FP_THREE_PHASE_SEPARATOR_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.production.SeparatorBlockEntity::new));
    /**
     * Транспорт нефти I2 реального масштаба (09 §9.8): магистральный насосный агрегат НМ 1250-260 6 × 2 × 3, путевой
     * подогреватель ПП-0,63 11 × 4 × 3 с дымовой трубой, резервуар РВС-1000 13 × 14 × 13 со стационарной или плавающей
     * крышей (art/blockbench/oil_transport, oil_production, storage).
     */
    public static final Footprint FP_MAINLINE_PUMP_REAL = mainlinePumpRealFootprint();
    public static final DeferredBlock<PcDeviceBlock> MAINLINE_PUMP_REAL = device("mainline_pump_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_MAINLINE_PUMP_REAL), dev.denfry.promptcritical.mod.production.MainlinePumpBlock::create);
    public static final Footprint FP_LINE_HEATER_REAL = lineHeaterRealFootprint();
    public static final DeferredBlock<PcDeviceBlock> LINE_HEATER_REAL = device("line_heater_real", machine(),
            real(Spec.facing(BlockStateProperties.LIT), FP_LINE_HEATER_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.production.LineHeaterBlockEntity::new));
    public static final Footprint FP_OIL_TANK_REAL = Footprint.tiled(-6, 6, 0, 13, -6, 6);
    public static final DeferredBlock<PcDeviceBlock> OIL_TANK_REAL = device("oil_tank_real", machine(),
            real(Spec.facing(), FP_OIL_TANK_REAL), FoundryBlock.with(dev.denfry.promptcritical.mod.production.OilTankBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> OIL_TANK_FLOATING_REAL = device("oil_tank_floating_real", machine(),
            real(Spec.facing(), FP_OIL_TANK_REAL), FoundryBlock.with(dev.denfry.promptcritical.mod.production.OilTankBlockEntity::new));
    public static final DeferredBlock<PcBlock> FLARE_STACK = block("flare_stack", machine(), Spec.of());
    public static final DeferredBlock<PcBlock> FLARE_TIP = block("flare_tip", lit(machine()), Spec.of(BlockStateProperties.LIT));
    /** Факельная система 13 §13.4.3: щит розжига, сепаратор капель 3×1×1, гидрозатвор 1×2×1. */
    public static final DeferredBlock<PcDeviceBlock> FLARE_IGNITION_PANEL = device("flare_ignition_panel", instrument(),
            Spec.facing(PcProperties.SEVERITY), FoundryBlock.with(dev.denfry.promptcritical.mod.safety.FlareIgnitionPanelBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> FLARE_KNOCKOUT_DRUM = device("flare_knockout_drum", machine().noOcclusion(),
            Spec.facing(PcProperties.MUD_LEVEL).footprint(Footprint.of(Segment.box(-1, 1, 0, 0, 0, 0))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.safety.FlareKnockoutDrumBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> FLARE_SEAL_DRUM = device("flare_seal_drum", machine().noOcclusion(),
            Spec.facing().footprint(FP_TALL2), FoundryBlock.with(dev.denfry.promptcritical.mod.safety.FlareSealDrumBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> TUBE_FURNACE = device("tube_furnace", lit(brick()),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_CUBE3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.production.TubeFurnaceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> CRUDE_COLUMN = device("crude_column", machine(), Spec.facing().footprint(FP_TALL2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.production.CrudeColumnBlockEntity::new));
    public static final DeferredBlock<PcBlock> COLUMN_TRAY_SECTION = block("column_tray_section", machine(), Spec.facing().footprint(FP_TALL2));
    public static final DeferredBlock<PcBlock> COLUMN_TOP = block("column_top", machine(), Spec.facing());

    // --- газопереработка I2: компрессор, осушка, НТС, ГФУ ---
    public static final DeferredBlock<PcDeviceBlock> GAS_COMPRESSOR = device("gas_compressor", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(0, 1, 0, 1, 0, 1))),
            KineticMachineBlock.with(ShaftSide.LEFT, dev.denfry.promptcritical.mod.gas.GasCompressorBlockEntity::new));
    /** Центробежный компрессор газопровода 3×2×2 (09 §9.8.5): вал Create — в лицевую грань контроллера. */
    public static final DeferredBlock<PcDeviceBlock> CENTRIFUGAL_COMPRESSOR = device("centrifugal_compressor", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 1, 0, 1))),
            KineticMachineBlock.with(ShaftSide.FRONT, dev.denfry.promptcritical.mod.gas.CentrifugalCompressorBlockEntity::new));
    public static final DeferredBlock<PcBlock> GLYCOL_REGENERATOR = block("glycol_regenerator", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 1, 0, 0))));
    public static final DeferredBlock<PcDeviceBlock> LOW_TEMPERATURE_SEPARATOR = device("low_temperature_separator", machine(),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_CUBE3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.gas.GasPlantBlockEntity::new));
    /** Гелиевая установка: криоблок и адсорберы доочистки, 2×2×1. */
    public static final DeferredBlock<PcDeviceBlock> HELIUM_RECOVERY_UNIT = device("helium_recovery_unit", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(0, 1, 0, 1, 0, 0))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.gas.HeliumRecoveryBlockEntity::new));
    // --- радиохимия PUREX (I4): каньон, аппараты линии, хранилище стекла ---
    public static final DeferredBlock<PcDeviceBlock> PUREX_CELL = device("purex_cell", machine(), Spec.facing(PcProperties.RUNNING),
            FoundryBlock.with(dev.denfry.promptcritical.mod.reprocessing.PurexCellBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> HLW_VAULT = device("hlw_vault", machine(), Spec.of(BlockStateProperties.LIT),
            FoundryBlock.with(dev.denfry.promptcritical.mod.reprocessing.HlwVaultBlockEntity::new));
    public static final DeferredBlock<PcBlock> SHEARING_MACHINE = block("shearing_machine", machine(), Spec.facing());
    public static final DeferredBlock<PcBlock> DISSOLVER = block("dissolver", machine(), Spec.facing());
    public static final DeferredBlock<PcBlock> MIXER_SETTLER = block("mixer_settler", machine(), Spec.facing());
    public static final DeferredBlock<PcBlock> OXALATE_PRECIPITATOR = block("oxalate_precipitator", machine(), Spec.facing());
    public static final DeferredBlock<PcBlock> DENITRATION_REACTOR = block("denitration_reactor", machine(), Spec.facing());
    public static final DeferredBlock<PcBlock> VITRIFICATION_MELTER = block("vitrification_melter", machine(), Spec.facing());
    // --- обращение с РАО: выпарка ЖРО, отверждение, суперпресс, захоронение, очистка теплоносителя ---
    public static final DeferredBlock<PcDeviceBlock> LRW_EVAPORATOR = device("lrw_evaporator", machine(), Spec.facing(PcProperties.RUNNING),
            FoundryBlock.with(dev.denfry.promptcritical.mod.waste.LrwEvaporatorBlockEntity::new));
    public static final DeferredBlock<PcBlock> CEMENTATION_MIXER = block("cementation_mixer", machine(), Spec.facing());
    public static final DeferredBlock<PcBlock> BITUMENIZER = block("bitumenizer", machine(), Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> WASTE_COMPACTOR = device("waste_compactor", machine(), Spec.facing(PcProperties.RUNNING),
            FoundryBlock.with(dev.denfry.promptcritical.mod.waste.WasteCompactorBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> NEAR_SURFACE_REPOSITORY = device("near_surface_repository", machine(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.waste.RepositoryBlockEntity::nearSurface));
    public static final DeferredBlock<PcDeviceBlock> DEEP_GEOLOGICAL_REPOSITORY = device("deep_geological_repository", machine(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.waste.RepositoryBlockEntity::deep));
    public static final DeferredBlock<PcDeviceBlock> REACTOR_WATER_CLEANUP = device("reactor_water_cleanup", machine(),
            Spec.facing(PcProperties.RUNNING), FoundryBlock.with(dev.denfry.promptcritical.mod.waste.ReactorWaterCleanupBlockEntity::new));
    /** Стеллаж бассейна выдержки облучённого топлива. */
    public static final DeferredBlock<PcDeviceBlock> FUEL_RACK = device("fuel_rack", machine().noOcclusion(), Spec.of(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.radiation.FuelRackBlockEntity::new));
    // поверхностное загрязнение и дезактивация (санпропускник, мойка деталей)
    public static final DeferredBlock<PcDeviceBlock> ULTRASONIC_BATH = device("ultrasonic_bath", machine(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.radiation.UltrasonicBathBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> DECON_SHOWER = device("decon_shower", machine(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.radiation.DeconShowerBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> HAND_FOOT_MONITOR = device("hand_foot_monitor", machine(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.radiation.HandFootMonitorBlockEntity::new));
    /** Портальный γ-монитор выхода из зоны (04b §4b.7.2): колонна у прохода, пара колонн — рама. */
    public static final DeferredBlock<PcDeviceBlock> PORTAL_MONITOR = device("portal_monitor", machine(),
            Spec.facing(BlockStateProperties.POWERED), dev.denfry.promptcritical.mod.radiation.PortalMonitorBlock.create());
    // зона контролируемого доступа и санпропускник (04b §4b.7, §4b.12)
    public static final DeferredBlock<dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.DoseRateInstrument> INSTRUMENT_DOSE_RATE = withItem(BLOCKS.registerBlock(
            "instrument_dose_rate", dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.DoseRateInstrument::create, instrument()));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.ZoneController> ZONE_CONTROLLER = withItem(BLOCKS.registerBlock(
            "zone_controller", dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.ZoneController::create, instrument()));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.ZoneAccessDoor> ZONE_ACCESS_DOOR = withItem(BLOCKS.registerBlock(
            "zone_access_door", dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.ZoneAccessDoor::new, machine()));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.Locker> CLEAN_LOCKER = withItem(BLOCKS.registerBlock(
            "clean_locker", dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.Locker::clean, machine()));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.Locker> DIRTY_LOCKER = withItem(BLOCKS.registerBlock(
            "dirty_locker", dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.Locker::dirty, machine()));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.TldReader> TLD_READER = withItem(BLOCKS.registerBlock(
            "tld_reader", dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.TldReader::create, machine()));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.AirSupplyPort> AIR_SUPPLY_PORT = withItem(BLOCKS.registerBlock(
            "air_supply_port", dev.denfry.promptcritical.mod.radiation.SanitaryBlocks.AirSupplyPort::create, instrument()));
    // --- радзащита реального масштаба (art/blockbench/radprot/radprot.author.js, docs/research/2026-11-24-radprot) ---
    /**
     * Портальная рама контроля загрязнения (по типу TPM-903B, 04b §4b.7.2): две колонны со сцинтилляторами и табло,
     * 3 × 3 × 1, проход — сама клетка контроллера, идут вдоль z. Тот же BE, что {@link #PORTAL_MONITOR}, плюс β рук и
     * обуви; {@code powered} — тревога (вариант {@code _alarm}, маячок крутится).
     */
    public static final Footprint FP_PORTAL_MONITOR_REAL = Footprint.tiled(-1, 1, 0, 2, 0, 0);
    public static final DeferredBlock<PcDeviceBlock> PORTAL_MONITOR_REAL = device("portal_monitor_real", machine().noOcclusion(),
            real(Spec.facing(BlockStateProperties.POWERED), FP_PORTAL_MONITOR_REAL), dev.denfry.promptcritical.mod.radiation.PortalMonitorBlock.create());
    /** Установка контроля рук и ног (по Mirion HandFoot-Fibre), 1 × 2 × 1; тот же BE, что {@link #HAND_FOOT_MONITOR}. */
    public static final Footprint FP_HAND_FOOT_MONITOR_REAL = Footprint.tiled(0, 0, 0, 1, 0, 0);
    public static final DeferredBlock<PcDeviceBlock> HAND_FOOT_MONITOR_REAL = device("hand_foot_monitor_real", machine().noOcclusion(),
            real(Spec.facing(BlockStateProperties.POWERED), FP_HAND_FOOT_MONITOR_REAL), FoundryBlock.with(dev.denfry.promptcritical.mod.radiation.HandFootMonitorBlockEntity::new));
    /**
     * Рабочее место горячей камеры: стена из магнетитового бетона 1 м, окно из свинцового стекла, два копирующих
     * манипулятора, шлюз; 5 × 4 × 4, контроллер у окна на стороне оператора (фасад на север), камера — z 1..2.
     */
    public static final Footprint FP_HOT_CELL_REAL = Footprint.tiled(-2, 2, 0, 3, -1, 2);
    public static final DeferredBlock<PcDeviceBlock> HOT_CELL_REAL = device("hot_cell_real", machine().noOcclusion(),
            real(Spec.facing(BlockStateProperties.LIT), FP_HOT_CELL_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.radiation.HotCellBlockEntity::new));
    /** Контейнер ОЯТ класса CASTOR V/19: ∅2,44 × 5,94 м, 3 × 6 × 3, стоит на оси (8, y, 8). {@code open} — крышки сняты. */
    public static final Footprint FP_SPENT_FUEL_CASK_REAL = Footprint.tiled(-1, 1, 0, 5, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> SPENT_FUEL_CASK_REAL = device("spent_fuel_cask_real", machine().noOcclusion(),
            real(Spec.facing(BlockStateProperties.OPEN, BlockStateProperties.LIT), FP_SPENT_FUEL_CASK_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.radiation.SpentFuelCaskBlockEntity::new));
    /** Рельсовая тележка контейнера, 9 × 4 × 3; {@code occupied} — контейнер на ложементе (вариант {@code _loaded}). */
    public static final Footprint FP_CASK_TRANSPORT_CART_REAL = Footprint.tiled(-4, 4, 0, 3, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> CASK_TRANSPORT_CART_REAL = device("cask_transport_cart_real", machine().noOcclusion(),
            real(Spec.facing(BlockStateProperties.OCCUPIED), FP_CASK_TRANSPORT_CART_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.radiation.CaskCartBlockEntity::new));
    /** Горизонтальный модуль сухого хранения класса NUHOMS, 3 × 5 × 6, контроллер у двери на фасаде. {@code lit} — тёплый воздух. */
    public static final Footprint FP_DRY_STORAGE_MODULE_REAL = Footprint.tiled(-1, 1, 0, 4, 0, 5);
    public static final DeferredBlock<PcDeviceBlock> DRY_STORAGE_MODULE_REAL = device("dry_storage_module_real", machine(),
            real(Spec.facing(BlockStateProperties.LIT), FP_DRY_STORAGE_MODULE_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.radiation.DryStorageModuleBlockEntity::new));
    /**
     * Плитки защиты 1 × 1 × 1 (04b §4b.4.1, §4b.4.3): магнетитовый бетон 3,6 г/см³, шевронные свинцовые кирпичи 11,34,
     * бак воды с 4 % H₃BO₃ и борированный полиэтилен (5 % B) — материалы в {@code ShieldBlocks}.
     */
    public static final DeferredBlock<PcBlock> SHIELD_HEAVY_CONCRETE_REAL = block("shield_heavy_concrete_real",
            Properties.of().mapColor(MapColor.TERRACOTTA_BROWN).requiresCorrectToolForDrops().strength(4f, 12f).sound(SoundType.STONE), Spec.of());
    public static final DeferredBlock<PcBlock> SHIELD_LEAD_BRICK_REAL = block("shield_lead_brick_real",
            Properties.of().mapColor(MapColor.COLOR_GRAY).requiresCorrectToolForDrops().strength(3f, 10f).sound(SoundType.METAL), Spec.of());
    public static final DeferredBlock<PcBlock> SHIELD_BORATED_WATER_TANK_REAL = block("shield_borated_water_tank_real",
            Properties.of().mapColor(MapColor.METAL).requiresCorrectToolForDrops().strength(3f, 6f).sound(SoundType.METAL), Spec.of());
    public static final DeferredBlock<PcBlock> SHIELD_BORATED_PE_REAL = block("shield_borated_pe_real",
            Properties.of().mapColor(MapColor.TERRACOTTA_WHITE).strength(1.5f, 3f).sound(SoundType.WOOD), Spec.of());
    public static final DeferredBlock<PcDeviceBlock> NGL_FRACTIONATOR = device("ngl_fractionator", machine(),
            Spec.facing().footprint(FP_CUBE3), FoundryBlock.with(dev.denfry.promptcritical.mod.gas.NglFractionatorBlockEntity::new));

    // --- телемеханика A4: шлюз (КП) для диспетчерского компьютера CC: Tweaked ---
    /** Историан 03d §3d.9.5: стойка 1×2×1, CC-периферия {@code pc_historian}. */
    public static final DeferredBlock<PcDeviceBlock> HISTORIAN_SERVER = device("historian_server", machine(),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_TALL2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.scada.HistorianBlockEntity::new));
    /** Терминал оператора 16 §16.3.4 (R58): видеокадры A4 без CC, пульт с ЭЛТ 1×1×1. */
    public static final DeferredBlock<PcDeviceBlock> OPERATOR_TERMINAL = device("operator_terminal", machine(),
            Spec.facing(BlockStateProperties.POWERED, PcProperties.ALARM),
            FoundryBlock.with(dev.denfry.promptcritical.mod.scada.OperatorTerminalBlockEntity::new));
    /** Инженерная станция 03d §3d.9.1: цифровой двойник для FAT программ ПЛК, стол 2×1×1. */
    public static final DeferredBlock<PcDeviceBlock> SIMULATION_WORKSTATION = device("simulation_workstation", machine(),
            Spec.facing().footprint(FP_WIDE2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.scada.TwinWorkstationBlockEntity::new));
    /** Тренажёр 11 §11.3.2: вычислительный шкаф 1×2×1, пульт оператора и место инструктора 2×1×1. */
    public static final DeferredBlock<PcDeviceBlock> TRAINING_SIMULATOR = device("training_simulator", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_TALL2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.scada.TrainingSimulatorBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> SIMULATOR_CONSOLE = device("simulator_console", machine(),
            Spec.facing(BlockStateProperties.LIT),
            FoundryBlock.with(dev.denfry.promptcritical.mod.scada.SimulatorDeskBlockEntity::console));
    public static final DeferredBlock<PcDeviceBlock> INSTRUCTOR_STATION = device("instructor_station", machine(),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_WIDE2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.scada.SimulatorDeskBlockEntity::instructor));
    // --- SCADA/HMI 03c: сигнализация ISA-18.2 (§3c.2.7, §3c.6) ---
    /** Светосигнальное табло 03c §3c.2.7: настенное, редстоун в стену, пока звучит сирена; CC-периферия {@code pc_annunciator}. */
    public static final DeferredBlock<PcDeviceBlock> ANNUNCIATOR_PANEL = device("annunciator_panel", instrument(),
            Spec.facing(BlockStateProperties.POWERED), dev.denfry.promptcritical.mod.automation.AutomationWallBlock.wall(
                    dev.denfry.promptcritical.mod.scada.AnnunciatorBlockEntity::new, 0, 0, 11, 16, 16, 16));
    /** Сирена сигнализации 03c §3c.2.1: звучит по табло в 16 блоках. */
    public static final DeferredBlock<PcDeviceBlock> ALARM_HORN = device("alarm_horn", instrument(),
            Spec.facing(BlockStateProperties.POWERED), dev.denfry.promptcritical.mod.automation.AutomationWallBlock.wall(
                    dev.denfry.promptcritical.mod.scada.AlarmHornBlockEntity::new, 4, 0, 9, 12, 12, 16));
    /** Секция пульта БЩУ 03c §3c.9.1: обзор L1 и список сигнализаций всех табло в 32 блоках. */
    public static final DeferredBlock<PcDeviceBlock> CONTROL_DESK = device("control_desk", machine(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.scada.ControlDeskBlockEntity::new));
    /** Ядро помещения щита 03c §3c.9.1: объём заливкой и обитаемость. */
    public static final DeferredBlock<PcDeviceBlock> CONTROL_ROOM_CORE = device("control_room_core", machine(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.scada.ControlRoomCoreBlockEntity::new));
    /** Сторожевое реле 03c §3c.7.2: настенное, редстоун в стену при срабатывании; CC-периферия {@code pc_watchdog}. */
    public static final DeferredBlock<PcDeviceBlock> WATCHDOG_RELAY = device("watchdog_relay", instrument(),
            Spec.facing(BlockStateProperties.POWERED), dev.denfry.promptcritical.mod.automation.AutomationWallBlock.wall(
                    dev.denfry.promptcritical.mod.scada.WatchdogRelayBlockEntity::new, 1, 1, 11, 15, 15, 16));
    public static final DeferredBlock<PcDeviceBlock> RTU_STATION = device("rtu_station", machine(),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_TALL2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.scada.TelemetryGatewayBlockEntity::new));
    // --- автоматизация A5: сервер завода (MES) ---
    public static final DeferredBlock<PcDeviceBlock> MES_SERVER = device("mes_server", machine(),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_TALL2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.mes.MesServerBlockEntity::new));
    // --- химия I3: пиролиз, газоразделение, ПЭВД ---
    public static final DeferredBlock<PcDeviceBlock> PYROLYSIS_FURNACE = device("pyrolysis_furnace", lit(brick()),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_CUBE3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.chem.PyrolysisFurnaceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> CRACKED_GAS_UNIT = device("cracked_gas_unit", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_CUBE3), FoundryBlock.with(dev.denfry.promptcritical.mod.chem.CrackedGasUnitBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> LDPE_REACTOR = device("ldpe_reactor", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 0, 0, 0))),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.chem.LdpeReactorBlockEntity::new));

    // --- облагораживание на НПЗ: гидроочистка и сера (I2) ---
    public static final DeferredBlock<PcDeviceBlock> HYDROTREATER = uranium("hydrotreater",
            dev.denfry.promptcritical.mod.refinery.HydrotreaterBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> CLAUS_UNIT = uranium("claus_unit",
            dev.denfry.promptcritical.mod.refinery.ClausUnitBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> CATALYTIC_REFORMER = uranium("catalytic_reformer",
            dev.denfry.promptcritical.mod.refinery.CatalyticReformerBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> DELAYED_COKER = uranium("delayed_coker",
            dev.denfry.promptcritical.mod.refinery.DelayedCokerBlockEntity::new);

    // --- подготовка и углубление переработки на НПЗ, ГПЗ: ЭЛОУ, ВТ, FCC, амины, смешение, лаборатория (09 §9.7.3, §9.9–9.10) ---
    public static final DeferredBlock<PcDeviceBlock> ELECTROSTATIC_DESALTER = uranium("electrostatic_desalter",
            dev.denfry.promptcritical.mod.refinery.DesalterBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> VACUUM_COLUMN = uranium("vacuum_column",
            dev.denfry.promptcritical.mod.refinery.VacuumColumnBlockEntity::new);
    /** Пароэжектор вакуумной колонны: ступень вакуума на каждый эжектор, касающийся колонны. */
    public static final DeferredBlock<PcBlock> STEAM_EJECTOR = block("steam_ejector", machine(), Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> FCC_UNIT = uranium("fcc_unit", dev.denfry.promptcritical.mod.refinery.FccUnitBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> AMINE_UNIT = uranium("amine_unit", dev.denfry.promptcritical.mod.refinery.AmineUnitBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> GASOLINE_BLENDER = uranium("gasoline_blender",
            dev.denfry.promptcritical.mod.refinery.GasolineBlenderBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> QUALITY_LAB = uranium("quality_lab", dev.denfry.promptcritical.mod.refinery.QualityLabBlockEntity::new);
    /** Поточный анализатор качества бензина (03d, 09 §9.9.13): показания — у станции смешения, которой он касается. */
    public static final DeferredBlock<PcBlock> QUALITY_ANALYZER = block("quality_analyzer", machine(), Spec.facing());

    // --- передел урана: от руды до UF₆ (I4) ---
    public static final DeferredBlock<PcDeviceBlock> ACID_PLANT = uranium("acid_plant",
            dev.denfry.promptcritical.mod.uranium.AcidPlantBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> HF_KILN = uranium("hf_kiln", dev.denfry.promptcritical.mod.uranium.HfKilnBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> LEACH_TANK = uranium("leach_tank",
            dev.denfry.promptcritical.mod.uranium.LeachTankBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> URANIUM_ION_EXCHANGE = uranium("uranium_ion_exchange",
            dev.denfry.promptcritical.mod.uranium.IonExchangeBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> PRECIPITATION_TANK = uranium("precipitation_tank",
            dev.denfry.promptcritical.mod.uranium.PrecipitationBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> ROTARY_CALCINER = uranium("rotary_calciner",
            dev.denfry.promptcritical.mod.uranium.ConversionBlockEntity::calciner);
    public static final DeferredBlock<PcDeviceBlock> REDUCTION_FURNACE = uranium("reduction_furnace",
            dev.denfry.promptcritical.mod.uranium.ConversionBlockEntity::reduction);
    public static final DeferredBlock<PcDeviceBlock> HYDROFLUORINATION_REACTOR = uranium("hydrofluorination_reactor",
            dev.denfry.promptcritical.mod.uranium.ConversionBlockEntity::hydrofluorination);
    public static final DeferredBlock<PcDeviceBlock> FLUORINATION_REACTOR = uranium("fluorination_reactor",
            dev.denfry.promptcritical.mod.uranium.FluorinationBlockEntity::new);
    public static final DeferredBlock<PcDeviceBlock> FLUORINE_CELL = uranium("fluorine_cell",
            dev.denfry.promptcritical.mod.uranium.FluorineCellBlockEntity::new);

    // --- хлор-щелочное производство и ПВХ (I3) ---
    public static final DeferredBlock<PcDeviceBlock> BRINE_TREATER = device("brine_treater", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_FURNACE3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.chlor.BrineTreaterBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> CHLOR_ALKALI_CELL = device("chlor_alkali_cell", machine(),
            Spec.facing(PcProperties.RUNNING), FoundryBlock.with(dev.denfry.promptcritical.mod.chlor.CellRoomBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> RECTIFIER_UNIT = device("rectifier_unit", machine(),
            Spec.facing(PcProperties.RUNNING, PcProperties.ALARM).footprint(Footprint.of(Segment.box(0, 1, 0, 1, 0, 0))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.chlor.RectifierBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> CHLORINE_LIQUEFIER = device("chlorine_liquefier", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_TALL2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.chlor.LiquefierBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> EDC_UNIT = device("edc_unit", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_TALL2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.chlor.EdcUnitBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> EDC_CRACKER = device("edc_cracker", lit(brick()),
            Spec.facing(BlockStateProperties.LIT, PcProperties.ALARM),
            FoundryBlock.with(dev.denfry.promptcritical.mod.chlor.EdcCrackerBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> PVC_REACTOR = device("pvc_reactor", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_TALL3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.chlor.PvcReactorBlockEntity::new));
    // --- химия I3: азот — синтез-газ, аммиак, азотная кислота ---
    private static final Footprint FP_COLUMN3 = Footprint.of(Segment.box(0, 0, -1, 1, 0, 0).at(0, 1, 0)); // контроллер внизу, колонна вверх на 3
    public static final DeferredBlock<PcDeviceBlock> STEAM_REFORMER = device("steam_reformer", lit(brick()),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_CUBE3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nitrogen.SteamReformerBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> CO2_ABSORBER = device("co2_absorber", machine(),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_COLUMN3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nitrogen.Co2AbsorberBlockEntity::new));
    /** Печь синтеза HCl с графитовой горелкой и абсорбером (10 §10.3.4): колонна в 3 блока, как абсорбер CO₂. */
    public static final DeferredBlock<PcDeviceBlock> HCL_SYNTHESIS_FURNACE = device("hcl_synthesis_furnace", machine(),
            Spec.facing(BlockStateProperties.LIT, PcProperties.ALARM).footprint(FP_COLUMN3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.chlor.HclFurnaceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> AMMONIA_CONVERTER = device("ammonia_converter", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_COLUMN3),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.nitrogen.AmmoniaConverterBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> NITRIC_ACID_UNIT = device("nitric_acid_unit", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 0, 0, 0))),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.nitrogen.NitricAcidBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> ACID_CONCENTRATOR = device("acid_concentrator", machine(),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_COLUMN3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nitrogen.AcidConcentratorBlockEntity::new));
    // --- химия I3: метанол — свой риформинг, контур синтеза на валу Create, ректификация ---
    public static final DeferredBlock<PcDeviceBlock> METHANOL_CONVERTER = device("methanol_converter", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_TALL2),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.methanol.MethanolConverterBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> METHANOL_COLUMN = device("methanol_column", machine(),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_COLUMN3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.methanol.MethanolColumnBlockEntity::new));

    // --- I3 реального масштаба (art/blockbench/i3/i3.author.js): двойники старых машин на тех же BE ---
    public static final Footprint FP_GAS_TURBINE_HEAVY_REAL = Footprint.tiled(-6, 6, 0, 5, -2, 2);
    /** Тяжёлая ГТУ класса V94.2 13 × 6 × 5 на BE {@link #GAS_TURBINE}: газ — с севера, выхлоп — на восток в котёл-утилизатор. */
    public static final DeferredBlock<PcDeviceBlock> GAS_TURBINE_HEAVY_REAL = device("gas_turbine_heavy_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_GAS_TURBINE_HEAVY_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.GasTurbineBlockEntity::new));
    public static final Footprint FP_HRSG_REAL = Footprint.tiled(-6, 7, 0, 17, -3, 3);
    /** Горизонтальный котёл-утилизатор 14 × 18 × 7 на BE {@link #HRSG}: вплотную к восточной грани ГТУ (контроллер +13 по x). */
    public static final DeferredBlock<PcDeviceBlock> HRSG_REAL = device("hrsg_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_HRSG_REAL), FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.HrsgBlockEntity::new));
    public static final Footprint FP_STEAM_REFORMER_REAL = Footprint.tiled(-4, 4, 0, 13, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> STEAM_REFORMER_REAL = device("steam_reformer_real", lit(brick()),
            real(Spec.facing(BlockStateProperties.LIT), FP_STEAM_REFORMER_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nitrogen.SteamReformerBlockEntity::new));
    public static final Footprint FP_AMMONIA_CONVERTER_REAL = Footprint.tiled(-1, 1, 0, 13, -1, 1);
    /** Колонна синтеза 3 × 14 × 3: циркуляционный компрессор на валу Create — в клетку (0, 0, 1) юбки, вал вдоль фасада. */
    public static final DeferredBlock<PcDeviceBlock> AMMONIA_CONVERTER_REAL = device("ammonia_converter_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_AMMONIA_CONVERTER_REAL),
            dev.denfry.promptcritical.mod.foundry.PortedKineticMachineBlock.with(new BlockPos(0, 0, 1), net.minecraft.core.Direction.Axis.Z,
                    dev.denfry.promptcritical.mod.nitrogen.AmmoniaConverterBlockEntity::new));
    public static final Footprint FP_METHANOL_CONVERTER_REAL = Footprint.tiled(-2, 2, 0, 12, -2, 2);
    /** Реактор Lurgi 5 × 13 × 5: циркуляционный компрессор на валу Create — в клетку (1, 0, 2) юбки (не якорь сегмента), вал вдоль фасада. */
    public static final DeferredBlock<PcDeviceBlock> METHANOL_CONVERTER_REAL = device("methanol_converter_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_METHANOL_CONVERTER_REAL),
            dev.denfry.promptcritical.mod.foundry.PortedKineticMachineBlock.with(new BlockPos(1, 0, 2), net.minecraft.core.Direction.Axis.Z,
                    dev.denfry.promptcritical.mod.methanol.MethanolConverterBlockEntity::new));
    public static final Footprint FP_PYROLYSIS_FURNACE_REAL = Footprint.tiled(-4, 4, 0, 15, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> PYROLYSIS_FURNACE_REAL = device("pyrolysis_furnace_real", lit(brick()),
            real(Spec.facing(BlockStateProperties.LIT), FP_PYROLYSIS_FURNACE_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.chem.PyrolysisFurnaceBlockEntity::new));
    public static final Footprint FP_CHLOR_ALKALI_ELECTROLYSER_REAL = Footprint.tiled(-4, 5, 0, 2, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> CHLOR_ALKALI_ELECTROLYSER_REAL = device("chlor_alkali_electrolyser_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_CHLOR_ALKALI_ELECTROLYSER_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.chlor.CellRoomBlockEntity::new));
    public static final Footprint FP_PVC_REACTOR_REAL = Footprint.tiled(-2, 2, 0, 7, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> PVC_REACTOR_REAL = device("pvc_reactor_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_PVC_REACTOR_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.chlor.PvcReactorBlockEntity::new));

    // --- ядерное топливо I4: обогащение урана на газовых центрифугах ---
    /** Секция газовых центрифуг (20 машин); их считает пульт каскада в радиусе {@code CascadeBlockEntity#RADIUS}. */
    public static final DeferredBlock<PcBlock> GAS_CENTRIFUGE = block("gas_centrifuge", machine(), Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> CENTRIFUGE_CASCADE = device("centrifuge_cascade", machine(),
            Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.nuclear.CascadeBlockEntity::new));
    /** Фабрикация топлива: конверсия UF₆ в UO₂ (АДУ), пресс и печь спекания таблеток, снаряжение твэлов, сборка ТВС. */
    public static final DeferredBlock<PcDeviceBlock> UO2_CONVERSION = device("uo2_conversion", machine(), Spec.facing(BlockStateProperties.LIT),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nuclear.Uo2ConversionBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> PELLET_PRESS = device("pellet_press", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.nuclear.PelletPressBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> SINTERING_FURNACE = device("sintering_furnace", machine(),
            Spec.facing(BlockStateProperties.LIT), FoundryBlock.with(dev.denfry.promptcritical.mod.nuclear.SinteringFurnaceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> ROD_LOADING_STATION = device("rod_loading_station", machine(),
            Spec.facing(BlockStateProperties.LIT), FoundryBlock.with(dev.denfry.promptcritical.mod.nuclear.RodStationBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> ASSEMBLY_JIG = device("assembly_jig", machine(), Spec.facing(BlockStateProperties.LIT),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nuclear.AssemblyJigBlockEntity::new));

    // --- топливный цикл реального масштаба (art/blockbench/fuelcycle/fuelcycle.author.js — шапки и есть спецификация;
    // наружный вид на уровне открытых описаний, без устройства машин внутри). Те же BE, что у старой серии. ---
    /** Газовая центрифуга: корпус ∅0,25 × 1,8 м, 1 × 2 × 1; {@code open} — корпус вскрыт (ротор виден, машина стоит). */
    public static final Footprint FP_GAS_CENTRIFUGE_REAL = Footprint.tiled(0, 0, 0, 1, 0, 0);
    public static final DeferredBlock<PcDeviceBlock> GAS_CENTRIFUGE_REAL = device("gas_centrifuge_real", machine().noOcclusion(),
            real(Spec.facing(BlockStateProperties.OPEN, BlockStateProperties.POWERED), FP_GAS_CENTRIFUGE_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nuclear.CentrifugeRealBlockEntity::new));
    /** Секция каскада: 16 машин в два ряда с коллекторами, 4 × 2 × 1, ставится в ряд вдоль x. */
    public static final Footprint FP_CENTRIFUGE_CASCADE_SECTION_REAL = Footprint.tiled(0, 3, 0, 1, 0, 0);
    public static final DeferredBlock<PcDeviceBlock> CENTRIFUGE_CASCADE_SECTION_REAL = device("centrifuge_cascade_section_real",
            machine().noOcclusion(), real(Spec.facing(BlockStateProperties.POWERED), FP_CENTRIFUGE_CASCADE_SECTION_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nuclear.CentrifugeRealBlockEntity::new));
    /** Пламенный реактор фторирования UF₄ → UF₆: башня ∅0,6 × 4,3 м с бункером и фильтром, 3 × 6 × 3. */
    public static final Footprint FP_FLUORINATOR_REAL = Footprint.tiled(-1, 1, 0, 5, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> FLUORINATOR_REAL = device("fluorinator_real", machine().noOcclusion(),
            real(Spec.facing(PcProperties.RUNNING, BlockStateProperties.LIT), FP_FLUORINATOR_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.uranium.FluorinationBlockEntity::new));
    /** Баллон 30B на подкладках: ∅0,76 × 2,07 м, 3 × 1 × 1. Кладут баллоном UF₆ 30B (Shift + ПКМ по верху блока). */
    public static final Footprint FP_UF6_CYLINDER_30B_REAL = Footprint.tiled(-1, 1, 0, 0, 0, 0);
    public static final DeferredBlock<PcDeviceBlock> UF6_CYLINDER_30B_REAL = device("uf6_cylinder_30b_real", machine().noOcclusion(),
            real(Spec.facing(), FP_UF6_CYLINDER_30B_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nuclear.PlacedItemBlockEntity::new));
    /** Автоклав баллона: ∅1,6 × 4 м с дверью на западном торце, 5 × 2 × 3; {@code occupied} — баллон внутри, {@code lit} — прогрет. */
    public static final Footprint FP_UF6_AUTOCLAVE_REAL = Footprint.tiled(-2, 2, 0, 1, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> UF6_AUTOCLAVE_REAL = device("uf6_autoclave_real", machine().noOcclusion(),
            real(Spec.facing(BlockStateProperties.LIT, BlockStateProperties.OCCUPIED), FP_UF6_AUTOCLAVE_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nuclear.Uf6AutoclaveBlockEntity::new));
    /** Роторный таблеточный пресс, 3 × 2 × 3; вал Create — в западную грань клетки (−1, 0, 0), где привод. */
    public static final Footprint FP_PELLET_PRESS_REAL = Footprint.tiled(-1, 1, 0, 1, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> PELLET_PRESS_REAL = device("pellet_press_real", machine().noOcclusion(),
            real(Spec.facing(PcProperties.RUNNING), FP_PELLET_PRESS_REAL),
            dev.denfry.promptcritical.mod.foundry.PortKineticMachineBlock.with(new BlockPos(-1, 0, 0),
                    dev.denfry.promptcritical.mod.nuclear.PelletPressBlockEntity::new));
    /** Толкательная печь спекания (1 700 °C, водород), около 14 м с тамбурами, 9 × 3 × 3. */
    public static final Footprint FP_SINTERING_FURNACE_REAL = Footprint.tiled(-4, 4, 0, 2, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> SINTERING_FURNACE_REAL = device("sintering_furnace_real", machine().noOcclusion(),
            real(Spec.facing(BlockStateProperties.LIT), FP_SINTERING_FURNACE_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nuclear.SinteringFurnaceBlockEntity::new));
    /** Пост сварки заглушек твэлов: рольганг, камера с гелием, баллон и шкаф, 4 × 2 × 1. */
    public static final Footprint FP_FUEL_ROD_WELDER_REAL = Footprint.tiled(-2, 1, 0, 1, 0, 0);
    public static final DeferredBlock<PcDeviceBlock> FUEL_ROD_WELDER_REAL = device("fuel_rod_welder_real", machine().noOcclusion(),
            real(Spec.facing(BlockStateProperties.LIT), FP_FUEL_ROD_WELDER_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nuclear.RodStationBlockEntity::new));
    /** Стенд сборки ТВС ВВЭР-440: поворотное гнездо, две колонны 4,5 м, балка с талью, 3 × 5 × 3. */
    public static final Footprint FP_FUEL_ASSEMBLY_STAND_REAL = Footprint.tiled(-1, 1, 0, 4, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> FUEL_ASSEMBLY_STAND_REAL = device("fuel_assembly_stand_real", machine().noOcclusion(),
            real(Spec.facing(BlockStateProperties.LIT), FP_FUEL_ASSEMBLY_STAND_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nuclear.AssemblyJigBlockEntity::new));
    /** ТВС ВВЭР-440, поставленная стоймя (3,2 м, 144 мм под ключ), 1 × 4 × 1. Ставят саму ТВС (Shift + ПКМ по верху блока). */
    public static final Footprint FP_VVER440_FUEL_ASSEMBLY_REAL = Footprint.tiled(0, 0, 0, 3, 0, 0);
    public static final DeferredBlock<PcDeviceBlock> VVER440_FUEL_ASSEMBLY_REAL = device("vver440_fuel_assembly_real", machine().noOcclusion(),
            real(Spec.facing(), FP_VVER440_FUEL_ASSEMBLY_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nuclear.PlacedItemBlockEntity::new));

    // --- АЭС T1: канальный уран-графитовый реактор (АМ-1), ГЦН, парогенератор ---
    /** Кладка 3×6×3: нижний куб — активная зона с отражателем, верхний — приводы СУЗ; контроллер — в центре низа. */
    private static final Footprint FP_POWER_REACTOR = Footprint.of(CUBE3, CUBE3.at(0, 3, 0));
    public static final DeferredBlock<PcDeviceBlock> POWER_REACTOR = device("power_reactor", machine(), Spec.facing().segments(PcProperties.REACTOR_SEGMENT, FP_POWER_REACTOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.PowerReactorBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> PRIMARY_PUMP = device("primary_pump", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.npp.PrimaryPumpBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> STEAM_GENERATOR = device("steam_generator", machine(),
            Spec.facing(BlockStateProperties.LIT), FoundryBlock.with(dev.denfry.promptcritical.mod.npp.SteamGeneratorBlockEntity::new));

    // --- АЭС T2a: ВВЭР — корпус с зоной на 19 ТВС и верхний блок СУЗ, компенсатор давления ---
    /** Установка 3×6×3: нижний куб — корпус с зоной, верхний — блок приводов СУЗ; контроллер (пульт) — в центре низа. */
    private static final Footprint FP_PWR_REACTOR = Footprint.of(CUBE3, CUBE3.at(0, 3, 0));
    public static final DeferredBlock<PcDeviceBlock> PWR_REACTOR = device("pwr_reactor", machine(), Spec.facing().segments(PcProperties.PWR_SEGMENT, FP_PWR_REACTOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.PwrReactorBlockEntity::new));
    // --- гермооболочка ВВЭР/PWR (04c, M10): стена, люк и пассивный рекомбинатор водорода ---
    public static final DeferredBlock<PcBlock> CONTAINMENT_WALL = block("containment_wall", containment(), Spec.of());
    /**
     * Corium: molten core with the concrete it has eaten, set by the damage budget under a failed vessel (04c §4c.10.5).
     * Glows, takes a pickaxe and outlasts concrete; its decay gamma comes from the reactor that made it.
     */
    public static final DeferredBlock<PcBlock> CORIUM = block("corium", Properties.of().mapColor(MapColor.COLOR_ORANGE)
            .instrument(NoteBlockInstrument.BASEDRUM).requiresCorrectToolForDrops().strength(50.0f, 1200.0f).lightLevel(s -> 15)
            .pushReaction(PushReaction.BLOCK), Spec.of());
    /** Кориум, растёкшийся по дну шахты; без предмета, кладёт слой аварий (04c §4c.10.5). */
    public static final DeferredBlock<dev.denfry.promptcritical.mod.npp.CoriumPoolBlock> CORIUM_POOL = BLOCKS.registerBlock("corium_pool",
            dev.denfry.promptcritical.mod.npp.CoriumPoolBlock::new, Properties.of().mapColor(MapColor.COLOR_ORANGE).strength(50.0f, 1200.0f)
                    .lightLevel(s -> 15).noOcclusion().noLootTable().pushReaction(PushReaction.BLOCK).sound(SoundType.BASALT));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.npp.ContainmentHatchBlock> CONTAINMENT_HATCH = withItem(
            BLOCKS.registerBlock("containment_hatch", dev.denfry.promptcritical.mod.npp.ContainmentHatchBlock::create, containment()));
    public static final DeferredBlock<PcBlock> HYDROGEN_RECOMBINER = block("hydrogen_recombiner", machine(), Spec.of());
    // --- САОЗ (04c): канал с насосом на валу Create и гидроёмкость под азотом ---
    public static final DeferredBlock<PcDeviceBlock> ECCS_PUMP = device("eccs_pump", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.npp.EccsPumpBlockEntity::new));
    public static final DeferredBlock<PcBlock> ECCS_ACCUMULATOR = block("eccs_accumulator", machine(), Spec.of());
    /**
     * Кипящий реактор T2b 3×6×3: внизу корпус с зоной, вверху сепараторы и осушители; пульт — в центре низа. {@code lit} —
     * реактор на мощности, {@code open} — открыты предохранительные клапаны (для огней пульта, звука и сброса пара).
     */
    private static final Footprint FP_BWR_REACTOR = Footprint.of(CUBE3, CUBE3.at(0, 3, 0));
    public static final DeferredBlock<PcDeviceBlock> BWR_REACTOR = device("bwr_reactor", machine(),
            Spec.facing(BlockStateProperties.LIT, BlockStateProperties.OPEN).segments(PcProperties.BWR_SEGMENT, FP_BWR_REACTOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.BwrReactorBlockEntity::new));
    /** CANDU T3 3×6×3: внизу каландр с каналами, вверху мост перегрузочной машины; пульт — в центре низа. */
    private static final Footprint FP_CANDU_REACTOR = Footprint.of(CUBE3, CUBE3.at(0, 3, 0));
    public static final DeferredBlock<PcDeviceBlock> CANDU_REACTOR = device("candu_reactor", machine(), Spec.facing().segments(PcProperties.CANDU_SEGMENT, FP_CANDU_REACTOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.CanduReactorBlockEntity::new));
    /**
     * Сероводородный завод тяжёлой воды 3×6×3: холодная колонна внизу, горячая над ней; питание — вода озера вокруг
     * основания, продукт (15 % D) — в трубы. Пульт — в центре низа.
     */
    private static final Footprint FP_GS_TOWER = Footprint.of(CUBE3, CUBE3.at(0, 3, 0));
    public static final DeferredBlock<PcDeviceBlock> GS_EXCHANGE_TOWER = device("gs_exchange_tower", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.GS_SEGMENT, FP_GS_TOWER),
            FoundryBlock.with(dev.denfry.promptcritical.mod.heavywater.GsExchangeTowerBlockEntity::new));
    /** Вакуумная колонна доводки D₂O 1×3×1: обогащённая и разбавленная вода — в куб, реакторная D₂O — из куба. */
    public static final DeferredBlock<PcDeviceBlock> HEAVY_WATER_COLUMN = device("heavy_water_column", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_TALL3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.heavywater.HeavyWaterColumnBlockEntity::new));
    /** Натриевый быстрый реактор T4 3×6×3: внизу бассейн натрия с зоной и экраном, вверху поворотная пробка; пульт — в центре низа. */
    private static final Footprint FP_SFR_REACTOR = Footprint.of(CUBE3, CUBE3.at(0, 3, 0));
    public static final DeferredBlock<PcDeviceBlock> SFR_REACTOR = device("sfr_reactor", machine(), Spec.facing().segments(PcProperties.SFR_SEGMENT, FP_SFR_REACTOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.SfrReactorBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> PRESSURIZER = device("pressurizer", machine(), Spec.facing(BlockStateProperties.LIT),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.PressurizerBlockEntity::new));

    // --- ВВЭР-1000 в реальном масштабе (спецификация real-scale machines): 1 блок ≈ 1 м, цельные модели, ставятся
    // стройплощадкой; контроллер — средний блок низа, фасад на север. Объёмы — по таблице размеров (docs/research). ---
    public static final Footprint FP_VVER_REACTOR = Footprint.tiled(-2, 2, 0, 19, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> VVER_REACTOR = device("vver_reactor", machine(),
            Spec.facing().segments(PcProperties.wholeSegments(FP_VVER_REACTOR.segments().size()), FP_VVER_REACTOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.PwrReactorBlockEntity::new));
    public static final Footprint FP_VVER_STEAM_GENERATOR = Footprint.tiled(-7, 7, 0, 7, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> VVER_STEAM_GENERATOR = device("vver_steam_generator", machine(),
            Spec.facing(BlockStateProperties.LIT).segments(PcProperties.wholeSegments(FP_VVER_STEAM_GENERATOR.segments().size()), FP_VVER_STEAM_GENERATOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.SteamGeneratorBlockEntity::new));
    public static final Footprint FP_VVER_COOLANT_PUMP = Footprint.tiled(-2, 2, 0, 9, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> VVER_COOLANT_PUMP = device("vver_coolant_pump", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_VVER_COOLANT_PUMP.segments().size()), FP_VVER_COOLANT_PUMP),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.npp.PrimaryPumpBlockEntity::new));
    public static final Footprint FP_VVER_PRESSURIZER = Footprint.tiled(-2, 2, 0, 17, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> VVER_PRESSURIZER = device("vver_pressurizer", machine(),
            Spec.facing(BlockStateProperties.LIT).segments(PcProperties.wholeSegments(FP_VVER_PRESSURIZER.segments().size()), FP_VVER_PRESSURIZER),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.PressurizerBlockEntity::new));

    // --- ВВЭР-70 (В-2, АЭС Райнсберг) в реальном масштабе: 265 МВт(т), три петли, газовый КД; контроллер под осью,
    // фасад на север (docs/research/2026-11-24-reactor-prototypes, шапки art/blockbench/core/vver70/*.author.js) ---
    public static final Footprint FP_VVER70_REACTOR = Footprint.tiled(-2, 2, 0, 18, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> VVER70_REACTOR_REAL = device("vver70_reactor_real", machine(),
            real(Spec.facing(), FP_VVER70_REACTOR), FoundryBlock.with(dev.denfry.promptcritical.mod.npp.PwrReactorBlockEntity::new));
    public static final Footprint FP_VVER70_STEAM_GENERATOR = Footprint.tiled(-1, 1, 0, 8, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> VVER70_STEAM_GENERATOR_REAL = device("vver70_steam_generator_real", machine(),
            real(Spec.facing(BlockStateProperties.LIT), FP_VVER70_STEAM_GENERATOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.SteamGeneratorBlockEntity::new));
    public static final Footprint FP_VVER70_COOLANT_PUMP = Footprint.tiled(-1, 1, 0, 4, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> VVER70_COOLANT_PUMP_REAL = device("vver70_coolant_pump_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_VVER70_COOLANT_PUMP),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.npp.PrimaryPumpBlockEntity::new));
    public static final Footprint FP_VVER70_PRESSURIZER = Footprint.tiled(-1, 1, 0, 7, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> VVER70_PRESSURIZER_REAL = device("vver70_pressurizer_real", machine(),
            real(Spec.facing(BlockStateProperties.LIT), FP_VVER70_PRESSURIZER),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.PressurizerBlockEntity::new));
    /** Бассейн выдержки ВВЭР-70: 5 × 5 м, 8 м глубиной, 256 гнёзд стеллажей; контроллер в центре пола, проём на север. */
    public static final Footprint FP_VVER70_FUEL_POOL = Footprint.tiled(-3, 3, 0, 8, -3, 3);
    public static final DeferredBlock<PcDeviceBlock> VVER70_FUEL_POOL_REAL = device("vver70_fuel_pool_real", machine().noOcclusion(),
            real(Spec.facing(PcProperties.RUNNING), FP_VVER70_FUEL_POOL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.SpentFuelPoolBlockEntity::new));
    /** Перегрузочная машина ВВЭР-70: мост на рельсах над шахтой реактора и бассейном; контроллер в середине пути. */
    public static final Footprint FP_VVER70_REFUELLING_MACHINE = Footprint.tiled(-4, 4, 0, 3, -6, 6);
    public static final DeferredBlock<PcDeviceBlock> VVER70_REFUELLING_MACHINE_REAL = device("vver70_refuelling_machine_real",
            machine().noOcclusion(), real(Spec.facing(PcProperties.RUNNING), FP_VVER70_REFUELLING_MACHINE),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.RefuellingMachineBlockEntity::new));

    /** БОР-60: корпус реактора 5 × 5 × 9 блоков (бак, поворотные пробки, приводы СУЗ сверху); контроллер в центре днища. */
    public static final Footprint FP_BOR60_REACTOR = Footprint.tiled(-2, 2, 0, 8, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> BOR60_REACTOR_REAL = device("bor60_reactor_real", machine(),
            real(Spec.facing(), FP_BOR60_REACTOR), FoundryBlock.with(dev.denfry.promptcritical.mod.npp.SfrReactorBlockEntity::new));
    /** Промежуточный теплообменник натрий–натрий одной петли БОР-60 с насосом второго контура. */
    public static final Footprint FP_BOR60_IHX = Footprint.tiled(-1, 1, 0, 7, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> BOR60_IHX_REAL = device("bor60_ihx_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_BOR60_IHX), FoundryBlock.with(dev.denfry.promptcritical.mod.npp.IhxBlockEntity::new));
    /** Главный циркуляционный насос натрия первого контура петли БОР-60 (вертикальный, вал сзади). */
    public static final Footprint FP_BOR60_PRIMARY_PUMP = Footprint.tiled(-1, 1, 0, 5, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> BOR60_PRIMARY_PUMP_REAL = device("bor60_primary_pump_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_BOR60_PRIMARY_PUMP),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.npp.PrimaryPumpBlockEntity::new));
    /** Прямоточный парогенератор натрий–вода петли БОР-60 с мембраной на линии сброса. */
    public static final Footprint FP_BOR60_STEAM_GENERATOR = Footprint.tiled(-1, 1, 0, 9, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> BOR60_STEAM_GENERATOR_REAL = device("bor60_steam_generator_real", machine(),
            real(Spec.facing(BlockStateProperties.LIT), FP_BOR60_STEAM_GENERATOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.SteamGeneratorBlockEntity::new));

    /** Блоки БОР-60: корпус считается конструкцией {@code SodiumFastReactor.BOR60}. */
    public static boolean isBor60(net.minecraft.world.level.block.Block b) {
        return b == BOR60_REACTOR_REAL.get() || b == BOR60_IHX_REAL.get() || b == BOR60_PRIMARY_PUMP_REAL.get()
                || b == BOR60_STEAM_GENERATOR_REAL.get();
    }

    /** Блоки ВВЭР-70: корпус считается конструкцией {@code PressurizedWaterReactor.VVER70}. */
    public static boolean isVver70(net.minecraft.world.level.block.Block b) {
        return b == VVER70_REACTOR_REAL.get() || b == VVER70_STEAM_GENERATOR_REAL.get() || b == VVER70_COOLANT_PUMP_REAL.get()
                || b == VVER70_PRESSURIZER_REAL.get();
    }

    /**
     * Кипящий реактор класса Big Rock Point (240 МВт(т)) в реальном масштабе: корпус 2,95 × 9,14 м на пьедестале с
     * приводами СУЗ снизу, площадка у фланца; 5×14×5, контроллер — под осью корпуса (docs/research/bwr-dimensions.md).
     */
    public static final Footprint FP_BWR240_REACTOR = Footprint.tiled(-2, 2, 0, 13, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> BWR240_REACTOR = device("bwr240_reactor", machine(),
            Spec.facing(BlockStateProperties.LIT, BlockStateProperties.OPEN).segments(PcProperties.wholeSegments(FP_BWR240_REACTOR.segments().size()), FP_BWR240_REACTOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.BwrReactorBlockEntity::new));

    /**
     * Реакторная сборка CANDU 6 в реальном масштабе: горизонтальный каландр Ø7,6 × 6 м между торцевыми стенами свода,
     * на торцах по 380 концевых фитингов, сверху площадка СУЗ, на северном торце мост перегрузочной машины; 9×13×15,
     * контроллер — на полу под центром каландра (docs/research/candu-dimensions.md).
     */
    public static final Footprint FP_CANDU6_REACTOR = Footprint.tiled(-4, 4, 0, 12, -8, 6);
    public static final DeferredBlock<PcDeviceBlock> CANDU6_REACTOR = device("candu6_reactor", machine(),
            Spec.facing().segments(PcProperties.wholeSegments(FP_CANDU6_REACTOR.segments().size()), FP_CANDU6_REACTOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.CanduReactorBlockEntity::new));

    // --- CANDU NPD (Rolphton, 1962) в реальном масштабе: 92 МВт(т), 132 канала, мощность — уровнем замедлителя,
    // останов — сбросом D₂O в бак; контроллеры и порты — шапки art/blockbench/core/candu_npd/*.author.js ---
    public static final Footprint FP_NPD_REACTOR = Footprint.tiled(-3, 3, 0, 6, -3, 3);
    public static final DeferredBlock<PcDeviceBlock> NPD_REACTOR_REAL = device("candu_npd_reactor_real", machine(),
            real(Spec.facing(), FP_NPD_REACTOR), FoundryBlock.with(dev.denfry.promptcritical.mod.npp.NpdReactorBlockEntity::new));
    public static final Footprint FP_NPD_FUELLING_MACHINE = Footprint.tiled(-3, 3, 0, 6, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> NPD_FUELLING_MACHINE_REAL = device("candu_npd_fuelling_machine_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_NPD_FUELLING_MACHINE),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.NpdFuellingMachineBlockEntity::new));
    public static final Footprint FP_NPD_BOILER = Footprint.tiled(-3, 3, 0, 5, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> NPD_BOILER_REAL = device("candu_npd_boiler_real", machine(),
            real(Spec.facing(BlockStateProperties.LIT), FP_NPD_BOILER),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.SteamGeneratorBlockEntity::new));
    public static final Footprint FP_NPD_PUMP = Footprint.tiled(-1, 1, 0, 4, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> NPD_PUMP_REAL = device("candu_npd_pump_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_NPD_PUMP),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.npp.PrimaryPumpBlockEntity::new));

    /** Блоки NPD реального масштаба. */
    public static boolean isNpd(net.minecraft.world.level.block.Block b) {
        return b == NPD_REACTOR_REAL.get() || b == NPD_FUELLING_MACHINE_REAL.get() || b == NPD_BOILER_REAL.get()
                || b == NPD_PUMP_REAL.get();
    }

    /**
     * Натриевый быстрый реактор БН-600 в реальном масштабе: бетонная шахта с бассейновым корпусом 12,8 × 12,6 м, на
     * крыше поворотные пробки, приводы СУЗ, три насоса и шесть ПТО; 15×19×15, контроллер — на полу под осью
     * (docs/research/bn600-dimensions.md).
     */
    public static final Footprint FP_BN600_REACTOR = Footprint.tiled(-7, 7, 0, 18, -7, 7);
    public static final DeferredBlock<PcDeviceBlock> BN600_REACTOR = device("bn600_reactor", machine(),
            Spec.facing().segments(PcProperties.wholeSegments(FP_BN600_REACTOR.segments().size()), FP_BN600_REACTOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.SfrReactorBlockEntity::new));

    /**
     * АМ-1 Обнинской АЭС в реальном масштабе: бетонная шахта вокруг графитовой кладки, чугунная плита с 151 головкой
     * канала (23 — СУЗ с сервоприводами) и кольцевые коллекторы; 7×10×7, контроллер — на полу под осью
     * (docs/research/am1-dimensions.md).
     */
    public static final Footprint FP_AM1_REACTOR = Footprint.tiled(-3, 3, 0, 9, -3, 3);
    public static final DeferredBlock<PcDeviceBlock> AM1_REACTOR = device("am1_reactor", machine(),
            Spec.facing().segments(PcProperties.wholeSegments(FP_AM1_REACTOR.segments().size()), FP_AM1_REACTOR),
            FoundryBlock.with(dev.denfry.promptcritical.mod.npp.PowerReactorBlockEntity::new));

    /** Машины реального масштаба с цельной моделью: id блока → id модели (wholemodels/). */
    public static boolean isWholeModel(net.minecraft.world.level.block.Block b) {
        return b == MAINLINE_PUMP_REAL.get() || b == LINE_HEATER_REAL.get() || b == OIL_TANK_REAL.get() || b == OIL_TANK_FLOATING_REAL.get()
                || b == PUMPJACK_REAL.get() || b == THREE_PHASE_SEPARATOR_REAL.get() || b == ROTARY_TABLE_REAL.get() || b == DRAWWORKS_REAL.get() || b == MUD_PUMP_REAL.get() || b == DERRICK_SEGMENT_REAL.get()
                || b == GAS_CENTRIFUGE_REAL.get() || b == CENTRIFUGE_CASCADE_SECTION_REAL.get() || b == FLUORINATOR_REAL.get()
                || b == UF6_CYLINDER_30B_REAL.get() || b == UF6_AUTOCLAVE_REAL.get() || b == PELLET_PRESS_REAL.get()
                || b == SINTERING_FURNACE_REAL.get() || b == FUEL_ROD_WELDER_REAL.get() || b == FUEL_ASSEMBLY_STAND_REAL.get()
                || b == VVER440_FUEL_ASSEMBLY_REAL.get()
                || b == VVER_REACTOR.get() || b == VVER_STEAM_GENERATOR.get() || b == VVER_COOLANT_PUMP.get() || b == VVER_PRESSURIZER.get()
                || isVver70(b) || isBor60(b) || b == VVER70_FUEL_POOL_REAL.get() || b == VVER70_REFUELLING_MACHINE_REAL.get() || b == BWR240_REACTOR.get() || b == CANDU6_REACTOR.get() || b == BN600_REACTOR.get() || b == AM1_REACTOR.get()
                || b == GAS_TURBINE_HEAVY_REAL.get() || b == HRSG_REAL.get() || b == STEAM_REFORMER_REAL.get() || b == AMMONIA_CONVERTER_REAL.get()
                || b == METHANOL_CONVERTER_REAL.get() || b == PYROLYSIS_FURNACE_REAL.get() || b == CHLOR_ALKALI_ELECTROLYSER_REAL.get()
                || b == PVC_REACTOR_REAL.get()
                || b == LANCASHIRE_BOILER.get() || b == HEADFRAME_STEEL.get() || b == MILL_ENGINE.get() || b == WINDING_ENGINE.get()
                || b == GUIBAL_FAN.get() || b == CUPOLA_FURNACE_REAL.get() || b == MINE_DRAINAGE_PUMP_GEARED.get()
                || b == LANCASHIRE_STOKER.get() || b == CRUCIBLE_FURNACE_REAL.get()
                || b == HOT_BLAST_STOVE_REAL.get() || b == BLAST_BLOWER_ENGINE.get()
                || b == SINTER_STRAND_REAL.get() || b == DUST_CATCHER_REAL.get() || b == GAS_EXHAUSTER_REAL.get()
                || b == BYPRODUCT_PLANT_COOLER_REAL.get() || b == BYPRODUCT_PLANT_PRECIPITATOR_REAL.get()
                || b == BYPRODUCT_PLANT_SATURATOR_REAL.get() || b == BYPRODUCT_PLANT_SCRUBBER_REAL.get()
                || b == CAST_HOUSE_MUD_GUN_REAL.get() || b == CAST_HOUSE_DRILL_REAL.get() || b == LADLE_REAL.get()
                || b == SLAG_GRANULATOR_REAL.get()
                || b == PORTAL_MONITOR_REAL.get() || b == HAND_FOOT_MONITOR_REAL.get() || b == HOT_CELL_REAL.get()
                || b == SPENT_FUEL_CASK_REAL.get() || b == CASK_TRANSPORT_CART_REAL.get() || b == DRY_STORAGE_MODULE_REAL.get()
                || b == DEAERATOR_REAL.get() || b == ION_EXCHANGE_COLUMN_REAL.get() || b == SHAFT_GENERATOR_REAL.get()
                || b == ELECTRIC_MOTOR_MV_REAL.get()
                // добыча, обогащение и коксохим реального масштаба
                || b == LONGWALL_SHEARER_REAL.get() || b == COAL_JIG_REAL.get() || b == QUENCH_TOWER_REAL.get()
                || b == POWERED_ROOF_SUPPORT_REAL.get()
                || b == BOF_VESSEL_REAL.get() || b == REHEATING_FURNACE_REAL.get()
                || b == MOLDING_STATION_REAL.get() || b == SHAKEOUT_GRATE_REAL.get()
                || b == MACHINE_LATHE_REAL.get() || b == DRILL_PRESS_REAL.get() || b == MILLING_MACHINE_REAL.get()
                || b == SHAPING_MACHINE_REAL.get() || b == SURFACE_GRINDER_REAL.get()
                || b == DEGASIFICATION_PUMP_REAL.get() || b == FORCED_DRAFT_FAN_REAL.get() || b == INDUCED_DRAFT_FAN_REAL.get()
                || b == MAGNETIC_SEPARATOR_REAL.get() || b == FLOTATION_CELL_REAL.get() || b == ELECTRODE_BOILER_REAL.get()
                || b == H2_ELECTROLYSER_REAL.get() || b == H2_COMPRESSOR_REAL.get() || b == H2_TUBE_BANK_REAL.get()
                || b == H2_GASHOLDER_REAL.get() || b == H2_FUEL_CELL_REAL.get()
                || b == ELECTRIC_ARC_FURNACE_REAL.get() || b == LADLE_STATION_REAL.get() || b == INGOT_MOLD_REAL.get()
                || b == HEAT_TREATMENT_FURNACE_REAL.get() || b == PIPE_WELDER_REAL.get() || b == PIERCING_MILL_REAL.get()
                // углеродная линия реального масштаба
                || b == ACHESON_FURNACE_REAL.get() || b == ELECTRODE_EXTRUDER_REAL.get() || b == BAKING_FURNACE_REAL.get()
                || isSmithyReal(b)
                // цветная металлургия реального масштаба
                || b == ELECTROREFINING_CELL_REAL.get() || b == PEIRCE_SMITH_CONVERTER_REAL.get() || b == REDUCTION_POT_REAL.get()
                || b == BAYER_DIGESTER_REAL.get() || b == ALUMINA_PRECIPITATOR_REAL.get() || b == MATTE_SMELTER_REAL.get()
                || isNpd(b);
    }

    /**
     * Машины с паспортом сборки (18 §18.8.3): паспорт переходит из предмета в блок и обратно при сломе. Пока это
     * машины с моделью износа 13 (OpsMachine); MF6 расширит список.
     */
    public static java.util.Set<DeferredBlock<? extends net.minecraft.world.level.block.Block>> passportMachines() {
        return java.util.Set.of(MINE_DRAINAGE_PUMP, MINE_DRAINAGE_PUMP_GEARED, MAIN_MINE_FAN, GUIBAL_FAN, MINE_HOIST,
                WINDING_ENGINE, STEAM_ENGINE_CYLINDER, SHAFT_GENERATOR, SHAFT_GENERATOR_REAL, ELECTRIC_MOTOR);
    }

    /** Кузница и машиностроение реального масштаба (18 §18.6–18.7). */
    public static boolean isSmithyReal(net.minecraft.world.level.block.Block b) {
        return b == POWER_HAMMER_REAL.get() || b == BLOOMERY_REAL.get() || b == FORGE_HEARTH_REAL.get() || b == CRANK_PRESS_REAL.get()
                || b == WIRE_MILL_REAL.get() || b == SHEET_MILL_REAL.get() || b == NOTCHING_PRESS_REAL.get()
                || b == WINDING_MACHINE_REAL.get() || b == HEATING_FURNACE_REAL.get() || b == HARDENING_FURNACE_REAL.get()
                || b == ASSEMBLY_STAND.get();
    }

    /**
     * Старая серия (спецификация real-scale machines, M4): поставленные работают и выпадают сами, но не крафтятся и
     * скрыты во вкладке творческого режима и в JEI/EMI.
     */
    public static java.util.List<DeferredBlock<? extends net.minecraft.world.level.block.Block>> legacy() {
        // ГЦН и парогенератор старой серии служат ещё АМ-1, BWR и CANDU: в старую серию они уйдут вместе с ними
        return java.util.List.of(PWR_REACTOR, PRESSURIZER, BWR_REACTOR, CANDU_REACTOR, SFR_REACTOR, POWER_REACTOR);
    }

    // --- обогащение, литьё, механический цех (08 §8.3, §8.9, §8.10) ---
    public static final DeferredBlock<PcDeviceBlock> COAL_JIG = device("coal_jig", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(0, 1, 0, 1, 0, 0))),
            KineticMachineBlock.with(ShaftSide.LEFT, CoalJigBlockEntity::new));
    /**
     * Барабанный тяжелосредный сепаратор I1 (08 §8.3): разделение в магнетитовой суспензии, E_p 0,03; 2 × 2 × 2 по
     * модели арт-реестра (барабан вдоль x), вал Create слева.
     */
    public static final DeferredBlock<PcDeviceBlock> DENSE_MEDIUM_SEPARATOR = device("dense_medium_separator", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(0, 1, 0, 1, 0, 1))),
            KineticMachineBlock.with(ShaftSide.LEFT, dev.denfry.promptcritical.mod.foundry.DenseMediumSeparatorBlockEntity::new));
    /**
     * Отсадочная машина Баума реального масштаба на 36 т/ч (08 §8.3, docs/research/coal_jig-dimensions.md): клёпаный
     * бак с двумя отделениями постели, 3 × 3 × 5, загрузка с севера, уголь течёт на юг. Тот же юнит {@code CoalJig}, что
     * у {@link #COAL_JIG}; вал Create — в клетку-порт вентилятора у загрузочного конца
     * ({@link dev.denfry.promptcritical.mod.foundry.CoalJigRealBlock#PORT}).
     */
    public static final Footprint FP_COAL_JIG_REAL = Footprint.tiled(-1, 1, 0, 2, 0, 4);
    public static final DeferredBlock<PcDeviceBlock> COAL_JIG_REAL = device("coal_jig_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_COAL_JIG_REAL.segments().size()), FP_COAL_JIG_REAL),
            dev.denfry.promptcritical.mod.foundry.CoalJigRealBlock.create());
    public static final DeferredBlock<PcDeviceBlock> CUPOLA_FURNACE = device("cupola_furnace", lit(brick()),
            Spec.of(BlockStateProperties.LIT).footprint(FP_TALL3), KineticMachineBlock.with(ShaftSide.X_AXIS, CupolaBlockEntity::new));
    /**
     * Вагранка реального масштаба: 24-дюймовая вагранка Кирка (1899) на чугунных стойках, 3 × 8 × 4 с площадкой
     * колошника (08 §8.9, docs/research/cupola-dimensions.md). Тот же юнит симуляции, что у {@link #CUPOLA_FURNACE}.
     */
    public static final Footprint FP_CUPOLA_FURNACE_REAL = Footprint.tiled(-1, 1, 0, 7, 0, 3);
    public static final DeferredBlock<PcDeviceBlock> CUPOLA_FURNACE_REAL = device("cupola_furnace_real", lit(brick()),
            Spec.facing(BlockStateProperties.LIT).segments(PcProperties.wholeSegments(FP_CUPOLA_FURNACE_REAL.segments().size()),
                    FP_CUPOLA_FURNACE_REAL), dev.denfry.promptcritical.mod.foundry.CupolaRealBlock::create);
    public static final DeferredBlock<PcDeviceBlock> CRUCIBLE_FURNACE = device("crucible_furnace", lit(brick()), Spec.facing(BlockStateProperties.LIT),
            FoundryBlock.with(CrucibleBlockEntity::new));
    /** Тигельная печь реального масштаба: коксовая яма 2×2×2 в полу со стоком и трубкой (crucible_furnace-dimensions.md). */
    public static final Footprint FP_CRUCIBLE_FURNACE_REAL = Footprint.tiled(0, 1, -1, 0, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> CRUCIBLE_FURNACE_REAL = device("crucible_furnace_real", lit(brick()),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_CRUCIBLE_FURNACE_REAL),
            FoundryBlock.with(CrucibleBlockEntity::new));
    // ручная ступень машиностроения (18 §18.6.1–18.6.4, §18.7): сыродутный горн, кузнечный горн, наковальня
    public static final DeferredBlock<PcDeviceBlock> BLOOMERY = device("bloomery", lit(brick()), Spec.facing(BlockStateProperties.LIT),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.BloomeryBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> FORGE_HEARTH = device("forge_hearth", lit(brick()), Spec.facing(BlockStateProperties.LIT),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.ForgeHearthBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> SMITHING_ANVIL = device("smithing_anvil", machine(), Spec.facing(),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.SmithingAnvilBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> DRAW_PLATE = device("draw_plate", machine(), Spec.facing(),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.DrawPlateBlockEntity::new));
    // сварка (18 §18.6.10): ацетиленовый генератор и сварочный пост (дуга от сети 0,4 кВ или пламя ацетилена)
    public static final DeferredBlock<PcDeviceBlock> ACETYLENE_GENERATOR = device("acetylene_generator", machine(), Spec.facing(),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.AcetyleneGeneratorBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> WELDING_POST = device("welding_post", machine(), Spec.facing(),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.WeldingPostBlockEntity::new));
    // механизированная ступень (18 §18.7): молот и пресс на валу Create, волочильный стан, камерные печи
    public static final DeferredBlock<PcDeviceBlock> POWER_HAMMER = device("power_hammer", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.manufacturing.PowerHammerBlockEntity::hammer));
    public static final DeferredBlock<PcDeviceBlock> CRANK_PRESS = device("crank_press", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.manufacturing.PowerHammerBlockEntity::press));
    public static final DeferredBlock<PcDeviceBlock> WIRE_MILL = device("wire_mill", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.LEFT, dev.denfry.promptcritical.mod.manufacturing.WireMillBlockEntity::new));
    // электротехника (18 §18.6.8–18.6.9, MF4): листовой стан, пазовырубной пресс, намоточный станок
    public static final DeferredBlock<PcDeviceBlock> SHEET_MILL = device("sheet_mill", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.LEFT, dev.denfry.promptcritical.mod.manufacturing.SheetMillBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> NOTCHING_PRESS = device("notching_press", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.manufacturing.NotchingPressBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> WINDING_MACHINE = device("winding_machine", machine(), Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.LEFT, dev.denfry.promptcritical.mod.manufacturing.WindingMachineBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> HEATING_FURNACE = device("heating_furnace", lit(brick()), Spec.facing(BlockStateProperties.LIT),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.SmithyFurnaceBlockEntity::heating));
    public static final DeferredBlock<PcDeviceBlock> HARDENING_FURNACE = device("hardening_furnace", lit(brick()), Spec.facing(BlockStateProperties.LIT),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.SmithyFurnaceBlockEntity::hardening));

    // кузница и машиностроение реального масштаба (18 §18.6–18.7): цельные модели, те же BE, что у старых блоков;
    // вал Create входит в контроллер с той же стороны, что у старой машины (контроллер — клетка привода)
    /** Пневматический молот 2 cwt: колонна с двумя цилиндрами, шабот перед ней (клетка z −1), вал — в западную грань. */
    public static final Footprint FP_POWER_HAMMER_REAL = Footprint.tiled(0, 0, 0, 2, -1, 0);
    public static final DeferredBlock<PcDeviceBlock> POWER_HAMMER_REAL = device("power_hammer_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_POWER_HAMMER_REAL),
            KineticMachineBlock.with(ShaftSide.LEFT, dev.denfry.promptcritical.mod.manufacturing.PowerHammerBlockEntity::hammer));
    /** Сыродутный горн 1,7 м с парой мехов на западе. */
    public static final Footprint FP_BLOOMERY_REAL = Footprint.tiled(-1, 0, 0, 1, 0, 0);
    public static final DeferredBlock<PcDeviceBlock> BLOOMERY_REAL = device("bloomery_real", lit(brick()),
            real(Spec.facing(BlockStateProperties.LIT), FP_BLOOMERY_REAL),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.BloomeryBlockEntity::new));
    /**
     * Сборочный стенд (18 §18.8.2): чугунная плита с Т-пазами 3 × 3 м, портальная таль и балансировочные опоры;
     * контроллер — северо-западный нижний угол.
     */
    public static final Footprint FP_ASSEMBLY_STAND = Footprint.tiled(0, 2, 0, 2, 0, 2);
    public static final DeferredBlock<PcDeviceBlock> ASSEMBLY_STAND = device("assembly_stand", machine(),
            real(Spec.facing(), FP_ASSEMBLY_STAND),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.AssemblyStandBlockEntity::new));
    /** Кузнечный горн с колпаком, трубой 3 м и большими мехами на востоке. */
    public static final Footprint FP_FORGE_HEARTH_REAL = Footprint.tiled(0, 1, 0, 2, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> FORGE_HEARTH_REAL = device("forge_hearth_real", lit(brick()),
            real(Spec.facing(BlockStateProperties.LIT), FP_FORGE_HEARTH_REAL),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.ForgeHearthBlockEntity::new));
    /** Открытый наклоняемый кривошипный пресс 60 т; вал — в заднюю грань, ремнём к маховику. */
    public static final Footprint FP_CRANK_PRESS_REAL = Footprint.tiled(0, 0, 0, 2, -1, 0);
    public static final DeferredBlock<PcDeviceBlock> CRANK_PRESS_REAL = device("crank_press_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_CRANK_PRESS_REAL),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.manufacturing.PowerHammerBlockEntity::press));
    /** Волочильный стан с барабаном; вал — в западную грань задней клетки. */
    public static final Footprint FP_WIRE_MILL_REAL = Footprint.tiled(0, 0, 0, 1, -1, 0);
    public static final DeferredBlock<PcDeviceBlock> WIRE_MILL_REAL = device("wire_mill_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_WIRE_MILL_REAL),
            KineticMachineBlock.with(ShaftSide.LEFT, dev.denfry.promptcritical.mod.manufacturing.WireMillBlockEntity::new));
    /** Двухвалковый листовой стан холодной прокатки; вал — в западную грань контроллера, как у старого. */
    public static final Footprint FP_SHEET_MILL_REAL = Footprint.tiled(0, 1, 0, 1, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> SHEET_MILL_REAL = device("sheet_mill_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_SHEET_MILL_REAL),
            KineticMachineBlock.with(ShaftSide.LEFT, dev.denfry.promptcritical.mod.manufacturing.SheetMillBlockEntity::new));
    /** Пазовырубной пресс; вал — в заднюю грань контроллера, как у старого. */
    public static final Footprint FP_NOTCHING_PRESS_REAL = Footprint.tiled(0, 0, 0, 1, -1, 0);
    public static final DeferredBlock<PcDeviceBlock> NOTCHING_PRESS_REAL = device("notching_press_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_NOTCHING_PRESS_REAL),
            KineticMachineBlock.with(ShaftSide.BACK, dev.denfry.promptcritical.mod.manufacturing.NotchingPressBlockEntity::new));
    /** Намоточный станок; вал — в западную грань контроллера, как у старого. */
    public static final Footprint FP_WINDING_MACHINE_REAL = Footprint.tiled(0, 1, 0, 1, 0, 0);
    public static final DeferredBlock<PcDeviceBlock> WINDING_MACHINE_REAL = device("winding_machine_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_WINDING_MACHINE_REAL),
            KineticMachineBlock.with(ShaftSide.LEFT, dev.denfry.promptcritical.mod.manufacturing.WindingMachineBlockEntity::new));
    /** Нагревательная печь кузницы на угле с подъёмной дверью и трубой 4 м. */
    public static final Footprint FP_HEATING_FURNACE_REAL = Footprint.tiled(0, 1, 0, 3, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> HEATING_FURNACE_REAL = device("heating_furnace_real", lit(brick()),
            real(Spec.facing(BlockStateProperties.LIT), FP_HEATING_FURNACE_REAL),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.SmithyFurnaceBlockEntity::heating));
    /** Муфельная закалочная печь с закалочным баком на востоке. */
    public static final Footprint FP_HARDENING_FURNACE_REAL = Footprint.tiled(0, 1, 0, 1, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> HARDENING_FURNACE_REAL = device("hardening_furnace_real", lit(brick()),
            real(Spec.facing(BlockStateProperties.LIT), FP_HARDENING_FURNACE_REAL),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.manufacturing.SmithyFurnaceBlockEntity::hardening));

    /** Объём цельной модели: один сегмент — {@code footprint}, больше — свойство {@code segment} по сегментам. */
    /** Объём качалки реального масштаба: x −4…4, y 0…6, z −1…1 без колонны x 4, y 0…2 (устье скважины). */
    private static Footprint pumpjackRealFootprint() {
        java.util.List<Segment> s = new java.util.ArrayList<>(Footprint.tiled(-4, 3, 0, 6, -1, 1).segments());
        s.add(new Segment(4, 4, 0, 0, 0, -1, 1, -1, 1));
        s.add(new Segment(4, 6, 0, 0, 0, 0, 0, -1, 1));
        return Footprint.of(s.toArray(Segment[]::new));
    }

    /** Корпус подогревателя и колонна дымовой трубы (−4, 4…8, 0): сегменты трубы — не дальше ±1 от якоря. */
    /**
     * Насосный агрегат 6 × 2 × 3: x −2…2 сеткой, столбец хвостовика двигателя (x 3) — отдельным сегментом с якорем
     * наверху (3, 1, 0), чтобы клетка вала (3, 0, 0) была частью, а не якорем: якорь не становится портом вала.
     */
    private static Footprint mainlinePumpRealFootprint() {
        java.util.List<Segment> s = new java.util.ArrayList<>(Footprint.tiled(-2, 2, 0, 1, -1, 1).segments());
        s.add(new Segment(3, 1, 0, 0, 0, -1, 0, -1, 1));
        return Footprint.of(s.toArray(Segment[]::new));
    }

    private static Footprint lineHeaterRealFootprint() {
        java.util.List<Segment> s = new java.util.ArrayList<>(Footprint.tiled(-5, 5, 0, 3, -1, 1).segments());
        s.add(new Segment(-4, 5, 0, 0, 0, -1, 1, 0, 0));
        s.add(new Segment(-4, 8, 0, 0, 0, -1, 0, 0, 0));
        return Footprint.of(s.toArray(Segment[]::new));
    }

    private static Spec real(Spec spec, Footprint fp) {
        int n = fp.segments().size();
        return n == 1 ? spec.footprint(fp) : spec.segments(PcProperties.wholeSegments(n), fp);
    }
    public static final DeferredBlock<PcDeviceBlock> SAND_MOLD = device("sand_mold",
            Properties.of().mapColor(MapColor.SAND).strength(0.8f).sound(SoundType.SAND).noOcclusion(), Spec.of(PcProperties.MOLD_STAGE),
            SandMoldBlock.factory());
    public static final DeferredBlock<PcDeviceBlock> MOLDING_STATION = device("molding_station", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_WIDE2), KineticMachineBlock.with(ShaftSide.LEFT, MoldingStationBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> SHAKEOUT_GRATE = device("shakeout_grate", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(0, 1, 0, 0, 0, 1))),
            KineticMachineBlock.with(ShaftSide.LEFT, ShakeoutGrateBlockEntity::new));
    /**
     * Формовочная машина реального масштаба: встряхивающе-прессовая с поворотной траверсой 1,9 м, привод с компрессором
     * на западе, бункер песка с затвором и лотком на востоке (08 §8.9). Тот же BE, что {@link #MOLDING_STATION}; вал
     * Create — в западную грань контроллера, как у старой машины.
     */
    public static final Footprint FP_MOLDING_STATION_REAL = Footprint.of(Segment.box(0, 1, 0, 1, 0, 0));
    public static final DeferredBlock<PcDeviceBlock> MOLDING_STATION_REAL = device("molding_station_real", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_MOLDING_STATION_REAL),
            KineticMachineBlock.with(ShaftSide.LEFT, MoldingStationBlockEntity::new));
    /**
     * Выбивная решётка реального масштаба: настил 1,5 × 1,6 м на четырёх пружинах над песочной ямой, вибратор на западе
     * за кожухом ремня, боковой отсос пыли на востоке (08 §8.9). Тот же BE, что {@link #SHAKEOUT_GRATE}. Объём — как
     * клетки модели: над западной половиной настила пусто, туда ставят формы ({@code tops()} — клетки над объёмом).
     */
    public static final Footprint FP_SHAKEOUT_GRATE_REAL = Footprint.of(Segment.box(0, 1, 0, 0, 0, 1),
            Segment.box(0, 0, 0, 0, 0, 1).at(1, 1, 0));
    public static final DeferredBlock<PcDeviceBlock> SHAKEOUT_GRATE_REAL = device("shakeout_grate_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_SHAKEOUT_GRATE_REAL.segments().size()),
                    FP_SHAKEOUT_GRATE_REAL),
            KineticMachineBlock.with(ShaftSide.LEFT, ShakeoutGrateBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> MACHINE_LATHE = device("machine_lathe", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_WIDE2), KineticMachineBlock.with(ShaftSide.LEFT, MachineToolBlockEntity::lathe));
    public static final DeferredBlock<PcDeviceBlock> DRILL_PRESS = device("drill_press", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_TALL2), KineticMachineBlock.with(ShaftSide.BACK, MachineToolBlockEntity::drillPress));
    // станочный парк (плейсхолдеры арта): фрезерный 1×2×1, строгальный и плоскошлифовальный 2×1×1; вал слева
    public static final DeferredBlock<PcDeviceBlock> MILLING_MACHINE = device("milling_machine", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_TALL2),
            KineticMachineBlock.with(ShaftSide.LEFT, ProductionToolBlockEntity::milling));
    public static final DeferredBlock<PcDeviceBlock> SHAPING_MACHINE = device("shaping_machine", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_WIDE2), KineticMachineBlock.with(ShaftSide.LEFT, ProductionToolBlockEntity::shaper));
    public static final DeferredBlock<PcDeviceBlock> SURFACE_GRINDER = device("surface_grinder", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_WIDE2),
            KineticMachineBlock.with(ShaftSide.LEFT, ProductionToolBlockEntity::grinder));
    /**
     * Объём станка под контрприводом x 0…x1, y 0…2, z 0…z1 (x1 ≤ 2, z1 ≤ 1): нижний ряд — сегмент контроллера, два
     * верхних — сегмент с якорем в (0, 1, 0), чтобы клетка контрпривода (0, 2, zc) не была якорем и стала портом вала
     * ({@link Footprint#tiled} сделал бы её якорем); третья колонна токарного (x 2) — свой сегмент.
     */
    private static Footprint shopFootprint(int x1, int z1) {
        int x = Math.min(1, x1);
        java.util.List<Segment> s = new java.util.ArrayList<>(java.util.List.of(new Segment(0, 0, 0, 0, x, 0, 0, 0, z1),
                new Segment(0, 1, 0, 0, x, 0, 1, 0, z1)));
        if (x1 == 2) s.add(new Segment(2, 1, 0, 0, 0, -1, 1, 0, z1));
        return Footprint.of(s.toArray(Segment[]::new));
    }

    /**
     * Станочный цех I0 реального масштаба (08 §8.10, art/blockbench/machine_shop/real/machine_shop_real.author.js): станки
     * около 1900 года, каждый под своим контрприводом на двух стойках с ремнём на ступенчатый шкив; контроллер — у
     * западного конца, вал Create — в западную грань клетки контрпривода. Тот же BE и юнит, что у старой серии.
     */
    /** токарно-винторезный 16″, 3 × 3 × 1. */
    public static final Footprint FP_MACHINE_LATHE_REAL = shopFootprint(2, 0);
    public static final DeferredBlock<PcDeviceBlock> MACHINE_LATHE_REAL = device("machine_lathe_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_MACHINE_LATHE_REAL.segments().size()), FP_MACHINE_LATHE_REAL),
            dev.denfry.promptcritical.mod.foundry.PortKineticMachineBlock.with(new BlockPos(0, 2, 0), MachineToolBlockEntity::lathe));
    /** вертикально-сверлильный 24″, 1 × 3 × 1. */
    public static final Footprint FP_DRILL_PRESS_REAL = shopFootprint(0, 0);
    public static final DeferredBlock<PcDeviceBlock> DRILL_PRESS_REAL = device("drill_press_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_DRILL_PRESS_REAL.segments().size()), FP_DRILL_PRESS_REAL),
            dev.denfry.promptcritical.mod.foundry.PortKineticMachineBlock.with(new BlockPos(0, 2, 0), MachineToolBlockEntity::drillPress));
    /** горизонтально-фрезерный консольный, 2 × 3 × 2. */
    public static final Footprint FP_MILLING_MACHINE_REAL = shopFootprint(1, 1);
    public static final DeferredBlock<PcDeviceBlock> MILLING_MACHINE_REAL = device("milling_machine_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_MILLING_MACHINE_REAL.segments().size()), FP_MILLING_MACHINE_REAL),
            dev.denfry.promptcritical.mod.foundry.PortKineticMachineBlock.with(new BlockPos(0, 2, 1), ProductionToolBlockEntity::milling));
    /** поперечно-строгальный 16″, 2 × 3 × 1. */
    public static final Footprint FP_SHAPING_MACHINE_REAL = shopFootprint(1, 0);
    public static final DeferredBlock<PcDeviceBlock> SHAPING_MACHINE_REAL = device("shaping_machine_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_SHAPING_MACHINE_REAL.segments().size()), FP_SHAPING_MACHINE_REAL),
            dev.denfry.promptcritical.mod.foundry.PortKineticMachineBlock.with(new BlockPos(0, 2, 0), ProductionToolBlockEntity::shaper));
    /** плоскошлифовальный, 2 × 3 × 1. */
    public static final Footprint FP_SURFACE_GRINDER_REAL = shopFootprint(1, 0);
    public static final DeferredBlock<PcDeviceBlock> SURFACE_GRINDER_REAL = device("surface_grinder_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_SURFACE_GRINDER_REAL.segments().size()), FP_SURFACE_GRINDER_REAL),
            dev.denfry.promptcritical.mod.foundry.PortKineticMachineBlock.with(new BlockPos(0, 2, 0), ProductionToolBlockEntity::grinder));

    // --- коксохим и домна (08 §8.4–8.5, этап 10 M3) ---
    public static final DeferredBlock<PcDeviceBlock> COKE_OVEN = device("coke_oven", brick().pushReaction(PushReaction.BLOCK),
            Spec.of(PcProperties.OVEN_STATE, PcProperties.CELL_LEVEL, PcProperties.CELL_DOOR, BlockStateProperties.HORIZONTAL_AXIS),
            CokeOvenBlock::create);
    public static final DeferredBlock<dev.denfry.promptcritical.mod.ironworks.CokeBatteryWallBlock> COKE_BATTERY_WALL = withItem(
            BLOCKS.registerBlock("coke_battery_wall", p -> dev.denfry.promptcritical.mod.ironworks.CokeBatteryWallBlock.create(p,
                    Spec.of(PcProperties.HOT, PcProperties.CELL_LEVEL, PcProperties.CELL_DOOR, BlockStateProperties.HORIZONTAL_AXIS)),
                    brick().mapColor(MapColor.TERRACOTTA_WHITE).pushReaction(PushReaction.BLOCK)));
    public static final DeferredBlock<GasMainBlock> GAS_COLLECTOR_MAIN = withItem(BLOCKS.registerBlock("gas_collector_main",
            GasMainBlock::create, machine()));
    public static final DeferredBlock<PcBlock> COKE_PUSHER_RAM = block("coke_pusher_ram", movable(), Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> GAS_EXHAUSTER = device("gas_exhauster", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(0, 1, 0, 1, 0, 0))),
            KineticMachineBlock.with(ShaftSide.FRONT, GasExhausterBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> BYPRODUCT_PLANT = device("byproduct_plant", machine(),
            Spec.facing(PcProperties.BYPRODUCT_KIND).footprint(Footprint.of(Segment.box(0, 1, -1, 1, 0, 1))),
            FoundryBlock.with(ByproductPlantBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> QUENCH_TOWER = device("quench_tower", brick().mapColor(MapColor.STONE),
            Spec.facing(PcProperties.RUNNING).footprint(FP_CUBE3), FoundryBlock.with(QuenchTowerBlockEntity::new));
    /**
     * Башня мокрого тушения кокса реального масштаба (08 §8.4.3, docs/research/quench_tower-dimensions.md): камера
     * орошения 3 × 3 без дна над путём тушильного вагона, стальная труба 2,5 × 2,5 м с жалюзи, 3 × 12 × 3. Тот же BE,
     * что у {@link #QUENCH_TOWER}: вагон стоит в той же зоне под башней, вода — с запада, лоток — с востока.
     */
    public static final Footprint FP_QUENCH_TOWER_REAL = Footprint.tiled(-1, 1, -1, 10, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> QUENCH_TOWER_REAL = device("quench_tower_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_QUENCH_TOWER_REAL.segments().size()),
                    FP_QUENCH_TOWER_REAL), FoundryBlock.with(QuenchTowerBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> ELECTRODE_EXTRUDER = device("electrode_extruder", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 0, 0, 0))),
            KineticMachineBlock.with(ShaftSide.FRONT, ElectrodeExtruderBlockEntity::new));
    /**
     * Горизонтальный гидравлический электродный пресс реального масштаба (08 §8.4.5,
     * art/blockbench/coke/electrode_extruder_real.author.js): 7 × 2 × 2, ось пресса вдоль x, мундштук на западе. Тот же BE
     * и двойник, что у {@link #ELECTRODE_EXTRUDER}; вал Create — в северную грань контроллера.
     */
    public static final Footprint FP_ELECTRODE_EXTRUDER_REAL = Footprint.tiled(-3, 3, 0, 1, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> ELECTRODE_EXTRUDER_REAL = device("electrode_extruder_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_ELECTRODE_EXTRUDER_REAL.segments().size()),
                    FP_ELECTRODE_EXTRUDER_REAL), KineticMachineBlock.with(ShaftSide.FRONT, ElectrodeExtruderBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> BAKING_FURNACE = device("baking_furnace", lit(brick()),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_FURNACE3), FoundryBlock.with(BakingFurnaceBlockEntity::new));
    /**
     * Камера обжиговой печи электродов реального масштаба (08 §8.4.5, art/blockbench/coke/baking_furnace_real.author.js):
     * 5 × 4 × 4, газ — в коллектор с запада, дымовые газы — на юг к трубе, электроды — сверху под крышкой. Тот же BE
     * и двойник, что у {@link #BAKING_FURNACE}.
     */
    public static final Footprint FP_BAKING_FURNACE_REAL = Footprint.tiled(-2, 2, 0, 3, 0, 3);
    public static final DeferredBlock<PcDeviceBlock> BAKING_FURNACE_REAL = device("baking_furnace_real", lit(brick()),
            Spec.facing(BlockStateProperties.LIT).segments(PcProperties.wholeSegments(FP_BAKING_FURNACE_REAL.segments().size()),
                    FP_BAKING_FURNACE_REAL), FoundryBlock.with(BakingFurnaceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> MAGNETIC_SEPARATOR = device("magnetic_separator", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_WIDE2), KineticMachineBlock.with(ShaftSide.LEFT, MagneticSeparatorBlockEntity::new));
    /**
     * Барабанный мокрый магнитный сепаратор реального масштаба (тип ПБМ-90/250), 4 × 2 × 2
     * (art/blockbench/ore_processing/magnetic_separator_real.author.js). Тот же BE, что {@link #MAGNETIC_SEPARATOR}; вал
     * Create — в западную грань клетки (−2, 1, 0) у червячного редуктора.
     */
    public static final Footprint FP_MAGNETIC_SEPARATOR_REAL = Footprint.tiled(-2, 1, 0, 1, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> MAGNETIC_SEPARATOR_REAL = device("magnetic_separator_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_MAGNETIC_SEPARATOR_REAL.segments().size()),
                    FP_MAGNETIC_SEPARATOR_REAL),
            dev.denfry.promptcritical.mod.foundry.PortedKineticMachineBlock.with(new BlockPos(-2, 1, 0),
                    net.minecraft.core.Direction.Axis.X, MagneticSeparatorBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> SINTER_STRAND = device("sinter_strand", lit(machine()),
            Spec.facing(PcProperties.RUNNING, BlockStateProperties.LIT).footprint(FP_FURNACE3), SinterStrandBlock::create);
    public static final DeferredBlock<FurnacePartBlock> BLAST_FURNACE_SHELL = withItem(BLOCKS.registerBlock("blast_furnace_shell",
            p -> FurnacePartBlock.create(p, Spec.of()), shell()));
    public static final DeferredBlock<FurnacePartBlock> BLAST_FURNACE_TUYERE = withItem(BLOCKS.registerBlock("blast_furnace_tuyere",
            p -> FurnacePartBlock.create(p, Spec.facing(PcProperties.BURNT)), shell().noOcclusion()));
    public static final DeferredBlock<FurnacePartBlock> BLAST_FURNACE_TAPHOLE = withItem(BLOCKS.registerBlock("blast_furnace_taphole",
            p -> FurnacePartBlock.create(p, Spec.facing(BlockStateProperties.OPEN)),
            shell().noOcclusion().lightLevel(s -> s.getValue(BlockStateProperties.OPEN) ? 12 : 0)));
    public static final DeferredBlock<PcDeviceBlock> BLAST_FURNACE_CONTROLLER = device("blast_furnace_controller", machine(),
            Spec.facing(PcProperties.ALARM), FoundryBlock.with(BlastFurnaceControllerBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> BLAST_FURNACE_TOP = device("blast_furnace_top", machine(),
            Spec.of().footprint(FP_FURNACE3), FoundryBlock.with(BlastFurnaceTopBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> HOT_BLAST_STOVE = device("hot_blast_stove", shell().noOcclusion(),
            Spec.facing().segments(PcProperties.STOVE_SEGMENT, Footprint.of(CUBE3, CUBE3.at(0, 3, 0), CUBE3.at(0, 6, 0))),
            FoundryBlock.with(HotBlastStoveBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> BLAST_BLOWER = device("blast_blower", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(0, 1, 0, 1, 0, 1))),
            KineticMachineBlock.with(ShaftSide.FRONT, BlastBlowerBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> DUST_CATCHER = device("dust_catcher", machine(),
            Spec.facing().footprint(Footprint.of(Segment.box(0, 1, -1, 1, 0, 1))), FoundryBlock.with(DustCatcherBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> CAST_HOUSE_MACHINE = device("cast_house_machine", machine(),
            Spec.facing(PcProperties.CAST_HOUSE_KIND).footprint(FP_WIDE2), FoundryBlock.with(CastHouseMachineBlockEntity::new));
    public static final DeferredBlock<IronRunnerBlock> IRON_RUNNER = withItem(BLOCKS.registerBlock("iron_runner", IronRunnerBlock::create,
            brick().pushReaction(PushReaction.BLOCK).lightLevel(s -> s.getValue(PcProperties.FILLED) ? 12 : 0)));
    public static final DeferredBlock<PcDeviceBlock> LADLE = device("ladle", movable().lightLevel(s -> s.hasProperty(PcProperties.FILLED)
            && s.getValue(PcProperties.FILLED) ? 10 : 0), Spec.facing(PcProperties.FILLED, PcProperties.HOT)
            .footprint(Footprint.of(Segment.box(0, 1, 0, 1, 0, 1))), FoundryBlock.with(LadleBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> SLAG_GRANULATOR = device("slag_granulator", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_WIDE2), FoundryBlock.with(SlagGranulatorBlockEntity::new));

    // --- доменный цех реального масштаба (08 §8.5): те же юниты, что у старой серии ---
    public static final DeferredBlock<FurnacePartBlock> BLAST_FURNACE_TAPHOLE_REAL = withItem(BLOCKS.registerBlock("blast_furnace_taphole_real",
            p -> FurnacePartBlock.create(p, Spec.facing(BlockStateProperties.OPEN)),
            shell().noOcclusion().lightLevel(s -> s.getValue(BlockStateProperties.OPEN) ? 12 : 0)));
    public static final DeferredBlock<PcDeviceBlock> BLAST_FURNACE_CONTROLLER_REAL = device("blast_furnace_controller_real", machine(),
            Spec.facing(PcProperties.ALARM), FoundryBlock.with(BlastFurnaceControllerBlockEntity::new));
    public static final Footprint FP_HOT_BLAST_STOVE_REAL = Footprint.tiled(-2, 2, 0, 13, 0, 4);
    public static final DeferredBlock<PcDeviceBlock> HOT_BLAST_STOVE_REAL = device("hot_blast_stove_real", lit(shell()),
            Spec.facing(BlockStateProperties.LIT, PcProperties.RUNNING)
                    .segments(PcProperties.wholeSegments(FP_HOT_BLAST_STOVE_REAL.segments().size()), FP_HOT_BLAST_STOVE_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.ironworks.HotBlastStoveRealBlockEntity::new));
    public static final Footprint FP_BLAST_BLOWER_ENGINE = Footprint.tiled(0, 6, 0, 2, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> BLAST_BLOWER_ENGINE = device("blast_blower_engine", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_BLAST_BLOWER_ENGINE.segments().size()), FP_BLAST_BLOWER_ENGINE),
            dev.denfry.promptcritical.mod.ironworks.BlastBlowerEngineBlock::create);
    // агломерация, газоочистка, улавливание и литейный двор реального масштаба (08 §8.4–8.5): логика старой серии
    public static final Footprint FP_SINTER_STRAND_REAL = Footprint.tiled(-1, 1, 0, 2, 0, 8);
    public static final DeferredBlock<PcDeviceBlock> SINTER_STRAND_REAL = device("sinter_strand_real", lit(machine()),
            Spec.facing(PcProperties.RUNNING, BlockStateProperties.LIT)
                    .segments(PcProperties.wholeSegments(FP_SINTER_STRAND_REAL.segments().size()), FP_SINTER_STRAND_REAL),
            dev.denfry.promptcritical.mod.ironworks.RealShaftBlock.with(dev.denfry.promptcritical.mod.ironworks.SinterStrandRealBlockEntity.SHAFT_PORT, dev.denfry.promptcritical.mod.ironworks.SinterStrandRealBlockEntity::new));
    public static final Footprint FP_DUST_CATCHER_REAL = Footprint.tiled(-1, 1, 0, 9, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> DUST_CATCHER_REAL = device("dust_catcher_real", machine(),
            Spec.facing().segments(PcProperties.wholeSegments(FP_DUST_CATCHER_REAL.segments().size()), FP_DUST_CATCHER_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.ironworks.DustCatcherRealBlockEntity::new));
    public static final Footprint FP_GAS_EXHAUSTER_REAL = Footprint.tiled(0, 2, 0, 2, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> GAS_EXHAUSTER_REAL = device("gas_exhauster_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_GAS_EXHAUSTER_REAL.segments().size()), FP_GAS_EXHAUSTER_REAL),
            dev.denfry.promptcritical.mod.ironworks.RealShaftBlock.with(dev.denfry.promptcritical.mod.ironworks.GasExhausterRealBlockEntity.SHAFT_PORT, dev.denfry.promptcritical.mod.ironworks.GasExhausterRealBlockEntity::new));
    public static final Footprint FP_BYPRODUCT_COOLER_REAL = Footprint.tiled(-1, 1, 0, 9, -1, 1);
    public static final Footprint FP_BYPRODUCT_PRECIPITATOR_REAL = Footprint.tiled(-1, 1, 0, 8, -1, 1);
    public static final Footprint FP_BYPRODUCT_SATURATOR_REAL = Footprint.tiled(-1, 1, 0, 3, -1, 1);
    public static final Footprint FP_BYPRODUCT_SCRUBBER_REAL = Footprint.tiled(-1, 1, 0, 15, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> BYPRODUCT_PLANT_COOLER_REAL = byproductReal("cooler", FP_BYPRODUCT_COOLER_REAL);
    public static final DeferredBlock<PcDeviceBlock> BYPRODUCT_PLANT_PRECIPITATOR_REAL = byproductReal("precipitator", FP_BYPRODUCT_PRECIPITATOR_REAL);
    public static final DeferredBlock<PcDeviceBlock> BYPRODUCT_PLANT_SATURATOR_REAL = byproductReal("saturator", FP_BYPRODUCT_SATURATOR_REAL);
    public static final DeferredBlock<PcDeviceBlock> BYPRODUCT_PLANT_SCRUBBER_REAL = byproductReal("scrubber", FP_BYPRODUCT_SCRUBBER_REAL);
    public static final Footprint FP_CAST_HOUSE_MACHINE_REAL = Footprint.tiled(-1, 1, 0, 2, 0, 2);
    public static final DeferredBlock<PcDeviceBlock> CAST_HOUSE_MUD_GUN_REAL = castHouseReal("cast_house_mud_gun_real");
    public static final DeferredBlock<PcDeviceBlock> CAST_HOUSE_DRILL_REAL = castHouseReal("cast_house_drill_real");
    public static final Footprint FP_LADLE_REAL = Footprint.tiled(-1, 1, 0, 2, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> LADLE_REAL = device("ladle_real", machine().lightLevel(s -> s.hasProperty(PcProperties.FILLED)
            && s.getValue(PcProperties.FILLED) ? 10 : 0), Spec.facing(PcProperties.FILLED, PcProperties.HOT)
            .segments(PcProperties.wholeSegments(FP_LADLE_REAL.segments().size()), FP_LADLE_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.ironworks.LadleRealBlockEntity::new));
    public static final Footprint FP_SLAG_GRANULATOR_REAL = Footprint.tiled(-1, 1, 0, 3, 0, 3);
    public static final DeferredBlock<PcDeviceBlock> SLAG_GRANULATOR_REAL = device("slag_granulator_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_SLAG_GRANULATOR_REAL.segments().size()), FP_SLAG_GRANULATOR_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.ironworks.SlagGranulatorRealBlockEntity::new));

    private static DeferredBlock<PcDeviceBlock> byproductReal(String kind, Footprint fp) {
        return device("byproduct_plant_" + kind + "_real", machine(),
                Spec.facing().segments(PcProperties.wholeSegments(fp.segments().size()), fp),
                FoundryBlock.with(dev.denfry.promptcritical.mod.ironworks.ByproductPlantRealBlockEntity::new));
    }

    private static DeferredBlock<PcDeviceBlock> castHouseReal(String id) {
        return device(id, machine(), Spec.facing().segments(PcProperties.wholeSegments(FP_CAST_HOUSE_MACHINE_REAL.segments().size()),
                FP_CAST_HOUSE_MACHINE_REAL), FoundryBlock.with(dev.denfry.promptcritical.mod.ironworks.CastHouseMachineRealBlockEntity::new));
    }

    // --- сталь, прокат, трубы, ВРУ (08 §8.6–8.7, §8.11, этап 10б M3) ---
    public static final DeferredBlock<PcDeviceBlock> BOF_VESSEL = device("bof_vessel", lit(machine()),
            Spec.facing(PcProperties.RUNNING).footprint(FP_FURNACE3),
            PortMachineBlock.with(new BlockPos(-1, 0, 0), false, BofVesselBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> OXYGEN_LANCE = device("oxygen_lance", machine(),
            Spec.of(PcProperties.LOWERED), FoundryBlock.with(OxygenLanceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> LADLE_STATION = device("ladle_station", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_FURNACE3), FoundryBlock.with(LadleStationBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> INGOT_MOLD = device("ingot_mold", movable().lightLevel(s ->
            s.hasProperty(PcProperties.FILLED) && s.getValue(PcProperties.FILLED) ? 10 : 0),
            Spec.of(PcProperties.FILLED).footprint(FP_TALL2), FoundryBlock.with(IngotMoldBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> REHEATING_FURNACE = device("reheating_furnace", lit(brick()),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_FURNACE3), FoundryBlock.with(ReheatingFurnaceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> ROLLER_TABLE = device("roller_table", machine(),
            Spec.facing(PcProperties.ROLLER_KIND), KineticMachineBlock.with(ShaftSide.THROUGH, RollerTableBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> ROLLING_MILL_STAND = device("rolling_mill_stand", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, -1, 1, 0, 0))),
            PortMachineBlock.with(new BlockPos(-1, 0, 0), false, MillStandBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> PIERCING_MILL = device("piercing_mill", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 1, 0, 0))),
            PortMachineBlock.with(new BlockPos(-1, 0, 0), true, PiercingMillBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> PIPE_WELDER = device("pipe_welder", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 1, 0, 0))),
            PortMachineBlock.with(new BlockPos(-1, 0, 0), true, PipeWelderBlockEntity::new));
    /**
     * Кислородный конвертер реального масштаба на плавку ≈ 15 т: корпус в цапфовом кольце на двух опорах, 7 × 6 × 5
     * (x −3…3, z −2…2 — круг корпуса в покое), вал Create — в редуктор наклона на западной цапфе (08 §8.6.1,
     * docs/research/bof_vessel-dimensions.md). Тот же юнит симуляции, что у {@link #BOF_VESSEL}.
     */
    public static final Footprint FP_BOF_VESSEL_REAL = Footprint.tiled(-3, 3, 0, 5, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> BOF_VESSEL_REAL = device("bof_vessel_real", lit(machine()),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_BOF_VESSEL_REAL.segments().size()), FP_BOF_VESSEL_REAL),
            PortMachineBlock.with(new BlockPos(-3, 2, 0), false, dev.denfry.promptcritical.mod.steelworks.BofVesselRealBlockEntity::new));
    /**
     * Методическая (толкательная) печь реального масштаба на 12 заготовок, 3 × 2 × 3 (08 §8.7.2,
     * docs/research/reheating_furnace-dimensions.md). Тот же юнит симуляции, что у {@link #REHEATING_FURNACE}.
     */
    public static final DeferredBlock<PcDeviceBlock> REHEATING_FURNACE_REAL = device("reheating_furnace_real", lit(brick()),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_FURNACE3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.steelworks.ReheatingFurnaceRealBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> HYDROTEST_BENCH = device("hydrotest_bench", machine(),
            Spec.facing(PcProperties.RUNNING, PcProperties.BURST).footprint(Footprint.of(Segment.box(-1, 1, 0, 0, 0, 0))),
            FoundryBlock.with(HydrotestBenchBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> HEAT_TREATMENT_FURNACE = device("heat_treatment_furnace", lit(brick()),
            Spec.facing(BlockStateProperties.LIT, BlockStateProperties.OPEN).footprint(Footprint.of(Segment.box(0, 1, 0, 1, 0, 1))),
            FoundryBlock.with(HeatTreatFurnaceBlockEntity::new));
    /**
     * Сталь и прокат I2 реального масштаба (08 §8.6.2–8.7.5; art/blockbench/steelworks/real/steel_i2_real.author.js,
     * rolling/real/rolling_shop_real.author.js, rolling/piercing_mill): те же BE и юниты, что у старой серии, — BE
     * отличает двойника по {@link dev.denfry.promptcritical.mod.client.whole.RealScaleBlockEntity#real()}.
     */
    public static final Footprint FP_ELECTRIC_ARC_FURNACE_REAL = Footprint.tiled(-1, 1, 0, 4, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> ELECTRIC_ARC_FURNACE_REAL = device("electric_arc_furnace_real", machine().noOcclusion(),
            Spec.facing(BlockStateProperties.LIT).segments(PcProperties.wholeSegments(FP_ELECTRIC_ARC_FURNACE_REAL.segments().size()),
                    FP_ELECTRIC_ARC_FURNACE_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.steelworks.ArcFurnaceBlockEntity::new));
    public static final Footprint FP_LADLE_STATION_REAL = Footprint.tiled(-1, 1, 0, 4, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> LADLE_STATION_REAL = device("ladle_station_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_LADLE_STATION_REAL.segments().size()), FP_LADLE_STATION_REAL),
            FoundryBlock.with(LadleStationBlockEntity::new));
    /** Изложница, уширенная книзу, на слиток ≈ 1,2 т: объём как у старой, 1 × 2 × 1. */
    public static final DeferredBlock<PcDeviceBlock> INGOT_MOLD_REAL = device("ingot_mold_real", movable().lightLevel(s ->
            s.hasProperty(PcProperties.FILLED) && s.getValue(PcProperties.FILLED) ? 10 : 0),
            Spec.of(PcProperties.FILLED).footprint(FP_TALL2), FoundryBlock.with(IngotMoldBlockEntity::new));
    public static final Footprint FP_HEAT_TREATMENT_FURNACE_REAL = Footprint.tiled(-1, 1, 0, 3, 0, 4);
    public static final DeferredBlock<PcDeviceBlock> HEAT_TREATMENT_FURNACE_REAL = device("heat_treatment_furnace_real", lit(brick()),
            Spec.facing(BlockStateProperties.LIT, BlockStateProperties.OPEN).segments(
                    PcProperties.wholeSegments(FP_HEAT_TREATMENT_FURNACE_REAL.segments().size()), FP_HEAT_TREATMENT_FURNACE_REAL),
            FoundryBlock.with(HeatTreatFurnaceBlockEntity::new));
    /** Стан ТВЧ: вал Create — в западную грань клетки (−1, 0, 1), поперёк линии. */
    public static final Footprint FP_PIPE_WELDER_REAL = Footprint.tiled(-1, 1, 0, 1, 0, 5);
    public static final DeferredBlock<PcDeviceBlock> PIPE_WELDER_REAL = device("pipe_welder_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_PIPE_WELDER_REAL.segments().size()), FP_PIPE_WELDER_REAL),
            PortMachineBlock.with(new BlockPos(-1, 0, 1), false, PipeWelderBlockEntity::new));
    /** Прошивной стан Маннесмана: прошивка вдоль z, вал Create — в западную грань клети шестерён (−1, 0, 0). */
    public static final Footprint FP_PIERCING_MILL_REAL = Footprint.tiled(-1, 1, 0, 2, 0, 7);
    public static final DeferredBlock<PcDeviceBlock> PIERCING_MILL_REAL = device("piercing_mill_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_PIERCING_MILL_REAL.segments().size()), FP_PIERCING_MILL_REAL),
            PortMachineBlock.with(new BlockPos(-1, 0, 0), false, PiercingMillBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> QUENCH_TANK = device("quench_tank", machine(),
            Spec.facing(PcProperties.QUENCH_MEDIUM).footprint(Footprint.of(Segment.box(0, 1, 0, 0, 0, 1))),
            FoundryBlock.with(QuenchTankBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> AIR_SEPARATOR = device("air_separator", machine(),
            Spec.facing(PcProperties.RUNNING), FoundryBlock.with(AirSeparatorBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> ASU_MAIN_COMPRESSOR = device("asu_main_compressor", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 1, 0, 1))),
            PortMachineBlock.with(new BlockPos(-1, 0, 0), false, AsuCompressorBlockEntity::new));
    public static final DeferredBlock<PcBlock> ASU_MOLSIEVE = block("asu_molsieve", machine(), Spec.facing().footprint(FP_TALL3));
    public static final DeferredBlock<PcBlock> ASU_EXPANDER = block("asu_expander", machine(), Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> CRYOGENIC_TANK = device("cryogenic_tank", machine(),
            Spec.facing(PcProperties.CRYO_KIND).footprint(FP_TALL3), FoundryBlock.with(CryoTankBlockEntity::new));
    // --- цветная металлургия (08 §8.8, M3): глинозём по Байеру ---
    /** Объём аппаратов Байера 2×3×2 по модели: якорь — средний ярус левой передней колонны. */
    private static final Footprint FP_BAYER = Footprint.of(Segment.box(0, 1, -1, 1, 0, 1));
    public static final DeferredBlock<PcDeviceBlock> BAYER_DIGESTER = device("bayer_digester", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_BAYER),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.BayerDigesterBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> ALUMINA_PRECIPITATOR = device("alumina_precipitator", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_BAYER),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.AluminaPrecipitatorBlockEntity::new));
    /** Вращающаяся печь прокалки гидроксида: модель {@code rotary_calciner} (02), своя печь у глинозёмного цеха. */
    public static final DeferredBlock<PcDeviceBlock> ALUMINA_CALCINER = device("alumina_calciner", machine(),
            Spec.facing(PcProperties.RUNNING), FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.AluminaCalcinerBlockEntity::new));
    /** Электролизёр Холла–Эру 3×2×3 (08 §8.8.2): подина и аноды; анодный эффект — {@code alarm}, холодная — без {@code running}. */
    public static final DeferredBlock<PcDeviceBlock> REDUCTION_POT = device("reduction_pot", machine(),
            Spec.facing(PcProperties.RUNNING, PcProperties.ALARM).footprint(Footprint.of(Segment.box(-1, 1, 0, 1, -1, 1))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.ReductionPotBlockEntity::new));
    // медь и никель (08 §8.8.3–8.8.4)
    public static final DeferredBlock<PcDeviceBlock> FLOTATION_CELL = device("flotation_cell", machine(),
            Spec.facing(PcProperties.RUNNING), FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.FlotationCellBlockEntity::new));
    /**
     * Механическая флотокамера реального масштаба (одна камера 6,3 м³ самоаэрирующейся машины типа «Механобр»),
     * 2 × 3 × 2 (art/blockbench/ore_processing/flotation_cell_real.author.js). Тот же BE, что
     * {@link #FLOTATION_CELL}: пульпа — с запада, хвосты — на восток, пенный продукт — желоб на севере.
     */
    public static final Footprint FP_FLOTATION_CELL_REAL = Footprint.tiled(0, 1, 0, 2, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> FLOTATION_CELL_REAL = device("flotation_cell_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_FLOTATION_CELL_REAL.segments().size()),
                    FP_FLOTATION_CELL_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.FlotationCellBlockEntity::new));
    /** Отражательная печь 3×3×3: свод на кирпиче, горит — {@code lit}. */
    public static final DeferredBlock<PcDeviceBlock> MATTE_SMELTER = device("matte_smelter", lit(brick()),
            Spec.facing(BlockStateProperties.LIT).footprint(FP_CUBE3),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.MatteSmelterBlockEntity::new));
    /** Конвертер Пирса–Смита 3×2×2: бочка на роликах, дутьё — {@code running}. */
    public static final DeferredBlock<PcDeviceBlock> PEIRCE_SMITH_CONVERTER = device("peirce_smith_converter", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 1, 0, 1))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.ConverterBlockEntity::new));
    /** Секция ванн электрорафинирования 2×1×1; режим никеля — {@code nickel}. */
    public static final DeferredBlock<PcDeviceBlock> ELECTROREFINING_CELL = device("electrorefining_cell", machine(),
            Spec.facing(PcProperties.RUNNING, PcProperties.NICKEL).footprint(FP_WIDE2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.ElectrorefiningCellBlockEntity::new));
    /** Аффинажный участок 2×2×1 (08 §8.8.4, M8): фарфоровые сосуды под вытяжкой. */
    public static final DeferredBlock<PcDeviceBlock> PGM_REFINERY = device("pgm_refinery", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(0, 1, 0, 1, 0, 0))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.PgmRefineryBlockEntity::new));
    // --- цветная металлургия реального масштаба (08 §8.8): те же BE и юниты, что у старых блоков ---
    /** Ванна электрорафинирования реального масштаба: бетонный бак 4,6 × 1,15 × 1,3 м с 30 анодами, 5 × 2 × 2. */
    public static final Footprint FP_ELECTROREFINING_CELL_REAL = Footprint.tiled(-2, 2, 0, 1, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> ELECTROREFINING_CELL_REAL = device("electrorefining_cell_real", machine(),
            Spec.facing(PcProperties.RUNNING, PcProperties.NICKEL).segments(
                    PcProperties.wholeSegments(FP_ELECTROREFINING_CELL_REAL.segments().size()), FP_ELECTROREFINING_CELL_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.ElectrorefiningCellBlockEntity::new));
    /** Конвертер Пирса–Смита реального масштаба: бочка ⌀4 × 8,5 м на бандажах и роликах, 9 × 5 × 5. */
    public static final Footprint FP_PEIRCE_SMITH_CONVERTER_REAL = Footprint.tiled(-4, 4, 0, 4, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> PEIRCE_SMITH_CONVERTER_REAL = device("peirce_smith_converter_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(
                    PcProperties.wholeSegments(FP_PEIRCE_SMITH_CONVERTER_REAL.segments().size()), FP_PEIRCE_SMITH_CONVERTER_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.ConverterBlockEntity::new));
    /** Электролизёр Холла–Эру реального масштаба: обожжённые аноды, кожух 8 × 3,5 м, ≈ 100 кА, 9 × 4 × 5. */
    public static final Footprint FP_REDUCTION_POT_REAL = Footprint.tiled(-4, 4, 0, 3, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> REDUCTION_POT_REAL = device("reduction_pot_real", machine(),
            Spec.facing(PcProperties.RUNNING, PcProperties.ALARM).segments(
                    PcProperties.wholeSegments(FP_REDUCTION_POT_REAL.segments().size()), FP_REDUCTION_POT_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.ReductionPotBlockEntity::new));
    /** Автоклав Байера реального масштаба: ⌀2,5 × 9 м с паровым обогревом, 3 × 10 × 3. */
    public static final Footprint FP_BAYER_DIGESTER_REAL = Footprint.tiled(-1, 1, 0, 9, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> BAYER_DIGESTER_REAL = device("bayer_digester_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(
                    PcProperties.wholeSegments(FP_BAYER_DIGESTER_REAL.segments().size()), FP_BAYER_DIGESTER_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.BayerDigesterBlockEntity::new));
    /** Декомпозер реального масштаба: бак ⌀6 × 9 м с механической мешалкой, 7 × 10 × 7. */
    public static final Footprint FP_ALUMINA_PRECIPITATOR_REAL = Footprint.tiled(-3, 3, 0, 9, -3, 3);
    public static final DeferredBlock<PcDeviceBlock> ALUMINA_PRECIPITATOR_REAL = device("alumina_precipitator_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(
                    PcProperties.wholeSegments(FP_ALUMINA_PRECIPITATOR_REAL.segments().size()), FP_ALUMINA_PRECIPITATOR_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.AluminaPrecipitatorBlockEntity::new));
    /** Отражательная печь реального масштаба: 16 × 6 м под распорным сводом, 16 × 4 × 6. */
    public static final Footprint FP_MATTE_SMELTER_REAL = Footprint.tiled(-8, 7, 0, 3, -3, 2);
    public static final DeferredBlock<PcDeviceBlock> MATTE_SMELTER_REAL = device("matte_smelter_real", lit(brick()),
            Spec.facing(BlockStateProperties.LIT).segments(
                    PcProperties.wholeSegments(FP_MATTE_SMELTER_REAL.segments().size()), FP_MATTE_SMELTER_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.nonferrous.MatteSmelterBlockEntity::new));

    // --- эксплуатация и водоподготовка (13 §13.6.5–13.6.7, 08 §8.12, этап 11а M3) ---
    public static final DeferredBlock<PcDeviceBlock> MAINTENANCE_PANEL = device("maintenance_panel", instrument(),
            Spec.facing(PcProperties.SEVERITY), GridMountedBlock.wall(MaintenancePanelBlockEntity::new, 1, 1, 13, 15, 15, 16));
    /** Пожарная сигнализация и тушение 13 §13.5: извещатели, ручной извещатель, ППК, спринклер, дренчер, газовое тушение, ствол. */
    public static final DeferredBlock<PcDeviceBlock> SMOKE_DETECTOR = device("smoke_detector", instrument(), Spec.facing(PcProperties.ALARM), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireDeviceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> HEAT_DETECTOR = device("heat_detector", instrument(), Spec.facing(PcProperties.ALARM), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireDeviceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> FLAME_DETECTOR = device("flame_detector", instrument(), Spec.facing(PcProperties.ALARM), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireDeviceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> MANUAL_CALL_POINT = device("manual_call_point", instrument(), Spec.facing(PcProperties.ALARM), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireDeviceBlockEntity::new));
    /** ГГС 13 §13.3.4: пульт (на стене или на столе) и рупорный громкоговоритель (стена, мачта, потолок). */
    public static final DeferredBlock<PcDeviceBlock> INTERCOM_STATION = device("intercom_station", instrument(),
            Spec.facing(PcProperties.INTERCOM_MOUNT, PcProperties.RUNNING, BlockStateProperties.POWERED),
            dev.denfry.promptcritical.mod.pa.PaDeviceBlock.with(dev.denfry.promptcritical.mod.pa.IntercomStationBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> PLANT_LOUDSPEAKER = device("plant_loudspeaker", instrument(),
            Spec.facing(PcProperties.SPEAKER_MOUNT, PcProperties.RUNNING),
            dev.denfry.promptcritical.mod.pa.PaDeviceBlock.with(dev.denfry.promptcritical.mod.pa.PlantLoudspeakerBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> FIRE_ALARM_PANEL = device("fire_alarm_panel", instrument(), Spec.facing(PcProperties.ALARM, BlockStateProperties.POWERED), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireDeviceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> SPRINKLER_HEAD = device("sprinkler_head", instrument(), Spec.facing(PcProperties.ALARM), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireDeviceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> DELUGE_NOZZLE = device("deluge_nozzle", instrument(), Spec.facing(PcProperties.RUNNING), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireDeviceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> GAS_SUPPRESSION_CYLINDER = device("gas_suppression_cylinder", machine(), Spec.facing(PcProperties.ALARM), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireDeviceBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> FIRE_MONITOR = device("fire_monitor", machine(), Spec.facing(PcProperties.RUNNING), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireDeviceBlockEntity::new));
    /** Противопожарный водопровод 13 §13.5.3: пожарный насос, гидрант, дозатор пенообразователя, пенокамера. */
    public static final DeferredBlock<PcDeviceBlock> FIRE_WATER_PUMP = device("fire_water_pump", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_WIDE2), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireWaterBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> FIRE_HYDRANT = device("fire_hydrant", machine(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireWaterBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> FOAM_PROPORTIONER = device("foam_proportioner", machine(),
            Spec.facing(BlockStateProperties.POWERED).footprint(FP_TALL2), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireWaterBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> FOAM_CHAMBER = device("foam_chamber", machine(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.ops.FireWaterBlockEntity::new));
    /** LOTO 13 §13.1.2: поворотная заглушка на фланце, групповой ящик блокировки, расцепная муфта на валу Create. */
    public static final DeferredBlock<PcDeviceBlock> LINE_BLIND = device("line_blind", machine(),
            Spec.facing(BlockStateProperties.OPEN), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.LineBlindBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> LOCKOUT_BOX = device("lockout_box", instrument(),
            Spec.facing(PcProperties.LOCKS), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.LockoutBoxBlockEntity::new));
    /** Наряды-допуски 13 §13.2.2: стенд нарядов в операторной, 2×1×1, ведёт остановочный ремонт установки (§13.6.2). */
    public static final DeferredBlock<PcDeviceBlock> PERMIT_BOARD = device("permit_board", instrument(),
            Spec.facing().footprint(FP_WIDE2), FoundryBlock.with(dev.denfry.promptcritical.mod.ops.PermitBoardBlockEntity::new));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.ops.MechanicalDisconnectBlock> MECHANICAL_DISCONNECT =
            withItem(BLOCKS.registerBlock("mechanical_disconnect", dev.denfry.promptcritical.mod.ops.MechanicalDisconnectBlock::new, machine()));
    /** Замкнутые пространства 13 §13.2.6: люк-лаз, спасательная тренога, переносной вентилятор. */
    public static final DeferredBlock<PcDeviceBlock> MANWAY = device("manway", machine(), Spec.facing(BlockStateProperties.OPEN),
            FoundryBlock.with(dev.denfry.promptcritical.mod.safety.ManwayBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> RESCUE_TRIPOD = device("rescue_tripod", machine().noOcclusion(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.safety.RescueTripodBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> PORTABLE_VENTILATOR = device("portable_ventilator", machine().noOcclusion(),
            Spec.facing(PcProperties.RUNNING), FoundryBlock.with(dev.denfry.promptcritical.mod.safety.PortableVentilatorBlockEntity::new));
    /** Маркировка опасностей 13 §13.8: знак безопасности (группа — свойство), ромб NFPA 704, табличка ДОПОГ. */
    public static final DeferredBlock<PcDeviceBlock> HAZARD_SIGN = device("hazard_sign", plate(), Spec.facing(PcProperties.SEVERITY),
            dev.denfry.promptcritical.mod.grid.GridMountedBlock.wall(dev.denfry.promptcritical.mod.safety.SignageBlockEntity::new, 1, 1, 15, 15, 15, 16));
    public static final DeferredBlock<PcDeviceBlock> HAZARD_DIAMOND = device("hazard_diamond", plate(), Spec.facing(),
            dev.denfry.promptcritical.mod.grid.GridMountedBlock.wall(dev.denfry.promptcritical.mod.safety.SignageBlockEntity::new, 3, 3, 15.5, 13, 13, 16));
    public static final DeferredBlock<PcDeviceBlock> UN_PLACARD = device("un_placard", plate(), Spec.facing(),
            dev.denfry.promptcritical.mod.grid.GridMountedBlock.wall(dev.denfry.promptcritical.mod.safety.SignageBlockEntity::new, 0, 4, 15, 16, 12, 16));
    /** Метка маршрута обхода 13 §13.3.1. */
    public static final DeferredBlock<PcDeviceBlock> PATROL_CHECKPOINT = device("patrol_checkpoint", instrument().noOcclusion(),
            Spec.facing(PcProperties.ALARM), FoundryBlock.with(dev.denfry.promptcritical.mod.safety.PatrolCheckpointBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> HYDROTEST_PUMP = device("hydrotest_pump", machine(),
            Spec.facing(PcProperties.PUMPING), FoundryBlock.with(HydrotestPumpBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> RECORDING_GAUGE = device("recording_gauge", instrument(),
            Spec.facing(PcProperties.PAPER), GridMountedBlock.wall(RecordingGaugeBlockEntity::new, 3, 2, 12, 13, 15, 16));
    public static final DeferredBlock<PcDeviceBlock> WATER_CLARIFIER = device("water_clarifier", machine(),
            Spec.facing(PcProperties.RUNNING, PcProperties.ALARM).footprint(FP_FURNACE3), FoundryBlock.with(WaterTreatmentBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> SAND_FILTER = device("sand_filter", machine(),
            Spec.facing(PcProperties.RUNNING, PcProperties.ALARM).footprint(FP_TALL2), FoundryBlock.with(WaterTreatmentBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> ION_EXCHANGE_COLUMN = device("ion_exchange_column", machine(),
            Spec.facing(PcProperties.RUNNING, PcProperties.ALARM), FoundryBlock.with(WaterTreatmentBlockEntity::new));
    // --- котёл I1 и деаэратор (07 §7.9.5–7.9.6, 08 §8.12, этап 11б M3) ---
    public static final DeferredBlock<PcDeviceBlock> WATER_TUBE_BOILER = device("water_tube_boiler", machine(),
            Spec.facing(BlockStateProperties.LIT, PcProperties.ALARM),
            FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.WaterTubeBoilerBlockEntity::new));
    public static final DeferredBlock<PcBlock> BOILER_WALL = block("boiler_wall", shell(), Spec.of());
    public static final DeferredBlock<PcBlock> BOILER_BURNER = block("boiler_burner", lit(shell()),
            Spec.facing(BlockStateProperties.LIT, PcProperties.GAS_FIRED));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.powerhouse.SteamDrumBlock> STEAM_DRUM = withItem(BLOCKS.registerBlock(
            "steam_drum", dev.denfry.promptcritical.mod.powerhouse.SteamDrumBlock::create, shell().noOcclusion()));
    public static final DeferredBlock<PcBlock> BOILER_SUPERHEATER = block("boiler_superheater", shell().noOcclusion(), Spec.of());
    public static final DeferredBlock<PcBlock> BOILER_ECONOMIZER = block("boiler_economizer", shell().noOcclusion(), Spec.of());
    public static final DeferredBlock<PcBlock> AIR_PREHEATER = block("air_preheater", shell().noOcclusion(), Spec.of());
    public static final DeferredBlock<PcDeviceBlock> FORCED_DRAFT_FAN = device("forced_draft_fan", machine(),
            Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.FRONT, dev.denfry.promptcritical.mod.powerhouse.DraftFanBlockEntity::forced));
    public static final DeferredBlock<PcDeviceBlock> INDUCED_DRAFT_FAN = device("induced_draft_fan", machine(),
            Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.FRONT, dev.denfry.promptcritical.mod.powerhouse.DraftFanBlockEntity::induced));
    /**
     * Дутьевой вентилятор (тип ВДН-11,2) и дымосос (тип ДН-12,5) реального масштаба, 3 × 3 × 3 на бетонном фундаменте
     * под контроллером (art/blockbench/boilers/draft_fans_real.author.js). Те же BE, что у старых; вал Create — в
     * северную грань контроллера, как у них.
     */
    public static final Footprint FP_DRAFT_FAN_REAL = Footprint.tiled(-1, 1, -1, 1, 0, 2);
    public static final DeferredBlock<PcDeviceBlock> FORCED_DRAFT_FAN_REAL = device("forced_draft_fan_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_DRAFT_FAN_REAL.segments().size()), FP_DRAFT_FAN_REAL),
            KineticMachineBlock.with(ShaftSide.FRONT, dev.denfry.promptcritical.mod.powerhouse.DraftFanBlockEntity::forced));
    public static final DeferredBlock<PcDeviceBlock> INDUCED_DRAFT_FAN_REAL = device("induced_draft_fan_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_DRAFT_FAN_REAL.segments().size()), FP_DRAFT_FAN_REAL),
            KineticMachineBlock.with(ShaftSide.FRONT, dev.denfry.promptcritical.mod.powerhouse.DraftFanBlockEntity::induced));
    /** Гидроагрегат 3×2×3: вертикальный вал Create вверх, вода — от затвора водозабора выше по склону. */
    public static final DeferredBlock<PcDeviceBlock> HYDRO_TURBINE = device("hydro_turbine", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, -1, 0, -1, 1))),
            KineticMachineBlock.with(ShaftSide.UP, dev.denfry.promptcritical.mod.powerhouse.HydroTurbineBlockEntity::new));
    /**
     * Капсульный агрегат приливной электростанции 3×2×3 в плотине: фасадом к морю, тылом к бассейну, вал Create вверх.
     */
    public static final DeferredBlock<PcDeviceBlock> TIDAL_UNIT = device("tidal_unit", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, -1, 0, -1, 1))),
            KineticMachineBlock.with(ShaftSide.UP, dev.denfry.promptcritical.mod.powerhouse.TidalUnitBlockEntity::new));
    /** Обратимый агрегат ГАЭС 3×2×3: верхний бассейн — затвор водозабора выше по склону, кабель 6,3 кВ — сверху и с боков. */
    public static final DeferredBlock<PcDeviceBlock> PUMPED_STORAGE_UNIT = device("pumped_storage_unit", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, -1, 0, -1, 1))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.PumpedStorageBlockEntity::new));
    /** Электродный котёл 6,3 кВ: вплотную к котлу котельной, пар — в его коллектор. */
    public static final DeferredBlock<PcDeviceBlock> ELECTRODE_BOILER = device("electrode_boiler", machine(),
            Spec.facing(PcProperties.RUNNING), FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.ElectrodeBoilerBlockEntity::new));
    /**
     * Электродный котёл 6,3 кВ реального масштаба (струйный, ≈ 6 МВт), 2 × 4 × 2
     * (art/blockbench/boilers/electrode_boiler_real.author.js): пар — с южной грани клетки (0, 2, 1) в котёл за ним, кабель
     * 6,3 кВ — сверху в клетку (1, 3, 1). Тот же BE, что {@link #ELECTRODE_BOILER}.
     */
    public static final Footprint FP_ELECTRODE_BOILER_REAL = Footprint.tiled(0, 1, 0, 3, 0, 1);
    public static final DeferredBlock<PcDeviceBlock> ELECTRODE_BOILER_REAL = device("electrode_boiler_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_ELECTRODE_BOILER_REAL.segments().size()),
                    FP_ELECTRODE_BOILER_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.ElectrodeBoilerBlockEntity::new));

    // водородная станция реального масштаба (art/blockbench/hydrogen/hydrogen.author.js): контроллер (0, 0, 0), фасад на север
    /** Щелочной электролизёр класса Nel A485: x −4…4, y 0…3, z −1…1. */
    public static final Footprint FP_H2_ELECTROLYSER_REAL = Footprint.tiled(-4, 4, 0, 3, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> H2_ELECTROLYSER_REAL = device("h2_electrolyser_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_H2_ELECTROLYSER_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.hydrogen.ElectrolyserBlockEntity::new));
    /** Мембранный компрессор водорода: x −2…2, y 0…2, z −1…1. */
    public static final Footprint FP_H2_COMPRESSOR_REAL = Footprint.tiled(-2, 2, 0, 2, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> H2_COMPRESSOR_REAL = device("h2_compressor_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_H2_COMPRESSOR_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.hydrogen.H2CompressorBlockEntity::new));
    /** Баллонная рампа 200 бар: x −3…3, y 0…2, z −1…1. */
    public static final Footprint FP_H2_TUBE_BANK_REAL = Footprint.tiled(-3, 3, 0, 2, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> H2_TUBE_BANK_REAL = device("h2_tube_bank_real", machine(),
            real(Spec.facing(), FP_H2_TUBE_BANK_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.hydrogen.H2StorageBlockEntity::new));
    /** Газгольдер-ресивер: x −2…2, y 0…12, z −2…2. */
    public static final Footprint FP_H2_GASHOLDER_REAL = Footprint.tiled(-2, 2, 0, 12, -2, 2);
    public static final DeferredBlock<PcDeviceBlock> H2_GASHOLDER_REAL = device("h2_gasholder_real", machine(),
            real(Spec.facing(), FP_H2_GASHOLDER_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.hydrogen.H2StorageBlockEntity::new));
    /** Модуль топливных элементов PEM 200 кВт с инвертором: x −1…1, y 0…2, z 0. */
    public static final Footprint FP_H2_FUEL_CELL_REAL = Footprint.tiled(-1, 1, 0, 2, 0, 0);
    public static final DeferredBlock<PcDeviceBlock> H2_FUEL_CELL_REAL = device("h2_fuel_cell_real", machine(),
            real(Spec.facing(PcProperties.RUNNING), FP_H2_FUEL_CELL_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.hydrogen.FuelCellBlockEntity::new));
    /** Мареограф: уровень моря по модели прилива, амплитуда M2 места и фаза Луны. */
    public static final DeferredBlock<PcDeviceBlock> TIDE_GAUGE = device("tide_gauge", machine().noOcclusion(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.TideGaugeBlockEntity::new));
    /** Затвор водозабора ГЭС: ставится в воду, поднимается и опускается рукой. */
    public static final DeferredBlock<dev.denfry.promptcritical.mod.powerhouse.DamGateBlock> DAM_GATE = withItem(BLOCKS.registerBlock(
            "dam_gate", p -> dev.denfry.promptcritical.mod.powerhouse.DamGateBlock.create(p, Spec.facing(BlockStateProperties.OPEN)),
            machine().noOcclusion()));
    /** ГТУ 3×3×9: компрессор, камера сгорания, турбина; газ — по трубе, вал — через редуктор у компрессора. */
    public static final DeferredBlock<PcDeviceBlock> GAS_TURBINE = device("gas_turbine", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.GAS_TURBINE_SEGMENT,
                    Footprint.of(CUBE3, CUBE3.at(0, 0, 3), CUBE3.at(0, 0, 6))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.GasTurbineBlockEntity::new));
    /**
     * Аварийный дизель-генератор 3×3×6 (07 §7.11): дизель спереди, генератор сзади; дизтопливо — трубой к любой части,
     * кабель — к верху, бокам или торцу генератора, аккумулятор оперативного тока — вплотную к агрегату.
     */
    public static final DeferredBlock<PcDeviceBlock> DIESEL_GENERATOR = device("diesel_generator", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.DIESEL_SEGMENT, Footprint.of(CUBE3, CUBE3.at(0, 0, 3))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.DieselGeneratorBlockEntity::new));
    /** Котёл-утилизатор ПГУ 3×6×3: газоход у выхлопа ГТУ, барабан сверху; пар — в котёл, которого он касается. */
    public static final DeferredBlock<PcDeviceBlock> HRSG = device("hrsg", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.HRSG_SEGMENT, Footprint.of(CUBE3, CUBE3.at(0, 3, 0))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.HrsgBlockEntity::new));
    /**
     * Сетевая ВЭУ Д-30: решётчатая башня 1×9×1 (основание со шкафом управления, средняя секция, оголовок), гондола
     * и колесо над ней поворачиваются на ветер; кабель 0,4 кВ — к основанию.
     */
    public static final DeferredBlock<PcDeviceBlock> WIND_TURBINE = device("wind_turbine", machine().noOcclusion(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.WIND_TURBINE_SEGMENT, FP_WIND_TOWER),
            FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.WindTurbineBlockEntity::new));
    /** Редуктор турбины: задней гранью к агрегату, вал Create спереди. */
    public static final DeferredBlock<PcDeviceBlock> TURBINE_GEARBOX = device("turbine_gearbox", machine(),
            Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.FRONT, dev.denfry.promptcritical.mod.powerhouse.TurbineGearboxBlockEntity::new));
    /** Секция вентиляторной градирни 3×3×3: холодная вода для конденсатора, который её касается. */
    public static final DeferredBlock<dev.denfry.promptcritical.mod.powerhouse.CoolingTowerBlock> COOLING_TOWER_CELL = withItem(
            BLOCKS.registerBlock("cooling_tower_cell", p -> dev.denfry.promptcritical.mod.powerhouse.CoolingTowerBlock.create(p,
                    Spec.facing(PcProperties.RUNNING, PcProperties.ICED).footprint(FP_CUBE3)), machine().noOcclusion()));
    /** Конденсатор под паровой турбиной: охлаждается водой, которой касается (река, пруд). */
    public static final DeferredBlock<PcBlock> CONDENSER = block("condenser", machine().noOcclusion(), Spec.facing());
    // теплица на сбросном тепле (17 §17.3.6): регистр от конденсатора турбины и парник 1×1 без обогрева
    public static final DeferredBlock<PcDeviceBlock> GREENHOUSE_COIL = device("greenhouse_coil", machine().noOcclusion(), Spec.facing(),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.greenhouse.GreenhouseCoilBlockEntity::new));
    public static final DeferredBlock<PcBlock> COLD_FRAME = block("cold_frame", glassBlock(), Spec.of());
    public static final DeferredBlock<PcDeviceBlock> FISH_CAGE = device("fish_cage", wood().noOcclusion(), Spec.of(),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.greenhouse.FishCageBlockEntity::new));
    // ТЭЦ (07 §7.14.2): сетевой подогреватель под турбиной вместо конденсатора
    public static final DeferredBlock<PcDeviceBlock> DISTRICT_HEAT_EXCHANGER = device("district_heat_exchanger", machine().noOcclusion(), Spec.facing(),
            dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(dev.denfry.promptcritical.mod.greenhouse.DistrictHeatExchangerBlockEntity::new));
    /** Паровая турбина с противодавлением: вал Create спереди, пар — от котла, которого касается. */
    /** Водозабор техводы с решёткой (07 §7.13.4), 1×2×1. */
    public static final DeferredBlock<PcDeviceBlock> WATER_INTAKE = device("water_intake", brick().noOcclusion(),
            Spec.facing(PcProperties.ALARM).footprint(FP_TALL2), FoundryBlock.with(dev.denfry.promptcritical.mod.safety.WaterIntakeBlockEntity::new));
    /** Валоповоротное устройство турбины (03a §3a.7.6). */
    public static final DeferredBlock<PcDeviceBlock> TURBINE_TURNING_GEAR = device("turbine_turning_gear", machine().noOcclusion(),
            Spec.facing(PcProperties.RUNNING), FoundryBlock.with(dev.denfry.promptcritical.mod.safety.TurningGearBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> STEAM_TURBINE = device("steam_turbine", machine(),
            Spec.facing(PcProperties.RUNNING),
            KineticMachineBlock.with(ShaftSide.FRONT, dev.denfry.promptcritical.mod.powerhouse.SteamTurbineBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> DEAERATOR = device("deaerator", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(Footprint.of(Segment.box(-1, 1, 0, 1, 0, 0))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.DeaeratorBlockEntity::new));
    // --- реальный масштаб: энергетика и водоподготовка (07 §7.3.1, §7.6.3, §7.9.6, 08 §8.12) ---
    /** Деаэратор ДА-25 реального масштаба: бак Ø 2 м × 5,5 м с колонкой, 6 × 5 × 3 (deaerator-dimensions.md). */
    public static final Footprint FP_DEAERATOR_REAL = Footprint.tiled(-2, 3, 0, 4, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> DEAERATOR_REAL = device("deaerator_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_DEAERATOR_REAL.segments().size()), FP_DEAERATOR_REAL),
            FoundryBlock.with(dev.denfry.promptcritical.mod.powerhouse.DeaeratorBlockEntity::new));
    /** Na-катионитовый фильтр реального масштаба: корпус Ø 0,9 м, 1 × 4 × 1 (ion_exchange_column-dimensions.md). */
    public static final Footprint FP_ION_EXCHANGE_COLUMN_REAL = Footprint.tiled(0, 0, 0, 3, 0, 0);
    public static final DeferredBlock<PcDeviceBlock> ION_EXCHANGE_COLUMN_REAL = device("ion_exchange_column_real", machine(),
            Spec.facing(PcProperties.RUNNING, PcProperties.ALARM).segments(
                    PcProperties.wholeSegments(FP_ION_EXCHANGE_COLUMN_REAL.segments().size()), FP_ION_EXCHANGE_COLUMN_REAL),
            FoundryBlock.with(WaterTreatmentBlockEntity::new));
    /** Генератор 500 кВ·А открытого исполнения (около 1905 г.) и двигатель 1 МВт 6 кВ: 3 × 3 × 3, вал на высоте 1,5 м. */
    public static final Footprint FP_ELECTRIC_MACHINE_REAL = Footprint.tiled(-1, 1, 0, 2, -1, 1);
    public static final DeferredBlock<PcDeviceBlock> SHAFT_GENERATOR_REAL = device("shaft_generator_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_ELECTRIC_MACHINE_REAL.segments().size()),
                    FP_ELECTRIC_MACHINE_REAL),
            dev.denfry.promptcritical.mod.grid.RealShaftMachineBlock.generator(ShaftGeneratorBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> ELECTRIC_MOTOR_MV_REAL = device("electric_motor_mv_real", machine(),
            Spec.facing(PcProperties.RUNNING).segments(PcProperties.wholeSegments(FP_ELECTRIC_MACHINE_REAL.segments().size()),
                    FP_ELECTRIC_MACHINE_REAL),
            dev.denfry.promptcritical.mod.grid.RealShaftMachineBlock.motor(ElectricMotorBlockEntity::new));

    // --- справочник и мир (11) ---
    public static final DeferredBlock<DocumentLecternBlock> DOCUMENT_LECTERN = withItem(BLOCKS.registerBlock("document_lectern",
            p -> DocumentLecternBlock.create(p, Spec.facing(PcProperties.HAS_DOCUMENT)), wood()));
    public static final DeferredBlock<CanaryCageBlock> CANARY_CAGE = withItem(BLOCKS.registerBlock("canary_cage",
            p -> CanaryCageBlock.create(p, Spec.of(PcProperties.BIRD)),
            Properties.of().mapColor(MapColor.METAL).strength(0.5f).sound(SoundType.LANTERN).noOcclusion()));

    // --- декор I0 (11 §11.6.2): кафель, керамогранит, крашеный бетон, стеклоблоки, профнастил, площадки, свет ---
    /** Свинцовые блоки биологической защиты (11,35 г/см³): слой половинного ослабления γ Co-60 — около 1 см. */
    public static final DeferredBlock<PcBlock> LEAD_BLOCK = decorCube("lead_block", MapColor.COLOR_GRAY, false);
    public static final DeferredBlock<PcBlock> TILE_WHITE = decorCube("tile_white", MapColor.SNOW, true);
    public static final DeferredBlock<PcBlock> TILE_BLUE = decorCube("tile_blue", MapColor.COLOR_LIGHT_BLUE, true);
    public static final DeferredBlock<PcBlock> TILE_GREEN = decorCube("tile_green", MapColor.COLOR_LIGHT_GREEN, true);
    public static final DeferredBlock<PcBlock> PORCELAIN_TILE = decorCube("porcelain_tile", MapColor.STONE, true);
    public static final DeferredBlock<PcBlock> PORCELAIN_TILE_BEIGE = decorCube("porcelain_tile_beige", MapColor.SAND, true);
    public static final DeferredBlock<PcBlock> PAINTED_CONCRETE = decorCube("painted_concrete", MapColor.COLOR_LIGHT_GRAY, true);
    public static final DeferredBlock<PcBlock> PAINTED_CONCRETE_YELLOW = decorCube("painted_concrete_yellow", MapColor.COLOR_YELLOW, true);
    public static final DeferredBlock<PcBlock> PAINTED_CONCRETE_RED = decorCube("painted_concrete_red", MapColor.COLOR_RED, true);
    public static final DeferredBlock<PcBlock> PAINTED_CONCRETE_TWO_TONE = decorCube("painted_concrete_two_tone", MapColor.COLOR_GREEN, false);
    public static final DeferredBlock<PcBlock> PAINTED_CONCRETE_TWO_TONE_BLUE = decorCube("painted_concrete_two_tone_blue", MapColor.COLOR_BLUE, false);
    public static final DeferredBlock<PcBlock> PAINTED_CONCRETE_TWO_TONE_BEIGE = decorCube("painted_concrete_two_tone_beige", MapColor.SAND, false);
    public static final DeferredBlock<PcBlock> GLASS_BLOCK = decorPlain("glass_block", glassBlock(), Spec.of());
    public static final DeferredBlock<PcBlock> GLASS_BLOCK_FROSTED = decorPlain("glass_block_frosted", glassBlock(), Spec.of());
    public static final DeferredBlock<PcBlock> CORRUGATED_STEEL = decorPlain("corrugated_steel", sheet(MapColor.COLOR_GRAY), Spec.of());
    public static final DeferredBlock<PcBlock> CORRUGATED_STEEL_BLUE = decorPlain("corrugated_steel_blue", sheet(MapColor.COLOR_BLUE), Spec.of());
    public static final DeferredBlock<PcBlock> CORRUGATED_STEEL_GREEN = decorPlain("corrugated_steel_green", sheet(MapColor.COLOR_GREEN), Spec.of());
    public static final DeferredBlock<PcBlock> CORRUGATED_STEEL_RED = decorPlain("corrugated_steel_red", sheet(MapColor.COLOR_RED), Spec.of());
    public static final DeferredBlock<PcBlock> CORRUGATED_STEEL_WHITE = decorPlain("corrugated_steel_white", sheet(MapColor.SNOW), Spec.of());
    public static final DeferredBlock<DecorBlock> GRATING = decor("grating", sheet(MapColor.METAL), Spec.of(), 0, 12, 0, 16, 16, 16);
    public static final DeferredBlock<DecorBlock> GRATING_STEP = decor("grating_step", sheet(MapColor.METAL), Spec.facing(), 0, 0, 0, 16, 16, 16);
    public static final DeferredBlock<DecorBlock> HANDRAIL = decor("handrail", sheet(MapColor.COLOR_YELLOW), Spec.facing(), 0, 0, 7, 16, 24, 8.5);
    public static final DeferredBlock<DecorBlock> HANDRAIL_GALVANIZED = decor("handrail_galvanized", sheet(MapColor.METAL), Spec.facing(),
            0, 0, 7, 16, 24, 8.5);
    public static final DeferredBlock<DecorBlock> CAGE_LADDER = decorOf(BLOCKS.registerBlock("cage_ladder",
            p -> DecorBlock.create(p, Spec.facing(), new double[] {1, 0, 13, 15, 16, 15}, true), sheet(MapColor.METAL)));
    /** Стальные строительные леса: рама с настилом, лезут как по ванильным лесам (подход к машинам реального масштаба). */
    public static final DeferredBlock<dev.denfry.promptcritical.mod.content.SteelScaffoldBlock> STEEL_SCAFFOLD = decorOf(BLOCKS.registerBlock(
            "steel_scaffold", dev.denfry.promptcritical.mod.content.SteelScaffoldBlock::new, sheet(MapColor.METAL).strength(1.5f, 6.0f)));
    // светильники горят от щитка освещения (lighting_board) в радиусе группы
    public static final DeferredBlock<LampBlock> INDUSTRIAL_LIGHT = lampBlock("industrial_light", LampKind.PENDANT,
            Spec.of(BlockStateProperties.LIT), 3, 5, 3, 13, 16, 13);
    public static final DeferredBlock<LampBlock> INDUSTRIAL_LIGHT_STREET = lampBlock("industrial_light_street", LampKind.STREET,
            Spec.facing(BlockStateProperties.LIT), 5, 8.5, 1, 11, 12, 16);
    public static final DeferredBlock<LampBlock> INDUSTRIAL_LIGHT_FLOODLIGHT = lampBlock("industrial_light_floodlight",
            LampKind.FLOODLIGHT, Spec.facing(BlockStateProperties.LIT), 3, 0, 3.5, 13, 12, 10);
    public static final DeferredBlock<LampBlock> INDUSTRIAL_LIGHT_EXIT = lampBlock("industrial_light_exit", LampKind.EXIT,
            Spec.facing(BlockStateProperties.LIT), 3, 5, 13.9, 13, 11, 16);
    public static final DeferredBlock<LampBlock> LAMP_FLUORESCENT = lampBlock("lamp_fluorescent", LampKind.FLUORESCENT,
            Spec.facing(BlockStateProperties.LIT), 0, 13.5, 5, 16, 16, 11);
    public static final DeferredBlock<LampBlock> LAMP_BULKHEAD = lampBlock("lamp_bulkhead", LampKind.BULKHEAD,
            Spec.facing(BlockStateProperties.LIT), 4, 4, 12.5, 12, 12, 16);
    public static final DeferredBlock<LampBlock> LAMP_EXPLOSION_PROOF = lampBlock("lamp_explosion_proof", LampKind.EXPLOSION_PROOF,
            Spec.facing(BlockStateProperties.LIT), 5, 2, 6, 11, 14, 16);
    public static final DeferredBlock<LampBlock> LAMP_EMERGENCY = lampBlock("lamp_emergency", LampKind.EMERGENCY,
            Spec.facing(BlockStateProperties.LIT), 3, 6, 14, 13, 10, 16);
    public static final DeferredBlock<LampBlock> LAMP_HIGH_BAY = lampBlock("lamp_high_bay", LampKind.HIGH_BAY,
            Spec.of(BlockStateProperties.LIT), 2, 0, 2, 14, 16, 14);
    public static final DeferredBlock<LampBlock> WARNING_BEACON = lampBlock("warning_beacon", LampKind.BEACON,
            Spec.of(BlockStateProperties.LIT), 5, 0, 5, 11, 7, 11);
    public static final DeferredBlock<DecorBlock> ROOM_SIGN = decor("room_sign", plate(), Spec.facing(), 2, 5, 15.5, 14, 11, 16);
    public static final DeferredBlock<DecorBlock> ROOM_SIGN_EVAC = decor("room_sign_evac", plate(), Spec.facing(), 2, 5, 15.5, 14, 11, 16);
    public static final DeferredBlock<WallClockBlock> WALL_CLOCK = decorOf(BLOCKS.registerBlock("wall_clock",
            p -> WallClockBlock.create(p, Spec.facing(), new double[] {2, 2, 14.4, 14, 14, 16}), plate()));
    public static final DeferredBlock<DecorBlock> SAFETY_POSTER = decor("safety_poster", plate(), Spec.facing(), 0, 0, 15.75, 16, 16, 16);
    public static final DeferredBlock<DecorBlock> SAFETY_POSTER_LARGE = decor("safety_poster_large", plate(), Spec.facing(),
            0, 0, 15.75, 16, 16, 16);
    public static final DeferredBlock<DecorBlock> CURB = decor("curb", Properties.of().mapColor(MapColor.STONE)
            .requiresCorrectToolForDrops().strength(1.5f, 6.0f), Spec.facing(), 0, 0, 5, 16, 6, 11);
    /**
     * Асфальт (11 §11.6.3): природный битум из асфальтового озера, горячим перемешанный с гравием, — дорога между
     * установками; по нему игрок ходит быстрее ({@link dev.denfry.promptcritical.mod.content.AsphaltSpeed}). Разметка —
     * краской по асфальту; стрелка поворачивается туда, куда смотрел игрок при установке.
     * <p>Рецепт {@code content/asphalt} (мешалка Create на подогреве, горячая смесь 150–170 °C) сведён по массе:
     * 8 гравия × ≈ 1,6 т/м³ насыпью = 12,8 т и 1 природный битум ≈ 1,4 т/м³ (битума в нём ≈ 54 %, воды ≈ 10 % — уходит
     * паром) дают ≈ 14,1 т смеси с ≈ 5,4 % битума (у горячего асфальтобетона 5–6 %); уплотнённый он весит
     * ≈ 2,35 т/м³ — 6 блоков. С НПЗ вяжущее — гудрон вакуумной колонны (дорожный битум без окисления, 09 §9.9):
     * {@code content/asphalt_from_vacuum_residue}, 750 мБ × 0,99 т/м³ ≈ 0,74 т на те же 8 гравия — ≈ 5,5 % битума.
     */
    public static final DeferredBlock<PcBlock> ASPHALT = decorPlain("asphalt", tile(MapColor.COLOR_BLACK), Spec.of());
    public static final DeferredBlock<PcBlock> ASPHALT_MARKING = decorPlain("asphalt_marking", tile(MapColor.COLOR_BLACK), Spec.of());
    public static final DeferredBlock<PcBlock> ASPHALT_MARKING_YELLOW = decorPlain("asphalt_marking_yellow", tile(MapColor.COLOR_BLACK),
            Spec.of());
    public static final DeferredBlock<PcBlock> ASPHALT_MARKING_ARROW = decorPlain("asphalt_marking_arrow", tile(MapColor.COLOR_BLACK),
            Spec.facing());

    // --- декор I1 (11 §11.6.2): линолеум щита управления, подвесной потолок, кабельные лотки, таблички ---
    public static final DeferredBlock<PcBlock> LINOLEUM_CONTROL = decorCube("linoleum_control", MapColor.COLOR_GRAY, true);
    public static final DeferredBlock<PcBlock> LINOLEUM_CONTROL_BEIGE = decorCube("linoleum_control_beige", MapColor.SAND, true);
    public static final DeferredBlock<PcBlock> LINOLEUM_CONTROL_PARQUET = decorCube("linoleum_control_parquet", MapColor.WOOD, true);
    public static final DeferredBlock<PcBlock> CEILING_TILE = decorCube("ceiling_tile", MapColor.SNOW, true);
    /** Светильник подвесного потолка: висит под перекрытием, питается от щитка освещения. */
    public static final DeferredBlock<LampBlock> CEILING_LIGHT_PANEL = lampBlock("ceiling_light_panel", LampKind.CEILING_PANEL,
            Spec.of(BlockStateProperties.LIT), 0, 14.5, 0, 16, 16, 16);
    public static final DeferredBlock<DecorBlock> CABLE_TRAY = decor("cable_tray", sheet(MapColor.METAL), Spec.facing(), 3, 0, 0, 13, 3, 16);
    public static final DeferredBlock<DecorBlock> CABLE_TRAY_CABLES = decor("cable_tray_cables", sheet(MapColor.METAL), Spec.facing(),
            3, 0, 0, 13, 3, 16);
    public static final DeferredBlock<DecorBlock> CABLE_TRAY_CORNER = decor("cable_tray_corner", sheet(MapColor.METAL), Spec.facing(),
            3, 0, 0, 16, 3, 13);
    public static final DeferredBlock<DecorBlock> CABLE_TRAY_TEE = decor("cable_tray_tee", sheet(MapColor.METAL), Spec.facing(),
            3, 0, 0, 16, 3, 16);
    public static final DeferredBlock<DecorBlock> CABLE_TRAY_VERTICAL = decor("cable_tray_vertical", sheet(MapColor.METAL), Spec.facing(),
            3, 0, 12.5, 13, 16, 16);
    public static final DeferredBlock<DecorBlock> ROOM_SIGN_ELECTRICAL = decor("room_sign_electrical", plate(), Spec.facing(),
            2, 5, 15.5, 14, 11, 16);
    public static final DeferredBlock<DecorBlock> ROOM_SIGN_PUMP = decor("room_sign_pump", plate(), Spec.facing(), 2, 5, 15.5, 14, 11, 16);
    public static final DeferredBlock<DecorBlock> ROOM_SIGN_CONTROL = decor("room_sign_control", plate(), Spec.facing(), 2, 5, 15.5, 14, 11, 16);

    // --- декор I2–I3 (11 §11.6.2): фальшпол, сэндвич-панели, трубная эстакада, защитные ворота ---
    /**
     * Фальшпол серверных и помещений АСУ: плиты 600 × 600 мм на стойках, под ними кабели и холодный воздух
     * кондиционеров; перфорированные плиты (≈ 25 % живого сечения) ставят перед шкафами, чтобы воздух шёл к стойкам.
     */
    public static final DeferredBlock<PcBlock> RAISED_FLOOR = decorCube("raised_floor", MapColor.METAL, true);
    public static final DeferredBlock<PcBlock> RAISED_FLOOR_SOLID = decorCube("raised_floor_solid", MapColor.METAL, true);
    /** Сэндвич-панели современных цехов: два профилированных стальных листа с полимерным покрытием, между ними минвата. */
    public static final DeferredBlock<PcBlock> SANDWICH_PANEL = decorPlain("sandwich_panel", cladding(MapColor.SNOW), Spec.of());
    public static final DeferredBlock<PcBlock> SANDWICH_PANEL_GREY = decorPlain("sandwich_panel_grey", cladding(MapColor.COLOR_LIGHT_GRAY),
            Spec.of());
    public static final DeferredBlock<PcBlock> SANDWICH_PANEL_BLUE = decorPlain("sandwich_panel_blue", cladding(MapColor.COLOR_BLUE),
            Spec.of());
    /**
     * Опора трубной эстакады НПЗ и ГПЗ: стойка 4 × 4 пикселя с траверсой поперёк фасада наверху; трубы кладут на
     * траверсы опор, поставленных в ряд. Форма — стойка и траверса, сбоку от стойки под траверсой свободно.
     */
    public static final DeferredBlock<DecorBlock> PIPE_RACK = decor("pipe_rack", sheet(MapColor.METAL), Spec.facing(),
            6, 0, 6, 10, 16, 10, 0, 13, 6.5, 16, 16, 9.5);
    /**
     * Защитные ворота: стальная створка 2 × 2 м толщиной 0,5 м со штурвалом на фасаде; от якоря створка идёт по +x
     * модели (на восток при фасаде на север, то есть влево, если смотреть на фасад) и вверх. Только декор, не
     * открываются: рабочий шлюз гермооболочки — {@code containment_hatch} (04d). Поршень ворота не двигает, как и
     * прочие многоклеточные блоки.
     */
    public static final DeferredBlock<DecorBlock> BLAST_DOOR_DECOR = decor("blast_door_decor",
            sheet(MapColor.METAL).strength(5.0f, 6.0f).pushReaction(PushReaction.BLOCK),
            Spec.facing().footprint(Footprint.of(Segment.box(0, 1, 0, 1, 0, 0))), 0, 0, 4, 32, 32, 12, 0, 30, 2, 32, 32, 14);

    // --- декор завода: электрооборудование и интерьер цеха ---
    public static final DeferredBlock<DecorBlock> ELECTRICAL_CABINET = decor("electrical_cabinet", sheet(MapColor.METAL), Spec.facing(), 0, 0, 0.5, 16, 16, 16);
    public static final DeferredBlock<DecorBlock> JUNCTION_BOX = decor("junction_box", sheet(MapColor.METAL), Spec.facing(), 3, 3, 14, 13, 13, 16);
    public static final DeferredBlock<DecorBlock> WALL_SOCKET = decor("wall_socket", plate(), Spec.facing(), 3, 3, 12.4, 13, 13, 16);
    public static final DeferredBlock<DecorBlock> KNIFE_SWITCH = decor("knife_switch", plate(), Spec.facing(), 3, 2, 10, 13, 14, 16);
    public static final DeferredBlock<DecorBlock> VOLTAGE_WARNING_SIGN = decor("voltage_warning_sign", plate(), Spec.facing(), 3, 4, 15.6, 13, 12, 16);
    public static final DeferredBlock<DecorBlock> CABLE_DRUM = decor("cable_drum", sheet(MapColor.WOOD), Spec.facing(), 0, 0.5, 0.5, 16, 15.5, 15.5);
    public static final DeferredBlock<DecorBlock> DIELECTRIC_MAT = decor("dielectric_mat", sheet(MapColor.COLOR_BLACK), Spec.of(), 0, 0, 0, 16, 0.5, 16);
    public static final DeferredBlock<DecorBlock> CONDUIT = decor("conduit", plate(), Spec.facing(), 0, 6, 14, 16, 10, 16);
    public static final DeferredBlock<DecorBlock> CONDUIT_VERTICAL = decor("conduit_vertical", plate(), Spec.facing(), 6, 0, 14, 10, 16, 16);
    public static final DeferredBlock<DecorBlock> WORKBENCH = decor("workbench", sheet(MapColor.METAL), Spec.facing(), 0, 0, 0, 16, 15, 16);
    public static final DeferredBlock<DecorBlock> LOCKER = decor("locker", sheet(MapColor.COLOR_GREEN), Spec.facing(), 1, 0, 2, 15, 16, 16);
    public static final DeferredBlock<DecorBlock> SHELVING = decor("shelving", sheet(MapColor.METAL), Spec.facing(), 0, 0, 1, 16, 16, 15);
    public static final DeferredBlock<DecorBlock> FIRE_EXTINGUISHER_WALL = decor("fire_extinguisher_wall", plate(), Spec.facing(), 5, 1, 11, 11, 13, 16);
    public static final DeferredBlock<DecorBlock> FIRE_HOSE_CABINET = decor("fire_hose_cabinet", sheet(MapColor.COLOR_RED), Spec.facing(), 1, 1, 13, 15, 15, 16);
    public static final DeferredBlock<DecorBlock> FIRST_AID_BOX = decor("first_aid_box", plate(), Spec.facing(), 4, 5, 14, 12, 11, 16);
    public static final DeferredBlock<DecorBlock> OIL_DRUM = decor("oil_drum", sheet(MapColor.COLOR_BLUE), Spec.of(), 1.5, 0, 1.5, 14.5, 15, 14.5);
    public static final DeferredBlock<DecorBlock> GAS_CYLINDERS = decor("gas_cylinders", sheet(MapColor.METAL), Spec.facing(), 0, 0, 7, 16, 15, 16);
    public static final DeferredBlock<DecorBlock> COLUMN_I_BEAM = decor("column_i_beam", sheet(MapColor.COLOR_BROWN), Spec.facing(), 3, 0, 3, 13, 16, 13);
    public static final DeferredBlock<DecorBlock> FLOOR_MARKING = decor("floor_marking", plate(), Spec.facing(), 0, 0, 0, 16, 0.1, 16);
    public static final DeferredBlock<DecorBlock> FLOOR_MARKING_HAZARD = decor("floor_marking_hazard", plate(), Spec.facing(), 0, 0, 0, 16, 0.1, 16);

    /** Шахтная вода в выработках — затопление (08 §8.2.9); предмета нет. */
    public static final DeferredBlock<LiquidBlock> MINE_WATER = BLOCKS.registerBlock("mine_water",
            p -> new LiquidBlock(PcFluids.MINE_WATER.source.get(), p),
            Properties.ofFullCopy(Blocks.WATER).mapColor(MapColor.TERRACOTTA_ORANGE).noLootTable());

    /** Реакторная тяжёлая вода из ведра: течёт как вода, в источник не превращается. */
    public static final DeferredBlock<LiquidBlock> HEAVY_WATER = BLOCKS.registerBlock("heavy_water",
            p -> new LiquidBlock(PcFluids.HEAVY_WATER.source.get(), p),
            Properties.ofFullCopy(Blocks.WATER).mapColor(MapColor.WATER).noLootTable());

    /** Пролитая нефть на суше (09 §9.11.9): течёт медленно, горит; предмета нет. */
    public static final DeferredBlock<LiquidBlock> CRUDE_OIL = BLOCKS.registerBlock("crude_oil",
            p -> new LiquidBlock(PcFluids.CRUDE_OIL.source.get(), p),
            Properties.ofFullCopy(Blocks.WATER).mapColor(MapColor.COLOR_BLACK).noLootTable().ignitedByLava());

    // аварии нефтегаза и разливы 09 §9.11, 14 §14.5
    /** Ёмкость СУГ 50 м³: BLEVE при пожаре (09 §9.11.6). */
    public static final DeferredBlock<PcDeviceBlock> GAS_STORAGE_BULLET = device("gas_storage_bullet", machine(),
            Spec.facing(PcProperties.ALARM).footprint(Footprint.of(Segment.box(-1, 1, 0, 1, 0, 1))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.hazard.GasStorageBulletBlockEntity::new));
    /** Плёнка нефти на воде: раскладывает {@code OilSpills}; предмета нет. */
    public static final DeferredBlock<dev.denfry.promptcritical.mod.hazard.SpillBlocks.OilSlickBlock> OIL_SLICK = BLOCKS.registerBlock("oil_slick",
            dev.denfry.promptcritical.mod.hazard.SpillBlocks.OilSlickBlock::new, Properties.of().mapColor(MapColor.COLOR_BLACK).noCollission()
                    .instabreak().noOcclusion().replaceable().pushReaction(PushReaction.DESTROY).noLootTable().sound(SoundType.HONEY_BLOCK));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.hazard.SpillBlocks.OilBoomBlock> OIL_BOOM = withItem(BLOCKS.registerBlock("oil_boom",
            dev.denfry.promptcritical.mod.hazard.SpillBlocks.OilBoomBlock::new, Properties.of().mapColor(MapColor.COLOR_ORANGE).strength(0.5f)
                    .noOcclusion().sound(SoundType.WOOL).pushReaction(PushReaction.DESTROY)));
    public static final DeferredBlock<PcBlock> BOOM_ANCHOR = block("boom_anchor", Properties.of().mapColor(MapColor.STONE).strength(1.5f)
            .noOcclusion().requiresCorrectToolForDrops(), Spec.of());
    public static final DeferredBlock<PcDeviceBlock> OIL_SKIMMER = device("oil_skimmer", machine(), Spec.facing(PcProperties.RUNNING),
            FoundryBlock.with(dev.denfry.promptcritical.mod.hazard.OilSkimmerBlockEntity::new));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.hazard.SpillBlocks.OiledShoreBlock> OILED_SAND = withItem(BLOCKS.registerBlock("oiled_sand",
            p -> new dev.denfry.promptcritical.mod.hazard.SpillBlocks.OiledShoreBlock(p, false),
            Properties.ofFullCopy(Blocks.SAND).mapColor(MapColor.COLOR_BLACK).randomTicks()));
    public static final DeferredBlock<dev.denfry.promptcritical.mod.hazard.SpillBlocks.OiledShoreBlock> OILED_GRAVEL = withItem(BLOCKS.registerBlock("oiled_gravel",
            p -> new dev.denfry.promptcritical.mod.hazard.SpillBlocks.OiledShoreBlock(p, true),
            Properties.ofFullCopy(Blocks.GRAVEL).mapColor(MapColor.COLOR_BLACK).randomTicks()));

    // трубопроводы и резервуарный парк 09 §9.8
    /** Уровнемер на крыше резервуара Create: уровень, перелив, потери от испарения, плавающая крыша. */
    public static final DeferredBlock<PcDeviceBlock> TANK_GAUGE = device("tank_gauge", instrument(),
            Spec.facing(BlockStateProperties.POWERED), dev.denfry.promptcritical.mod.hazard.TankGaugeBlock.create());
    /** Камеры запуска и приёма скребка: границы участка трубопровода из труб Create. */
    public static final DeferredBlock<PcDeviceBlock> PIG_LAUNCHER = device("pig_launcher", machine(),
            Spec.facing(BlockStateProperties.OPEN).footprint(Footprint.of(Segment.box(-1, 1, 0, 0, 0, 0))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.hazard.PigTrapBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> PIG_RECEIVER = device("pig_receiver", machine(),
            Spec.facing(BlockStateProperties.OPEN).footprint(Footprint.of(Segment.box(-1, 1, 0, 0, 0, 0))),
            FoundryBlock.with(dev.denfry.promptcritical.mod.hazard.PigTrapBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> CP_RECTIFIER = device("cp_rectifier", machine(),
            Spec.facing(PcProperties.RUNNING).footprint(FP_TALL2), FoundryBlock.with(dev.denfry.promptcritical.mod.hazard.CpRectifierBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> CP_TEST_POST = device("cp_test_post", instrument(), Spec.facing(),
            FoundryBlock.with(dev.denfry.promptcritical.mod.hazard.CpTestPostBlockEntity::new));

    // --- служебные ---
    /** Клетка конструкции, через которую машина отдаёт вращение в сеть Create (03a §3a.12.3). */
    public static final DeferredBlock<KineticPortBlock> KINETIC_PORT = BLOCKS.registerBlock("kinetic_port",
            KineticPortBlock::new, Properties.of().mapColor(MapColor.METAL).strength(3.5f, 6.0f).noOcclusion()
                    .noLootTable().pushReaction(PushReaction.BLOCK).isViewBlocking((s, l, p) -> false));
    public static final DeferredBlock<MultiblockPartBlock> MULTIBLOCK_PART = BLOCKS.registerBlock("multiblock_part",
            MultiblockPartBlock::new, Properties.of().mapColor(MapColor.METAL).strength(3.5f, 6.0f).noOcclusion()
                    .noLootTable().pushReaction(PushReaction.BLOCK).isViewBlocking((s, l, p) -> false));
    /** Клетка-часть машины реального масштаба с патрубком: пустой BE, чтобы к ней стыковалась труба Create. */
    public static final DeferredBlock<dev.denfry.promptcritical.mod.multiblock.PortCellBlock> PORT_CELL = BLOCKS.registerBlock("port_cell",
            dev.denfry.promptcritical.mod.multiblock.PortCellBlock::new, Properties.of().mapColor(MapColor.METAL).strength(3.5f, 6.0f)
                    .noOcclusion().noLootTable().pushReaction(PushReaction.BLOCK).isViewBlocking((s, l, p) -> false));
    // --- автоматика A1–A2 и пульт (03d, 03c, этап 9 M3) ---
    public static final DeferredBlock<PcDeviceBlock> RELAY = automationWall("relay", Spec.facing(PcProperties.PICKED), RELAY_BOX);
    public static final DeferredBlock<PcDeviceBlock> RELAY_LATCHING = automationWall("relay_latching", Spec.facing(PcProperties.PICKED),
            RELAY_BOX);
    public static final DeferredBlock<PcDeviceBlock> TIME_RELAY = automationWall("time_relay",
            Spec.facing(PcProperties.RUNNING, PcProperties.DONE), 0.5, 1, 8, 15.5, 15, 16);
    public static final DeferredBlock<PcDeviceBlock> STEPPING_SWITCH = automationBlock("stepping_switch", Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> CAM_CONTROLLER = automationBlock("cam_controller", Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> PROCESS_SWITCH = automationWall("process_switch",
            Spec.facing(PcProperties.PROCESS_KIND, PcProperties.ALARM), 4, 0, 9.4, 12, 15.5, 16);
    public static final DeferredBlock<PcDeviceBlock> RELAY_POWER_SUPPLY = automationWall("relay_power_supply",
            Spec.facing(BlockStateProperties.POWERED, PcProperties.ALARM), 0.5, 1, 8.4, 15.5, 15, 16);
    /** Аккумуляторная батарея оперативного тока 24 В рядом с выпрямителем реле. */
    public static final DeferredBlock<PcDeviceBlock> STATION_BATTERY = device("station_battery", machine().noOcclusion(),
            Spec.facing(PcProperties.CHARGE), dev.denfry.promptcritical.mod.foundry.FoundryBlock.with(
                    dev.denfry.promptcritical.mod.automation.StationBatteryBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> RELAY_RACK = device("relay_rack", machine(),
            Spec.facing(BlockStateProperties.OPEN).footprint(FP_TALL2),
            FoundryBlock.with(dev.denfry.promptcritical.mod.automation.RelayRackBlockEntity::new));
    public static final DeferredBlock<PcDeviceBlock> REDSTONE_INTERFACE = automationWall("redstone_interface",
            Spec.facing(BlockStateProperties.POWERED), RELAY_BOX);
    public static final DeferredBlock<PcDeviceBlock> PUSHBUTTON = automationWall("pushbutton", Spec.facing(BlockStateProperties.LIT),
            0, 0, 10.97, 16, 16, 16);
    public static final DeferredBlock<PcDeviceBlock> SELECTOR_SWITCH = automationWall("selector_switch", Spec.facing(), 0, 0, 12.5, 16, 16, 16);
    public static final DeferredBlock<PcDeviceBlock> KEY_SWITCH = automationWall("key_switch", Spec.facing(), 0, 0, 12.5, 16, 16, 16);
    public static final DeferredBlock<PcDeviceBlock> INDICATOR_LAMP = automationWall("indicator_lamp", Spec.facing(BlockStateProperties.LIT),
            0, 0, 10.5, 16, 16, 16);
    public static final DeferredBlock<PcDeviceBlock> GAS_DETECTOR = automationWall("gas_detector", Spec.facing(PcProperties.GAS_ALARM),
            4, 2, 8, 12.5, 15, 16);
    public static final DeferredBlock<PcDeviceBlock> ANALOG_SUMMER = automationBlock("analog_summer", Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> ANALOG_INTEGRATOR = automationBlock("analog_integrator", Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> ANALOG_DIFFERENTIATOR = automationBlock("analog_differentiator", Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> ANALOG_MULTIPLIER = automationBlock("analog_multiplier", Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> ANALOG_FUNCTION = automationBlock("analog_function", Spec.facing());
    public static final DeferredBlock<PcDeviceBlock> ANALOG_COMPARATOR = automationBlock("analog_comparator", Spec.facing(PcProperties.ALARM));
    public static final DeferredBlock<PcDeviceBlock> MANUAL_STATION = automationWall("manual_station", Spec.facing(PcProperties.MANUAL),
            0, 0, 4.5, 16, 16, 16);
    public static final DeferredBlock<PcDeviceBlock> SIGNAL_CONVERTER = automationWall("signal_converter", Spec.facing(), 0.5, 1, 9, 15.5, 15, 16);
    /** ПЛК (A3): программируемый контроллер на IL с модулями ввода-вывода. */
    public static final DeferredBlock<PcDeviceBlock> PLC = automationBlock("plc", Spec.facing(PcProperties.RUNNING));
    /** Логический блок ПАЗ (A3): голосование датчиков, останов снятием питания, байпас и квитирование. */
    public static final DeferredBlock<PcDeviceBlock> SIS_LOGIC = automationBlock("sis_logic_solver", Spec.facing(PcProperties.ALARM).footprint(FP_TALL2));


    private PcBlocks() {
    }

    private static <B extends Block> DeferredBlock<B> withItem(DeferredBlock<B> b) {
        WITH_ITEMS.add(b);
        return b;
    }

    /** Блок декора с формами: плита и ступени, у крашеного бетона ещё стенка (11 §11.6.2). */
    private static DeferredBlock<PcBlock> decorCube(String name, MapColor color, boolean forms) {
        DeferredBlock<PcBlock> base = decorPlain(name, tile(color), Spec.of());
        if (forms) {
            DECOR_FORMS.put(decorOf(BLOCKS.registerBlock(name + "_slab", SlabBlock::new, tile(color))), new Form("slab", name));
            DECOR_FORMS.put(decorOf(BLOCKS.registerBlock(name + "_stairs",
                    p -> new StairBlock(base.get().defaultBlockState(), p), tile(color))), new Form("stairs", name));
            if (name.startsWith("painted_concrete"))
                DECOR_FORMS.put(decorOf(BLOCKS.registerBlock(name + "_wall", WallBlock::new, tile(color).forceSolidOn())),
                        new Form("wall", name));
        }
        return base;
    }

    private static DeferredBlock<DecorBlock> decor(String name, Properties props, Spec spec, double... box) {
        return decorOf(BLOCKS.registerBlock(name, p -> DecorBlock.create(p, spec, box, false), props));
    }

    private static DeferredBlock<LampBlock> lampBlock(String name, LampKind kind, Spec spec, double... box) {
        Properties props = Properties.of().mapColor(MapColor.METAL).strength(1.0f).sound(SoundType.LANTERN).noOcclusion()
                .lightLevel(st -> st.hasProperty(BlockStateProperties.LIT) && st.getValue(BlockStateProperties.LIT) ? kind.light() : 0);
        DeferredBlock<LampBlock> b = decorOf(BLOCKS.registerBlock(name, p -> LampBlock.create(p, spec, box, kind), props));
        LAMPS.add(b);
        return b;
    }

    private static DeferredBlock<PcBlock> decorPlain(String name, Properties props, Spec spec) {
        return decorOf(BLOCKS.registerBlock(name, p -> PcBlock.create(p, spec), props));
    }

    private static <B extends Block> DeferredBlock<B> decorOf(DeferredBlock<B> b) {
        DECOR.add(b);
        return withItem(b);
    }

    private static DeferredBlock<PcBlock> block(String name, Properties props, Spec spec) {
        return withItem(BLOCKS.registerBlock(name, p -> PcBlock.create(p, spec), props));
    }

    private static DeferredBlock<PcDeviceBlock> automationWall(String name, Spec spec, double... box) {
        return device(name, instrument(), spec, dev.denfry.promptcritical.mod.automation.AutomationWallBlock.wall(
                (pos, state) -> dev.denfry.promptcritical.mod.automation.AutomationBlockEntities.create(name, pos, state), box));
    }

    private static DeferredBlock<PcDeviceBlock> automationBlock(String name, Spec spec) {
        return device(name, machine(), spec,
                FoundryBlock.with((pos, state) -> dev.denfry.promptcritical.mod.automation.AutomationBlockEntities.create(name, pos, state)));
    }

    private static DeferredBlock<PcDeviceBlock> device(String name, Properties props, Spec spec) {
        return device(name, props, spec, PcDeviceBlock::create);
    }

    private static DeferredBlock<PcDeviceBlock> device(String name, Properties props, Spec spec,
            BiFunction<Properties, Spec, ? extends PcDeviceBlock> factory) {
        DeferredBlock<PcDeviceBlock> b = withItem(BLOCKS.registerBlock(name, p -> factory.apply(p, spec), props));
        DEVICES.add(b);
        return b;
    }

    /** Порода нефтегазоносного разреза: колется киркой, в топологии не участвует. */
    private static DeferredBlock<PcBlock> geology(String name, MapColor color) {
        return geologyOf(block(name, Properties.of().mapColor(color).instrument(NoteBlockInstrument.BASEDRUM)
                .requiresCorrectToolForDrops().strength(2.0f, 6.0f), Spec.of()));
    }

    private static DeferredBlock<PcBlock> geologyOf(DeferredBlock<PcBlock> b) {
        GEOLOGY.add(b);
        return b;
    }

    /** Породы разреза I2: вне топологии, как руды. */
    public static List<DeferredBlock<PcBlock>> geology() {
        return Collections.unmodifiableList(GEOLOGY);
    }

    /** Аппарат передела урана: один блок, фасад и флаг работы. */
    private static DeferredBlock<PcDeviceBlock> uranium(String name, BiFunction<BlockPos, net.minecraft.world.level.block.state.BlockState, ? extends net.minecraft.world.level.block.entity.BlockEntity> be) {
        return device(name, machine(), Spec.facing(PcProperties.RUNNING), FoundryBlock.with(be));
    }

    private static DeferredBlock<PcBlock> ore02(String name) {
        DeferredBlock<PcBlock> b = block(name, ore(), Spec.of());
        SELF_ASSAYED.add(b);
        return b;
    }

    private static DeferredBlock<PcBlock> ore(String name, String rawItem) {
        return oreBlock(name, rawItem, Spec.of(PcProperties.HOST));
    }

    private static DeferredBlock<PcBlock> oreBlock(String name, String rawItem, Spec spec) {
        DeferredBlock<PcBlock> b = block(name, ore(), spec);
        ORE_DROPS.put(b, rawItem);
        return b;
    }

    public static List<DeferredBlock<? extends Block>> withItems() {
        return Collections.unmodifiableList(WITH_ITEMS);
    }

    public static Map<DeferredBlock<? extends Block>, String> oreDrops() {
        return Collections.unmodifiableMap(ORE_DROPS);
    }

    /** Руды, которые выпадают сами и несут {@code ore_assay}. */
    public static List<DeferredBlock<PcBlock>> selfAssayed() {
        return Collections.unmodifiableList(SELF_ASSAYED);
    }

    public static Map<DeferredBlock<? extends Block>, Form> decorForms() {
        return Collections.unmodifiableMap(DECOR_FORMS);
    }

    public static List<DeferredBlock<PcDeviceBlock>> devices() {
        return Collections.unmodifiableList(DEVICES);
    }

    public static List<DeferredBlock<? extends Block>> decor() {
        return Collections.unmodifiableList(DECOR);
    }

    /** Блоки, состояние которых участвует в топологии (05 §5.3.3): всё, кроме руд и декора. */
    public static List<Block> topologyRelevant() {
        List<Block> out = new ArrayList<>();
        for (DeferredBlock<? extends Block> b : WITH_ITEMS) {
            if (!ORE_DROPS.containsKey(b) && !SELF_ASSAYED.contains(b) && !DECOR.contains(b) && !GEOLOGY.contains(b) && b != FIRECLAY
                    && b != VEIN_QUARTZ)
                out.add(b.get());
        }
        out.add(MULTIBLOCK_PART.get());
        out.add(KINETIC_PORT.get());
        out.add(PORT_CELL.get());
        return out;
    }
}
