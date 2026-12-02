package dev.denfry.promptcritical.mod.manufacturing;

import dev.denfry.promptcritical.mod.foundry.MachineInventory;
import dev.denfry.promptcritical.mod.grid.MachinePower;
import dev.denfry.promptcritical.mod.manufacturing.WeldingPanels.ManipulatorState;
import dev.denfry.promptcritical.mod.manufacturing.WeldingPanels.Result;
import dev.denfry.promptcritical.mod.ops.HotWorks;
import dev.denfry.promptcritical.mod.ops.Permits;
import dev.denfry.promptcritical.mod.panel.PanelLayout;
import dev.denfry.promptcritical.sim.manufacturing.Welding;
import dev.denfry.promptcritical.sim.manufacturing.Workpiece;
import dev.denfry.promptcritical.sim.ops.PermitEnforcement;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.state.BlockState;
import net.neoforged.neoforge.items.IItemHandlerModifiable;
import org.jetbrains.annotations.Nullable;

/**
 * Сварочный манипулятор {@code welding_manipulator} — автоматическая ступень сварки (18 §18.7: кузнечная в горне →
 * газовая, дуговая → сварочный манипулятор): колонна со стрелой у сварочного поста. Шов варит сам пост
 * ({@link WeldingPostBlockEntity}: дуга от щита 0,4 кВ или пламя ацетилена, та же физика шва), манипулятор убирает из
 * цикла человека: берёт из своего склада (воронки и лотки Create, хопперы) пару одной стали и сечения, зажимает её на
 * столе поста, подаёт электроды, начинает шов и выдаёт сваренный кусок в выход. Режим поста задают на щите поста или
 * периферией CC {@code pc_welder}; цикл включают кнопкой «Автомат» или сигналом редстоуна.
 *
 * <p>Начало шва — огневые работы на постоянном месте (13 §13.2.5): рядом с горючей средой без действующего наряда HOT
 * на пост манипулятор не зажигает ({@link HotWorks#automatic}). Отказ и неудачный шов (дуга погасла, кончились
 * электроды или газ) останавливают цикл, пока оператор не нажмёт «Автомат» или не подаст новый фронт редстоуна.
 */
public final class WeldingManipulatorBlockEntity extends SmithyDevice {
    /** Приводы подъёма стрелы 0,75 кВт, вылета 0,37 кВт и каретки 0,37 кВт, Вт [BALANCE]. */
    public static final double DRIVE_W = 1500;
    /** Смена пары на столе поста: снять сваренный кусок, зажать новую пару, подвести головку, с [BALANCE]. */
    public static final double HANDLING_S = 12;
    public static final int PIECE_SLOTS = 4, ELECTRODE_SLOT = 4, OUTPUT_SLOT = 5;
    private static final MachineInventory.Role[] ROLES = {MachineInventory.Role.INPUT, MachineInventory.Role.INPUT,
            MachineInventory.Role.INPUT, MachineInventory.Role.INPUT, MachineInventory.Role.INPUT, MachineInventory.Role.OUTPUT};
    /** Слоты поста: два куска и электроды. */
    private static final int POST_A = 0, POST_B = 1, POST_ELECTRODE = 2;

    private boolean auto, signal;
    /** Шов на посту начал манипулятор: по его концу засчитать шов или остановиться с отказом. */
    private boolean ours;
    /** Подача пары на столе поста идёт столько секунд привода на полной мощности. */
    private double handlingS;
    private double lastSupply = 1;
    private int seams;
    private Result last = Result.NONE, fault = Result.NONE;
    private ManipulatorState state = ManipulatorState.OFF;

    public WeldingManipulatorBlockEntity(BlockPos pos, BlockState state) {
        super(SmithyBlockEntities.WELDING_MANIPULATOR.get(), pos, state, ROLES,
                (slot, s) -> slot == ELECTRODE_SLOT ? s.is(ManufacturingItems.WELDING_ELECTRODE.get()) : slot < PIECE_SLOTS && Smithy.forgeable(s));
    }

    /** Пост рядом (первый по порядку граней) или {@code null}. */
    @Nullable
    public WeldingPostBlockEntity post() {
        if (level == null) return null;
        for (Direction d : Direction.values())
            if (level.getBlockEntity(worldPosition.relative(d)) instanceof WeldingPostBlockEntity p) return p;
        return null;
    }

    public boolean auto() {
        return auto;
    }

    /** Включить или выключить цикл; включение снимает остановку по отказу. */
    public void setAuto(boolean on) {
        auto = on;
        if (on) fault = Result.NONE;
        setChanged();
    }

    public ManipulatorState state() {
        return state;
    }

    public Result lastResult() {
        return last;
    }

    /** Отказ, на котором цикл стоит; {@link Result#NONE} — не стоит. */
    public Result fault() {
        return fault;
    }

    public int seams() {
        return seams;
    }

    @Override
    public void tickDevice() {
        if (!(level instanceof ServerLevel) || level.getGameTime() % 20 != 0) return;
        boolean now = level.hasNeighborSignal(worldPosition);
        if (now && !signal) fault = Result.NONE; // новый фронт редстоуна — перезапуск после отказа
        signal = now;
        second(Permits.enforcement(), auto || signal);
    }

    /**
     * Прогнать {@code n} секунд цикла без хода времени мира, как будто цикл включён: GameTest с заданным уровнем
     * принуждения нарядов.
     */
    public void runSeconds(int n, PermitEnforcement mode) {
        for (int i = 0; i < n; i++) second(mode, true);
    }

    /** Секунда цикла на сервере. */
    private void second(PermitEnforcement mode, boolean enabled) {
        WeldingPostBlockEntity post = post();
        if (post == null) ours = false; // пост сломали посреди шва
        else if (ours && !post.welding()) {
            ours = false;
            last = post.lastResult();
            if (last == Result.SOUND || last == Result.DEFECTS) seams++;
            else fault = last;
        }
        state = step(post, mode, enabled);
        // приводы тянут 1,5 кВт, только пока подают пару (или ждут питания для подачи): иначе снять заявку со щита сразу,
        // а не через 3 с устаревания, чтобы к удару дуги трансформатор поста не делил щит с остановленными приводами
        if (state != ManipulatorState.LOADING && state != ManipulatorState.NO_POWER) MachinePower.supply(level, worldPosition, 0);
        setChanged();
    }

    private ManipulatorState step(@Nullable WeldingPostBlockEntity post, PermitEnforcement mode, boolean enabled) {
        if (!enabled) return ManipulatorState.OFF;
        if (post == null) {
            handlingS = 0;
            return ManipulatorState.NO_POST;
        }
        if (fault != Result.NONE) return ManipulatorState.FAULT;
        feedElectrodes(post);
        if (post.welding()) return ours ? ManipulatorState.WELDING : ManipulatorState.IDLE;
        IItemHandlerModifiable table = post.panelItems();
        // на столе один кусок — сваренный или брошенный: в выход, стол под новую пару
        boolean a = !table.getStackInSlot(POST_A).isEmpty(), b = !table.getStackInSlot(POST_B).isEmpty();
        if (a != b) {
            int slot = a ? POST_A : POST_B;
            ItemStack lone = table.getStackInSlot(slot);
            if (!inv.outputFits(lone)) return ManipulatorState.OUTPUT_FULL;
            inv.output(lone.copy());
            table.setStackInSlot(slot, ItemStack.EMPTY);
            a = b = false;
            handlingS = 0;
        }
        if (!a && !b) {
            if (!loadPair(table)) {
                handlingS = 0;
                return ManipulatorState.NO_PAIR;
            }
        }
        // пара на столе: привод подводит головку, недодача мощности щитом замедляет подачу (18 §18.12)
        double f = MachinePower.supply(level, worldPosition, DRIVE_W);
        lastSupply = f;
        if (f <= 0) return ManipulatorState.NO_POWER;
        handlingS += f;
        if (handlingS < HANDLING_S) return ManipulatorState.LOADING;
        handlingS = 0;
        feedElectrodes(post);
        // сначала — может ли пост зажечь вообще: без электрода, газа или с негодной парой нет и огневых работ, и
        // решение по наряду с записью в журнал и пробой атмосферы (13 §13.2.5) не нужно, а отказ — настоящий;
        // start(null) откажет по той же причине без наряда и покажет её и на щите поста
        if (post.readiness() != Result.NONE) return stop(post.start(null));
        if (!HotWorks.automatic((ServerLevel) level, post.getBlockPos(), mode, "welding manipulator")) return stop(Result.REFUSED);
        Result r = post.start(null);
        if (r != Result.NONE) return stop(r);
        ours = true;
        return ManipulatorState.WELDING;
    }

    private ManipulatorState stop(Result r) {
        fault = r;
        last = r;
        return ManipulatorState.FAULT;
    }

    /** Пара для стыка из своего склада: одна сталь и почти одно сечение ({@link Welding#join}); два куска одной стопки — тоже пара. */
    private boolean loadPair(IItemHandlerModifiable table) {
        long now = level.getGameTime();
        for (int i = 0; i < PIECE_SLOTS; i++) {
            ItemStack si = inv.getStackInSlot(i);
            Workpiece wi = si.isEmpty() ? null : Smithy.read(si, now);
            if (wi == null) continue;
            for (int j = i; j < PIECE_SLOTS; j++) {
                ItemStack sj = inv.getStackInSlot(j);
                if (sj.isEmpty() || (j == i && si.getCount() < 2)) continue;
                Workpiece wj = j == i ? wi : Smithy.read(sj, now);
                if (wj == null || Welding.join(wi, wj, Welding.Joint.SOUND).piece() == null) continue;
                table.setStackInSlot(POST_A, inv.extractItem(i, 1, false));
                table.setStackInSlot(POST_B, inv.extractItem(j, 1, false));
                return true;
            }
        }
        return false;
    }

    /** Дуговому посту — электроды из своего склада, сколько войдёт: манипулятор меняет огарок сам. */
    private void feedElectrodes(WeldingPostBlockEntity post) {
        ItemStack e = inv.getStackInSlot(ELECTRODE_SLOT);
        if (e.isEmpty() || post.mode() != WeldingPostBlockEntity.Mode.ARC) return;
        inv.setStackInSlot(ELECTRODE_SLOT, post.panelItems().insertItem(POST_ELECTRODE, e.copy(), false));
    }

    /** Режим дуги поста рядом (CC и щит поста); пока шов идёт — нельзя. */
    public boolean setArc(int amps, double speedMmS) {
        WeldingPostBlockEntity p = post();
        if (p == null || p.welding()) return false;
        p.setMode(WeldingPostBlockEntity.Mode.ARC);
        p.setArc(amps, speedMmS);
        return true;
    }

    /** Режим пламени поста рядом; пока шов идёт — нельзя. */
    public boolean setGas(int lph, double beta) {
        WeldingPostBlockEntity p = post();
        if (p == null || p.welding()) return false;
        p.setMode(WeldingPostBlockEntity.Mode.GAS);
        p.setGas(lph, beta);
        return true;
    }

    /** Состояние для CC {@code getWeld()}: режим поста, цикл, счёт швов и итог последнего. */
    public Map<String, Object> weldState() {
        int[] v = new int[WeldingPanels.M_CHANNELS];
        readPanel(v);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("state", state.name());
        m.put("auto", auto || signal);
        m.put("post", post() != null);
        m.put("mode", v[WeldingPanels.W_MODE] == 0 ? "ARC" : "GAS");
        m.put("amps", v[WeldingPanels.W_AMPS]);
        m.put("speed", v[WeldingPanels.W_SPEED_MM10] / 10.0);
        m.put("flow", v[WeldingPanels.W_FLOW_LPH]);
        m.put("beta", v[WeldingPanels.W_BETA100] / 100.0);
        m.put("welding", ours);
        m.put("handling", handlingS / HANDLING_S);
        m.put("seams", seams);
        m.put("last", last.name());
        m.put("fault", fault.name());
        return m;
    }

    @Override
    public boolean accepts(ItemStack stack) {
        return Smithy.forgeable(stack) || stack.is(ManufacturingItems.WELDING_ELECTRODE.get());
    }

    /** С Shift — забрать сваренный кусок. */
    @Override
    public InteractionResult use(Player player) {
        return inv.giveOutputs(player) ? InteractionResult.SUCCESS : InteractionResult.PASS;
    }

    @Override
    public PanelLayout panelLayout() {
        return WeldingPanels.MANIPULATOR;
    }

    @Override
    public void onPanelButton(ServerPlayer player, int id) {
        if (id != WeldingPanels.BUTTON_M_AUTO) return;
        // после отказа кнопка — перезапуск, иначе — вкл/выкл
        setAuto(fault != Result.NONE || !auto);
    }

    @Override
    public void readPanel(int[] out) {
        Arrays.fill(out, 0);
        WeldingPostBlockEntity p = post();
        if (p != null) {
            // каналы 1–6 — режим поста под его же номерами; дефекты — последнего шва поста
            int[] w = new int[WeldingPanels.W_CHANNELS];
            p.readPanel(w);
            for (int ch : new int[] {WeldingPanels.W_MODE, WeldingPanels.W_AMPS, WeldingPanels.W_RATED_A, WeldingPanels.W_SPEED_MM10,
                    WeldingPanels.W_FLOW_LPH, WeldingPanels.W_BETA100}) out[ch] = w[ch];
            out[WeldingPanels.M_LOF] = w[WeldingPanels.W_LOF];
            out[WeldingPanels.M_POR] = w[WeldingPanels.W_POR];
        }
        out[WeldingPanels.M_STATE] = state.ordinal();
        out[WeldingPanels.M_SEAMS] = seams;
        out[WeldingPanels.M_HANDLING] = (int) Math.round(1000 * Math.min(1, handlingS / HANDLING_S));
        out[WeldingPanels.M_LAST] = last.ordinal();
        out[WeldingPanels.M_FAULT] = fault.ordinal();
        out[WeldingPanels.M_POWER_PCT] = (int) Math.round(lastSupply * 100);
        int f = 0;
        if (auto || signal) f |= 1 << WeldingPanels.MF_AUTO;
        if (state == ManipulatorState.LOADING || state == ManipulatorState.WELDING) f |= 1 << WeldingPanels.MF_RUN;
        if (state == ManipulatorState.NO_PAIR) f |= 1 << WeldingPanels.MF_NO_PAIR;
        if (fault != Result.NONE) f |= 1 << WeldingPanels.MF_FAULT;
        out[WeldingPanels.FLAGS] = f;
    }

    @Override
    protected void saveAdditional(CompoundTag tag, HolderLookup.Provider registries) {
        super.saveAdditional(tag, registries);
        tag.putBoolean("auto", auto);
        tag.putBoolean("signal", signal);
        tag.putBoolean("ours", ours);
        tag.putDouble("handling_s", handlingS);
        tag.putInt("seams", seams);
        tag.putString("last", last.name());
        tag.putString("fault", fault.name());
    }

    @Override
    protected void loadAdditional(CompoundTag tag, HolderLookup.Provider registries) {
        super.loadAdditional(tag, registries);
        auto = tag.getBoolean("auto");
        signal = tag.getBoolean("signal");
        ours = tag.getBoolean("ours");
        handlingS = tag.getDouble("handling_s");
        seams = tag.getInt("seams");
        last = result(tag.getString("last"));
        fault = result(tag.getString("fault"));
    }

    private static Result result(String name) {
        try {
            return Result.valueOf(name);
        } catch (IllegalArgumentException e) {
            return Result.NONE;
        }
    }
}
