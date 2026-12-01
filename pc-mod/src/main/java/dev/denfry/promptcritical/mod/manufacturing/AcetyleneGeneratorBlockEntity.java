package dev.denfry.promptcritical.mod.manufacturing;

import dev.denfry.promptcritical.mod.foundry.MachineInventory;
import dev.denfry.promptcritical.mod.ironworks.GasBuffer;
import dev.denfry.promptcritical.mod.panel.PanelLayout;
import dev.denfry.promptcritical.mod.registry.PcFluids;
import dev.denfry.promptcritical.sim.manufacturing.Acetylene;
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
import net.minecraft.tags.FluidTags;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.ItemInteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.material.Fluids;
import net.neoforged.neoforge.fluids.FluidStack;
import net.neoforged.neoforge.fluids.capability.IFluidHandler;
import org.jetbrains.annotations.Nullable;

/**
 * Ацетиленовый генератор низкого давления {@code acetylene_generator} (18 §18.6.10, «карбид в воду», как ГВР-1,25):
 * корзина с карбидом кальция опускается в воду, CaC₂ + 2H₂O → C₂H₂ + Ca(OH)₂. Газ копится в газгольдере и уходит
 * шлангом к сварочному посту рядом (пост берёт его прямо из газгольдера, дробно) или трубами Create целыми
 * нм³; полный газгольдер останавливает разложение. Вода — трубой или ведром.
 */
public final class AcetyleneGeneratorBlockEntity extends SmithyDevice {
    /** Кусок карбида, кг. */
    public static final double CARBIDE_KG = 4;
    public static final int WATER_MB = 1000;
    private static final MachineInventory.Role[] ROLES = {MachineInventory.Role.INPUT};

    private final GasBuffer water = new GasBuffer(WATER_MB, s -> s.getFluid().is(FluidTags.WATER), this::setChanged);
    private final GasBuffer gas = new GasBuffer((int) Math.ceil(Acetylene.GENERATOR_HOLDER_NM3),
            s -> s.getFluid().isSame(PcFluids.ACETYLENE.source.get()), this::setChanged);
    private final IFluidHandler pipes = new Pipes();
    /** Карбид в корзине, кг; скорость газа на прошлой секунде, нм³/ч. */
    private double basketKg, rateNm3h;

    public AcetyleneGeneratorBlockEntity(BlockPos pos, BlockState state) {
        super(SmithyBlockEntities.ACETYLENE_GENERATOR.get(), pos, state, ROLES,
                (slot, s) -> s.is(ManufacturingItems.CALCIUM_CARBIDE.get()));
    }

    public GasBuffer acetylene() {
        return gas;
    }

    public GasBuffer water() {
        return water;
    }

    public double basketKg() {
        return basketKg;
    }

    @Override
    public void tickDevice() {
        if (level == null || level.isClientSide || level.getGameTime() % 20 != 0) return;
        if (basketKg <= 1e-9 && !inv.getStackInSlot(0).isEmpty()) {
            inv.getStackInSlot(0).shrink(1);
            basketKg += CARBIDE_KG;
        }
        double room = gas.capacity() - gas.exact();
        double kg = Math.min(Math.min(basketKg, Acetylene.GENERATOR_NM3_PER_H / 3600 / Acetylene.YIELD_NM3_PER_KG),
                Math.min(water.exact() / Acetylene.WATER_L_PER_KG, Math.max(0, room) / Acetylene.YIELD_NM3_PER_KG));
        if (kg <= 0) {
            rateNm3h = 0;
            return;
        }
        water.draw(kg * Acetylene.WATER_L_PER_KG);
        double nm3 = gas.put(PcFluids.ACETYLENE.source.get(), Acetylene.fromCarbide(kg));
        basketKg = Math.max(0, basketKg - kg);
        rateNm3h = nm3 * 3600;
        setChanged();
        if (level instanceof ServerLevel sl && level.getGameTime() % 60 == 0) {
            sl.sendParticles(ParticleTypes.BUBBLE_POP, worldPosition.getX() + 0.5, worldPosition.getY() + 0.9,
                    worldPosition.getZ() + 0.5, 4, 0.2, 0.05, 0.2, 0.01);
            sl.playSound(null, worldPosition, SoundEvents.BUBBLE_COLUMN_UPWARDS_AMBIENT, SoundSource.BLOCKS, 0.3f, 1.2f);
        }
    }

    @Override
    public IFluidHandler fluids(@Nullable Direction side) {
        return pipes;
    }

    @Override
    public boolean accepts(ItemStack stack) {
        return stack.is(ManufacturingItems.CALCIUM_CARBIDE.get()) || stack.is(Items.WATER_BUCKET);
    }

    @Override
    public ItemInteractionResult useItem(Player player, InteractionHand hand, ItemStack stack) {
        if (stack.is(Items.WATER_BUCKET)) {
            if (water.room() >= 1000) {
                water.tank().fill(new FluidStack(Fluids.WATER, 1000), IFluidHandler.FluidAction.EXECUTE);
                if (!player.getAbilities().instabuild) player.setItemInHand(hand, new ItemStack(Items.BUCKET));
            }
            return ItemInteractionResult.SUCCESS;
        }
        return super.useItem(player, hand, stack);
    }

    @Override
    public InteractionResult use(Player player) {
        return InteractionResult.PASS;
    }

    @Override
    public PanelLayout panelLayout() {
        return WeldingPanels.GENERATOR;
    }

    @Override
    public void readPanel(int[] out) {
        Arrays.fill(out, 0);
        out[WeldingPanels.G_BASKET_G] = (int) Math.round(basketKg * 1000);
        out[WeldingPanels.G_WATER_L] = water.amount();
        out[WeldingPanels.G_HOLDER_L] = (int) Math.round(gas.exact() * 1000);
        out[WeldingPanels.G_RATE_LPH] = (int) Math.round(rateNm3h * 1000);
        int f = rateNm3h > 0 ? 1 << WeldingPanels.GF_RUNNING : 0;
        if (water.amount() <= 0) f |= 1 << WeldingPanels.GF_NO_WATER;
        if (basketKg <= 1e-9 && inv.getStackInSlot(0).isEmpty()) f |= 1 << WeldingPanels.GF_NO_CARBIDE;
        if (gas.capacity() - gas.exact() < 1e-3) f |= 1 << WeldingPanels.GF_FULL;
        out[WeldingPanels.FLAGS] = f;
    }

    @Override
    public void onPanelButton(ServerPlayer player, int id) {
    }

    @Override
    protected void saveAdditional(CompoundTag tag, HolderLookup.Provider registries) {
        super.saveAdditional(tag, registries);
        tag.put("water", water.save(registries));
        tag.put("gas", gas.save(registries));
        tag.putDouble("basket_kg", basketKg);
    }

    @Override
    protected void loadAdditional(CompoundTag tag, HolderLookup.Provider registries) {
        super.loadAdditional(tag, registries);
        if (tag.contains("water")) water.load(registries, tag.getCompound("water"));
        if (tag.contains("gas")) gas.load(registries, tag.getCompound("gas"));
        basketKg = tag.getDouble("basket_kg");
    }

    /** Трубы: вода только внутрь, ацетилен только наружу. */
    private final class Pipes implements IFluidHandler {
        @Override
        public int getTanks() {
            return 2;
        }

        @Override
        public FluidStack getFluidInTank(int i) {
            return (i == 0 ? water : gas).fluidStack();
        }

        @Override
        public int getTankCapacity(int i) {
            return (i == 0 ? water : gas).capacity();
        }

        @Override
        public boolean isFluidValid(int i, FluidStack s) {
            return i == 0 && s.getFluid().is(FluidTags.WATER);
        }

        @Override
        public int fill(FluidStack s, FluidAction action) {
            return water.input().fill(s, action);
        }

        @Override
        public FluidStack drain(FluidStack s, FluidAction action) {
            return gas.output().drain(s, action);
        }

        @Override
        public FluidStack drain(int max, FluidAction action) {
            return gas.output().drain(max, action);
        }
    }
}
