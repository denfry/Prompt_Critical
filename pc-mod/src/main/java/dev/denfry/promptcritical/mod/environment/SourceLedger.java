package dev.denfry.promptcritical.mod.environment;

import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.config.ServerConfig;
import dev.denfry.promptcritical.mod.isotopes.IsotopeComponents;
import dev.denfry.promptcritical.mod.isotopes.IsotopeComponents.SourceSpec;
import dev.denfry.promptcritical.mod.registry.PcItems;
import dev.denfry.promptcritical.mod.station.Stations;
import dev.denfry.promptcritical.sim.isotopes.IaeaCategory;
import dev.denfry.promptcritical.sim.isotopes.SealedCapsule;
import dev.denfry.promptcritical.sim.journal.StationRecord;
import dev.denfry.promptcritical.sim.radiation.ActivityInventory;
import dev.denfry.promptcritical.sim.radiation.Emitter;
import dev.denfry.promptcritical.sim.radiation.PointSource;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.WeakHashMap;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.core.HolderLookup;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.NbtOps;
import net.minecraft.nbt.Tag;
import net.minecraft.core.component.DataComponentType;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.DamageTypeTags;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.damagesource.DamageTypes;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.ExplosionDamageCalculator;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.saveddata.SavedData;
import net.minecraft.world.phys.Vec3;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.EntityInvulnerabilityCheckEvent;
import net.neoforged.neoforge.event.entity.EntityLeaveLevelEvent;
import net.neoforged.neoforge.event.level.ExplosionEvent;
import net.neoforged.neoforge.registries.DeferredHolder;
import org.jetbrains.annotations.Nullable;

/**
 * Реестр учтённых источников и правило призрака (04d §4d.6.1, 16 §16.8.4). Предмет с активностью категорий 1–3 МАГАТЭ или
 * выше {@code transport.tracked_activity_bq} получает {@link #SOURCE_ID}, когда его впервые видят в инвентаре игрока или
 * на земле; дальше каждая встреча (инвентарь, предмет на земле, просмотренный контейнер) записывает место и время.
 * <p>
 * Хранилища, которые не просмотреть (AE2, Refined Storage, телепортирующие трубы), источник не прячут: если место, где
 * его видели последним, под наблюдением (чанк загружен, игрок ближе {@link ContainerActivityScan#RANGE_M} м), а предмета
 * нигде нет дольше {@link #GRACE_TICKS} тиков, он становится призраком {@link Status#UNSEEN} и излучает из этой точки.
 * Через {@code isotopes.orphan_after_s} призрак — бесхозный источник {@link Status#ORPHAN} (12 §12.3.3); бесхозным
 * становится и источник, пролежавший столько же на земле вне территории станций. Станция-владелец (из капсулы, иначе
 * станция, на чьей земле его видели последним) получает тревогу P1 и запись {@code SOURCE_LOST} в журнал
 * ({@link Stations#sourceLost}), последний державший его игрок — тревогу и метку. Жителей рядом облучает
 * {@link VillagerDose}. Призрак снимается, когда предмет снова увиден, когда он пропал рядом с нашей установкой
 * (она приняла его в свой учёт) или когда записано его уничтожение (лава и огонь, взрыв, кактус, пустота, /kill).
 * <p>
 * Уничтоженный предмет с активностью не уносит её из мира ({@link Ruin}): сгоревший в лаве или огне отдаёт летучие
 * нуклиды облаком выброса ({@link RadiationService#airRelease}), остальное ложится рыхлым загрязнением вокруг
 * ({@link dev.denfry.promptcritical.mod.radiation.ContaminationService#spill}); взрыв разбрасывает его шире и поднимает
 * в воздух долю аэрозоля, кактус рвёт оболочку и рассыпает содержимое рядом. Это касается любого предмета с
 * активностью, не только учтённого.
 * <p>
 * Закрытый источник в капсуле ({@code source_spec}, 12 §12.3.1, §12.5.6) решает сам: капсула особой формы не горит и
 * не бьётся, пока удар не превысит {@code isotopes.capsule_impact_threshold}, обычная вскрывается огнём и бьётся с первой
 * единицы урона ({@link SealedCapsule}). Пока капсула цела, предмет удара не замечает; разрушенная капсула отдаёт
 * содержимое в мир сразу, и от источника ничего не остаётся. Член станции, держащий источник без владельца на её
 * территории, записывает станцию его легальным владельцем (04d §4d.6.1).
 * <p>
 * Пока держатель источника не в сети, запись заморожена: вышедший игрок унёс источник с собой.
 */
public final class SourceLedger extends SavedData {
    /** Метка учтённого источника (компонент в {@link ActivityData#SOURCE_ID}). */
    public static final DeferredHolder<DataComponentType<?>, DataComponentType<UUID>> SOURCE_ID = ActivityData.SOURCE_ID;

    /** Сколько предмет может не попадаться на глаза под наблюдением, пока его ищет обход контейнеров, тиков. */
    public static final int GRACE_TICKS = 600;
    /** Встреча не старше этого считается свежей: игроки и предметы на земле пересматриваются раз в 20 тиков. */
    static final int FRESH_TICKS = 60;
    /** Пропал ближе этого к нашей установке — она приняла источник в свой учёт, м. */
    static final double CONSUMED_RADIUS_M = 6;

    public enum Status {
        SEEN, UNSEEN, ORPHAN
    }

    /** Запись реестра; позиция — последняя, где источник видели. */
    public static final class Entry {
        final UUID id;
        ResourceKey<Level> dim;
        Vec3 at;
        long lastSeen;
        /** {@code looseSince} — с какого тика источник лежит на земле вне территории станций; -1 — не лежит. */
        long missingSince = -1, unseenSince = -1, looseSince = -1;
        ActivityData activity;
        int count;
        /** Станция-владелец из капсулы ({@code source_spec}); {@code null} — владельца нет. */
        @Nullable
        UUID carriedBy, lastPlayer, ownerStation;
        boolean alarmed;

        Entry(UUID id, ResourceKey<Level> dim, Vec3 at, ActivityData activity, int count) {
            this.id = id;
            this.dim = dim;
            this.at = at;
            this.activity = activity;
            this.count = count;
        }

        public UUID id() {
            return id;
        }

        public ResourceKey<Level> dimension() {
            return dim;
        }

        public Vec3 at() {
            return at;
        }

        /** Бесхозный — и призрак после тревоги, и брошенный на земле после тревоги: оба вне контроля. */
        public Status status() {
            return alarmed ? Status.ORPHAN : unseenSince < 0 ? Status.SEEN : Status.UNSEEN;
        }

        /** Станция-владелец из капсулы источника; {@code null} — у источника её нет. */
        @Nullable
        public UUID ownerStation() {
            return ownerStation;
        }

        /** Категория МАГАТЭ всего стека на {@code now} (12 §12.3.3: жителей облучают категории ≤ 2). */
        int category(long now) {
            return IaeaCategory.of(IaeaCategory.ratio(activity.inventory(now)) * count);
        }

        /** Активность всего стека на момент {@code now}, Бк. */
        public double totalBq(long now) {
            return activity.inventory(now).totalBq() * count;
        }

        PointSource source(long now) {
            PointSource s = activity.inventory(now).source();
            return count == 1 ? s : s.scaled(count);
        }
    }

    private final Map<UUID, Entry> entries = new LinkedHashMap<>();

    /** Последний удар по предмету с активностью: по нему {@link #onLeave} узнаёт, чем предмет уничтожен. */
    private static final Map<ItemEntity, Hit> LAST_HIT = new WeakHashMap<>();

    /** Удар и тик, когда он пришёл: старый удар (предмет обгорел и уцелел) уничтожение не объясняет. */
    private record Hit(DamageSource source, long tick) {
    }

    /** Урон взрыва по капсуле, посчитанный до удара: проверка неуязвимости силы удара не знает. */
    private static final Map<ItemEntity, Blast> BLAST = new WeakHashMap<>();

    private record Blast(double damage, long tick) {
    }

    /** Ванильная формула урона взрыва: {@code 1 + 3,5·2r·(x² + x)}, x — близость к центру с учётом заслонения. */
    private static final ExplosionDamageCalculator VANILLA_BLAST = new ExplosionDamageCalculator();
    /** Урон касания кактуса ({@code CactusBlock.entityInside}). */
    static final double CACTUS_DAMAGE = 1;

    public static void register() {
        NeoForge.EVENT_BUS.addListener(EventPriority.LOWEST, SourceLedger::onHurtCheck);
        NeoForge.EVENT_BUS.addListener(SourceLedger::onLeave);
        NeoForge.EVENT_BUS.addListener(SourceLedger::onDetonate);
    }

    @Nullable
    private static SourceLedger of(@Nullable MinecraftServer server) {
        if (server == null) return null;
        ServerLevel ow = server.overworld();
        return ow.getDataStorage().computeIfAbsent(new SavedData.Factory<>(SourceLedger::new, SourceLedger::load, null),
                PromptCritical.MOD_ID + "_sources");
    }

    public static Collection<Entry> entries(MinecraftServer server) {
        SourceLedger l = of(server);
        return l == null ? List.of() : List.copyOf(l.entries.values());
    }

    @Nullable
    public static Entry get(MinecraftServer server, UUID id) {
        SourceLedger l = of(server);
        return l == null ? null : l.entries.get(id);
    }

    // ------------------------------------------------------------------ учёт

    static double trackedBq() {
        return ServerConfig.SPEC.isLoaded() ? ServerConfig.TRANSPORT_TRACKED_ACTIVITY_BQ.get() : 1e12;
    }

    static long orphanTicks() {
        return 20L * (ServerConfig.SPEC.isLoaded() ? ServerConfig.ISOTOPES_ORPHAN_AFTER_S.get() : 600);
    }

    /** Учитывается ли источник: категории 1–3 МАГАТЭ или активность выше порога (04d §4d.6.1). */
    public static boolean tracked(ActivityData a, int count, long now) {
        ActivityInventory inv = a.inventory(now);
        return inv.totalBq() * count > trackedBq() || IaeaCategory.of(IaeaCategory.ratio(inv) * count) <= 3;
    }

    /**
     * Источник увиден в точке {@code at}.
     *
     * @param carrier игрок, у которого он в инвентаре; {@code null} — контейнер, земля, установка
     * @param mayTag  можно ли повесить метку: только на стеки, которые разрешено менять (инвентарь игрока, предмет на
     *                земле); чужой обработчик предметов менять нельзя, там видим лишь уже помеченные. Туда же старый
     *                источник без капсулы получает её ({@link #encapsulateLegacy})
     * @return метка источника; {@code null} — источник не учитывается
     */
    @Nullable
    public static UUID sight(ServerLevel level, ItemStack stack, Vec3 at, @Nullable ServerPlayer carrier, boolean mayTag) {
        return sight(level, stack, at, carrier, mayTag, false);
    }

    /**
     * @param loose источник лежит на земле вне территории станций: срок {@code isotopes.orphan_after_s} идёт с первой
     *              такой встречи подряд, а не с последней (12 §12.3.3); любая другая встреча его обрывает
     */
    @Nullable
    private static UUID sight(ServerLevel level, ItemStack stack, Vec3 at, @Nullable ServerPlayer carrier, boolean mayTag, boolean loose) {
        if (stack.isEmpty()) return null;
        if (mayTag) encapsulateLegacy(stack);
        ActivityData a = stack.get(ActivityData.ACTIVITY.get());
        if (a == null) return null;
        UUID id = stack.get(SOURCE_ID.get());
        long now = level.getGameTime();
        if (id == null) {
            if (!mayTag || !tracked(a, stack.getCount(), now)) return null;
            id = UUID.randomUUID();
            stack.set(SOURCE_ID.get(), id);
        }
        SourceLedger l = of(level.getServer());
        if (l == null) return id;
        Entry e = l.entries.get(id);
        boolean wasGhost = false;
        if (e == null) {
            if (!tracked(a, stack.getCount(), now)) return null; // распался ниже порога: метка остаётся, учёт — нет
            e = new Entry(id, level.dimension(), at, a, stack.getCount());
            l.entries.put(id, e);
        } else if (e.unseenSince >= 0) {
            wasGhost = true;
            ServerLevel old = level.getServer().getLevel(e.dim);
            if (old != null) RadiationService.removeSource(old, e.at);
        }
        e.dim = level.dimension();
        e.at = at;
        e.activity = a;
        e.count = stack.getCount();
        e.lastSeen = now;
        e.missingSince = -1;
        e.unseenSince = -1;
        // снова лежащим вне станций брошенный источник остаётся бесхозным, срок не сбрасывается; поднятый или убранный — нет
        if (!loose || e.looseSince < 0 || wasGhost) {
            e.alarmed = false;
            e.looseSince = loose ? now : -1;
        }
        SourceSpec spec = stack.get(IsotopeComponents.SOURCE_SPEC.get());
        e.ownerStation = spec == null ? null : spec.ownerStation().orElse(null);
        e.carriedBy = carrier == null ? null : carrier.getUUID();
        if (carrier != null) e.lastPlayer = carrier.getUUID();
        l.setDirty();
        return id;
    }

    /**
     * Закрытый источник или источник тепла РИТЭГ, изготовленный до капсул (1.0.1, без {@code source_spec}), и
     * заряженный таким источником дефектоскоп получают то же, что рецепт даёт сейчас (12 §12.3.1): целую капсулу особой
     * формы и заводской номер. Иначе одинаковые источники старой и новой выделки вели бы себя в огне по-разному.
     */
    private static void encapsulateLegacy(ItemStack st) {
        if (st.has(IsotopeComponents.SOURCE_SPEC.get())) return;
        boolean source = (st.is(PcItems.SEALED_SOURCE.get()) || st.is(PcItems.SR90_HEAT_SOURCE.get()) || st.is(PcItems.PU238_HEAT_SOURCE.get()))
                && st.has(ActivityData.ACTIVITY.get());
        boolean camera = st.is(PcItems.RADIOGRAPHY_CAMERA.get()) && st.has(IsotopeComponents.SHIELDED_SOURCE.get());
        if (!source && !camera) return;
        st.set(IsotopeComponents.SOURCE_SPEC.get(), SourceSpec.special());
        if (!st.has(SOURCE_ID.get())) st.set(SOURCE_ID.get(), UUID.randomUUID());
    }

    /**
     * Источник на земле не исчезает через 5 минут (04d §4d.6.2); лежащий вне территории станций — вне владения станции,
     * и через {@code isotopes.orphan_after_s} он бесхозный (12 §12.3.3).
     */
    public static void sightOnGround(ServerLevel level, ItemEntity item) {
        boolean loose = Stations.stationAt(level, item.blockPosition()) == null;
        if (sight(level, item.getItem(), item.position().add(0, 0.2, 0), null, true, loose) != null) item.setUnlimitedLifetime();
    }

    /** Всё, что игрок несёт, включая предмет на курсоре открытого меню. */
    static void sightCarried(ServerLevel level, ServerPlayer p) {
        Vec3 at = p.position().add(0, 0.9, 0);
        for (ItemStack st : p.getInventory().items) sight(level, st, at, p, true);
        for (ItemStack st : p.getInventory().offhand) sight(level, st, at, p, true);
        for (ItemStack st : p.getInventory().armor) sight(level, st, at, p, true);
        sight(level, p.containerMenu.getCarried(), at, p, true);
        for (ItemStack st : dev.denfry.promptcritical.mod.compat.WornGear.accessories(p)) sight(level, st, at, p, false);
        claim(level, p);
    }

    /**
     * Член станции держит источник на её территории — станция становится легальным владельцем источника (04d §4d.6.1),
     * если владельца у него ещё нет: изготовленный на станции источник получает её при первом же обходе, а унесённый с
     * неё чужой источник прежнего владельца сохраняет.
     */
    public static void claim(ServerLevel level, ServerPlayer p) {
        StationRecord s = Stations.stationAt(level, p.blockPosition());
        if (s == null || !s.isMember(p.getUUID(), Stations.teamOf(p))) return;
        for (ItemStack st : p.getInventory().items) claim(st, s);
        for (ItemStack st : p.getInventory().offhand) claim(st, s);
        claim(p.containerMenu.getCarried(), s);
    }

    private static void claim(ItemStack st, StationRecord s) {
        SourceSpec spec = st.get(IsotopeComponents.SOURCE_SPEC.get());
        if (spec != null && spec.ownerStation().isEmpty()) st.set(IsotopeComponents.SOURCE_SPEC.get(), spec.withOwner(s.stationId(), s.name()));
    }

    // ------------------------------------------------------------------ призраки

    /** Раз в секунду: поиски пропавших, призраки, бесхозные. */
    static void tick(ServerLevel level, long now) {
        List<Vec3> observers = new ArrayList<>();
        for (ServerPlayer p : level.players()) if (!p.isSpectator()) observers.add(p.position());
        tick(level, now, observers);
    }

    /** То же с явными наблюдателями (GameTest: в тестовом мире игроков нет). */
    public static void tick(ServerLevel level, long now, List<Vec3> observers) {
        SourceLedger l = of(level.getServer());
        if (l == null || l.entries.isEmpty()) return;
        double r2 = ContainerActivityScan.RANGE_M * ContainerActivityScan.RANGE_M;
        for (var it = l.entries.values().iterator(); it.hasNext(); ) {
            Entry e = it.next();
            if (e.dim != level.dimension()) continue;
            // брошенный на земле виден каждую секунду, поэтому срок проверяется до свежести встречи
            if (e.looseSince >= 0 && e.unseenSince < 0 && !e.alarmed && now - e.looseSince >= orphanTicks()) {
                e.alarmed = true;
                l.setDirty();
                alarm(level, e, now - e.looseSince);
            }
            if (now - e.lastSeen <= FRESH_TICKS) continue;
            if (e.carriedBy != null && level.getServer().getPlayerList().getPlayer(e.carriedBy) == null) continue;
            if (e.unseenSince >= 0) {
                RadiationService.source(level, e.at, e.source(now));
                if (!e.alarmed && now - e.unseenSince >= orphanTicks()) {
                    e.alarmed = true;
                    l.setDirty();
                    alarm(level, e, now - e.unseenSince);
                }
                continue;
            }
            boolean watched = level.isLoaded(BlockPos.containing(e.at)) && observers.stream().anyMatch(o -> o.distanceToSqr(e.at) <= r2);
            if (!watched) {
                e.missingSince = -1; // не видно, потому что некому смотреть: не пропажа
                continue;
            }
            if (e.missingSince < 0) {
                e.missingSince = now;
                continue;
            }
            if (now - e.missingSince < GRACE_TICKS) continue;
            if (nearOurInstallation(level, e.at)) {
                PromptCritical.LOGGER.info("Tracked source {} taken into an installation at {}", e.id, BlockPos.containing(e.at));
                it.remove();
            } else {
                e.unseenSince = now;
                PromptCritical.LOGGER.info("Tracked source {} not seen near {}: radiating from its last position", e.id, BlockPos.containing(e.at));
                RadiationService.source(level, e.at, e.source(now));
            }
            l.setDirty();
        }
    }

    /**
     * Источник стал бесхозным, пробыв вне контроля {@code outTicks}: станции-владельцу — тревога P1 и запись в журнал
     * (12 §12.3.3), последнему державшему — тревога, если он её ещё не получил как член станции, и метка на карте.
     */
    private static void alarm(ServerLevel level, Entry e, long outTicks) {
        BlockPos p = BlockPos.containing(e.at);
        long s = outTicks / 20;
        PromptCritical.LOGGER.warn("Orphan source {} at {} {}: out of control for {} s", e.id, e.dim.location(), p.toShortString(), s);
        List<ServerPlayer> told = Stations.sourceLost(level, p, e.ownerStation, shortId(e.id), s);
        ServerPlayer holder = e.lastPlayer == null ? null : level.getServer().getPlayerList().getPlayer(e.lastPlayer);
        if (holder != null && !told.contains(holder)) {
            holder.displayClientMessage(RadiationService.msg("source_orphan", shortId(e.id), p.getX(), p.getY(), p.getZ())
                    .withStyle(ChatFormatting.RED), false);
            dev.denfry.promptcritical.mod.compat.XaeroWaypoints.offer(holder, "Source " + shortId(e.id), p,
                    dev.denfry.promptcritical.mod.compat.XaeroWaypoints.RED, e.dim);
        }
    }

    /**
     * Открытые источники категории МАГАТЭ ≤ {@code maxCategory}, излучающие призраком из последней точки в этом
     * измерении (12 §12.3.3): по ним {@link VillagerDose} облучает жителей. Замороженные (держатель вне сети) не светят.
     */
    static List<VillagerDose.Spot> ghosts(ServerLevel level, long now, int maxCategory) {
        SourceLedger l = of(level.getServer());
        if (l == null || l.entries.isEmpty()) return List.of();
        List<VillagerDose.Spot> out = new ArrayList<>();
        for (Entry e : l.entries.values()) {
            if (e.dim != level.dimension() || e.unseenSince < 0) continue;
            if (e.carriedBy != null && level.getServer().getPlayerList().getPlayer(e.carriedBy) == null) continue;
            if (e.category(now) <= maxCategory) out.add(new VillagerDose.Spot(e.at, e.source(now)));
        }
        return out;
    }

    /** Наша установка рядом (свой учёт активности или блок-сущность мода) — пропажу считаем приёмом в установку. */
    private static boolean nearOurInstallation(ServerLevel level, Vec3 at) {
        double r2 = CONSUMED_RADIUS_M * CONSUMED_RADIUS_M;
        int c0x = (int) Math.floor(at.x - CONSUMED_RADIUS_M) >> 4, c1x = (int) Math.floor(at.x + CONSUMED_RADIUS_M) >> 4;
        int c0z = (int) Math.floor(at.z - CONSUMED_RADIUS_M) >> 4, c1z = (int) Math.floor(at.z + CONSUMED_RADIUS_M) >> 4;
        for (int cx = c0x; cx <= c1x; cx++)
            for (int cz = c0z; cz <= c1z; cz++) {
                LevelChunk ch = level.getChunkSource().getChunkNow(cx, cz);
                if (ch == null) continue;
                for (Map.Entry<BlockPos, BlockEntity> b : ch.getBlockEntities().entrySet()) {
                    if (Vec3.atCenterOf(b.getKey()).distanceToSqr(at) > r2) continue;
                    BlockEntity be = b.getValue();
                    if (be instanceof SelfEmittingSource) return true;
                    ResourceLocation type = BuiltInRegistries.BLOCK_ENTITY_TYPE.getKey(be.getType());
                    if (type != null && type.getNamespace().equals(PromptCritical.MOD_ID)) return true;
                }
            }
        return false;
    }

    /**
     * {@code ItemEntity.hurt} спрашивает неуязвимость перед каждым ударом: капсула, которая удар выдержала, делает
     * предмет неуязвимым; удар, который прошёл, запоминаем — если он уничтожит предмет, {@link #onLeave} знает чем.
     * Дефектоскоп с источником внутри ({@code shielded_source}) защищён капсулой своего источника так же.
     */
    private static void onHurtCheck(EntityInvulnerabilityCheckEvent ev) {
        if (ev.isInvulnerable() || !(ev.getEntity() instanceof ItemEntity item) || !(item.level() instanceof ServerLevel level)) return;
        ItemStack st = item.getItem();
        if (!st.has(ActivityData.ACTIVITY.get()) && !st.has(IsotopeComponents.SHIELDED_SOURCE.get())) return;
        if (capsuleHolds(level, item, ev.getSource())) {
            ev.setInvulnerable(true);
            return;
        }
        LAST_HIT.put(item, new Hit(ev.getSource(), level.getGameTime()));
    }

    /** Взрыв ещё не ударил: урон по каждой капсуле в его зоне — по ванильной формуле, удар придёт в этом же тике. */
    private static void onDetonate(ExplosionEvent.Detonate ev) {
        if (!(ev.getLevel() instanceof ServerLevel level)) return;
        for (Entity e : ev.getAffectedEntities())
            if (e instanceof ItemEntity item && item.getItem().has(IsotopeComponents.SOURCE_SPEC.get()))
                BLAST.put(item, new Blast(VANILLA_BLAST.getEntityDamageAmount(ev.getExplosion(), item), level.getGameTime()));
    }

    /**
     * Капсула источника под ударом {@code hit} (12 §12.3.1, §12.5.6): огонь, лава и молния — нагрев, взрыв и кактус —
     * удар. Молния ({@code Entity.thunderHit}) поджигает предмет и бьёт его на 5 единиц, ровно его запас прочности:
     * не узнай капсула молнию, предмет погиб бы горящим, и {@link #onLeave} счёл бы целую капсулу не уничтоженной.
     * Взрыв, урон которого не посчитан заранее (удар напрямую, не через {@code Level.explode}), считаем равным порогу.
     *
     * @return {@code true} — капсула цела, удар предмету не вредит; {@code false} — капсулы нет, удар её не касается
     *         или она разрушена: тогда содержимое уже в мире, а предмет пуст
     */
    private static boolean capsuleHolds(ServerLevel level, ItemEntity item, DamageSource hit) {
        ItemStack stack = item.getItem();
        SourceSpec spec = stack.get(IsotopeComponents.SOURCE_SPEC.get());
        if (spec == null) return false;
        double threshold = IsotopeComponents.capsuleImpactThreshold();
        Ruin ruin;
        SealedCapsule.Insult insult;
        double damage = 0;
        if (hit.is(DamageTypeTags.IS_EXPLOSION)) {
            Blast b = BLAST.remove(item);
            ruin = Ruin.EXPLOSION;
            insult = SealedCapsule.Insult.IMPACT;
            damage = b != null && b.tick() == level.getGameTime() ? b.damage() : threshold;
        } else if (hit.is(DamageTypes.CACTUS)) {
            ruin = Ruin.CACTUS;
            insult = SealedCapsule.Insult.IMPACT;
            damage = CACTUS_DAMAGE;
        } else if (hit.is(DamageTypeTags.IS_FIRE) || hit.is(DamageTypeTags.IS_LIGHTNING)) {
            ruin = Ruin.FIRE;
            insult = SealedCapsule.Insult.HEAT;
        } else {
            return false;
        }
        double after = SealedCapsule.integrityAfter(spec.capsule(), spec.integrity(), insult, damage, threshold);
        if (!SealedCapsule.breached(after)) {
            if (after != spec.integrity()) {
                ItemStack dented = stack.copy();
                dented.set(IsotopeComponents.SOURCE_SPEC.get(), spec.withIntegrity(after));
                item.setItem(dented);
            }
            return true;
        }
        ItemStack broken = stack.copy();
        broken.set(IsotopeComponents.SOURCE_SPEC.get(), spec.withIntegrity(after));
        destroyed(level, item.position(), item.blockPosition(), broken, ruin);
        item.setItem(ItemStack.EMPTY); // от разрушенного источника ничего не остаётся: пустой предмет снимается в свой тик
        return false;
    }

    /** Капсула источника цела: в огне, лаве и под ударом ниже порога предмет не уничтожается. */
    static boolean intact(ItemStack stack) {
        SourceSpec spec = stack.get(IsotopeComponents.SOURCE_SPEC.get());
        return spec != null && !spec.breached();
    }

    /**
     * Чем уничтожен предмет и куда уходит его активность: доля в воздух по нуклиду и радиус, на который остальное
     * ложится рыхлым загрязнением. Доли — порядок величин DOE-HDBK-3010-94 для нагрева, взрыва и механического
     * разрушения твёрдого материала [моё]: инертный газ уходит весь, йод при нагреве — весь, цезий и рутений (RuO4) —
     * заметная доля, тугоплавкие оксиды — тысячная; взрыв поднимает аэрозолем сотую часть, кактус — только газ.
     */
    public enum Ruin {
        FIRE(1), EXPLOSION(3), CACTUS(1),
        /** Пустота и /kill: активность уходит из мира. */
        GONE(0);

        /** Радиус пролива остатка, блоков. */
        public final int radius;

        Ruin(int radius) {
            this.radius = radius;
        }

        /** Доля активности нуклида {@code e}, уходящая в воздух. */
        public double airborne(Emitter e) {
            if (this == GONE) return 0;
            if (e == Emitter.KR85) return 1;
            return switch (this) {
                case FIRE -> switch (e) {
                    case I131 -> 1;
                    case CS137, CS134, RU106 -> 0.3;
                    default -> 1e-3;
                };
                case EXPLOSION -> 0.01;
                default -> 0;
            };
        }
    }

    /** α-излучатели среди нуклидов модели: при проливе идут в α-загрязнение, остальные — в β. */
    private static boolean alpha(Emitter e) {
        return e == Emitter.PU238 || e == Emitter.AM241 || e == Emitter.CM244;
    }

    /** Облако держится {@code RadiationService.HOLD_TICKS}: выброс за это время отдаёт долю активности целиком, с. */
    static final double PUFF_S = RadiationService.HOLD_TICKS / 20.0;

    /**
     * Активность уничтоженного стека {@code stack} уходит в мир по {@code ruin}: летучее — облаком из точки {@code at},
     * остальное — рыхлым загрязнением поверхностей вокруг. Источник в целой капсуле ({@link #intact}) не отдаёт ничего;
     * у дефектоскопа отдаёт источник внутри.
     */
    public static void release(ServerLevel level, Vec3 at, ItemStack stack, Ruin ruin) {
        ActivityData a = stack.get(ActivityData.ACTIVITY.get());
        if (a == null) a = stack.get(IsotopeComponents.SHIELDED_SOURCE.get());
        if (a == null || ruin == Ruin.GONE || intact(stack)) return; // целая капсула ничего не отдаёт
        double alphaBq = 0, betaBq = 0;
        for (Map.Entry<Emitter, Double> n : a.inventory(level.getGameTime()).activities().entrySet()) {
            double bq = n.getValue() * stack.getCount();
            if (!(bq > 0)) continue;
            double air = ruin.airborne(n.getKey());
            if (air > 0) RadiationService.airRelease(level, at, n.getKey(), bq * air / PUFF_S);
            if (n.getKey() == Emitter.KR85) continue; // газ на поверхностях не оседает
            if (alpha(n.getKey())) alphaBq += bq * (1 - air);
            else betaBq += bq * (1 - air);
        }
        dev.denfry.promptcritical.mod.radiation.ContaminationService.spill(level, BlockPos.containing(at), ruin.radius, alphaBq, betaBq);
    }

    /**
     * Предмет на земле уничтожен (04d §4d.6.2): его активность уходит в мир ({@link #release}), учтённый источник — из
     * реестра, с журналом и тревогой державшему.
     */
    private static void onLeave(EntityLeaveLevelEvent ev) {
        if (!(ev.getEntity() instanceof ItemEntity item) || !(ev.getLevel() instanceof ServerLevel level)) return;
        Hit hit = LAST_HIT.remove(item);
        BLAST.remove(item);
        Ruin ruin = ruin(item, level, hit != null && level.getGameTime() - hit.tick() <= 1 ? hit.source() : null);
        if (ruin == null) return;
        ItemStack stack = item.getItem();
        if (stack.isEmpty()) return;
        // целая капсула в огне не горит и от удара не бьётся: снятый там предмет не уничтожен, пропажу закроет правило призрака
        if (ruin != Ruin.GONE && intact(stack)) return;
        destroyed(level, item.position(), item.blockPosition(), stack, ruin);
    }

    /** Источник уничтожен: активность — в мир ({@link #release}), учтённый — из реестра с журналом и тревогой державшему. */
    private static void destroyed(ServerLevel level, Vec3 at, BlockPos p, ItemStack stack, Ruin ruin) {
        release(level, at, stack, ruin);
        UUID id = stack.get(SOURCE_ID.get());
        if (id == null) return;
        SourceLedger l = of(level.getServer());
        Entry e = l == null ? null : l.entries.remove(id);
        if (e == null) return;
        l.setDirty();
        if (e.unseenSince >= 0) RadiationService.removeSource(level, e.at);
        PromptCritical.LOGGER.warn("Tracked source {} destroyed at {} {}", id, level.dimension().location(), p.toShortString());
        ServerPlayer owner = e.lastPlayer == null ? null : level.getServer().getPlayerList().getPlayer(e.lastPlayer);
        if (owner != null) {
            owner.displayClientMessage(RadiationService.msg("source_destroyed", shortId(id), p.getX(), p.getY(), p.getZ())
                    .withStyle(ChatFormatting.RED), false);
            dev.denfry.promptcritical.mod.compat.XaeroWaypoints.offer(owner, "Source " + shortId(id), p,
                    dev.denfry.promptcritical.mod.compat.XaeroWaypoints.RED, level.dimension());
        }
    }

    /**
     * Чем уничтожен снятый с уровня предмет; {@code null} — не уничтожен. Решает удар {@code hit}, после которого предмет
     * снят: взрыв, кактус, огонь, лава и молния. Без удара — убит командой, упал в пустоту, горел в лаве или огне.
     * Прочее снятие (подобран, слит со стеком, забран воронкой или воронкой Create, не опустошившей стек)
     * уничтожением не считаем: если предмет и правда пропал, его закроет правило призрака.
     */
    @Nullable
    static Ruin ruin(ItemEntity item, ServerLevel level, @Nullable DamageSource hit) {
        Entity.RemovalReason why = item.getRemovalReason();
        if (why == Entity.RemovalReason.KILLED) return Ruin.GONE;
        if (why != Entity.RemovalReason.DISCARDED) return null;
        if (hit != null) {
            if (hit.is(DamageTypeTags.IS_EXPLOSION)) return Ruin.EXPLOSION;
            if (hit.is(DamageTypes.CACTUS)) return Ruin.CACTUS;
            if (hit.is(DamageTypeTags.IS_FIRE) || hit.is(DamageTypeTags.IS_LIGHTNING)) return Ruin.FIRE;
        }
        if (item.getY() < level.getMinBuildHeight() - 32) return Ruin.GONE;
        if (item.isInLava() || item.isOnFire()) return Ruin.FIRE;
        return null;
    }

    public static String shortId(UUID id) {
        return id.toString().substring(0, 8);
    }

    // ------------------------------------------------------------------ сохранение

    @Override
    public CompoundTag save(CompoundTag tag, HolderLookup.Provider registries) {
        ListTag list = new ListTag();
        for (Entry e : entries.values()) {
            CompoundTag c = new CompoundTag();
            c.putUUID("id", e.id);
            c.putString("dim", e.dim.location().toString());
            c.putDouble("x", e.at.x);
            c.putDouble("y", e.at.y);
            c.putDouble("z", e.at.z);
            c.putLong("seen", e.lastSeen);
            c.putLong("missing", e.missingSince);
            c.putLong("unseen", e.unseenSince);
            c.putLong("loose", e.looseSince);
            c.putInt("count", e.count);
            c.putBoolean("alarmed", e.alarmed);
            if (e.carriedBy != null) c.putUUID("carried", e.carriedBy);
            if (e.lastPlayer != null) c.putUUID("player", e.lastPlayer);
            if (e.ownerStation != null) c.putUUID("owner", e.ownerStation);
            ActivityData.CODEC.encodeStart(NbtOps.INSTANCE, e.activity).result().ifPresent(t -> c.put("activity", t));
            list.add(c);
        }
        tag.put("sources", list);
        return tag;
    }

    private static SourceLedger load(CompoundTag tag, HolderLookup.Provider registries) {
        SourceLedger l = new SourceLedger();
        for (Tag t : tag.getList("sources", Tag.TAG_COMPOUND)) {
            CompoundTag c = (CompoundTag) t;
            ResourceLocation dim = ResourceLocation.tryParse(c.getString("dim"));
            ActivityData a = ActivityData.CODEC.parse(NbtOps.INSTANCE, c.get("activity")).result().orElse(null);
            if (!c.hasUUID("id") || dim == null || a == null) continue; // испорченная запись: пропускаем, а не роняем мир
            Entry e = new Entry(c.getUUID("id"), ResourceKey.create(Registries.DIMENSION, dim),
                    new Vec3(c.getDouble("x"), c.getDouble("y"), c.getDouble("z")), a, Math.max(1, c.getInt("count")));
            e.lastSeen = c.getLong("seen");
            e.missingSince = c.getLong("missing");
            e.unseenSince = c.getLong("unseen");
            e.looseSince = c.contains("loose") ? c.getLong("loose") : -1; // записи до 12 §12.3.3: не лежал
            e.alarmed = c.getBoolean("alarmed");
            e.carriedBy = c.hasUUID("carried") ? c.getUUID("carried") : null;
            e.lastPlayer = c.hasUUID("player") ? c.getUUID("player") : null;
            e.ownerStation = c.hasUUID("owner") ? c.getUUID("owner") : null;
            l.entries.put(e.id, e);
        }
        return l;
    }
}
