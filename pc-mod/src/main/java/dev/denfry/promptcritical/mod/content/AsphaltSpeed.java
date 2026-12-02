package dev.denfry.promptcritical.mod.content;

import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.config.ServerConfig;
import dev.denfry.promptcritical.mod.registry.PcTags;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.ai.attributes.AttributeInstance;
import net.minecraft.world.entity.ai.attributes.AttributeModifier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.player.Player;

/**
 * Асфальт ускоряет шаг (11 §11.6.3): игрок на блоке из {@code #promptcritical:asphalt} получает к базовой скорости
 * {@code content.asphalt_speed_bonus} (по умолчанию +15 %), сошёл с асфальта — прибавка снята. Модификатор временный,
 * как у тела игрока: в сохранение не пишется, после входа и возрождения ставится заново первым же опросом. В прыжке
 * он остаётся как был: бег вприпрыжку по дороге не мигает, а в воздухе шаг задаёт не этот атрибут.
 */
public final class AsphaltSpeed {
    public static final ResourceLocation ID = PromptCritical.id("asphalt_speed");
    /** Опрос раз в 4 тика (0,2 с): бегом с прибавкой (≈ 6,4 м/с) это меньше полутора блоков пути. */
    public static final int POLL_TICKS = 4;

    private AsphaltSpeed() {
    }

    /** Поставить или снять прибавку по блоку под ногами. */
    public static void update(Player p) {
        AttributeInstance speed = p.getAttribute(Attributes.MOVEMENT_SPEED);
        if (speed == null) return;
        // идёт своими ногами: не летит, не едет верхом или в вагонетке, не плывёт
        boolean afoot = !p.isSpectator() && !p.getAbilities().flying && !p.isPassenger() && !p.isInLiquid();
        if (afoot && !p.onGround()) return;
        double bonus = ServerConfig.CONTENT_ASPHALT_SPEED_BONUS.get();
        boolean onAsphalt = afoot && bonus > 0 && p.getBlockStateOn().is(PcTags.Blocks.ASPHALT);
        AttributeModifier current = speed.getModifier(ID);
        if (onAsphalt) {
            // без лишней записи: каждая смена модификатора — пакет атрибутов клиенту
            if (current == null || current.amount() != bonus)
                speed.addOrUpdateTransientModifier(new AttributeModifier(ID, bonus, AttributeModifier.Operation.ADD_MULTIPLIED_BASE));
        } else if (current != null) {
            speed.removeModifier(ID);
        }
    }
}
