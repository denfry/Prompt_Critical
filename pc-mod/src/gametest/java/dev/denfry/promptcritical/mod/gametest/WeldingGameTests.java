package dev.denfry.promptcritical.mod.gametest;

import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.electronics.ElectronicsPanels;
import dev.denfry.promptcritical.mod.electronics.SubmergedArcFurnaceBlockEntity;
import dev.denfry.promptcritical.mod.grid.MachinePower;
import dev.denfry.promptcritical.mod.manufacturing.AcetyleneGeneratorBlockEntity;
import dev.denfry.promptcritical.mod.manufacturing.ManufacturingItems;
import dev.denfry.promptcritical.mod.manufacturing.Smithy;
import dev.denfry.promptcritical.mod.manufacturing.WeldingManipulatorBlockEntity;
import dev.denfry.promptcritical.mod.manufacturing.WeldingPanels.ManipulatorState;
import dev.denfry.promptcritical.mod.manufacturing.WeldingPanels.Result;
import dev.denfry.promptcritical.mod.manufacturing.WeldingPostBlockEntity;
import dev.denfry.promptcritical.mod.ops.Lockouts;
import dev.denfry.promptcritical.mod.ops.Permits;
import dev.denfry.promptcritical.mod.registry.PcBlocks;
import dev.denfry.promptcritical.mod.registry.PcFluids;
import dev.denfry.promptcritical.mod.registry.PcItems;
import dev.denfry.promptcritical.sim.manufacturing.PartDefect;
import dev.denfry.promptcritical.sim.manufacturing.Workpiece;
import dev.denfry.promptcritical.sim.metallurgy.HeatTreatState;
import dev.denfry.promptcritical.sim.metallurgy.SteelFamily;
import dev.denfry.promptcritical.sim.metallurgy.SteelGrade;
import dev.denfry.promptcritical.sim.ops.PermitEnforcement;
import dev.denfry.promptcritical.sim.ops.PermitRegistry;
import dev.denfry.promptcritical.sim.ops.PermitType;
import java.util.Map;
import net.minecraft.core.BlockPos;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.material.Fluids;
import net.neoforged.neoforge.capabilities.Capabilities;
import net.neoforged.neoforge.fluids.FluidStack;
import net.neoforged.neoforge.fluids.capability.IFluidHandler;
import net.neoforged.neoforge.items.IItemHandler;
import net.neoforged.neoforge.items.ItemHandlerHelper;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/**
 * Сварка (18 §18.6.10): дуговой и газовый шов на посту, ацетиленовый генератор, карбид в рудно-термической печи;
 * сварочный манипулятор автоматической ступени (18 §18.7).
 */
@GameTestHolder(PromptCritical.MOD_ID)
@PrefixGameTestTemplate(false)
public final class WeldingGameTests {
    private static final String SMALL = "gametest/empty_3x3x3";
    private static final BlockPos POST = new BlockPos(1, 1, 1), GEN = new BlockPos(2, 1, 1), MANIP = new BlockPos(1, 1, 2),
            TANK = new BlockPos(1, 1, 0);

    private WeldingGameTests() {
    }

    private static SteelGrade iron() {
        return SteelGrade.of(SteelFamily.WROUGHT_IRON, SteelFamily.WROUGHT_IRON.designation, Map.of("C", 0.05f), HeatTreatState.AS_ROLLED);
    }

    private static WeldingPostBlockEntity post(GameTestHelper h, Workpiece a, Workpiece b) {
        h.setBlock(POST, PcBlocks.WELDING_POST.get().defaultBlockState());
        WeldingPostBlockEntity p = h.getBlockEntity(POST);
        long now = h.getLevel().getGameTime();
        p.panelItems().setStackInSlot(0, Smithy.stack(a, now));
        p.panelItems().setStackInSlot(1, Smithy.stack(b, now));
        return p;
    }

    @GameTest(template = SMALL, timeoutTicks = 300)
    public static void arcJoinsTwoBarsInTwoPassesAndBurnsAnElectrode(GameTestHelper h) {
        Workpiece bar = Workpiece.bar(iron(), Workpiece.Section.SQUARE, 0.008, 0.008, 0.1, 293.15);
        WeldingPostBlockEntity p = post(h, bar, bar);
        h.assertTrue(p.start(null) == Result.NO_ELECTRODE, "no electrodes, no arc");
        p.panelItems().setStackInSlot(2, new ItemStack(ManufacturingItems.WELDING_ELECTRODE.get(), 3));
        h.assertTrue(p.start(null) == Result.NONE && p.welding(), "the arc is struck");
        h.succeedWhen(() -> {
            h.assertFalse(p.welding(), "still welding");
            h.assertTrue(p.lastResult() == Result.SOUND, "sound seam, got " + p.lastResult());
            h.assertTrue(p.panelItems().getStackInSlot(1).isEmpty(), "the second bar went into the seam");
            var joined = Smithy.read(p.panelItems().getStackInSlot(0), h.getLevel().getGameTime());
            h.assertTrue(joined != null && Math.abs(joined.lengthM() - 0.2) < 1e-3, "one bar twice as long");
            h.assertTrue(p.severity(PartDefect.LACK_OF_FUSION) == 0, "no lack of fusion");
        });
    }

    @GameTest(template = SMALL, timeoutTicks = 60)
    public static void arcGoesOutWithoutABoard(GameTestHelper h) {
        MachinePower.strictArea(h.getLevel(), h.absolutePos(BlockPos.ZERO), h.absolutePos(new BlockPos(2, 2, 2)));
        Workpiece bar = Workpiece.bar(iron(), Workpiece.Section.SQUARE, 0.008, 0.008, 0.1, 293.15);
        WeldingPostBlockEntity p = post(h, bar, bar);
        p.panelItems().setStackInSlot(2, new ItemStack(ManufacturingItems.WELDING_ELECTRODE.get(), 3));
        p.start(null);
        h.succeedWhen(() -> {
            h.assertTrue(p.lastResult() == Result.NO_POWER, "no board within reach: the arc goes out, got " + p.lastResult());
            h.assertFalse(p.panelItems().getStackInSlot(1).isEmpty(), "both pieces stay");
        });
    }

    @GameTest(template = SMALL)
    public static void piecesOfDifferentSectionAreRefused(GameTestHelper h) {
        WeldingPostBlockEntity p = post(h, Workpiece.bar(iron(), Workpiece.Section.SQUARE, 0.008, 0.008, 0.1, 293.15),
                Workpiece.bar(iron(), Workpiece.Section.SQUARE, 0.02, 0.02, 0.1, 293.15));
        p.panelItems().setStackInSlot(2, new ItemStack(ManufacturingItems.WELDING_ELECTRODE.get()));
        h.assertTrue(p.start(null) == Result.MISMATCH, "8 mm and 20 mm do not butt-weld");
        h.succeed();
    }

    @GameTest(template = SMALL, timeoutTicks = 400)
    public static void gasFlameFromAGeneratorNextToThePostWeldsAStrip(GameTestHelper h) {
        Workpiece strip = Workpiece.bar(iron(), Workpiece.Section.FLAT, 0.002, 0.02, 0.1, 293.15);
        WeldingPostBlockEntity p = post(h, strip, strip);
        h.setBlock(GEN, PcBlocks.ACETYLENE_GENERATOR.get().defaultBlockState());
        AcetyleneGeneratorBlockEntity g = h.getBlockEntity(GEN);
        p.setMode(WeldingPostBlockEntity.Mode.GAS);
        h.assertTrue(p.start(null) == Result.NO_GAS, "no gas yet");
        g.fluids(null).fill(new FluidStack(Fluids.WATER, 1000), IFluidHandler.FluidAction.EXECUTE);
        g.panelItems().setStackInSlot(0, new ItemStack(ManufacturingItems.CALCIUM_CARBIDE.get()));
        p.fluids(null).fill(new FluidStack(PcFluids.OXYGEN.source.get(), 2), IFluidHandler.FluidAction.EXECUTE);
        p.setGas(225, 1.15);
        h.runAfterDelay(40, () -> {
            h.assertTrue(g.acetylene().exact() > 0, "the generator makes acetylene");
            h.assertTrue(g.basketKg() > 0 && g.basketKg() < AcetyleneGeneratorBlockEntity.CARBIDE_KG, "carbide is being used up");
            h.assertTrue(p.start(null) == Result.NONE, "the flame is lit");
        });
        h.succeedWhen(() -> {
            h.assertTrue(p.lastResult() == Result.SOUND, "a 2 mm strip at 110 L/h per mm is sound, got " + p.lastResult());
            h.assertTrue(p.panelItems().getStackInSlot(1).isEmpty(), "joined");
        });
    }

    @GameTest(template = SMALL)
    public static void submergedArcFurnaceTakesLimeForCarbide(GameTestHelper h) {
        h.setBlock(POST, PcBlocks.SUBMERGED_ARC_FURNACE.get().defaultBlockState());
        SubmergedArcFurnaceBlockEntity f = h.getBlockEntity(POST);
        h.assertTrue(f.accepts(new ItemStack(PcItems.BURNT_LIME.get())), "burnt lime goes into the charge");
        f.panelItems().setStackInSlot(0, new ItemStack(PcItems.BURNT_LIME.get(), 2));
        int[] out = new int[ElectronicsPanels.E_CHANNELS];
        f.readPanel(out);
        h.assertTrue(out[ElectronicsPanels.E_C] == 1, "the furnace is on carbide");
        h.assertTrue(out[ElectronicsPanels.E_A] == 30, "3.0 kWh per kg of carbide, got " + out[ElectronicsPanels.E_A]);
        h.succeed();
    }

    private static WeldingManipulatorBlockEntity manipulator(GameTestHelper h) {
        h.setBlock(POST, PcBlocks.WELDING_POST.get().defaultBlockState());
        h.setBlock(MANIP, PcBlocks.WELDING_MANIPULATOR.get().defaultBlockState());
        return h.getBlockEntity(MANIP);
    }

    @GameTest(template = SMALL, timeoutTicks = 700)
    public static void manipulatorWeldsAPairWithoutAPlayer(GameTestHelper h) {
        WeldingManipulatorBlockEntity m = manipulator(h);
        WeldingPostBlockEntity p = h.getBlockEntity(POST);
        IItemHandler in = h.getLevel().getCapability(Capabilities.ItemHandler.BLOCK, h.absolutePos(MANIP), null);
        h.assertTrue(in != null, "the manipulator is open to funnels and hoppers");
        Workpiece bar = Workpiece.bar(iron(), Workpiece.Section.SQUARE, 0.008, 0.008, 0.1, 293.15);
        long now = h.getLevel().getGameTime();
        h.assertTrue(ItemHandlerHelper.insertItem(in, Smithy.stack(bar, now), false).isEmpty(), "the first bar goes in");
        h.assertTrue(ItemHandlerHelper.insertItem(in, Smithy.stack(bar, now), false).isEmpty(), "the second bar goes in");
        h.assertTrue(ItemHandlerHelper.insertItem(in, new ItemStack(ManufacturingItems.WELDING_ELECTRODE.get(), 3), false).isEmpty(),
                "electrodes go in");
        m.setAuto(true);
        h.succeedWhen(() -> {
            ItemStack out = m.panelItems().getStackInSlot(WeldingManipulatorBlockEntity.OUTPUT_SLOT);
            h.assertFalse(out.isEmpty(), "no welded piece in the output yet: " + m.state());
            Workpiece joined = Smithy.read(out, h.getLevel().getGameTime());
            h.assertTrue(joined != null && Math.abs(joined.lengthM() - 0.2) < 1e-3, "one bar twice as long");
            h.assertTrue(joined.severity(PartDefect.LACK_OF_FUSION) == 0, "no lack of fusion at the default current");
            h.assertTrue(m.seams() == 1 && m.lastResult() == Result.SOUND, "one sound seam, got " + m.seams() + " " + m.lastResult());
            h.assertTrue(m.fault() == Result.NONE, "no fault, got " + m.fault());
            h.assertTrue(p.panelItems().getStackInSlot(0).isEmpty() && p.panelItems().getStackInSlot(1).isEmpty(), "the post table is clear");
            h.assertTrue(m.state() == ManipulatorState.NO_PAIR, "waits for the next pair, got " + m.state());
        });
    }

    /**
     * Пропан в баке у поста — горючее в 11 м (13 §13.2.5), и ни одного действующего наряда HOT над постом: огневые работы
     * при {@code ENFORCED} запрещены.
     */
    private static void propaneAndNoHotPermit(GameTestHelper h) {
        IFluidHandler cap = h.getLevel().getCapability(Capabilities.FluidHandler.BLOCK, h.absolutePos(TANK), null);
        h.assertTrue(cap != null && cap.fill(new FluidStack(PcFluids.PROPANE.source.get(), 1000), IFluidHandler.FluidAction.EXECUTE) > 0,
                "propane in the tank");
        BlockPos at = h.absolutePos(POST);
        h.assertTrue(Permits.flammableNear(h.getLevel(), at, PermitRegistry.HOT_WORK_RADIUS_M), "propane within 11 m of the post");
        // мир GameTest хранит наряды между прогонами: закрыть оставшийся наряд HOT над постом, если он есть
        PermitRegistry reg = Permits.registry(h.getLevel());
        long now = Permits.tick(h.getLevel());
        for (int i = 0; i < 4; i++) {
            PermitRegistry.Permit stale = reg.activeCovering(PermitType.HOT, Lockouts.key(at));
            if (stale == null) break;
            reg.addWork(stale.id(), stale.requiredWorkS());
            reg.complete(stale.id(), now);
            reg.close(stale.id(), false, now);
        }
        h.assertTrue(reg.activeCovering(PermitType.HOT, Lockouts.key(at)) == null, "no active HOT permit over the post");
    }

    @GameTest(template = SMALL, timeoutTicks = 100, batch = "weld_manipulator_permit_alone")
    public static void manipulatorRefusesNearFlammablesWithoutPermit(GameTestHelper h) {
        h.setBlock(TANK, com.simibubi.create.AllBlocks.FLUID_TANK.getDefaultState());
        WeldingManipulatorBlockEntity m = manipulator(h);
        WeldingPostBlockEntity p = h.getBlockEntity(POST);
        h.runAfterDelay(2, () -> {
            propaneAndNoHotPermit(h);
            Workpiece bar = Workpiece.bar(iron(), Workpiece.Section.SQUARE, 0.008, 0.008, 0.1, 293.15);
            long t = h.getLevel().getGameTime();
            m.panelItems().setStackInSlot(0, Smithy.stack(bar, t));
            m.panelItems().setStackInSlot(1, Smithy.stack(bar, t));
            m.panelItems().setStackInSlot(WeldingManipulatorBlockEntity.ELECTRODE_SLOT, new ItemStack(ManufacturingItems.WELDING_ELECTRODE.get(), 3));
            m.setAuto(true);
            m.runSeconds((int) Math.ceil(WeldingManipulatorBlockEntity.HANDLING_S) + 1, PermitEnforcement.ENFORCED);
            h.assertTrue(m.fault() == Result.REFUSED && m.lastResult() == Result.REFUSED, "hot work refused without a permit, got " + m.fault());
            h.assertTrue(m.state() == ManipulatorState.FAULT, "the cycle stops, got " + m.state());
            h.assertFalse(p.welding(), "the post was not lit");
            h.assertFalse(p.panelItems().getStackInSlot(0).isEmpty() || p.panelItems().getStackInSlot(1).isEmpty(),
                    "the pair waits on the table");
            h.assertTrue(m.panelItems().getStackInSlot(WeldingManipulatorBlockEntity.OUTPUT_SLOT).isEmpty() && m.seams() == 0, "nothing welded");
            h.succeed();
        });
    }

    /**
     * Без электродов дугу не зажечь, значит и огневых работ нет: манипулятор останавливается с настоящей причиной
     * {@code NO_ELECTRODE}, а не с отказом по наряду, хотя рядом пропан, наряда нет и принуждение {@code ENFORCED}.
     */
    @GameTest(template = SMALL, timeoutTicks = 100, batch = "weld_manipulator_permit_alone")
    public static void manipulatorWithoutElectrodesStopsOnThemBeforeThePermitCheck(GameTestHelper h) {
        h.setBlock(TANK, com.simibubi.create.AllBlocks.FLUID_TANK.getDefaultState());
        WeldingManipulatorBlockEntity m = manipulator(h);
        WeldingPostBlockEntity p = h.getBlockEntity(POST);
        h.runAfterDelay(2, () -> {
            propaneAndNoHotPermit(h);
            h.assertTrue(p.mode() == WeldingPostBlockEntity.Mode.ARC, "the post is in arc mode");
            Workpiece bar = Workpiece.bar(iron(), Workpiece.Section.SQUARE, 0.008, 0.008, 0.1, 293.15);
            long t = h.getLevel().getGameTime();
            m.panelItems().setStackInSlot(0, Smithy.stack(bar, t));
            m.panelItems().setStackInSlot(1, Smithy.stack(bar, t));
            m.setAuto(true);
            m.runSeconds((int) Math.ceil(WeldingManipulatorBlockEntity.HANDLING_S) + 1, PermitEnforcement.ENFORCED);
            h.assertTrue(m.fault() == Result.NO_ELECTRODE && m.lastResult() == Result.NO_ELECTRODE,
                    "stops on the missing electrode, not on the permit, got " + m.fault());
            h.assertTrue(m.state() == ManipulatorState.FAULT, "the cycle stops, got " + m.state());
            h.assertTrue(p.readiness() == Result.NO_ELECTRODE && p.lastResult() == Result.NO_ELECTRODE,
                    "the post is not ready and shows why, got " + p.readiness() + " " + p.lastResult());
            h.assertFalse(p.welding(), "no arc struck");
            h.assertFalse(p.panelItems().getStackInSlot(0).isEmpty() || p.panelItems().getStackInSlot(1).isEmpty(),
                    "the pair waits on the table");
            h.succeed();
        });
    }
}
