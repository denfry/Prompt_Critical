package dev.denfry.promptcritical.mod.mixin;

import dev.denfry.promptcritical.mod.environment.NestingRule;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;

/**
 * Источник выше уровня освобождения отвечает {@code canFitInsideContainerItems() = false} (16 §16.8.2). Этот вопрос
 * задают все предметы-контейнеры: ванильные шалкер и мешочек, Sophisticated Backpacks при своей настройке
 * {@code containerItemsDisallowed} и любой другой мод с рюкзаками.
 *
 * <p>{@link ItemStack} сам метод не объявляет: его даёт метод по умолчанию
 * {@code IItemStackExtension#canFitInsideContainerItems()}, который спрашивает только предмет. Миксин добавляет в
 * {@link ItemStack} одноимённый метод, он перекрывает метод по умолчанию и к ответу предмета добавляет
 * {@link NestingRule#mayNest}.
 */
@Mixin(ItemStack.class)
abstract class ItemStackNestingMixin {
    public boolean canFitInsideContainerItems() {
        ItemStack self = (ItemStack) (Object) this;
        return self.getItem().canFitInsideContainerItems(self) && NestingRule.mayNest(self);
    }
}
