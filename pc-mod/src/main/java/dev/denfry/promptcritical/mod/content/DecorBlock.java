package dev.denfry.promptcritical.mod.content;

import dev.denfry.promptcritical.mod.block.PcBlock;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;

/**
 * Декор (11 §11.6): статичный блок с формой по модели арт-пайплайна (габарит модели фасадом на север, пиксели,
 * поворачивается по {@code facing}). Светильники с {@code lit} включаются и выключаются рукой, лестница с ограждением
 * — лазаемая. Форма — одна или несколько коробок модели; декор больше блока (ворота 2 × 2) занимает объём
 * {@link dev.denfry.promptcritical.mod.multiblock.Footprint}, и каждая его клетка твёрдая только там, где её занимает
 * модель.
 */
public class DecorBlock extends PcBlock {
    private final VoxelShape[] shapes = new VoxelShape[4];
    /** Коробки модели без обрезки — для клеток объёма многоклеточного декора. */
    private final double[] box;
    /** Формы клеток многоклеточного декора: facing × смещение от якоря (−1…1 по осям); null у одноклеточного. */
    private final VoxelShape[] cellShapes;
    private final boolean climbable;

    protected DecorBlock(Properties props, Spec spec, double[] box, boolean climbable) {
        super(props, spec);
        this.climbable = climbable;
        this.box = box;
        boolean single = spec.footprint().isSingle();
        cellShapes = single ? null : new VoxelShape[4 * 27];
        for (Direction d : Direction.Plane.HORIZONTAL) shapes[d.get2DDataValue()] = single ? rotated(box, d) : cell(box, d, 0, 0, 0);
    }

    /**
     * @param box коробки {x0, y0, z0, x1, y1, z1} модели фасадом на север, пиксели, по шесть чисел подряд;
     *            {@code null} — целый блок
     */
    public static DecorBlock create(Properties props, Spec spec, double[] box, boolean climbable) {
        return construct(spec, () -> new DecorBlock(props, spec, box, climbable));
    }

    /** Поворот блокстейта: y = (угол facing + 180) mod 360 (см. генератор состояний), по часовой сверху. */
    static VoxelShape rotated(double[] b, Direction facing) {
        if (b == null) return Shapes.block();
        VoxelShape out = rotatedBox(b, 0, facing);
        for (int i = 6; i + 5 < b.length; i += 6) out = Shapes.or(out, rotatedBox(b, i, facing));
        return out;
    }

    private static VoxelShape rotatedBox(double[] b, int i, Direction facing) {
        double x0 = clamp(b[i]), y0 = clamp(b[i + 1]), z0 = clamp(b[i + 2]), x1 = clamp(b[i + 3]), y1 = Math.min(24, Math.max(0, b[i + 4])),
                z1 = clamp(b[i + 5]);
        for (int t = 0; t < turns(facing); t++) {
            // (x, z) → (16 − z, x)
            double nx0 = 16 - z1, nx1 = 16 - z0, nz0 = x0, nz1 = x1;
            x0 = nx0;
            x1 = nx1;
            z0 = nz0;
            z1 = nz1;
        }
        return Block.box(x0, y0, z0, x1, Math.max(y1, y0 + 0.5), z1);
    }

    private static int turns(Direction facing) {
        return (((int) facing.toYRot() + 180) % 360) / 90;
    }

    /**
     * Форма клетки многоклеточного декора в {@code (dx, dy, dz)} блоков от якоря (смещение мировое, уже повёрнутое,
     * как у {@link dev.denfry.promptcritical.mod.multiblock.Footprint#cells}): коробки модели поворачиваются вокруг
     * центра якоря, как модель блокстейтом, сдвигаются в клетку и обрезаются ею. Клетка, где модели нет, — пустая.
     */
    static VoxelShape cell(double[] b, Direction facing, int dx, int dy, int dz) {
        if (b == null) return Shapes.block();
        VoxelShape out = Shapes.empty();
        for (int i = 0; i + 5 < b.length; i += 6) {
            double x0 = b[i], y0 = b[i + 1], z0 = b[i + 2], x1 = b[i + 3], y1 = b[i + 4], z1 = b[i + 5];
            for (int t = 0; t < turns(facing); t++) {
                double nx0 = 16 - z1, nx1 = 16 - z0, nz0 = x0, nz1 = x1;
                x0 = nx0;
                x1 = nx1;
                z0 = nz0;
                z1 = nz1;
            }
            x0 = clamp(x0 - 16 * dx);
            x1 = clamp(x1 - 16 * dx);
            y0 = clamp(y0 - 16 * dy);
            y1 = clamp(y1 - 16 * dy);
            z0 = clamp(z0 - 16 * dz);
            z1 = clamp(z1 - 16 * dz);
            if (x1 > x0 && y1 > y0 && z1 > z0) out = Shapes.or(out, Block.box(x0, y0, z0, x1, y1, z1));
        }
        return out;
    }

    private static double clamp(double v) {
        return Math.max(0, Math.min(16, v));
    }

    @Override
    protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext ctx) {
        return shapes[facing(state).get2DDataValue()];
    }

    @Override
    public VoxelShape partShape(BlockState anchor, BlockGetter level, BlockPos anchorPos, BlockPos offsetFromAnchor) {
        int x = offsetFromAnchor.getX(), y = offsetFromAnchor.getY(), z = offsetFromAnchor.getZ();
        if (cellShapes == null || Math.abs(x) > 1 || Math.abs(y) > 1 || Math.abs(z) > 1)
            return super.partShape(anchor, level, anchorPos, offsetFromAnchor);
        Direction f = facing(anchor);
        int i = f.get2DDataValue() * 27 + (x + 1) * 9 + (y + 1) * 3 + (z + 1);
        VoxelShape s = cellShapes[i];
        // гонка потоков безвредна: форма неизменяемая и считается одинаково
        if (s == null) cellShapes[i] = s = cell(box, f, x, y, z);
        return s;
    }

    @Override
    protected BlockState defaults(BlockState state) {
        BlockState s = super.defaults(state);
        // светильник ставится включённым
        return s.hasProperty(BlockStateProperties.LIT) ? s.setValue(BlockStateProperties.LIT, true) : s;
    }

    @Override
    protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {
        if (!state.hasProperty(BlockStateProperties.LIT)) return InteractionResult.PASS;
        if (!level.isClientSide) {
            boolean on = !state.getValue(BlockStateProperties.LIT);
            level.setBlock(pos, state.setValue(BlockStateProperties.LIT, on), Block.UPDATE_ALL);
            level.playSound(null, pos, on ? SoundEvents.STONE_BUTTON_CLICK_ON : SoundEvents.STONE_BUTTON_CLICK_OFF,
                    SoundSource.BLOCKS, 0.5f, 1.2f);
        }
        return InteractionResult.sidedSuccess(level.isClientSide);
    }

    @Override
    public boolean isLadder(BlockState state, LevelReader level, BlockPos pos, LivingEntity entity) {
        return climbable;
    }
}
