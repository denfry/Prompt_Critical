package dev.denfry.promptcritical.mod.gametest;

import com.mojang.authlib.GameProfile;
import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.environment.ActivityData;
import dev.denfry.promptcritical.mod.environment.RadiationService;
import dev.denfry.promptcritical.mod.environment.SourceLedger;
import dev.denfry.promptcritical.mod.environment.VillagerDose;
import dev.denfry.promptcritical.mod.isotopes.IsotopeComponents;
import dev.denfry.promptcritical.mod.isotopes.IsotopeComponents.SourceSpec;
import dev.denfry.promptcritical.mod.radiation.ContaminationService;
import dev.denfry.promptcritical.mod.registry.PcItems;
import dev.denfry.promptcritical.mod.station.StationRegistry;
import dev.denfry.promptcritical.mod.station.Stations;
import dev.denfry.promptcritical.sim.core.Severity;
import dev.denfry.promptcritical.sim.isotopes.CapsuleForm;
import dev.denfry.promptcritical.sim.journal.JournalAction;
import dev.denfry.promptcritical.sim.journal.JournalEntry;
import dev.denfry.promptcritical.sim.journal.JournalFilter;
import dev.denfry.promptcritical.sim.journal.StationRecord;
import dev.denfry.promptcritical.sim.radiation.Emitter;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LightningBolt;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.npc.Villager;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.common.util.FakePlayerFactory;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/** Правило призрака (16 §16.8.4): учтённый источник, пропавший из виду, светит из последней точки, пока его не найдут. */
@GameTestHolder(PromptCritical.MOD_ID)
@PrefixGameTestTemplate(false)
public final class SourceLedgerGameTests {
    private static final String LARGE = "gametest/empty_12x12x12";

    private SourceLedgerGameTests() {
    }

    private static ItemStack canister(long now, double bq) {
        ItemStack s = new ItemStack(PcItems.HLW_GLASS_CANISTER.get());
        s.set(ActivityData.ACTIVITY.get(), new ActivityData(now, 50, 2.7, Map.of(Emitter.CS137.name(), bq)));
        return s;
    }

    @GameTest(template = LARGE)
    public static void unseenSourceRadiatesFromItsLastPlace(GameTestHelper h) {
        ServerLevel level = h.getLevel();
        long now = level.getGameTime();
        Vec3 at = h.absoluteVec(new Vec3(6.5, 2.2, 6.5));
        List<Vec3> watcher = List.of(at);

        ItemStack weak = canister(now, 1e6);
        h.assertTrue(SourceLedger.sight(level, weak, at, null, true) == null && !weak.has(SourceLedger.SOURCE_ID.get()),
                "a weak source is not tracked");

        ItemStack hot = canister(now, 1.4e15);
        UUID id = SourceLedger.sight(level, hot, at, null, true);
        h.assertTrue(id != null && id.equals(hot.get(SourceLedger.SOURCE_ID.get())), "a category 1-3 source gets a source id");
        h.assertValueEqual(SourceLedger.get(level.getServer(), id).status(), SourceLedger.Status.SEEN, "seen");

        SourceLedger.tick(level, now + 100, watcher);
        h.assertValueEqual(SourceLedger.get(level.getServer(), id).status(), SourceLedger.Status.SEEN, "still searched for");
        SourceLedger.tick(level, now + 100 + SourceLedger.GRACE_TICKS, watcher);
        h.assertValueEqual(SourceLedger.get(level.getServer(), id).status(), SourceLedger.Status.UNSEEN, "a ghost after the grace");
        h.assertTrue(RadiationService.holds(level, at), "the ghost radiates from the last place");
        h.assertTrue(RadiationService.rateSvH(level, at.add(2, 0, 0)) > 0, "dose rate next to the ghost");

        SourceLedger.tick(level, now + 100 + SourceLedger.GRACE_TICKS + 20L * 86_400, watcher);
        h.assertValueEqual(SourceLedger.get(level.getServer(), id).status(), SourceLedger.Status.ORPHAN, "an orphan source later");

        SourceLedger.sight(level, hot, at.add(1, 0, 0), null, false);
        h.assertValueEqual(SourceLedger.get(level.getServer(), id).status(), SourceLedger.Status.SEEN, "found again");
        h.assertFalse(RadiationService.holds(level, at), "the ghost is gone once the source is seen");

        ItemEntity drop = new ItemEntity(level, at.x, at.y, at.z, hot);
        level.addFreshEntity(drop);
        drop.kill();
        h.assertTrue(SourceLedger.get(level.getServer(), id) == null, "a destroyed source leaves the ledger");
        h.succeed();
    }

    /**
     * Уничтоженный источник отдаёт активность в мир (16 §16.8.4): взрыв поднимает сотую часть цезия облаком и
     * разбрасывает остальное на три блока, лава поднимает 30 % цезия и оставляет остаток рядом, кактус только рассыпает
     * содержимое. Учтённый источник при этом уходит из реестра.
     */
    @GameTest(template = LARGE)
    public static void explodedSourceScattersItsActivity(GameTestHelper h) {
        ruined(h, h.getLevel().damageSources().explosion(null, null), 0.01, true);
    }

    @GameTest(template = LARGE)
    public static void sourceBurnedInLavaGoesUpAsAerosol(GameTestHelper h) {
        ruined(h, h.getLevel().damageSources().lava(), 0.3, false);
    }

    @GameTest(template = LARGE)
    public static void cactusBreaksTheSourceOpen(GameTestHelper h) {
        ruined(h, h.getLevel().damageSources().cactus(), 0, false);
    }

    /**
     * Источник Cs-137 на каменной площадке уничтожен ударом {@code hit}: в воздух уходит доля {@code airborne}, пол под
     * ним загрязнён, в трёх блоках — только если разброс широкий ({@code wide}).
     */
    private static void ruined(GameTestHelper h, DamageSource hit, double airborne, boolean wide) {
        ServerLevel level = h.getLevel();
        for (int x = 1; x <= 10; x++)
            for (int z = 1; z <= 10; z++) h.setBlock(new BlockPos(x, 1, z), Blocks.STONE.defaultBlockState());
        long now = level.getGameTime();
        double bq = 1.4e15;
        Vec3 at = h.absoluteVec(new Vec3(5.5, 2.2, 5.5));
        ItemStack hot = canister(now, bq);
        UUID id = SourceLedger.sight(level, hot, at, null, true);
        h.assertTrue(id != null, "the source is tracked");
        ItemEntity drop = new ItemEntity(level, at.x, at.y, at.z, hot);
        drop.setDeltaMovement(Vec3.ZERO);
        level.addFreshEntity(drop);
        Vec3 where = drop.position();
        drop.hurt(hit, 1000);
        h.assertTrue(drop.isRemoved(), "the hit destroys the item");
        h.assertTrue(SourceLedger.get(level.getServer(), id) == null, "a destroyed source leaves the ledger");
        double air = RadiationService.airReleaseBqS(level, where, Emitter.CS137);
        double expect = bq * airborne / (RadiationService.HOLD_TICKS / 20.0);
        h.assertTrue(airborne == 0 ? air == 0 : Math.abs(air - expect) <= 1e-6 * expect,
                "airborne Cs-137 " + air + " Bq/s, expected " + expect);
        h.assertTrue(ContaminationService.surface(level, h.absolutePos(new BlockPos(5, 1, 5))).beta() > 0, "the floor under it is contaminated");
        boolean far = ContaminationService.surface(level, h.absolutePos(new BlockPos(8, 1, 5))).beta() > 0;
        h.assertTrue(far == wide, wide ? "an explosion throws it three blocks away" : "nothing three blocks away");
        h.succeed();
    }

    // ------------------------------------------------------------------ капсула закрытого источника (12 §12.3.1, §12.5.6)

    /** Закрытый источник Co-60 на 3,7 ТБк (100 Ки, дефектоскопический) в капсуле {@code spec}. */
    private static ItemStack cobalt(long now, SourceSpec spec) {
        ItemStack s = new ItemStack(PcItems.SEALED_SOURCE.get());
        s.set(ActivityData.ACTIVITY.get(), new ActivityData(now, 1e-4, 8.9, Map.of(Emitter.CO60.name(), 3.7e12)));
        s.set(IsotopeComponents.SOURCE_SPEC.get(), spec);
        return s;
    }

    private static ItemEntity dropOnStone(GameTestHelper h, ItemStack stack) {
        for (int x = 1; x <= 10; x++)
            for (int z = 1; z <= 10; z++) h.setBlock(new BlockPos(x, 1, z), Blocks.STONE.defaultBlockState());
        Vec3 at = h.absoluteVec(new Vec3(5.5, 2.2, 5.5));
        ItemEntity drop = new ItemEntity(h.getLevel(), at.x, at.y, at.z, stack);
        drop.setDeltaMovement(Vec3.ZERO);
        h.getLevel().addFreshEntity(drop);
        return drop;
    }

    private static boolean clean(GameTestHelper h, Vec3 where) {
        ServerLevel level = h.getLevel();
        return ContaminationService.surface(level, h.absolutePos(new BlockPos(5, 1, 5))).beta() == 0
                && RadiationService.airReleaseBqS(level, where, Emitter.CO60) == 0;
    }

    /** Капсула особой формы проходит испытание на 800 °C: огонь, лава и кактус её не вскрывают и источник не уничтожают. */
    @GameTest(template = LARGE)
    public static void specialFormCapsuleOutlastsFireLavaAndCactus(GameTestHelper h) {
        ServerLevel level = h.getLevel();
        ItemEntity drop = dropOnStone(h, cobalt(level.getGameTime(), SourceSpec.special()));
        Vec3 where = drop.position();
        for (DamageSource hit : List.of(level.damageSources().inFire(), level.damageSources().onFire(), level.damageSources().lava(),
                level.damageSources().cactus()))
            h.assertFalse(drop.hurt(hit, 1000), "the special-form capsule shrugs off " + hit.getMsgId());
        h.assertFalse(drop.isRemoved() || drop.getItem().isEmpty(), "the source is still there");
        SourceSpec spec = drop.getItem().get(IsotopeComponents.SOURCE_SPEC.get());
        h.assertTrue(spec != null && spec.integrity() == 1, "fire and a cactus leave the capsule whole: " + spec);
        h.assertTrue(clean(h, where), "nothing spilled and nothing went up");
        drop.discard();
        h.succeed();
    }

    /**
     * Динамит вплотную бьёт на 57 единиц при пороге 50: капсула особой формы мнётся, но держит, и Co-60 остаётся
     * внутри. Урон взрыва считается по ванильной формуле до удара.
     */
    @GameTest(template = LARGE)
    public static void tntDentsASpecialFormCapsuleWithoutBreakingIt(GameTestHelper h) {
        ServerLevel level = h.getLevel();
        ItemEntity drop = dropOnStone(h, cobalt(level.getGameTime(), SourceSpec.special()));
        Vec3 where = drop.position();
        level.explode(null, where.x, where.y, where.z, 4f, Level.ExplosionInteraction.NONE);
        h.assertFalse(drop.isRemoved() || drop.getItem().isEmpty(), "the capsule survives a TNT blast next to it");
        SourceSpec spec = drop.getItem().get(IsotopeComponents.SOURCE_SPEC.get());
        h.assertTrue(spec != null && spec.integrity() < 1 && !spec.breached(), "dented but sealed: " + spec);
        h.assertTrue(clean(h, where), "nothing spilled and nothing went up");
        drop.discard();
        h.succeed();
    }

    /** Капсула обычной формы огня не держит: первое же пламя её вскрывает, кобальт ложится на пол. */
    @GameTest(template = LARGE)
    public static void normalFormCapsuleBurnsOpen(GameTestHelper h) {
        ServerLevel level = h.getLevel();
        ItemEntity drop = dropOnStone(h, cobalt(level.getGameTime(), new SourceSpec(CapsuleForm.NORMAL_FORM, 1, Optional.empty(), "")));
        Vec3 where = drop.position();
        drop.hurt(level.damageSources().inFire(), 1);
        h.assertTrue(drop.isRemoved() || drop.getItem().isEmpty(), "nothing is left of the breached source");
        h.assertTrue(ContaminationService.surface(level, h.absolutePos(new BlockPos(5, 1, 5))).beta() > 0, "its cobalt lies on the floor");
        h.assertTrue(RadiationService.airReleaseBqS(level, where, Emitter.CO60) > 0, "a thousandth of it goes up with the smoke");
        h.succeed();
    }

    /**
     * Молния поджигает предмет и бьёт его на 5 единиц, ровно его запас прочности. Капсулу особой формы она греет, как
     * огонь, и не вскрывает: источник лежит на месте, пол чист. Капсула обычной формы вскрывается, кобальт на полу.
     */
    @GameTest(template = LARGE)
    public static void lightningLeavesASpecialFormSourceWhole(GameTestHelper h) {
        ServerLevel level = h.getLevel();
        LightningBolt bolt = EntityType.LIGHTNING_BOLT.create(level);
        h.assertTrue(bolt != null, "a lightning bolt");
        ItemEntity drop = dropOnStone(h, cobalt(level.getGameTime(), SourceSpec.special()));
        Vec3 where = drop.position();
        drop.thunderHit(level, bolt);
        h.assertTrue(drop.isOnFire(), "the strike sets the item on fire");
        h.assertFalse(drop.hurt(level.damageSources().lightningBolt(), 5), "the special-form capsule shrugs off a strike");
        h.assertFalse(drop.isRemoved() || drop.getItem().isEmpty(), "the source is still there");
        SourceSpec spec = drop.getItem().get(IsotopeComponents.SOURCE_SPEC.get());
        h.assertTrue(spec != null && spec.integrity() == 1, "lightning leaves the capsule whole: " + spec);
        h.assertTrue(clean(h, where), "nothing spilled and nothing went up");
        drop.discard();

        ItemEntity open = dropOnStone(h, cobalt(level.getGameTime(), new SourceSpec(CapsuleForm.NORMAL_FORM, 1, Optional.empty(), "")));
        open.thunderHit(level, bolt);
        h.assertTrue(open.isRemoved() || open.getItem().isEmpty(), "a normal-form capsule opens under the strike");
        h.assertTrue(ContaminationService.surface(level, h.absolutePos(new BlockPos(5, 1, 5))).beta() > 0, "its cobalt lies on the floor");
        h.succeed();
    }

    /** Дефектоскоп, заряженный источником {@code spec}, как его заряжает {@code RadiographyCameraItem}. */
    private static ItemStack camera(long now, SourceSpec spec) {
        ItemStack src = cobalt(now, spec);
        ItemStack cam = new ItemStack(PcItems.RADIOGRAPHY_CAMERA.get());
        cam.set(IsotopeComponents.SHIELDED_SOURCE.get(), src.get(ActivityData.ACTIVITY.get()));
        cam.set(IsotopeComponents.SOURCE_SPEC.get(), spec);
        return cam;
    }

    /**
     * Капсула особой формы держит огонь и в дефектоскопе: заряженный дефектоскоп в огне, лаве и на кактусе цел. Капсула
     * обычной формы в нём вскрывается так же, как без него, и источник ложится на пол.
     */
    @GameTest(template = LARGE)
    public static void loadedCameraKeepsItsSourceInFire(GameTestHelper h) {
        ServerLevel level = h.getLevel();
        ItemEntity drop = dropOnStone(h, camera(level.getGameTime(), SourceSpec.special()));
        Vec3 where = drop.position();
        for (DamageSource hit : List.of(level.damageSources().inFire(), level.damageSources().lava(), level.damageSources().cactus()))
            h.assertFalse(drop.hurt(hit, 1000), "the camera with a special-form source shrugs off " + hit.getMsgId());
        h.assertFalse(drop.isRemoved() || drop.getItem().isEmpty(), "the camera is still there");
        h.assertTrue(drop.getItem().has(IsotopeComponents.SHIELDED_SOURCE.get()), "with its source inside");
        h.assertTrue(clean(h, where), "nothing spilled and nothing went up");
        drop.discard();

        ItemEntity open = dropOnStone(h, camera(level.getGameTime(), new SourceSpec(CapsuleForm.NORMAL_FORM, 1, Optional.empty(), "")));
        open.hurt(level.damageSources().inFire(), 1);
        h.assertTrue(open.isRemoved() || open.getItem().isEmpty(), "nothing is left of the camera with a breached source");
        h.assertTrue(ContaminationService.surface(level, h.absolutePos(new BlockPos(5, 1, 5))).beta() > 0, "its cobalt lies on the floor");
        h.succeed();
    }

    /**
     * Источники 1.0.1 сделаны без капсулы: первый же осмотр, которому можно менять стек, даёт им ту же целую капсулу
     * особой формы и номер, что рецепт даёт сейчас. Чужой стек и предмет без капсулы по природе не трогаются.
     */
    @GameTest(template = LARGE)
    public static void legacySourceGetsTheCapsuleTheRecipeGives(GameTestHelper h) {
        ServerLevel level = h.getLevel();
        long now = level.getGameTime();
        Vec3 at = h.absoluteVec(new Vec3(5.5, 2.2, 5.5));
        // слабые, ниже порога учёта: реестр тест не засоряет
        ItemStack heat = new ItemStack(PcItems.SR90_HEAT_SOURCE.get());
        heat.set(ActivityData.ACTIVITY.get(), new ActivityData(now, 1e-3, 5.1, Map.of(Emitter.SR90.name(), 1e6)));
        SourceLedger.sight(level, heat, at, null, true);
        SourceSpec spec = heat.get(IsotopeComponents.SOURCE_SPEC.get());
        h.assertTrue(spec != null && spec.capsule() == CapsuleForm.SPECIAL_FORM && spec.integrity() == 1 && spec.ownerStation().isEmpty(),
                "an old heat source gets a whole special-form capsule: " + spec);
        h.assertTrue(heat.has(SourceLedger.SOURCE_ID.get()), "and a serial number");

        ItemStack cam = camera(now, SourceSpec.special());
        cam.remove(IsotopeComponents.SOURCE_SPEC.get());
        SourceLedger.sight(level, cam, at, null, true);
        h.assertTrue(cam.has(IsotopeComponents.SOURCE_SPEC.get()) && cam.has(SourceLedger.SOURCE_ID.get()),
                "an old loaded camera gets the capsule of its source");

        ItemStack foreign = new ItemStack(PcItems.SEALED_SOURCE.get());
        foreign.set(ActivityData.ACTIVITY.get(), new ActivityData(now, 1e-4, 8.9, Map.of(Emitter.CO60.name(), 1e6)));
        SourceLedger.sight(level, foreign, at, null, false);
        h.assertFalse(foreign.has(IsotopeComponents.SOURCE_SPEC.get()), "a stack that may not be changed stays as it is");

        ItemStack glass = canister(now, 1e6);
        SourceLedger.sight(level, glass, at, null, true);
        h.assertFalse(glass.has(IsotopeComponents.SOURCE_SPEC.get()), "a glass canister is no sealed source");
        h.succeed();
    }

    /**
     * Член станции, держащий источник без владельца на её территории, записывает станцию легальным владельцем
     * (04d §4d.6.1); чужой источник прежнего владельца не теряет, посетитель без роли не присваивает ничего.
     */
    @GameTest(template = LARGE)
    public static void stationMemberClaimsAnUnownedSource(GameTestHelper h) {
        ServerLevel level = h.getLevel();
        long now = level.getGameTime();
        StationRegistry reg = StationRegistry.of(level.getServer());
        UUID owner = UUID.nameUUIDFromBytes("pc-gametest:source-owner".getBytes(StandardCharsets.UTF_8));
        ChunkPos chunk = new ChunkPos(h.absolutePos(new BlockPos(5, 2, 5)));
        StationRecord shadowed = reg.at(level.dimension(), chunk);
        StationRecord st = StationRecord.create(UUID.randomUUID(), reg.uniqueName("gametest"), owner, reg.dimensionIndex(level.dimension()),
                chunk.toLong(), now);
        reg.put(st);
        var boss = FakePlayerFactory.get(level, new GameProfile(owner, "source-boss"));
        var visitor = FakePlayerFactory.get(level, new GameProfile(
                UUID.nameUUIDFromBytes("pc-gametest:source-visitor".getBytes(StandardCharsets.UTF_8)), "source-visitor"));
        try {
            Vec3 at = h.absoluteVec(new Vec3(5.5, 2, 5.5));
            boss.setPos(at.x, at.y, at.z);
            visitor.setPos(at.x, at.y, at.z);
            UUID elsewhere = UUID.randomUUID();
            boss.getInventory().setItem(0, cobalt(now, SourceSpec.special()));
            boss.getInventory().setItem(1, cobalt(now, SourceSpec.special().withOwner(elsewhere, "elsewhere")));
            visitor.getInventory().setItem(0, cobalt(now, SourceSpec.special()));
            SourceLedger.claim(level, boss);
            SourceLedger.claim(level, visitor);
            SourceSpec mine = boss.getInventory().getItem(0).get(IsotopeComponents.SOURCE_SPEC.get());
            h.assertTrue(mine != null && mine.ownerStation().equals(Optional.of(st.stationId())) && st.name().equals(mine.ownerName()),
                    "the station becomes the owner: " + mine);
            SourceSpec other = boss.getInventory().getItem(1).get(IsotopeComponents.SOURCE_SPEC.get());
            h.assertTrue(other != null && other.ownerStation().equals(Optional.of(elsewhere)), "a source of another station keeps its owner: " + other);
            SourceSpec visitors = visitor.getInventory().getItem(0).get(IsotopeComponents.SOURCE_SPEC.get());
            h.assertTrue(visitors != null && visitors.ownerStation().isEmpty(), "a visitor claims nothing: " + visitors);
        } finally {
            boss.getInventory().clearContent();
            visitor.getInventory().clearContent();
            reg.remove(st.stationId());
            // станция соседнего теста на том же чанке: вернуть ей чанк, который перехватила наша
            if (shadowed != null && reg.get(shadowed.stationId()) != null) reg.put(shadowed);
        }
        h.succeed();
    }

    // ------------------------------------------------------------------ бесхозный источник (12 §12.3.3)

    private static final UUID STATION_OWNER = UUID.nameUUIDFromBytes("pc-gametest:orphan-owner".getBytes(StandardCharsets.UTF_8));

    private static void stoneFloor(GameTestHelper h) {
        for (int x = 1; x <= 10; x++)
            for (int z = 1; z <= 10; z++) h.setBlock(new BlockPos(x, 1, z), Blocks.STONE.defaultBlockState());
    }

    private static List<JournalEntry> lost(StationRegistry reg, StationRecord st) {
        return reg.journal().query(st.stationId(), JournalFilter.ALL, 50).stream()
                .filter(e -> e.action() == JournalAction.SOURCE_LOST).toList();
    }

    /**
     * Призрак без владельца в капсуле стал бесхозным (12 §12.3.3): запись SOURCE_LOST (CRITICAL) уходит станции, на
     * чьей земле его видели последним; житель в 3 м от источника Co-60 категории 2 получает дозу и слабость, житель в
     * 12 м — ничего.
     */
    @GameTest(template = LARGE)
    public static void orphanSourceDosesVillagersAndJournalsTheLoss(GameTestHelper h) {
        ServerLevel level = h.getLevel();
        long now = level.getGameTime();
        stoneFloor(h);
        StationRegistry reg = StationRegistry.of(level.getServer());
        Vec3 at = h.absoluteVec(new Vec3(1.5, 2.2, 1.5));
        ChunkPos chunk = new ChunkPos(BlockPos.containing(at));
        StationRecord shadowed = reg.at(level.dimension(), chunk);
        StationRecord st = StationRecord.create(UUID.randomUUID(), reg.uniqueName("gametest"), STATION_OWNER,
                reg.dimensionIndex(level.dimension()), chunk.toLong(), now);
        reg.put(st);
        Villager near = h.spawnWithNoFreeWill(EntityType.VILLAGER, new Vec3(4.5, 2, 1.5));
        Villager far = h.spawnWithNoFreeWill(EntityType.VILLAGER, new Vec3(10.5, 2, 9.5));
        try {
            ItemStack src = cobalt(now, SourceSpec.special());
            UUID id = SourceLedger.sight(level, src, at, null, true);
            h.assertTrue(id != null, "a category 2 source is tracked");
            List<Vec3> watcher = List.of(at);
            long t = now + 100;
            SourceLedger.tick(level, t, watcher);
            t += SourceLedger.GRACE_TICKS;
            SourceLedger.tick(level, t, watcher);
            h.assertValueEqual(SourceLedger.get(level.getServer(), id).status(), SourceLedger.Status.UNSEEN, "a ghost after the grace");
            h.assertTrue(lost(reg, st).isEmpty(), "no loss is journalled before isotopes.orphan_after_s");
            t += 20L * 86_400;
            SourceLedger.tick(level, t, watcher);
            h.assertValueEqual(SourceLedger.get(level.getServer(), id).status(), SourceLedger.Status.ORPHAN, "an orphan source");
            List<JournalEntry> lost = lost(reg, st);
            h.assertTrue(lost.size() == 1 && lost.get(0).severity() == Severity.CRITICAL
                    && lost.get(0).target().contains(SourceLedger.shortId(id)), "the station on whose ground it was seen journals the loss: " + lost);

            VillagerDose.tick(level, t);
            h.assertTrue(near.hasEffect(MobEffects.WEAKNESS) && VillagerDose.totalSv(near) > 0,
                    "a villager 3 m from the orphan source is dosed and weak: " + VillagerDose.totalSv(near) + " Sv");
            h.assertTrue(!far.hasEffect(MobEffects.WEAKNESS) && VillagerDose.totalSv(far) == 0, "a villager 12 m away is not dosed");

            // найден и уничтожен: реестр чист для других тестов
            SourceLedger.sight(level, src, at, null, false);
            h.assertValueEqual(SourceLedger.get(level.getServer(), id).status(), SourceLedger.Status.SEEN, "found again");
            ItemEntity drop = new ItemEntity(level, at.x, at.y, at.z, src);
            level.addFreshEntity(drop);
            drop.kill();
        } finally {
            near.discard();
            far.discard();
            reg.remove(st.stationId());
            if (shadowed != null && reg.get(shadowed.stationId()) != null) reg.put(shadowed);
        }
        h.succeed();
    }

    /**
     * Источник, брошенный на земле вне территории станций, через {@code isotopes.orphan_after_s} — бесхозный
     * (12 §12.3.3), хотя его видно каждую секунду: потерю журналирует станция-владелец из капсулы, где бы она ни была;
     * житель рядом облучается, житель рядом с источником категории 3 — нет. Поднятый источник снова под контролем.
     */
    @GameTest(template = LARGE)
    public static void sourceLeftOnTheGroundBecomesOrphan(GameTestHelper h) {
        ServerLevel level = h.getLevel();
        long now = level.getGameTime();
        stoneFloor(h);
        // угол площадки на земле без станции (чанк могла занять станция соседнего теста) и противоположный ему
        double[] corners = {1.5, 10.5};
        Vec3 a = null;
        for (double x : corners)
            for (double z : corners) {
                Vec3 c = new Vec3(x, 2.2, z);
                if (a == null && Stations.stationAt(level, BlockPos.containing(h.absoluteVec(c))) == null) a = c;
            }
        h.assertTrue(a != null, "a corner of the test floor off station ground");
        Vec3 b = new Vec3(12 - a.x, 2.2, 12 - a.z);
        double sx = Math.signum(b.x - a.x), sz = Math.signum(b.z - a.z);

        StationRegistry reg = StationRegistry.of(level.getServer());
        ChunkPos home = new ChunkPos(new ChunkPos(h.absolutePos(BlockPos.ZERO)).x + 1000, 0);
        StationRecord st = StationRecord.create(UUID.randomUUID(), reg.uniqueName("gametest"), STATION_OWNER,
                reg.dimensionIndex(level.dimension()), home.toLong(), now);
        reg.put(st);
        Villager near = h.spawnWithNoFreeWill(EntityType.VILLAGER, a.add(2 * sx, -0.2, 2 * sz));
        Villager byWeak = h.spawnWithNoFreeWill(EntityType.VILLAGER, b.add(-2 * sx, -0.2, -2 * sz));
        ItemEntity drop = null, weakDrop = null;
        try {
            Vec3 at = h.absoluteVec(a), weakAt = h.absoluteVec(b);
            drop = new ItemEntity(level, at.x, at.y, at.z, cobalt(now, SourceSpec.special().withOwner(st.stationId(), st.name())));
            drop.setDeltaMovement(Vec3.ZERO);
            level.addFreshEntity(drop);
            // 37 ГБк Co-60: A/D = 1,2 — категория 3
            ItemStack weak = new ItemStack(PcItems.SEALED_SOURCE.get());
            weak.set(ActivityData.ACTIVITY.get(), new ActivityData(now, 1e-4, 8.9, Map.of(Emitter.CO60.name(), 3.7e10)));
            weakDrop = new ItemEntity(level, weakAt.x, weakAt.y, weakAt.z, weak);
            weakDrop.setDeltaMovement(Vec3.ZERO);
            level.addFreshEntity(weakDrop);

            SourceLedger.sightOnGround(level, drop);
            UUID id = drop.getItem().get(SourceLedger.SOURCE_ID.get());
            h.assertTrue(id != null, "the dropped source is tracked");
            SourceLedger.tick(level, now + 100, List.of(at));
            h.assertValueEqual(SourceLedger.get(level.getServer(), id).status(), SourceLedger.Status.SEEN, "just dropped");
            SourceLedger.sightOnGround(level, drop); // виден снова на том же месте: срок не начинается заново
            SourceLedger.tick(level, now + 20L * 86_400, List.of());
            h.assertValueEqual(SourceLedger.get(level.getServer(), id).status(), SourceLedger.Status.ORPHAN, "left on the ground: orphan");
            h.assertTrue(st.stationId().equals(SourceLedger.get(level.getServer(), id).ownerStation()), "the capsule names the owner station");
            List<JournalEntry> lost = lost(reg, st);
            h.assertTrue(lost.size() == 1 && lost.get(0).severity() == Severity.CRITICAL, "the owner station journals the loss: " + lost);

            VillagerDose.tick(level, now);
            h.assertTrue(near.hasEffect(MobEffects.WEAKNESS) && VillagerDose.totalSv(near) > 0,
                    "a villager 3 m from the source on the ground is dosed and weak");
            h.assertTrue(!byWeak.hasEffect(MobEffects.WEAKNESS) && VillagerDose.totalSv(byWeak) == 0,
                    "a category 3 source does not dose villagers");

            SourceLedger.sight(level, drop.getItem(), at, null, false);
            h.assertValueEqual(SourceLedger.get(level.getServer(), id).status(), SourceLedger.Status.SEEN, "picked up: under control again");
        } finally {
            if (drop != null) drop.kill(); // уничтожен: из реестра
            if (weakDrop != null) weakDrop.discard();
            near.discard();
            byWeak.discard();
            reg.remove(st.stationId());
        }
        h.succeed();
    }
}
