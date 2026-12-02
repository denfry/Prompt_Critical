package dev.denfry.promptcritical.mod.environment;

import dev.denfry.promptcritical.mod.blockentity.DeviceBlockEntity;
import dev.denfry.promptcritical.mod.foundry.FoundryDevice;
import dev.denfry.promptcritical.mod.grid.MachinePower;
import dev.denfry.promptcritical.mod.panel.PanelHost;
import dev.denfry.promptcritical.mod.panel.PanelLayout;
import dev.denfry.promptcritical.sim.environment.Pollution;
import java.util.Arrays;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.ItemInteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.neoforged.neoforge.items.IItemHandler;
import org.jetbrains.annotations.Nullable;

/**
 * Пост наблюдения за загрязнением {@code air_quality_station} (14 §14.10, ПНЗ; периферия {@code pc_analyzer} подтипа
 * {@code AMBIENT}): раз в секунду, пока есть питание, мерит в своём чанке приземные PM₁₀, SO₂ и NO₂ слоя A (§14.3.2),
 * индекс кислотной нагрузки Φ слоя B (§14.3.3) и ветер на мачте 10 м. Сборник осадков держит среднее слоя A за
 * {@code env.rain_avg_hours} (§14.4.1): под дождём над будкой pH дождя по этому среднему запоминается и остаётся на
 * приборе до следующего дождя. Суточный SO₂ — для уровня L2 «растения страдают». Без питания анализаторы молчат,
 * средние стоят.
 */
public class AirQualityStationBlockEntity extends DeviceBlockEntity implements FoundryDevice, PanelHost {
    /**
     * Будка с анализаторами, Вт [моё, округлено]: SO₂ (УФ-флуоресценция) и NOx (хемилюминесценция) — по 0,3 кВт,
     * радиометрический пылемер PM₁₀ с подогревом пробы — 0,3 кВт, насос пробоотбора и метеодатчики — 0,1 кВт; без
     * кондиционера будки. Малая нагрузка 0,4 кВ: розетка, щит или ИБП рядом.
     */
    public static final double POWER_W = 1000;
    /** Высота мачты анемометра, м (стандарт ВМО для ветра у земли). */
    public static final double MAST_M = 10;
    /** Физические секунды на секунду игры — шаг среднего, как у учёта выбросов {@link AirQualityService}. */
    static final double PHYS_S_PER_SECOND = AirQualityService.STEP_PHYS_S * 20 / AirQualityService.STEP_TICKS;

    private boolean powered, raining, sampled;
    private double pmUg, so2Ug, no2Ug, phi, windMs, windDeg;
    /** Средние слоя A, мкг/м³: SO₂ и NO₂ за 6 ч для сборника осадков, SO₂ за сутки. */
    private double so2RainUg, no2RainUg, so2DayUg;
    /** pH последнего дождя; действителен при {@link #sampled}. */
    private double rainPh = Double.NaN;
    private Pollution.Level levelNow = Pollution.Level.CLEAN;
    private int ticks;

    public AirQualityStationBlockEntity(BlockPos pos, BlockState state) {
        super(EnvironmentBlockEntities.AIR_QUALITY_STATION.get(), pos, state);
    }

    @Override
    public void tickDevice() {
        if (!(level instanceof ServerLevel sl) || ++ticks % 20 != 0) return;
        powered = MachinePower.powered(level, worldPosition, POWER_W);
        setPoweredState(powered);
        if (!powered) return;
        double[] air = AirQualityService.airUgM3(sl, worldPosition);
        so2Ug = air[0];
        no2Ug = air[1];
        pmUg = air[2];
        double[] d = AirQualityService.loadMgM2(sl, worldPosition);
        phi = Pollution.acidIndex(d[0], d[1]);
        so2RainUg = Pollution.average(so2RainUg, so2Ug, PHYS_S_PER_SECOND, Pollution.RAIN_AVG_S);
        no2RainUg = Pollution.average(no2RainUg, no2Ug, PHYS_S_PER_SECOND, Pollution.RAIN_AVG_S);
        so2DayUg = Pollution.average(so2DayUg, so2Ug, PHYS_S_PER_SECOND, Pollution.DAY_S);
        var w = EnvironmentService.sample(sl, worldPosition, MAST_M);
        windMs = w.meanWindMs();
        // направление, откуда дует, от севера по часовой (как у GasDispersion.windFrame и /pc env)
        windDeg = (Math.toDegrees(w.windDirRad()) % 360 + 360) % 360;
        // сборник осадков на крыше будки: дождь, а не снег, и открытое небо
        raining = sl.isRainingAt(worldPosition.above());
        if (raining) {
            rainPh = Pollution.rainPh(so2RainUg, no2RainUg);
            sampled = true;
        }
        levelNow = Pollution.level(pmUg, so2Ug, so2DayUg, phi, raining, rainPh);
        if (ticks % 200 == 0) setChanged();
    }

    private void setPoweredState(boolean on) {
        BlockState s = getBlockState();
        if (s.hasProperty(BlockStateProperties.POWERED) && s.getValue(BlockStateProperties.POWERED) != on)
            level.setBlock(worldPosition, s.setValue(BlockStateProperties.POWERED, on), Block.UPDATE_ALL);
    }

    @Override
    @Nullable
    public IItemHandler items(@Nullable Direction side) {
        return null;
    }

    @Override
    public boolean accepts(ItemStack stack) {
        return false;
    }

    @Override
    public ItemInteractionResult useItem(Player player, InteractionHand hand, ItemStack stack) {
        return ItemInteractionResult.PASS_TO_DEFAULT_BLOCK_INTERACTION;
    }

    @Override
    public InteractionResult use(Player player) {
        return InteractionResult.PASS;
    }

    // ------------------------------------------------------------------ щит

    @Override
    public PanelLayout panelLayout() {
        return AirQualityPanels.STATION;
    }

    @Override
    public void readPanel(int[] out) {
        Arrays.fill(out, 0);
        int flags = (powered ? 1 << AirQualityPanels.F_POWER : 0) | (sampled ? 1 << AirQualityPanels.F_SAMPLE : 0)
                | (sampled && rainPh <= AirQualityPanels.ACID_RAIN_PH ? 1 << AirQualityPanels.F_ACID : 0);
        if (sampled) out[AirQualityPanels.RAIN_PH100] = (int) Math.round(rainPh * 100);
        if (powered) {
            out[AirQualityPanels.PM_UG] = (int) Math.round(pmUg);
            out[AirQualityPanels.SO2_UG] = (int) Math.round(so2Ug);
            out[AirQualityPanels.NO2_UG] = (int) Math.round(no2Ug);
            out[AirQualityPanels.PHI100] = (int) Math.round(phi * 100);
            out[AirQualityPanels.WIND_MS10] = (int) Math.round(windMs * 10);
            out[AirQualityPanels.WIND_DEG] = (int) Math.round(windDeg) % 360;
            out[AirQualityPanels.SO2_DAY_UG] = (int) Math.round(so2DayUg);
            out[AirQualityPanels.LEVEL] = levelNow.ordinal();
            if (raining) flags |= 1 << AirQualityPanels.F_RAIN;
            if (levelNow == Pollution.Level.COUGH || levelNow == Pollution.Level.WEAKNESS) flags |= 1 << AirQualityPanels.F_HARMFUL;
        }
        out[AirQualityPanels.FLAGS] = flags;
    }

    @Override
    protected void saveAdditional(CompoundTag tag, HolderLookup.Provider registries) {
        super.saveAdditional(tag, registries);
        tag.putDouble("so2_rain", so2RainUg);
        tag.putDouble("no2_rain", no2RainUg);
        tag.putDouble("so2_day", so2DayUg);
        if (sampled) tag.putDouble("rain_ph", rainPh);
    }

    @Override
    protected void loadAdditional(CompoundTag tag, HolderLookup.Provider registries) {
        super.loadAdditional(tag, registries);
        so2RainUg = tag.getDouble("so2_rain");
        no2RainUg = tag.getDouble("no2_rain");
        so2DayUg = tag.getDouble("so2_day");
        sampled = tag.contains("rain_ph");
        rainPh = sampled ? tag.getDouble("rain_ph") : Double.NaN;
    }
}
