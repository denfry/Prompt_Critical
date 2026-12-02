package dev.denfry.promptcritical.mod.mixin.compat;

import dev.denfry.promptcritical.mod.environment.NestingRule;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Рюкзак Sophisticated Backpacks не принимает источник выше уровня освобождения (16 §16.8.2, 17 §17.3.3).
 *
 * <p>Sophisticated Backpacks не спрашивает {@code ItemStack.canFitInsideContainerItems()}: все вставки в рюкзак
 * (слот GUI, автоподбор, воронки, другие моды) проходят через {@code BackpackInventoryHandler.isAllowed(ItemStack)},
 * а тот смотрит только список запрещённых предметов, то есть {@code Item}, без стека и его активности. Поэтому
 * запрет ставится здесь. Цель — обработчик именно рюкзака, а не общий {@code InventoryHandler} SophisticatedCore:
 * сундуки и бочки Sophisticated Storage — блоки, их видит сканер контейнеров, и класть туда источник можно.
 *
 * <p>Конфиг {@code promptcritical.compat.mixins.json} FML подключает только при установленном
 * {@code sophisticatedbackpacks} ({@code requiredMods} в {@code neoforge.mods.toml}); {@link Pseudo} и
 * {@code require = 0} не дают упасть игре, если мод переименует класс или метод.
 */
@Pseudo
@Mixin(targets = "net.p3pp3rf1y.sophisticatedbackpacks.backpack.wrapper.BackpackInventoryHandler")
abstract class SophisticatedBackpacksNestingMixin {
    @Inject(method = "isAllowed(Lnet/minecraft/world/item/ItemStack;)Z", at = @At("HEAD"), cancellable = true, require = 0)
    private void promptcritical$noSourcesInBackpacks(ItemStack stack, CallbackInfoReturnable<Boolean> cir) {
        if (!NestingRule.mayNest(stack)) cir.setReturnValue(false);
    }
}
