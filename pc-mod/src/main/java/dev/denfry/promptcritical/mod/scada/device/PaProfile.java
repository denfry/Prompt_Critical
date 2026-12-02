package dev.denfry.promptcritical.mod.scada.device;

import dev.denfry.promptcritical.mod.pa.IntercomStationBlockEntity;
import dev.denfry.promptcritical.mod.pa.PaChannel;
import dev.denfry.promptcritical.mod.pa.PaMessage;
import dev.denfry.promptcritical.mod.pa.PaPanels;
import dev.denfry.promptcritical.mod.pa.PaSystem;
import dev.denfry.promptcritical.mod.pa.PlantLoudspeakerBlockEntity;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.StringUtil;
import net.minecraft.world.level.block.entity.BlockEntity;

/**
 * Периферия пульта ГГС {@code pc_ops} (13 §13.3.4, §13.11.1): предзаписанное сообщение и текстовый вызов из Lua. Вызов
 * идёт от пульта, к которому подключён компьютер: громкоговорители его команды, его питание и его пауза между
 * вызовами ({@code ops.pa_page_cooldown_s}, общая со щитом). Текст проверяется как в поле щита: без управляющих
 * символов, не пустой и не длиннее строки субтитра.
 *
 * <p>{@code getPaStatus()} — громкоговорители команды пульта: {@code zones} (номер зоны → {@code {speakers, faults}}),
 * {@code speakers}, {@code faults} (без питания — неисправность P3), {@code powered} (питание самого пульта) и
 * {@code active} — самое важное сообщение в эфире {@code {channel, priority, remaining}} (секунды) или {@code nil}.
 * Событие {@code pc_pa_announce {zone, channel, message, priority, by, speakers, text}} приходит на каждое переданное
 * объявление станции этого пульта, откуда бы оно ни пришло: {@code zone} 0 — все зоны, {@code message} — имя
 * сообщения или {@code PAGE} у текстового вызова (тогда {@code text} — его строка), {@code by} — {@code PANEL},
 * {@code LUA} или {@code AUTO} (автоматика).
 *
 * <p>Отклонение от §13.3.4: приоритет сообщения задан его каналом, а не аргументом; ролей 04d в коде пока нет, поэтому
 * {@code SHIFT_SUPERVISOR} и {@code OPERATOR} не проверяются.
 *
 * <pre>
 * local pa = peripheral.find("pc_ops")
 * pa.page("CONTROL", 3, "Pump 3 to maintenance")   -- канал, зона, текст
 * pa.announce("FIRE", 3)                           -- EVACUATE, FIRE, GAS, ALL_CLEAR; зона
 * print(pa.getPaStatus().faults)                   -- громкоговорители без питания
 * local _, dev, e = os.pullEvent("pc_pa_announce") -- e.channel, e.zone, e.message, e.by
 * </pre>
 */
public final class PaProfile {
    private PaProfile() {
    }

    static DeviceProfile build() {
        return DeviceProfile.builder("pc_ops", "PA")
                .command("page", a -> {
                    PaChannel channel = named(PaChannel.class, a, 0);
                    int zone = LuaArgs.integer(a, 1, 1, PlantLoudspeakerBlockEntity.MAX_ZONE);
                    String text = text(a, 2);
                    return be -> {
                        IntercomStationBlockEntity.CallResult r = station(be).call(channel, zone, text, PaSystem.Source.LUA);
                        if (r.refusal() != null) throw switch (r.refusal()) {
                            case NO_POWER -> new DeviceException(DeviceException.FAULT, "PA station has no power");
                            case WAIT -> new DeviceException(DeviceException.RATE, "next call in " + (r.waitTicks() + 19) / 20 + " s");
                            case NOT_SENT -> notSent();
                        };
                    };
                })
                .command("announce", a -> {
                    PaMessage msg = named(PaMessage.class, a, 0);
                    int zone = LuaArgs.integer(a, 1, 1, PlantLoudspeakerBlockEntity.MAX_ZONE);
                    return be -> {
                        int sent = station(be).announce(zone, msg, PaSystem.Source.LUA);
                        if (sent < 0) throw new DeviceException(DeviceException.FAULT, "PA station has no power");
                        if (sent == 0) throw notSent();
                    };
                })
                .read("getPaStatus", 2, (be, s, a) -> status(station(be)))
                .probe(AnnounceEvents::new)
                .build();
    }

    /** {@code getPaStatus} (13 §13.3.4): громкоговорители команды пульта по зонам, неисправности и эфир. */
    static Map<String, Object> status(IntercomStationBlockEntity ic) throws DeviceException {
        if (!(ic.getLevel() instanceof ServerLevel level)) throw new DeviceException(DeviceException.UNLOADED, "PA station is gone");
        PaSystem.Status st = PaSystem.status(level, ic.team());
        Map<Integer, Object> zones = new LinkedHashMap<>();
        st.zones().forEach((zone, z) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("speakers", z.speakers());
            m.put("faults", z.faults());
            zones.put(zone, m);
        });
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("zones", zones);
        m.put("speakers", st.speakers());
        m.put("faults", st.faults());
        m.put("powered", ic.powered());
        if (st.active() != null) {
            Map<String, Object> on = new LinkedHashMap<>();
            on.put("channel", st.active().name());
            on.put("priority", st.active().priority);
            on.put("remaining", st.activeTicks() / 20.0);
            m.put("active", on);
        } else {
            m.put("active", null);
        }
        return m;
    }

    /**
     * Событие {@code pc_pa_announce} (13 §13.3.4) на каждое объявление команды пульта в его измерении, переданное после
     * подключения. Зонд тикает, только пока к пульту подключён компьютер (или его слушает API аддонов), поэтому на
     * первом тике и после перерыва он пропускает накопленное в истории и сообщает лишь объявления этого и прошлого
     * тика: пропущенный тик может быть тиком подключения, а щит подаёт объявления между тиками сервера, с игровым
     * временем прошлого тика. Объявление стартового скрипта, исполненное в том же тике до зонда, не теряется.
     */
    static final class AnnounceEvents implements DeviceProfile.Probe {
        /** Номер последнего просмотренного объявления. */
        private long seen;
        /** Игровое время прошлого тика зонда; −1 — зонд ещё не тикал. */
        private long lastTick = -1;

        @Override
        public void tick(BlockEntity be, DeviceRuntime.Snapshot s, DeviceProfile.Emitter out) {
            if (!(be instanceof IntercomStationBlockEntity ic) || ic.getLevel() == null) return;
            long now = ic.getLevel().getGameTime();
            boolean resumed = lastTick < 0 || now < lastTick || now - lastTick > 1;
            lastTick = now;
            for (PaSystem.Announcement a : PaSystem.since(seen)) {
                seen = a.seq();
                if (resumed && a.gameTime() < now - 1) continue;
                if (!a.dimension().equals(ic.getLevel().dimension()) || !Objects.equals(a.team(), ic.team())) continue;
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("zone", a.zone());
                m.put("channel", a.channel().name());
                m.put("message", a.message());
                m.put("priority", a.channel().priority);
                m.put("by", a.by().name());
                m.put("speakers", a.speakers());
                if (!a.text().isEmpty()) m.put("text", a.text());
                out.emit("pc_pa_announce", m);
            }
        }
    }

    private static DeviceException notSent() {
        return new DeviceException(DeviceException.BUSY, "no loudspeakers in the zone, or a higher-priority message is on air");
    }

    private static IntercomStationBlockEntity station(BlockEntity be) throws DeviceException {
        if (be instanceof IntercomStationBlockEntity ic) return ic;
        throw new DeviceException(DeviceException.UNLOADED, "PA station is gone");
    }

    /** Имя канала или сообщения без учёта регистра. */
    private static <E extends Enum<E>> E named(Class<E> type, Object[] a, int i) throws DeviceException {
        String s = LuaArgs.string(a, i).toUpperCase(Locale.ROOT);
        for (E e : type.getEnumConstants()) if (e.name().equals(s)) return e;
        throw LuaArgs.arg(i, "one of " + Arrays.toString(type.getEnumConstants()));
    }

    /** Текст вызова, как его чистит поле щита ({@code PanelMenu.panelText}); длиннее строки субтитра — отказ, а не обрезка. */
    static String text(Object[] a, int i) throws DeviceException {
        String text = StringUtil.filterText(LuaArgs.string(a, i)).strip();
        if (text.isEmpty()) throw LuaArgs.arg(i, "non-empty text");
        if (text.length() > PaPanels.PAGE_MAX_CHARS)
            throw new DeviceException(DeviceException.RANGE, "argument #" + (i + 1) + " longer than " + PaPanels.PAGE_MAX_CHARS);
        return text;
    }
}
