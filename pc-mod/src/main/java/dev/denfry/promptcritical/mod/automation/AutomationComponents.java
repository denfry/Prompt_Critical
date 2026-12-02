package dev.denfry.promptcritical.mod.automation;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import dev.denfry.promptcritical.mod.PromptCritical;
import io.netty.buffer.ByteBuf;
import net.minecraft.core.BlockPos;
import net.minecraft.core.component.DataComponentType;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredRegister;

/**
 * Компоненты автоматики: {@code terminal_link} — клемма, с которой начат провод {@code wiring_tool};
 * {@code bypass_key} — номер ключа-байпаса и станция, под замки которой он нарезан (03c §3c.2.6).
 */
public final class AutomationComponents {
    public static final DeferredRegister.DataComponents COMPONENTS =
            DeferredRegister.createDataComponents(Registries.DATA_COMPONENT_TYPE, PromptCritical.MOD_ID);

    public record TerminalLink(BlockPos pos, int terminal) {
        public static final Codec<TerminalLink> CODEC = RecordCodecBuilder.create(i -> i.group(
                BlockPos.CODEC.fieldOf("pos").forGetter(TerminalLink::pos),
                Codec.INT.fieldOf("terminal").forGetter(TerminalLink::terminal)).apply(i, TerminalLink::new));
        public static final StreamCodec<ByteBuf, TerminalLink> STREAM = StreamCodec.composite(
                BlockPos.STREAM_CODEC, TerminalLink::pos, ByteBufCodecs.VAR_INT, TerminalLink::terminal, TerminalLink::new);
    }

    /**
     * Ключ-байпас: номер ({@code BK-0000}) и станция, под замки которой он нарезан; пустой {@code station} — ключ ещё
     * ни к одной станции не подогнан (03c §3c.2.6: ключ создаётся на станцию).
     */
    public record BypassKey(String serial, String station, String stationName) {
        public static final Codec<BypassKey> CODEC = RecordCodecBuilder.create(i -> i.group(
                Codec.STRING.fieldOf("serial").forGetter(BypassKey::serial),
                Codec.STRING.optionalFieldOf("station", "").forGetter(BypassKey::station),
                Codec.STRING.optionalFieldOf("station_name", "").forGetter(BypassKey::stationName)).apply(i, BypassKey::new));
        public static final StreamCodec<ByteBuf, BypassKey> STREAM = StreamCodec.composite(
                ByteBufCodecs.STRING_UTF8, BypassKey::serial, ByteBufCodecs.STRING_UTF8, BypassKey::station,
                ByteBufCodecs.STRING_UTF8, BypassKey::stationName, BypassKey::new);
    }

    public static final DeferredHolder<DataComponentType<?>, DataComponentType<BypassKey>> BYPASS_KEY =
            COMPONENTS.registerComponentType("bypass_key", b -> b.persistent(BypassKey.CODEC).networkSynchronized(BypassKey.STREAM));

    public static final DeferredHolder<DataComponentType<?>, DataComponentType<TerminalLink>> TERMINAL_LINK =
            COMPONENTS.registerComponentType("terminal_link", b -> b.persistent(TerminalLink.CODEC).networkSynchronized(TerminalLink.STREAM));

    private AutomationComponents() {
    }
}
