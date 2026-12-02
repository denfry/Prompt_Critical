package dev.denfry.promptcritical.mod.gametest;

import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.block.PcProperties;
import dev.denfry.promptcritical.mod.grid.MachinePower;
import dev.denfry.promptcritical.mod.pa.IntercomStationBlockEntity;
import dev.denfry.promptcritical.mod.pa.PaChannel;
import dev.denfry.promptcritical.mod.pa.PaMessage;
import dev.denfry.promptcritical.mod.pa.PaPanels;
import dev.denfry.promptcritical.mod.pa.PaSystem;
import dev.denfry.promptcritical.mod.pa.PlantLoudspeakerBlockEntity;
import dev.denfry.promptcritical.mod.registry.PcBlocks;
import dev.denfry.promptcritical.mod.scada.device.DeviceException;
import dev.denfry.promptcritical.mod.scada.device.DeviceProfile;
import dev.denfry.promptcritical.mod.scada.device.DeviceProfiles;
import dev.denfry.promptcritical.mod.station.StationRegistry;
import dev.denfry.promptcritical.sim.core.Severity;
import dev.denfry.promptcritical.sim.journal.Actor;
import dev.denfry.promptcritical.sim.journal.JournalEntry;
import dev.denfry.promptcritical.sim.journal.JournalFilter;
import dev.denfry.promptcritical.sim.journal.StationRecord;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestAssertException;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.neoforged.neoforge.common.util.FakePlayerFactory;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/** ГГС (13 §13.3.4, 16 §16.4.1): сообщения идут на громкоговорители зоны, важнее прерывает, менее важное ждёт. */
@GameTestHolder(PromptCritical.MOD_ID)
@PrefixGameTestTemplate(false)
public final class PaGameTests {
    private static final String LARGE = "gametest/empty_12x12x12";

    private PaGameTests() {
    }

    @GameTest(template = LARGE, timeoutTicks = 200)
    public static void prerecordedMessagesFollowPriority(GameTestHelper h) {
        var facing = BlockStateProperties.HORIZONTAL_FACING;
        BlockPos station = new BlockPos(2, 2, 2), a = new BlockPos(8, 2, 2), b = new BlockPos(8, 2, 8);
        h.setBlock(station, PcBlocks.INTERCOM_STATION.get().defaultBlockState().setValue(facing, Direction.NORTH));
        h.setBlock(a, PcBlocks.PLANT_LOUDSPEAKER.get().defaultBlockState().setValue(facing, Direction.NORTH));
        h.setBlock(b, PcBlocks.PLANT_LOUDSPEAKER.get().defaultBlockState().setValue(facing, Direction.NORTH));
        h.startSequence()
                .thenIdle(5)
                .thenExecute(() -> {
                    var level = h.getLevel();
                    h.assertValueEqual(PaSystem.announce(level, null, 1, PaMessage.FIRE), 2, "fire out of both zone-1 loudspeakers");
                    h.assertValueEqual(PaSystem.announce(level, null, 1, PaMessage.ALL_CLEAR), 0, "all clear waits for the fire message");
                    h.assertValueEqual(PaSystem.announce(level, null, 1, PaMessage.EVACUATE), 2, "evacuation overrides fire");
                    h.assertValueEqual(PaSystem.announce(level, null, 7, PaMessage.GAS), 0, "no loudspeakers in zone 7");
                    IntercomStationBlockEntity ic = h.getBlockEntity(station);
                    int[] out = new int[PaPanels.INTERCOM_CHANNELS];
                    ic.onPanelButton(FakePlayerFactory.getMinecraft(level), PaPanels.B_NEXT);
                    ic.readPanel(out);
                    h.assertValueEqual(out[PaPanels.I_ZONE], 2, "zone button moves the station to zone 2");
                })
                .thenWaitUntil(() -> h.assertTrue(h.getBlockState(a).getValue(PcProperties.RUNNING), "loudspeaker lit while on air"))
                .thenSucceed();
    }

    /**
     * Текстовый вызов (13 §13.3.4): строка из поля пульта уходит на громкоговорители зоны его канала, следующий вызов
     * ждёт паузы {@code ops.pa_page_cooldown_s}, а сообщение важнее вызов не перебивает.
     */
    @GameTest(template = LARGE, timeoutTicks = 200)
    public static void typedCallGoesOutAndWaitsItsTurn(GameTestHelper h) {
        var facing = BlockStateProperties.HORIZONTAL_FACING;
        BlockPos station = new BlockPos(2, 2, 2), a = new BlockPos(8, 2, 2);
        h.setBlock(station, PcBlocks.INTERCOM_STATION.get().defaultBlockState().setValue(facing, Direction.NORTH));
        h.setBlock(a, PcBlocks.PLANT_LOUDSPEAKER.get().defaultBlockState().setValue(facing, Direction.NORTH));
        h.startSequence()
                .thenIdle(5)
                .thenExecute(() -> {
                    var level = h.getLevel();
                    h.assertTrue(PaPanels.INTERCOM.textField(PaPanels.T_PAGE) != null, "the station panel has the call field");
                    IntercomStationBlockEntity ic = h.getBlockEntity(station);
                    var player = FakePlayerFactory.getMinecraft(level);
                    h.assertValueEqual(ic.page(player, "Pump 3 to maintenance"), 1, "the call goes out of the zone-1 loudspeaker");
                    h.assertValueEqual(ic.page(player, "Pump 3 to maintenance"), 0, "the next call waits for the cooldown");
                    h.assertValueEqual(PaSystem.announce(level, null, 1, PaMessage.FIRE), 1, "fire overrides the call");
                    h.assertValueEqual(PaSystem.page(level, null, PaChannel.CONTROL, 1, "x", PaSystem.Source.PANEL), 0,
                            "a control call waits for the fire message");
                })
                .thenWaitUntil(() -> h.assertTrue(h.getBlockState(a).getValue(PcProperties.RUNNING), "loudspeaker lit while on air"))
                .thenSucceed();
    }

    /**
     * Lua {@code pc_ops} на пульте (13 §13.3.4): вызов проходит те же проверки, что поле щита, и делит с ним паузу;
     * плохой канал, пустой и длинный текст отвергаются до сервера, пауза и занятая зона — кодами отказа.
     */
    @GameTest(template = LARGE, timeoutTicks = 200)
    public static void luaCallsGoThroughTheStation(GameTestHelper h) {
        var facing = BlockStateProperties.HORIZONTAL_FACING;
        BlockPos station = new BlockPos(2, 2, 2), a = new BlockPos(8, 2, 2);
        h.setBlock(station, PcBlocks.INTERCOM_STATION.get().defaultBlockState().setValue(facing, Direction.NORTH));
        h.setBlock(a, PcBlocks.PLANT_LOUDSPEAKER.get().defaultBlockState().setValue(facing, Direction.NORTH));
        h.startSequence()
                .thenIdle(5)
                .thenExecute(() -> {
                    IntercomStationBlockEntity ic = h.getBlockEntity(station);
                    DeviceProfile p = DeviceProfiles.of(ic);
                    h.assertTrue(p != null && "pc_ops".equals(p.type) && p.commands.containsKey("page") && p.commands.containsKey("announce"),
                            "the station is a pc_ops peripheral with page and announce");
                    refused(h, p, "page", new Object[] {"NOPE", 1.0, "x"}, DeviceException.ARG, "unknown channel");
                    refused(h, p, "page", new Object[] {"CONTROL", 17.0, "x"}, DeviceException.RANGE, "zone outside 1..16");
                    refused(h, p, "page", new Object[] {"CONTROL", 1.0, "  "}, DeviceException.ARG, "text that filters to nothing");
                    refused(h, p, "page", new Object[] {"CONTROL", 1.0, "x".repeat(PaPanels.PAGE_MAX_CHARS + 1)}, DeviceException.RANGE,
                            "text longer than the subtitle line");
                    try {
                        p.commands.get("page").prepare(new Object[] {"control", 1.0, "Pump 3 to maintenance"}).apply(ic);
                    } catch (DeviceException e) {
                        throw new net.minecraft.gametest.framework.GameTestAssertException("the first call goes out: " + e.getMessage());
                    }
                    applyRefused(h, p, "page", new Object[] {"CONTROL", 1.0, "again"}, ic, DeviceException.RATE,
                            "the next call waits for the cooldown it shares with the panel");
                    h.assertValueEqual(ic.page(FakePlayerFactory.getMinecraft(h.getLevel()), "from the panel"), 0,
                            "the panel waits for the same cooldown");
                    applyRefused(h, p, "announce", new Object[] {"GAS", 7.0}, ic, DeviceException.BUSY, "no loudspeakers in zone 7");
                    try {
                        p.commands.get("announce").prepare(new Object[] {"FIRE", 1.0}).apply(ic);
                    } catch (DeviceException e) {
                        throw new net.minecraft.gametest.framework.GameTestAssertException("fire goes out: " + e.getMessage());
                    }
                })
                .thenWaitUntil(() -> h.assertTrue(h.getBlockState(a).getValue(PcProperties.RUNNING), "loudspeaker lit while on air"))
                .thenSucceed();
    }

    /**
     * {@code getPaStatus} и событие {@code pc_pa_announce} (13 §13.3.4): громкоговоритель без питания — неисправность,
     * объявление щита приходит в Lua с каналом, зоной и источником, а эвакуация (но не пожар в зоне) пишется в журнал
     * станции (04d §4d.8). Зонд не пересылает объявления, переданные, пока он простаивал, но не теряет объявление,
     * поданное в тике его первого запуска. Своя команда отделяет громкоговорители теста от оставшихся в мире от прошлых
     * партий; своя партия не пускает эвакуацию соседних тестов в журнал станции этого теста.
     */
    @GameTest(template = LARGE, timeoutTicks = 200, batch = "pa_status_alone")
    public static void statusShowsFaultsAndAnnouncementsReachLua(GameTestHelper h) {
        var facing = BlockStateProperties.HORIZONTAL_FACING;
        BlockPos station = new BlockPos(2, 2, 2), a = new BlockPos(8, 2, 2), b = new BlockPos(8, 2, 8);
        h.setBlock(station, PcBlocks.INTERCOM_STATION.get().defaultBlockState().setValue(facing, Direction.NORTH));
        h.setBlock(a, PcBlocks.PLANT_LOUDSPEAKER.get().defaultBlockState().setValue(facing, Direction.NORTH));
        h.setBlock(b, PcBlocks.PLANT_LOUDSPEAKER.get().defaultBlockState().setValue(facing, Direction.NORTH));
        UUID team = UUID.randomUUID();
        ((IntercomStationBlockEntity) h.getBlockEntity(station)).setTeam(team);
        ((PlantLoudspeakerBlockEntity) h.getBlockEntity(a)).setTeam(team);
        ((PlantLoudspeakerBlockEntity) h.getBlockEntity(b)).setTeam(team);
        // у рупора b питание по-настоящему: щита рядом нет, он обесточен
        MachinePower.strictArea(h.getLevel(), h.absolutePos(b), h.absolutePos(b));
        StationRegistry reg = StationRegistry.of(h.getLevel().getServer());
        List<Map<String, Object>> events = new ArrayList<>();
        DeviceProfile.Emitter out = new DeviceProfile.Emitter() {
            @Override
            public void emit(String event, Map<String, Object> payload) {
                if ("pc_pa_announce".equals(event)) events.add(payload);
            }

            @Override
            public boolean luaRequested(String channel, long ticks) {
                return false;
            }
        };
        DeviceProfile.Probe probe = DeviceProfiles.of(h.getBlockEntity(station)).probe.get();
        h.startSequence()
                .thenWaitUntil(() -> h.assertFalse(((PlantLoudspeakerBlockEntity) h.getBlockEntity(b)).powered(), "loudspeaker b loses power"))
                .thenExecute(() -> {
                    IntercomStationBlockEntity ic = h.getBlockEntity(station);
                    DeviceProfile p = DeviceProfiles.of(ic);
                    Map<?, ?> st = status(h, p, ic);
                    h.assertValueEqual(st.get("speakers"), 2, "two loudspeakers of the station's team");
                    h.assertValueEqual(st.get("faults"), 1, "the unpowered one is a fault");
                    Map<?, ?> zone1 = (Map<?, ?>) ((Map<?, ?>) st.get("zones")).get(1);
                    h.assertTrue(zone1 != null && Integer.valueOf(2).equals(zone1.get("speakers")) && Integer.valueOf(1).equals(zone1.get("faults")),
                            "zone 1 has both loudspeakers and the fault: " + st.get("zones"));
                    h.assertTrue(st.get("active") == null, "nothing on air yet");

                    StationRecord rec = StationRecord.create(UUID.randomUUID(), reg.uniqueName("gametest"), UUID.randomUUID(),
                            reg.dimensionIndex(h.getLevel().dimension()), new ChunkPos(h.absolutePos(a)).toLong(), h.getLevel().getGameTime());
                    for (BlockPos q : new BlockPos[] {station, a, b}) rec = rec.withChunk(new ChunkPos(h.absolutePos(q)).toLong());
                    reg.put(rec);
                    UUID id = rec.stationId();
                    try {
                        // объявление в тике первого запуска зонда, до него, — как у стартового скрипта
                        h.assertValueEqual(ic.announce(1, PaMessage.FIRE, PaSystem.Source.PANEL), 1, "fire goes out of the powered loudspeaker");
                        probe.tick(ic, null, out);
                        h.assertValueEqual(events.size(), 1, "the first look keeps the fire message of its own tick");
                        Map<String, Object> fire = events.get(0);
                        h.assertValueEqual(fire.get("channel"), "FIRE_GAS", "fire channel");
                        h.assertValueEqual(fire.get("zone"), 1, "fire zone");
                        h.assertValueEqual(fire.get("message"), "FIRE", "fire message");
                        h.assertValueEqual(fire.get("priority"), 1, "fire priority");
                        h.assertValueEqual(fire.get("by"), "PANEL", "fire from the panel");
                        Map<?, ?> on = (Map<?, ?>) status(h, p, ic).get("active");
                        h.assertTrue(on != null && "FIRE_GAS".equals(on.get("channel")), "fire on air: " + on);

                        try {
                            p.commands.get("announce").prepare(new Object[] {"EVACUATE", 1.0}).apply(ic);
                        } catch (DeviceException e) {
                            throw new GameTestAssertException("evacuation goes out: " + e.getMessage());
                        }
                        probe.tick(ic, null, out);
                        h.assertValueEqual(events.size(), 2, "one more pc_pa_announce for the evacuation");
                        h.assertValueEqual(events.get(1).get("channel"), "EVAC", "evacuation channel");
                        h.assertValueEqual(events.get(1).get("zone"), 0, "evacuation goes to all zones");
                        h.assertValueEqual(events.get(1).get("by"), "LUA", "evacuation from Lua");

                        List<JournalEntry> pa = reg.journal().query(id, JournalFilter.ALL, 50).stream()
                                .filter(e -> e.actor() instanceof Actor.Automatic au && "PA".equals(au.system())).toList();
                        h.assertValueEqual(pa.size(), 1, "only the evacuation is in the station journal: " + pa);
                        h.assertTrue(pa.get(0).detail().startsWith("EVAC all zones: EVACUATE by LUA") && pa.get(0).severity() == Severity.WARNING,
                                "journal entry of the evacuation: " + pa.get(0));
                    } finally {
                        reg.remove(id);
                    }
                })
                .thenExecute(() -> {
                    probe.tick(h.getBlockEntity(station), null, out);
                    h.assertValueEqual(PaSystem.announce(h.getLevel(), team, 1, PaMessage.EVACUATE), 1, "evacuation repeated");
                })
                // компьютер отключён: зонд не тикает, объявление остаётся в истории
                .thenIdle(3)
                .thenExecute(() -> {
                    int before = events.size();
                    probe.tick(h.getBlockEntity(station), null, out);
                    h.assertValueEqual(events.size(), before, "no pc_pa_announce for what went out while the probe was idle");
                    h.assertValueEqual(PaSystem.announce(h.getLevel(), team, 1, PaMessage.EVACUATE), 1, "evacuation after reconnecting");
                    probe.tick(h.getBlockEntity(station), null, out);
                    h.assertValueEqual(events.size(), before + 1, "the reconnected probe reports new announcements");
                    h.assertValueEqual(events.get(before).get("by"), "AUTO", "the new one comes from automation");
                })
                .thenSucceed();
    }

    private static Map<?, ?> status(GameTestHelper h, DeviceProfile p, IntercomStationBlockEntity ic) {
        try {
            return (Map<?, ?>) p.reads.get("getPaStatus").read().read(ic, null, new Object[0]);
        } catch (DeviceException e) {
            throw new GameTestAssertException("getPaStatus: " + e.getMessage());
        }
    }

    /** Команда отвергнута ещё при проверке аргументов. */
    private static void refused(GameTestHelper h, DeviceProfile p, String method, Object[] args, String code, String what) {
        try {
            p.commands.get(method).prepare(args);
        } catch (DeviceException e) {
            h.assertValueEqual(e.code(), code, what);
            return;
        }
        h.fail(what + ": accepted");
    }

    /** Команда принята, но отказ пришёл от пульта на потоке сервера. */
    private static void applyRefused(GameTestHelper h, DeviceProfile p, String method, Object[] args, IntercomStationBlockEntity ic,
            String code, String what) {
        try {
            p.commands.get(method).prepare(args).apply(ic);
        } catch (DeviceException e) {
            h.assertValueEqual(e.code(), code, what);
            return;
        }
        h.fail(what + ": sent");
    }
}
