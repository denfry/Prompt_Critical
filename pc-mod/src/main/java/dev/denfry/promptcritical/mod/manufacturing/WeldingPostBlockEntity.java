package dev.denfry.promptcritical.mod.manufacturing;

import dev.denfry.promptcritical.mod.foundry.MachineInventory;
import dev.denfry.promptcritical.mod.grid.MachinePower;
import dev.denfry.promptcritical.mod.ironworks.GasBuffer;
import dev.denfry.promptcritical.mod.panel.PanelLayout;
import dev.denfry.promptcritical.mod.registry.PcFluids;
import dev.denfry.promptcritical.mod.manufacturing.WeldingPanels.Result;
import dev.denfry.promptcritical.sim.manufacturing.Acetylene;
import dev.denfry.promptcritical.sim.manufacturing.PartDefect;
import dev.denfry.promptcritical.sim.manufacturing.PartSpec;
import dev.denfry.promptcritical.sim.manufacturing.Welding;
import dev.denfry.promptcritical.sim.manufacturing.Workpiece;
import java.util.Arrays;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.HolderLookup;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.state.BlockState;
import net.neoforged.neoforge.fluids.FluidStack;
import net.neoforged.neoforge.fluids.capability.IFluidHandler;
import org.jetbrains.annotations.Nullable;

/**
 * Сварочный пост {@code welding_post} (18 §18.6.10): стыковой шов двух кусков одной стали и сечения дугой или
 * пламенем. Дуга — сварочный трансформатор от щита 0,4 кВ ({@link MachinePower}): щит недодаёт мощности — падает
 * ток, падает погонная энергия, шов с непроваром; ток ниже {@link Welding#ARC_MIN_CURRENT} рекомендуемого — дуга
 * гаснет. Пламя — ацетилен из соседнего генератора (шлангом, дробно) или трубами и кислород трубами от ВРУ. Шов
 * идёт в реальном времени: дуга — проход за проходом со скоростью сварщика, пламя — по правилу v ≈ 12/s м/ч.
 * Начало шва — огневые работы (13 §13.2.5, {@link dev.denfry.promptcritical.mod.ops.HotWorks}).
 */
public final class WeldingPostBlockEntity extends SmithyDevice {
    public static final int GAS_MB = 6;
    public static final int AMPS_MIN = 60, AMPS_MAX = 300, FLOW_MIN = 50, FLOW_MAX = 2000;
    private static final double DT = 0.05;
    private static final MachineInventory.Role[] ROLES = {MachineInventory.Role.INPUT, MachineInventory.Role.INPUT,
            MachineInventory.Role.INPUT};

    public enum Mode { ARC, GAS }

    private final GasBuffer acetylene = new GasBuffer(GAS_MB, s -> s.getFluid().isSame(PcFluids.ACETYLENE.source.get()), this::setChanged);
    private final GasBuffer oxygen = new GasBuffer(GAS_MB, s -> s.getFluid().isSame(PcFluids.OXYGEN.source.get()), this::setChanged);
    private final IFluidHandler pipes = new Pipes();
    private Mode mode = Mode.ARC;
    private int amps = (int) Math.round(Welding.electrodeAmps(Welding.ELECTRODE_MM) / 10) * 10, speedMm10 = 30, flowLph = 300,
            beta100 = 115;
    // шов в работе
    private boolean welding;
    private double totalS, doneS, energyJ, gasNm3, worstAmps, electrodeUse, lastSupply = 1;
    private Result last = Result.NONE;
    private int lastLof, lastPor;

    public WeldingPostBlockEntity(BlockPos pos, BlockState state) {
        super(SmithyBlockEntities.WELDING_POST.get(), pos, state, ROLES,
                (slot, s) -> slot == 2 ? s.is(ManufacturingItems.WELDING_ELECTRODE.get()) : Smithy.forgeable(s));
    }

    public Mode mode() {
        return mode;
    }

    public void setMode(Mode m) {
        mode = m;
        setChanged();
    }

    public void setArc(int a, double speedMmS) {
        amps = Math.max(AMPS_MIN, Math.min(AMPS_MAX, a));
        speedMm10 = (int) Math.round(Math.max(1, Math.min(8, speedMmS)) * 10);
        setChanged();
    }

    public void setGas(int lph, double beta) {
        flowLph = Math.max(FLOW_MIN, Math.min(FLOW_MAX, lph));
        beta100 = (int) Math.round(Math.max(0.6, Math.min(2.0, beta)) * 100);
        setChanged();
    }

    public boolean welding() {
        return welding;
    }

    public Result lastResult() {
        return last;
    }

    public GasBuffer acetyleneBuffer() {
        return acetylene;
    }

    public GasBuffer oxygenBuffer() {
        return oxygen;
    }

    @Nullable
    private Workpiece piece(int slot) {
        return level == null ? null : Smithy.read(inv.getStackInSlot(slot), level.getGameTime());
    }

    private static double ratedAmps() {
        return Welding.electrodeAmps(Welding.ELECTRODE_MM);
    }

    private double speedMs() {
        return speedMm10 / 10_000.0;
    }

    /** Ацетилен под рукой: в своём баке и в газгольдерах генераторов рядом, нм³. */
    private double acetyleneAtHand() {
        double sum = acetylene.exact();
        for (AcetyleneGeneratorBlockEntity g : generators()) sum += g.acetylene().exact();
        return sum;
    }

    private java.util.List<AcetyleneGeneratorBlockEntity> generators() {
        var out = new java.util.ArrayList<AcetyleneGeneratorBlockEntity>(2);
        if (level == null) return out;
        for (Direction d : Direction.values())
            if (level.getBlockEntity(worldPosition.relative(d)) instanceof AcetyleneGeneratorBlockEntity g) out.add(g);
        return out;
    }

    private double drawAcetylene(double nm3) {
        double got = 0;
        for (AcetyleneGeneratorBlockEntity g : generators()) if (got < nm3) got += g.acetylene().draw(nm3 - got);
        if (got < nm3) got += acetylene.draw(nm3 - got);
        return got;
    }

    private void finish(Result r) {
        welding = false;
        last = r;
        setChanged();
    }

    /**
     * Готов ли пост зажечь дугу или пламя: два куска, годные в стык, электрод у дуги, ацетилен и кислород у пламени.
     * Без побочных действий — автоматика спрашивает это до решения по наряду HOT (13 §13.2.5), чтобы не записывать
     * огневые работы и не брать пробу атмосферы, когда шов всё равно не начнётся.
     *
     * @return причина отказа или {@link Result#NONE}
     */
    public Result readiness() {
        Workpiece a = piece(0), b = piece(1);
        if (a == null || b == null) return Result.NO_PIECES;
        if (Welding.join(a, b, Welding.Joint.SOUND).piece() == null) return Result.MISMATCH;
        if (mode == Mode.ARC && inv.getStackInSlot(2).isEmpty()) return Result.NO_ELECTRODE;
        if (mode == Mode.GAS && (acetyleneAtHand() <= 0 || oxygen.exact() <= 0)) return Result.NO_GAS;
        return Result.NONE;
    }

    /**
     * Начать шов. {@code null} у игрока — GameTest и автоматика: без проверки наряда. Возвращает итог отказа или
     * {@link Result#NONE}, если шов пошёл.
     */
    public Result start(@Nullable Player player) {
        if (welding) return Result.NONE;
        Result refuse = readiness();
        if (refuse == Result.NONE && player instanceof ServerPlayer sp && !dev.denfry.promptcritical.mod.ops.HotWorks.attempt(sp,
                worldPosition, dev.denfry.promptcritical.mod.ops.Permits.enforcement(), false)) refuse = Result.REFUSED;
        if (refuse != Result.NONE) {
            finish(refuse);
            if (player != null) player.displayClientMessage(ManufacturingText.msg("weld.refused." + refuse.name().toLowerCase(java.util.Locale.ROOT)), true);
            return refuse;
        }
        Workpiece a = piece(0);
        double t = a.aM(), l = a.bM();
        totalS = mode == Mode.ARC ? Welding.arcPasses(t) * l / speedMs() : Welding.gasSeconds(t, l);
        doneS = energyJ = gasNm3 = 0;
        worstAmps = 0;
        welding = true;
        last = Result.NONE;
        setChanged();
        return Result.NONE;
    }

    @Override
    public void tickDevice() {
        if (level == null || level.isClientSide || !welding) return;
        Workpiece a = piece(0), b = piece(1);
        if (a == null || b == null) {
            finish(Result.NO_PIECES);
            return;
        }
        if (mode == Mode.ARC) {
            double f = MachinePower.supply(level, worldPosition, Welding.arcSupplyW(amps));
            lastSupply = f;
            double i = amps * f;
            if (i < Welding.ARC_MIN_CURRENT * ratedAmps()) {
                finish(Result.NO_POWER);
                return;
            }
            energyJ += Welding.arcVolts(i) * i * DT;
            worstAmps = Math.max(worstAmps, i);
            electrodeUse += Welding.electrodesBurnt(DT, i);
            while (electrodeUse >= 1) {
                electrodeUse -= 1;
                inv.getStackInSlot(2).shrink(1);
                if (inv.getStackInSlot(2).isEmpty() && doneS + DT < totalS) {
                    electrodeUse = 0;
                    finish(Result.ELECTRODE_OUT);
                    return;
                }
            }
        } else {
            double need = flowLph / 3_600_000.0 * DT;
            double o2 = beta100 / 100.0 * need;
            if (acetyleneAtHand() < need || oxygen.exact() < o2) {
                finish(Result.GAS_OUT);
                return;
            }
            gasNm3 += drawAcetylene(need);
            oxygen.draw(o2);
        }
        doneS += DT;
        effects();
        if (doneS >= totalS) complete(a, b);
        else if (level.getGameTime() % 10 == 0) setChanged();
    }

    private void complete(Workpiece a, Workpiece b) {
        double t = a.aM(), l = a.bM();
        Welding.Joint j = mode == Mode.ARC ? Welding.arcWeld(t, l, energyJ, worstAmps / ratedAmps())
                : Welding.gasWeld(t, l, gasNm3, beta100 / 100.0);
        Welding.Result r = Welding.join(a, b, j);
        if (r.piece() == null) {
            finish(Result.MISMATCH);
            return;
        }
        long now = level.getGameTime();
        inv.setStackInSlot(1, ItemStack.EMPTY);
        inv.setStackInSlot(0, Smithy.stack(r.piece(), now));
        lastLof = PartSpec.defectLevel(j.lackOfFusion());
        lastPor = PartSpec.defectLevel(j.porosity());
        finish(lastLof == 0 && lastPor == 0 ? Result.SOUND : Result.DEFECTS);
        if (level instanceof ServerLevel sl) sl.playSound(null, worldPosition, SoundEvents.FIRE_EXTINGUISH, SoundSource.BLOCKS, 0.3f, 1.6f);
    }

    private void effects() {
        if (!(level instanceof ServerLevel sl) || level.getGameTime() % 4 != 0) return;
        double x = worldPosition.getX() + 0.5, y = worldPosition.getY() + 1.02, z = worldPosition.getZ() + 0.5;
        if (mode == Mode.ARC) {
            sl.sendParticles(ParticleTypes.ELECTRIC_SPARK, x, y, z, 3, 0.08, 0.02, 0.08, 0.15);
            sl.sendParticles(ParticleTypes.SMOKE, x, y + 0.1, z, 1, 0.05, 0.05, 0.05, 0.01);
            if (level.getGameTime() % 12 == 0)
                sl.playSound(null, worldPosition, SoundEvents.FIRE_AMBIENT, SoundSource.BLOCKS, 0.6f, 1.9f);
        } else {
            sl.sendParticles(ParticleTypes.FLAME, x, y, z, 2, 0.03, 0.01, 0.03, 0.005);
            if (level.getGameTime() % 16 == 0)
                sl.playSound(null, worldPosition, SoundEvents.FIRE_AMBIENT, SoundSource.BLOCKS, 0.4f, 0.8f);
        }
    }

    @Override
    public IFluidHandler fluids(@Nullable Direction side) {
        return pipes;
    }

    @Override
    public boolean accepts(ItemStack stack) {
        return Smithy.forgeable(stack) || stack.is(ManufacturingItems.WELDING_ELECTRODE.get());
    }

    @Override
    public InteractionResult use(Player player) {
        return InteractionResult.PASS;
    }

    @Override
    public PanelLayout panelLayout() {
        return WeldingPanels.POST;
    }

    @Override
    public void onPanelButton(ServerPlayer player, int id) {
        if (welding && id != WeldingPanels.BUTTON_WELD) return;
        boolean arc = mode == Mode.ARC;
        switch (id) {
            case WeldingPanels.BUTTON_MODE -> mode = arc ? Mode.GAS : Mode.ARC;
            case WeldingPanels.BUTTON_A_DOWN -> {
                if (arc) setArc(amps - 10, speedMm10 / 10.0);
                else setGas(flowLph - 25, beta100 / 100.0);
            }
            case WeldingPanels.BUTTON_A_UP -> {
                if (arc) setArc(amps + 10, speedMm10 / 10.0);
                else setGas(flowLph + 25, beta100 / 100.0);
            }
            case WeldingPanels.BUTTON_B_DOWN -> {
                if (arc) setArc(amps, speedMm10 / 10.0 - 0.5);
                else setGas(flowLph, beta100 / 100.0 - 0.05);
            }
            case WeldingPanels.BUTTON_B_UP -> {
                if (arc) setArc(amps, speedMm10 / 10.0 + 0.5);
                else setGas(flowLph, beta100 / 100.0 + 0.05);
            }
            case WeldingPanels.BUTTON_WELD -> start(player);
            default -> { }
        }
        setChanged();
    }

    @Override
    public void readPanel(int[] out) {
        Arrays.fill(out, 0);
        out[WeldingPanels.W_MODE] = mode.ordinal();
        out[WeldingPanels.W_AMPS] = amps;
        out[WeldingPanels.W_RATED_A] = (int) Math.round(ratedAmps());
        out[WeldingPanels.W_SPEED_MM10] = speedMm10;
        out[WeldingPanels.W_FLOW_LPH] = flowLph;
        out[WeldingPanels.W_BETA100] = beta100;
        out[WeldingPanels.W_SUPPLY_W] = (int) Math.round(mode == Mode.ARC ? Welding.arcSupplyW(amps) : Acetylene.flameW(flowLph / 3_600_000.0));
        out[WeldingPanels.W_POWER_PCT] = (int) Math.round(lastSupply * 100);
        out[WeldingPanels.W_C2H2_L] = (int) Math.round(acetyleneAtHand() * 1000);
        out[WeldingPanels.W_O2_L] = (int) Math.round(oxygen.exact() * 1000);
        out[WeldingPanels.W_PROGRESS] = totalS > 0 ? (int) Math.round(1000 * Math.min(1, doneS / totalS)) : 0;
        out[WeldingPanels.W_RESULT] = last.ordinal();
        out[WeldingPanels.W_LOF] = lastLof;
        out[WeldingPanels.W_POR] = lastPor;
        int f = welding ? 1 << WeldingPanels.WF_WELDING : 0;
        Workpiece a = piece(0), b = piece(1);
        if (a != null && b != null && Welding.join(a, b, Welding.Joint.SOUND).piece() != null) {
            f |= 1 << WeldingPanels.WF_PIECES;
            out[WeldingPanels.W_THICK_MM10] = (int) Math.round(a.aM() * 10_000);
            out[WeldingPanels.W_LEN_MM] = (int) Math.round(a.bM() * 1000);
            out[WeldingPanels.W_PASSES] = mode == Mode.ARC ? Welding.arcPasses(a.aM()) : 1;
        }
        if (!inv.getStackInSlot(2).isEmpty()) f |= 1 << WeldingPanels.WF_ELECTRODE;
        if (acetyleneAtHand() > 0 && oxygen.exact() > 0) f |= 1 << WeldingPanels.WF_GAS;
        out[WeldingPanels.FLAGS] = f;
    }

    /** Дефект шва у готового куска (для GameTest). */
    public double severity(PartDefect d) {
        Workpiece w = piece(0);
        return w == null ? 0 : w.severity(d);
    }

    @Override
    protected void saveAdditional(CompoundTag tag, HolderLookup.Provider registries) {
        super.saveAdditional(tag, registries);
        tag.put("acetylene", acetylene.save(registries));
        tag.put("oxygen", oxygen.save(registries));
        tag.putString("mode", mode.name());
        tag.putInt("amps", amps);
        tag.putInt("speed", speedMm10);
        tag.putInt("flow", flowLph);
        tag.putInt("beta", beta100);
        tag.putBoolean("welding", welding);
        tag.putDouble("total_s", totalS);
        tag.putDouble("done_s", doneS);
        tag.putDouble("energy_j", energyJ);
        tag.putDouble("gas_nm3", gasNm3);
        tag.putDouble("worst_a", worstAmps);
        tag.putDouble("electrode_use", electrodeUse);
        tag.putString("last", last.name());
        tag.putInt("lof", lastLof);
        tag.putInt("por", lastPor);
    }

    @Override
    protected void loadAdditional(CompoundTag tag, HolderLookup.Provider registries) {
        super.loadAdditional(tag, registries);
        if (tag.contains("acetylene")) acetylene.load(registries, tag.getCompound("acetylene"));
        if (tag.contains("oxygen")) oxygen.load(registries, tag.getCompound("oxygen"));
        mode = "GAS".equals(tag.getString("mode")) ? Mode.GAS : Mode.ARC;
        if (tag.contains("amps")) {
            amps = tag.getInt("amps");
            speedMm10 = tag.getInt("speed");
            flowLph = tag.getInt("flow");
            beta100 = tag.getInt("beta");
        }
        welding = tag.getBoolean("welding");
        totalS = tag.getDouble("total_s");
        doneS = tag.getDouble("done_s");
        energyJ = tag.getDouble("energy_j");
        gasNm3 = tag.getDouble("gas_nm3");
        worstAmps = tag.getDouble("worst_a");
        electrodeUse = tag.getDouble("electrode_use");
        try {
            last = Result.valueOf(tag.getString("last"));
        } catch (IllegalArgumentException e) {
            last = Result.NONE;
        }
        lastLof = tag.getInt("lof");
        lastPor = tag.getInt("por");
    }

    /** Трубы: ацетилен и кислород только внутрь, каждый в свой бак. */
    private final class Pipes implements IFluidHandler {
        private GasBuffer of(FluidStack s) {
            return s.getFluid().isSame(PcFluids.ACETYLENE.source.get()) ? acetylene
                    : s.getFluid().isSame(PcFluids.OXYGEN.source.get()) ? oxygen : null;
        }

        @Override
        public int getTanks() {
            return 2;
        }

        @Override
        public FluidStack getFluidInTank(int i) {
            return (i == 0 ? acetylene : oxygen).fluidStack();
        }

        @Override
        public int getTankCapacity(int i) {
            return GAS_MB;
        }

        @Override
        public boolean isFluidValid(int i, FluidStack s) {
            return of(s) == (i == 0 ? acetylene : oxygen);
        }

        @Override
        public int fill(FluidStack s, FluidAction action) {
            GasBuffer b = of(s);
            return b == null ? 0 : b.input().fill(s, action);
        }

        @Override
        public FluidStack drain(FluidStack s, FluidAction action) {
            return FluidStack.EMPTY;
        }

        @Override
        public FluidStack drain(int max, FluidAction action) {
            return FluidStack.EMPTY;
        }
    }
}
