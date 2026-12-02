package dev.denfry.promptcritical.mod.environment;

import dev.denfry.promptcritical.mod.config.ServerConfig;
import dev.denfry.promptcritical.mod.registry.PcTags;
import dev.denfry.promptcritical.sim.environment.EmissionFactor;
import dev.denfry.promptcritical.sim.environment.EmissionLedger;
import it.unimi.dsi.fastutil.longs.LongIterator;
import it.unimi.dsi.fastutil.longs.LongOpenHashSet;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import net.minecraft.core.BlockPos;
import net.minecraft.core.SectionPos;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.LevelChunkSection;
import net.minecraft.world.level.levelgen.Heightmap;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.level.BlockEvent;
import net.neoforged.neoforge.event.level.ChunkEvent;
import net.neoforged.neoforge.event.server.ServerStoppedEvent;
import net.neoforged.neoforge.event.tick.LevelTickEvent;
import org.jetbrains.annotations.Nullable;

/**
 * Открытые склады угля (14 §14.1.3): блоки тега {@code #promptcritical:coal_stockpile} под открытым небом пылят, пока
 * средний ветер на 10 м сильнее порога, — {@code pm_kg_per_t} на тонну угля в сутки (датапак
 * {@code emission_factors/coal_stockpile}, по таблице 0,01 кг при ветре сильнее 5 м/с). Блок открыт, если над ним до
 * неба (карты высот) только такие же блоки: верх штабеля и всё под ним; склад под крышей не пылит. Блок — 9 предметов
 * по {@code bulk_item_mass_kg} (08 §8.0.2), 0,9 т по умолчанию.
 *
 * <p>Индекс блоков — по чанкам и только в памяти: чанк при загрузке просматривается по палитрам секций, дальше индекс
 * ведёт событие соседей (любая установка или снятие блока с оповещением), а раз в {@value #RECOUNT_TICKS} тиков он
 * сверяется с миром. Штабель чанка — источник учёта {@code coal_stockpile@cx,cz} категории {@code FUGITIVE} и наземный
 * источник слоя A ({@link AirQualityService#emit}) раз в секунду.
 */
public final class CoalStockpiles {
    /** Пересчёт штабелей и ветра над ними, тиков (20 с). */
    public static final int RECOUNT_TICKS = 400;
    /** Выброс в слой A и учёт, тиков. */
    static final int EMIT_TICKS = 20;
    /** Высота выброса пыли со штабеля, м; анемометр — на 10 м. */
    static final double RELEASE_HEIGHT_M = 2, WIND_HEIGHT_M = 10;
    /** Расход воздуха, уносящего пыль, кг/с: только для диаметра «устья» в модели шлейфа [BALANCE]. */
    static final double CARRIER_KG_S = 1;

    /** Штабель чанка на последнем пересчёте: верх, открытая масса, т, пыль, кг/с физ., температура воздуха, К. */
    public record Pile(BlockPos top, double tonnes, double pmKgS, double airK) {
    }

    private static final class State {
        /** Чанк → блоки тега (BlockPos.asLong); пишется и при загрузке чанка, поэтому потокобезопасная карта. */
        final Map<Long, LongOpenHashSet> blocks = new ConcurrentHashMap<>();
        final Map<Long, Pile> piles = new ConcurrentHashMap<>();
    }

    private static final Map<ResourceKey<Level>, State> STATES = new ConcurrentHashMap<>();
    /** Только для GameTest: средний ветер вместо погоды измерения, м/с. */
    @Nullable
    private static volatile Double testWindMs;

    private CoalStockpiles() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener((ChunkEvent.Load e) -> {
            if (e.getLevel() instanceof ServerLevel s) indexChunk(s, e.getChunk());
        });
        NeoForge.EVENT_BUS.addListener((ChunkEvent.Unload e) -> {
            if (!(e.getLevel() instanceof ServerLevel s)) return;
            State st = STATES.get(s.dimension());
            if (st == null) return;
            long k = e.getChunk().getPos().toLong();
            st.blocks.remove(k);
            st.piles.remove(k);
        });
        NeoForge.EVENT_BUS.addListener((BlockEvent.NeighborNotifyEvent e) -> {
            if (e.getLevel() instanceof ServerLevel s) onChanged(s, e.getPos(), e.getState());
        });
        NeoForge.EVENT_BUS.addListener((LevelTickEvent.Post e) -> {
            if (!(e.getLevel() instanceof ServerLevel s)) return;
            long now = s.getGameTime();
            if (now % RECOUNT_TICKS == 0) recount(s);
            if (now % EMIT_TICKS == 0) emit(s);
        });
        NeoForge.EVENT_BUS.addListener((ServerStoppedEvent e) -> STATES.clear());
    }

    static boolean stockpile(BlockState s) {
        return s.is(PcTags.Blocks.COAL_STOCKPILE);
    }

    /** Масса одного блока склада, т. */
    public static double blockTonnes() {
        return 9 * ServerConfig.METALLURGY_BULK_ITEM_MASS_KG.get() / 1000;
    }

    private static State state(ServerLevel level) {
        return STATES.computeIfAbsent(level.dimension(), k -> new State());
    }

    /** Блоки тега в загруженном чанке: секции без них отсекаются по палитре. */
    private static void indexChunk(ServerLevel level, ChunkAccess chunk) {
        LongOpenHashSet found = null;
        LevelChunkSection[] sections = chunk.getSections();
        int x0 = chunk.getPos().getMinBlockX(), z0 = chunk.getPos().getMinBlockZ();
        for (int i = 0; i < sections.length; i++) {
            LevelChunkSection sec = sections[i];
            if (sec == null || sec.hasOnlyAir() || !sec.maybeHas(CoalStockpiles::stockpile)) continue;
            int y0 = SectionPos.sectionToBlockCoord(chunk.getSectionYFromSectionIndex(i));
            for (int y = 0; y < 16; y++)
                for (int z = 0; z < 16; z++)
                    for (int x = 0; x < 16; x++) {
                        if (!stockpile(sec.getBlockState(x, y, z))) continue;
                        if (found == null) found = new LongOpenHashSet();
                        found.add(BlockPos.asLong(x0 + x, y0 + y, z0 + z));
                    }
        }
        State st = state(level);
        long k = chunk.getPos().toLong();
        if (found == null) st.blocks.remove(k);
        else st.blocks.put(k, found);
    }

    private static void onChanged(ServerLevel level, BlockPos pos, BlockState now) {
        long k = ChunkPos.asLong(pos.getX() >> 4, pos.getZ() >> 4);
        if (stockpile(now)) {
            state(level).blocks.computeIfAbsent(k, kk -> new LongOpenHashSet()).add(pos.asLong());
        } else {
            State st = STATES.get(level.dimension());
            LongOpenHashSet set = st == null ? null : st.blocks.get(k);
            if (set != null && set.remove(pos.asLong()) && set.isEmpty()) st.blocks.remove(k);
        }
    }

    /** Над блоком до карты высот только блоки склада. */
    static boolean open(ServerLevel level, BlockPos p) {
        int top = level.getHeight(Heightmap.Types.MOTION_BLOCKING, p.getX(), p.getZ());
        BlockPos.MutableBlockPos m = p.mutable();
        for (int y = p.getY() + 1; y < top; y++) if (!stockpile(level.getBlockState(m.setY(y)))) return false;
        return true;
    }

    /**
     * Пересчитать штабели измерения: сверить индекс с миром, открытую массу и ветер над верхом штабеля; публичен для
     * GameTest.
     */
    public static void recount(ServerLevel level) {
        State st = STATES.get(level.dimension());
        if (st == null) return;
        EmissionFactor f = EmissionFactors.get(EmissionFactors.COAL_STOCKPILE);
        double blockT = blockTonnes();
        for (var e : st.blocks.entrySet()) {
            long k = e.getKey();
            int open = 0;
            BlockPos top = null;
            for (LongIterator it = e.getValue().iterator(); it.hasNext(); ) {
                BlockPos p = BlockPos.of(it.nextLong());
                if (!level.hasChunkAt(p)) continue;
                if (!stockpile(level.getBlockState(p))) {
                    it.remove();
                    continue;
                }
                if (!open(level, p)) continue;
                open++;
                if (top == null || p.getY() > top.getY()) top = p;
            }
            if (open == 0) {
                st.piles.remove(k);
                continue;
            }
            var w = EnvironmentService.sample(level, top, WIND_HEIGHT_M);
            Double override = testWindMs;
            double tonnes = open * blockT;
            st.piles.put(k, new Pile(top, tonnes, f.storagePmKgS(tonnes, override != null ? override : w.meanWindMs()), w.airTempC() + 273.15));
        }
        st.blocks.values().removeIf(LongOpenHashSet::isEmpty);
        st.piles.keySet().removeIf(k -> !st.blocks.containsKey(k));
    }

    /**
     * Штабели, которые пылят: в слой A у земли и в учёт за секунду реального времени (72 с физ.). Площадной источник
     * без трубы — электрофильтр или скруббер рядом со складом его пыль не чистит.
     */
    private static void emit(ServerLevel level) {
        State st = STATES.get(level.dimension());
        if (st == null) return;
        for (var e : st.piles.entrySet()) {
            Pile p = e.getValue();
            if (!(p.pmKgS() > 0)) continue;
            AirQualityService.emitFugitive(level, p.top().above(), RELEASE_HEIGHT_M, p.airK(), CARRIER_KG_S, 0, 0, p.pmKgS(),
                    sourceId(e.getKey()), EmissionLedger.Category.FUGITIVE);
        }
    }

    /** Источник учёта штабеля чанка {@code chunk} ({@link ChunkPos#toLong}). */
    public static String sourceId(long chunk) {
        return "coal_stockpile@" + ChunkPos.getX(chunk) + "," + ChunkPos.getZ(chunk);
    }

    /** Штабель чанка блока {@code pos} на последнем пересчёте или {@code null}. */
    @Nullable
    public static Pile pileAt(ServerLevel level, BlockPos pos) {
        State st = STATES.get(level.dimension());
        return st == null ? null : st.piles.get(ChunkPos.asLong(pos.getX() >> 4, pos.getZ() >> 4));
    }

    /** Только для GameTest: задать средний ветер над складами ({@code null} — погода измерения). */
    public static void overrideWindForTest(@Nullable Double windMs) {
        testWindMs = windMs;
    }
}
