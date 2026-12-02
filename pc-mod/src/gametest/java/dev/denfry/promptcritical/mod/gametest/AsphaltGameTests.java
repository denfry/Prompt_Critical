package dev.denfry.promptcritical.mod.gametest;

import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.config.ServerConfig;
import dev.denfry.promptcritical.mod.content.AsphaltSpeed;
import dev.denfry.promptcritical.mod.registry.PcBlocks;
import dev.denfry.promptcritical.mod.registry.PcTags;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.ai.attributes.AttributeInstance;
import net.minecraft.world.entity.ai.attributes.AttributeModifier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/** Асфальт 11 §11.6.3: прибавка шага на дороге и рецепт горячей смеси в мешалке Create. */
@GameTestHolder(PromptCritical.MOD_ID)
@PrefixGameTestTemplate(false)
public final class AsphaltGameTests {
    private static final String SMALL = "gametest/empty_3x3x3";

    private AsphaltGameTests() {
    }

    /**
     * На асфальте скорость = база × (1 + {@code content.asphalt_speed_bonus}); в прыжке прибавка держится, на камне —
     * снята. Разметка тоже дорога. Рецепты {@code content/asphalt} (битум) и {@code content/asphalt_from_vacuum_residue}
     * (гудрон): 8 гравия → 6 блоков.
     */
    @GameTest(template = SMALL)
    public static void asphaltSpeedsUpWalking(GameTestHelper h) {
        BlockPos road = new BlockPos(0, 1, 0), stone = new BlockPos(2, 1, 0);
        h.setBlock(road, PcBlocks.ASPHALT.get().defaultBlockState());
        h.setBlock(stone, Blocks.STONE.defaultBlockState());
        ServerPlayer p = ContentGameTests.player(h, road.above());
        p.setOnGround(true);
        AttributeInstance speed = p.getAttribute(Attributes.MOVEMENT_SPEED);
        h.assertTrue(speed != null, "player has movement speed");
        double before = speed.getValue(), base = speed.getBaseValue();
        double bonus = ServerConfig.CONTENT_ASPHALT_SPEED_BONUS.get();
        h.assertTrue(bonus > 0, "asphalt bonus is on by default: " + bonus);

        AsphaltSpeed.update(p);
        AttributeModifier m = speed.getModifier(AsphaltSpeed.ID);
        h.assertTrue(m != null && m.amount() == bonus && m.operation() == AttributeModifier.Operation.ADD_MULTIPLIED_BASE,
                "asphalt modifier " + m);
        h.assertTrue(Math.abs(speed.getValue() - (before + base * bonus)) < 1e-6,
                "speed on asphalt " + speed.getValue() + " vs " + (before + base * bonus));

        // прыжок над дорогой: в воздухе прибавка не мигает
        p.setOnGround(false);
        AsphaltSpeed.update(p);
        h.assertTrue(speed.getModifier(AsphaltSpeed.ID) != null, "kept while airborne");

        Vec3 at = Vec3.atBottomCenterOf(h.absolutePos(stone.above()));
        p.moveTo(at.x, at.y, at.z);
        p.setOnGround(true);
        AsphaltSpeed.update(p);
        h.assertTrue(speed.getModifier(AsphaltSpeed.ID) == null, "modifier removed on stone");
        h.assertTrue(Math.abs(speed.getValue() - before) < 1e-6, "speed back to " + before + ": " + speed.getValue());

        for (var b : List.of(PcBlocks.ASPHALT, PcBlocks.ASPHALT_MARKING, PcBlocks.ASPHALT_MARKING_YELLOW, PcBlocks.ASPHALT_MARKING_ARROW))
            h.assertTrue(b.get().defaultBlockState().is(PcTags.Blocks.ASPHALT), b.getId() + " is road");

        var recipes = h.getLevel().getServer().getRecipeManager();
        // битум из озера и гудрон НПЗ: 8 гравия на каждый, 6 блоков
        for (String mixId : List.of("content/asphalt", "content/asphalt_from_vacuum_residue")) {
            var mix = recipes.byKey(PromptCritical.id(mixId));
            h.assertTrue(mix.isPresent(), "asphalt mixing recipe " + mixId);
            ItemStack out = mix.get().value().getResultItem(h.getLevel().registryAccess());
            h.assertTrue(out.is(PcBlocks.ASPHALT.get().asItem()) && out.getCount() == 6, "6 asphalt from " + mixId + ": " + out);
            long gravel = mix.get().value().getIngredients().stream().filter(i -> i.test(new ItemStack(Items.GRAVEL))).count();
            h.assertTrue(gravel == 8, "8 gravel in " + mixId + ": " + gravel);
        }
        for (String marking : List.of("asphalt_marking", "asphalt_marking_yellow", "asphalt_marking_arrow"))
            h.assertTrue(recipes.byKey(PromptCritical.id("content/" + marking)).isPresent(), "recipe " + marking);
        h.succeed();
    }
}
