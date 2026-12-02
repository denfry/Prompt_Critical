package dev.denfry.promptcritical.mod.gametest;

import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.multiblock.MultiblockPartBlock;
import dev.denfry.promptcritical.mod.registry.PcBlocks;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.phys.AABB;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;
import net.neoforged.neoforge.registries.DeferredBlock;

/** Декор I2–I3 (11 §11.6.2): фальшпол, сэндвич-панели, опора трубной эстакады, защитные ворота 2 × 2. */
@GameTestHolder(PromptCritical.MOD_ID)
@PrefixGameTestTemplate(false)
public final class DecorGameTests {
    private static final String SMALL = "gametest/empty_3x3x3";
    private static final double PX = 1.0 / 16;

    private DecorGameTests() {
    }

    /**
     * Каждый новый блок ставится и, разбитый, роняет сам себя; сэндвич-панели заслоняют свет и грани соседей; у
     * фальшпола есть плита и ступени. Ворота при фасаде на
     * север занимают якорь, клетку к востоку и две над ними — части {@code multiblock_part} со ссылкой на якорь;
     * клетки твёрдые только по створке (z 4…12 пикселей, у верхних — ещё рама z 2…14). Разбитый якорь убирает части и
     * роняет одни ворота; разбитая часть роняет ворота с якоря, тоже одни.
     */
    @GameTest(template = SMALL)
    public static void newDecorFamiliesPlaceAndDrop(GameTestHelper h) {
        BlockPos at = new BlockPos(1, 1, 1);
        List<DeferredBlock<? extends Block>> plain = List.of(PcBlocks.RAISED_FLOOR, PcBlocks.RAISED_FLOOR_SOLID, PcBlocks.SANDWICH_PANEL,
                PcBlocks.SANDWICH_PANEL_GREY, PcBlocks.SANDWICH_PANEL_BLUE, PcBlocks.PIPE_RACK);
        for (DeferredBlock<? extends Block> b : plain) {
            h.setBlock(at, b.get().defaultBlockState());
            h.assertBlockPresent(b.get(), at);
            h.destroyBlock(at);
            h.assertBlockPresent(Blocks.AIR, at);
            h.assertItemEntityCountIs(b.get().asItem(), at, 1.0, 1);
            h.killAllEntitiesOfClass(ItemEntity.class);
        }
        // сэндвич-панель — сплошная обшивка: стена из неё гасит свет и прячет прижатые грани, как камень, а не как листва
        for (DeferredBlock<? extends Block> b : List.of(PcBlocks.SANDWICH_PANEL, PcBlocks.SANDWICH_PANEL_GREY, PcBlocks.SANDWICH_PANEL_BLUE)) {
            h.setBlock(at, b.get().defaultBlockState());
            var s = h.getBlockState(at);
            h.assertTrue(s.isSolidRender(h.getLevel(), h.absolutePos(at)), b.getId() + " occludes neighbouring faces");
            h.assertTrue(s.getLightBlock(h.getLevel(), h.absolutePos(at)) == 15,
                    b.getId() + " blocks light: " + s.getLightBlock(h.getLevel(), h.absolutePos(at)));
        }
        h.setBlock(at, Blocks.AIR.defaultBlockState());
        for (String base : List.of("raised_floor", "raised_floor_solid")) {
            long forms = PcBlocks.decorForms().values().stream().filter(f -> f.base().equals(base)).count();
            h.assertTrue(forms == 2, base + " slab and stairs: " + forms);
        }

        // опора эстакады: стойка и траверса, а не сплошная стенка — сбоку от стойки под траверсой пусто
        h.setBlock(at, PcBlocks.PIPE_RACK.get().defaultBlockState().setValue(BlockStateProperties.HORIZONTAL_FACING, Direction.NORTH));
        var rack = h.getBlockState(at).getCollisionShape(h.getLevel(), h.absolutePos(at));
        h.assertTrue(rack.bounds().minX == 0 && rack.bounds().maxX == 1, "traverse spans the block: " + rack.bounds());
        h.assertTrue(rack.toAabbs().stream().noneMatch(b -> b.intersects(new AABB(1 * PX, 1 * PX, 7 * PX, 3 * PX, 12 * PX, 9 * PX))),
                "free beside the column under the traverse: " + rack.toAabbs());
        h.setBlock(at, Blocks.AIR.defaultBlockState());

        BlockPos door = new BlockPos(0, 1, 1);
        List<BlockPos> cells = List.of(door.east(), door.above(), door.east().above());
        placeDoor(h, door);
        for (BlockPos c : cells) {
            h.assertBlockPresent(PcBlocks.MULTIBLOCK_PART.get(), c);
            BlockPos anchor = MultiblockPartBlock.anchor(h.getBlockState(c), h.absolutePos(c));
            h.assertTrue(anchor.equals(h.absolutePos(door)), "cell " + c + " points to the anchor, not " + anchor);
        }
        assertLeaf(h, door, 4, 12);
        assertLeaf(h, door.east(), 4, 12);
        assertLeaf(h, door.above(), 2, 14);
        assertLeaf(h, door.east().above(), 2, 14);

        h.destroyBlock(door);
        h.assertBlockPresent(Blocks.AIR, door);
        for (BlockPos c : cells) h.assertBlockPresent(Blocks.AIR, c);
        h.assertItemEntityCountIs(PcBlocks.BLAST_DOOR_DECOR.get().asItem(), door, 2.0, 1);
        h.killAllEntitiesOfClass(ItemEntity.class);

        placeDoor(h, door);
        h.destroyBlock(door.east().above());
        h.assertBlockPresent(Blocks.AIR, door);
        for (BlockPos c : cells) h.assertBlockPresent(Blocks.AIR, c);
        h.assertItemEntityCountIs(PcBlocks.BLAST_DOOR_DECOR.get().asItem(), door, 2.0, 1);
        h.succeed();
    }

    private static void placeDoor(GameTestHelper h, BlockPos door) {
        h.setBlock(door, PcBlocks.BLAST_DOOR_DECOR.get().defaultBlockState().setValue(BlockStateProperties.HORIZONTAL_FACING, Direction.NORTH));
        h.assertBlockPresent(PcBlocks.BLAST_DOOR_DECOR.get(), door);
    }

    /** Клетка ворот твёрдая на всю ширину и высоту, по глубине — от {@code z0} до {@code z1} пикселей. */
    private static void assertLeaf(GameTestHelper h, BlockPos c, double z0, double z1) {
        AABB b = h.getBlockState(c).getCollisionShape(h.getLevel(), h.absolutePos(c)).bounds();
        h.assertTrue(b.minX == 0 && b.maxX == 1 && b.minY == 0 && b.maxY == 1, "leaf fills cell " + c + " across: " + b);
        h.assertTrue(Math.abs(b.minZ - z0 * PX) < 1e-9 && Math.abs(b.maxZ - z1 * PX) < 1e-9,
                "leaf of cell " + c + " is z " + z0 + "…" + z1 + " px: " + b);
    }
}
