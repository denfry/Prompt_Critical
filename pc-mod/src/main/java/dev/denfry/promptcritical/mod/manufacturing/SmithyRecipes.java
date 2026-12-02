package dev.denfry.promptcritical.mod.manufacturing;

import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.registry.PcBlocks;
import java.util.concurrent.CompletableFuture;
import net.minecraft.core.HolderLookup;
import net.minecraft.data.PackOutput;
import net.minecraft.data.recipes.RecipeCategory;
import net.minecraft.data.recipes.RecipeOutput;
import net.minecraft.data.recipes.RecipeProvider;
import net.minecraft.data.recipes.ShapedRecipeBuilder;
import net.minecraft.data.recipes.ShapelessRecipeBuilder;
import net.minecraft.world.item.Items;

/**
 * Рецепты кузницы ручной ступени (18 §18.7). Пока из ванильного: глиняная шахта горна, горн с кожаными мехами,
 * наковальня и молот. Перевод самих этих рецептов на поковки — вехи MF5–MF7 (сборочный стенд и подмена рецептов).
 */
public final class SmithyRecipes extends RecipeProvider {
    public SmithyRecipes(PackOutput output, CompletableFuture<HolderLookup.Provider> registries) {
        super(output, registries);
    }

    public static net.minecraft.data.DataProvider provider(PackOutput output, CompletableFuture<HolderLookup.Provider> registries) {
        net.minecraft.data.DataProvider inner = new SmithyRecipes(output, registries);
        return new net.minecraft.data.DataProvider() {
            @Override
            public CompletableFuture<?> run(net.minecraft.data.CachedOutput cache) {
                return inner.run(cache);
            }

            @Override
            public String getName() {
                return "Recipes: smithy";
            }
        };
    }

    private static String id(String name) {
        return PromptCritical.id("smithy/" + name).toString();
    }

    @Override
    protected void buildRecipes(RecipeOutput out) {
        // сыродутный горн: глиняная обмазка на кирпичной шахте
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.BLOOMERY.get())
                .pattern("CBC").pattern("B B").pattern("BBB").define('C', Items.CLAY_BALL).define('B', Items.BRICKS)
                .unlockedBy("has_raw_iron", has(Items.RAW_IRON)).save(out, id("bloomery"));
        // кузнечный горн: каменный стол с огнём и кожаными мехами
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.FORGE_HEARTH.get())
                .pattern(" L ").pattern("SCS").pattern("SSS").define('L', Items.LEATHER).define('C', Items.CAMPFIRE)
                .define('S', Items.STONE_BRICKS)
                .unlockedBy("has_campfire", has(Items.CAMPFIRE)).save(out, id("forge_hearth"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.SMITHING_ANVIL.get())
                .pattern("BB ").pattern(" S ").pattern("SSS").define('B', Items.IRON_BLOCK).define('S', Items.STONE)
                .unlockedBy("has_iron_block", has(Items.IRON_BLOCK)).save(out, id("smithing_anvil"));
        ShapedRecipeBuilder.shaped(RecipeCategory.TOOLS, ManufacturingItems.SMITH_HAMMER.get())
                .pattern("II ").pattern("IS ").pattern(" S ").define('I', Items.IRON_INGOT).define('S', Items.STICK)
                .unlockedBy("has_iron", has(Items.IRON_INGOT)).save(out, id("smith_hammer"));
        ShapedRecipeBuilder.shaped(RecipeCategory.TOOLS, ManufacturingItems.TONGS.get())
                .pattern("I I").pattern(" I ").pattern("S S").define('I', Items.IRON_INGOT).define('S', Items.STICK)
                .unlockedBy("has_iron", has(Items.IRON_INGOT)).save(out, id("tongs"));
        // сварка (18 §18.6.10): электрод — стальной пруток в меловой обмазке на глине, генератор — стальной бак с
        // корзиной и водяным затвором, пост — стол со сварочным трансформатором (сердечник и медные обмотки)
        ShapelessRecipeBuilder.shapeless(RecipeCategory.MISC, ManufacturingItems.WELDING_ELECTRODE.get(), 8)
                .requires(dev.denfry.promptcritical.mod.registry.PcItems.STEEL_INGOT.get()).requires(Items.CALCITE).requires(Items.CLAY_BALL)
                .unlockedBy("has_steel", has(dev.denfry.promptcritical.mod.registry.PcItems.STEEL_INGOT.get())).save(out, id("welding_electrode"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.ACETYLENE_GENERATOR.get())
                .pattern("PPP").pattern("PCP").pattern("PBP").define('P', dev.denfry.promptcritical.mod.registry.PcItems.STEEL_PLATE.get())
                .define('C', Items.CHAIN).define('B', Items.BUCKET)
                .unlockedBy("has_plate", has(dev.denfry.promptcritical.mod.registry.PcItems.STEEL_PLATE.get())).save(out, id("acetylene_generator"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.WELDING_POST.get())
                .pattern("PPP").pattern("CIC").pattern("S S").define('P', dev.denfry.promptcritical.mod.registry.PcItems.STEEL_PLATE.get())
                .define('C', Items.COPPER_INGOT).define('I', Items.IRON_BLOCK).define('S', dev.denfry.promptcritical.mod.registry.PcItems.STEEL_INGOT.get())
                .unlockedBy("has_plate", has(dev.denfry.promptcritical.mod.registry.PcItems.STEEL_PLATE.get())).save(out, id("welding_post"));
        // сварочный манипулятор (18 §18.7): колонна и стрела из листа (≈ 0,7 т), реечный подъём на зубчатом колесе,
        // привод от электродвигателя [BALANCE]
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.WELDING_MANIPULATOR.get())
                .pattern("PPP").pattern("PGP").pattern("PMP").define('P', dev.denfry.promptcritical.mod.registry.PcItems.STEEL_PLATE.get())
                .define('G', dev.denfry.promptcritical.mod.registry.PcItems.SPUR_GEAR.get()).define('M', PcBlocks.ELECTRIC_MOTOR.get())
                .unlockedBy("has_post", has(PcBlocks.WELDING_POST.get())).save(out, id("welding_manipulator"));
        // напильник: насечённая закалённая полоса инструментальной стали на деревянной ручке (18 §18.7)
        ShapedRecipeBuilder.shaped(RecipeCategory.TOOLS, ManufacturingItems.FILE.get())
                .pattern("  S").pattern(" S ").pattern("W  ").define('S', dev.denfry.promptcritical.mod.registry.PcItems.STEEL_INGOT.get())
                .define('W', Items.STICK)
                .unlockedBy("has_steel", has(dev.denfry.promptcritical.mod.registry.PcItems.STEEL_INGOT.get())).save(out, id("file"));
        // измерительный инструмент (18 §18.6.10): штангенциркуль — стальные губки и шкала, микрометр — скоба и точный
        // винт из закалённой стали в латунном барабане, твердомер — алмазный индентор в стальном корпусе с пружиной
        ShapedRecipeBuilder.shaped(RecipeCategory.TOOLS, ManufacturingItems.CALIPER.get())
                .pattern("PP ").pattern(" P ").pattern(" N ").define('P', dev.denfry.promptcritical.mod.registry.PcItems.STEEL_PLATE.get())
                .define('N', Items.IRON_NUGGET)
                .unlockedBy("has_plate", has(dev.denfry.promptcritical.mod.registry.PcItems.STEEL_PLATE.get())).save(out, id("caliper"));
        ShapedRecipeBuilder.shaped(RecipeCategory.TOOLS, ManufacturingItems.MICROMETER.get())
                .pattern("SP ").pattern("P C").pattern(" C ").define('S', dev.denfry.promptcritical.mod.registry.PcItems.STEEL_INGOT.get())
                .define('P', dev.denfry.promptcritical.mod.registry.PcItems.STEEL_PLATE.get()).define('C', Items.COPPER_INGOT)
                .unlockedBy("has_plate", has(dev.denfry.promptcritical.mod.registry.PcItems.STEEL_PLATE.get())).save(out, id("micrometer"));
        ShapedRecipeBuilder.shaped(RecipeCategory.TOOLS, ManufacturingItems.HARDNESS_TESTER.get())
                .pattern(" S ").pattern("PGP").pattern(" D ").define('S', ManufacturingItems.SPRING.get())
                .define('P', dev.denfry.promptcritical.mod.registry.PcItems.STEEL_PLATE.get()).define('G', Items.CLOCK)
                .define('D', Items.DIAMOND)
                .unlockedBy("has_spring", has(ManufacturingItems.SPRING.get())).save(out, id("hardness_tester"));
        // волочильная доска: стальная доска с рядом отверстий на верстаке и ворот
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.DRAW_PLATE.get())
                .pattern("III").pattern("LCL").pattern("P P").define('I', Items.IRON_INGOT).define('L', Items.LEVER)
                .define('C', Items.CRAFTING_TABLE).define('P', net.minecraft.tags.ItemTags.PLANKS)
                .unlockedBy("has_copper", has(Items.COPPER_INGOT)).save(out, id("draw_plate"));
        // детали сборки (18 §18.5, MF5) без своего процесса в моде: кузнечный крепёж, пружина из навитого прутка,
        // кованый фланец и муфта, подшипник качения; паспорта у них нет — стенд считает их номинальными.
        // Корпус насоса, станина, корпус клапана, шкив и крышка — только литьём с обточкой (CastingPartRecipe).
        var steel = dev.denfry.promptcritical.mod.registry.PcItems.STEEL_INGOT.get();
        var plate = dev.denfry.promptcritical.mod.registry.PcItems.STEEL_PLATE.get();
        net.minecraft.data.recipes.ShapelessRecipeBuilder.shapeless(RecipeCategory.MISC, ManufacturingItems.FASTENER_KIT.get(), 2)
                .requires(steel).requires(Items.IRON_NUGGET).requires(Items.IRON_NUGGET).requires(Items.IRON_NUGGET)
                .unlockedBy("has_steel", has(steel)).save(out, id("fastener_kit"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, ManufacturingItems.SPRING.get(), 2)
                .pattern("S").pattern("S").pattern("S").define('S', steel)
                .unlockedBy("has_steel", has(steel)).save(out, id("spring"));
        net.minecraft.data.recipes.ShapelessRecipeBuilder.shapeless(RecipeCategory.MISC, ManufacturingItems.FLANGE.get(), 2)
                .requires(plate).unlockedBy("has_plate", has(plate)).save(out, id("flange"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, ManufacturingItems.COUPLING.get())
                .pattern("SFS").define('S', steel).define('F', ManufacturingItems.FASTENER_KIT.get())
                .unlockedBy("has_fasteners", has(ManufacturingItems.FASTENER_KIT.get())).save(out, id("coupling"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, ManufacturingItems.ROLLING_BEARING.get(), 2)
                .pattern(" S ").pattern("SNS").pattern(" S ").define('S', steel).define('N', Items.IRON_NUGGET)
                .unlockedBy("has_steel", has(steel)).save(out, id("rolling_bearing"));
        mf5Parts(out, steel, plate);
        // механизированная ступень: пока из ванили и Create-вала, перевод на детали — MF5–MF7
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.POWER_HAMMER.get())
                .pattern("PAP").pattern("ISI").pattern("BBB").define('P', Items.PISTON).define('A', PcBlocks.SMITHING_ANVIL.get())
                .define('I', Items.IRON_BLOCK).define('S', ManufacturingItems.SHAFT.get()).define('B', Items.STONE_BRICKS)
                .unlockedBy("has_shaft", has(ManufacturingItems.SHAFT.get())).save(out, id("power_hammer"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.CRANK_PRESS.get())
                .pattern("ISI").pattern("PSP").pattern("III").define('I', Items.IRON_BLOCK).define('S', ManufacturingItems.SHAFT.get())
                .define('P', Items.PISTON)
                .unlockedBy("has_shaft", has(ManufacturingItems.SHAFT.get())).save(out, id("crank_press"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.WIRE_MILL.get())
                .pattern("IDI").pattern("SCS").pattern("PPP").define('I', Items.IRON_INGOT).define('D', PcBlocks.DRAW_PLATE.get())
                .define('S', ManufacturingItems.SHAFT.get()).define('C', Items.CHAIN).define('P', net.minecraft.tags.ItemTags.PLANKS)
                .unlockedBy("has_draw_plate", has(PcBlocks.DRAW_PLATE.get())).save(out, id("wire_mill"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.HEATING_FURNACE.get())
                .pattern("BBB").pattern("BFB").pattern("IBI").define('B', Items.BRICKS).define('F', Items.BLAST_FURNACE)
                .define('I', Items.IRON_INGOT)
                .unlockedBy("has_forge", has(PcBlocks.FORGE_HEARTH.get())).save(out, id("heating_furnace"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.HARDENING_FURNACE.get())
                .pattern(" H ").pattern("ICI").define('H', PcBlocks.HEATING_FURNACE.get()).define('I', Items.IRON_INGOT)
                .define('C', Items.CAULDRON)
                .unlockedBy("has_heating_furnace", has(PcBlocks.HEATING_FURNACE.get())).save(out, id("hardening_furnace"));
        // электротехника (MF4): масса по образцу при 1 слиток = 100 кг (08 §8.0.2) — двухвалковый стан ≈ 4,5 т,
        // пазовырубной пресс ≈ 2,3 т, намоточный станок ≈ 0,6 т [сверить]; перевод на детали — MF5
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.SHEET_MILL.get())
                .pattern("BPB").pattern("SSS").pattern("BBB").define('B', Items.IRON_BLOCK).define('P', Items.PISTON)
                .define('S', ManufacturingItems.SHAFT.get())
                .unlockedBy("has_wire_mill", has(PcBlocks.WIRE_MILL.get())).save(out, id("sheet_mill"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.NOTCHING_PRESS.get())
                .pattern("IPI").pattern("BSB").pattern("III").define('I', Items.IRON_INGOT).define('P', Items.PISTON)
                .define('B', Items.IRON_BLOCK).define('S', ManufacturingItems.SHAFT.get())
                .unlockedBy("has_crank_press", has(PcBlocks.CRANK_PRESS.get())).save(out, id("notching_press"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.WINDING_MACHINE.get())
                .pattern("ISI").pattern("LCL").pattern("III").define('I', Items.IRON_INGOT).define('S', ManufacturingItems.SHAFT.get())
                .define('L', Items.LEVER).define('C', Items.CHAIN)
                .unlockedBy("has_wire_mill", has(PcBlocks.WIRE_MILL.get())).save(out, id("winding_machine"));

        // чертежи машин реального масштаба (18 §18.6–18.7): бумага вокруг старой машины; строятся на стройплощадке (SitePlans)
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, dev.denfry.promptcritical.mod.site.SiteRegistry.POWER_HAMMER_REAL_DRAWING.get())
                .pattern("PPP").pattern("PMP").pattern("PPP").define('P', Items.PAPER).define('M', PcBlocks.POWER_HAMMER.get())
                .unlockedBy("has_power_hammer", has(PcBlocks.POWER_HAMMER.get())).save(out, id("power_hammer_real_drawing"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, dev.denfry.promptcritical.mod.site.SiteRegistry.BLOOMERY_REAL_DRAWING.get())
                .pattern("PPP").pattern("PMP").pattern("PPP").define('P', Items.PAPER).define('M', PcBlocks.BLOOMERY.get())
                .unlockedBy("has_bloomery", has(PcBlocks.BLOOMERY.get())).save(out, id("bloomery_real_drawing"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, dev.denfry.promptcritical.mod.site.SiteRegistry.FORGE_HEARTH_REAL_DRAWING.get())
                .pattern("PPP").pattern("PMP").pattern("PPP").define('P', Items.PAPER).define('M', PcBlocks.FORGE_HEARTH.get())
                .unlockedBy("has_forge_hearth", has(PcBlocks.FORGE_HEARTH.get())).save(out, id("forge_hearth_real_drawing"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, dev.denfry.promptcritical.mod.site.SiteRegistry.CRANK_PRESS_REAL_DRAWING.get())
                .pattern("PPP").pattern("PMP").pattern("PPP").define('P', Items.PAPER).define('M', PcBlocks.CRANK_PRESS.get())
                .unlockedBy("has_crank_press", has(PcBlocks.CRANK_PRESS.get())).save(out, id("crank_press_real_drawing"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, dev.denfry.promptcritical.mod.site.SiteRegistry.WIRE_MILL_REAL_DRAWING.get())
                .pattern("PPP").pattern("PMP").pattern("PPP").define('P', Items.PAPER).define('M', PcBlocks.WIRE_MILL.get())
                .unlockedBy("has_wire_mill", has(PcBlocks.WIRE_MILL.get())).save(out, id("wire_mill_real_drawing"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, dev.denfry.promptcritical.mod.site.SiteRegistry.SHEET_MILL_REAL_DRAWING.get())
                .pattern("PPP").pattern("PMP").pattern("PPP").define('P', Items.PAPER).define('M', PcBlocks.SHEET_MILL.get())
                .unlockedBy("has_sheet_mill", has(PcBlocks.SHEET_MILL.get())).save(out, id("sheet_mill_real_drawing"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, dev.denfry.promptcritical.mod.site.SiteRegistry.NOTCHING_PRESS_REAL_DRAWING.get())
                .pattern("PPP").pattern("PMP").pattern("PPP").define('P', Items.PAPER).define('M', PcBlocks.NOTCHING_PRESS.get())
                .unlockedBy("has_notching_press", has(PcBlocks.NOTCHING_PRESS.get())).save(out, id("notching_press_real_drawing"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, dev.denfry.promptcritical.mod.site.SiteRegistry.WINDING_MACHINE_REAL_DRAWING.get())
                .pattern("PPP").pattern("PMP").pattern("PPP").define('P', Items.PAPER).define('M', PcBlocks.WINDING_MACHINE.get())
                .unlockedBy("has_winding_machine", has(PcBlocks.WINDING_MACHINE.get())).save(out, id("winding_machine_real_drawing"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, dev.denfry.promptcritical.mod.site.SiteRegistry.HEATING_FURNACE_REAL_DRAWING.get())
                .pattern("PPP").pattern("PMP").pattern("PPP").define('P', Items.PAPER).define('M', PcBlocks.HEATING_FURNACE.get())
                .unlockedBy("has_heating_furnace", has(PcBlocks.HEATING_FURNACE.get())).save(out, id("heating_furnace_real_drawing"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, dev.denfry.promptcritical.mod.site.SiteRegistry.HARDENING_FURNACE_REAL_DRAWING.get())
                .pattern("PPP").pattern("PMP").pattern("PPP").define('P', Items.PAPER).define('M', PcBlocks.HARDENING_FURNACE.get())
                .unlockedBy("has_hardening_furnace", has(PcBlocks.HARDENING_FURNACE.get())).save(out, id("hardening_furnace_real_drawing"));
        // у сборочного стенда (18 §18.8.2) нет старой машины: бумага вокруг крепежа ручной работы. Без этого рецепта
        // стенд, а с ним собранные генератор, подъёмник, паровая машина, вентилятор, водоотлив и дизель в выживании недоступны
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, dev.denfry.promptcritical.mod.site.SiteRegistry.ASSEMBLY_STAND_DRAWING.get())
                .pattern("PPP").pattern("PFP").pattern("PPP").define('P', Items.PAPER).define('F', ManufacturingItems.FASTENER_KIT.get())
                .unlockedBy("has_fastener_kit", has(ManufacturingItems.FASTENER_KIT.get())).save(out, id("assembly_stand_drawing"));
    }

    /**
     * Детали машин I0, переведённых на сборку (18 §18.8, MF5): вентилятор, подъёмник, паровая машина, генератор. Ручные
     * рецепты дают номинальную деталь без паспорта; обод маховика — только литьём с обточкой (CastingPartRecipe).
     */
    private static void mf5Parts(RecipeOutput out, net.minecraft.world.item.Item steel, net.minecraft.world.item.Item plate) {
        var fasteners = ManufacturingItems.FASTENER_KIT.get();
        var spring = ManufacturingItems.SPRING.get();
        var wire = ManufacturingItems.WIRE.get();
        // клёпаное колесо: лопатки из листа на ступице
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, ManufacturingItems.FAN_WHEEL.get())
                .pattern("P P").pattern(" S ").pattern("P P").define('P', plate).define('S', steel)
                .unlockedBy("has_plate", has(plate)).save(out, id("fan_wheel"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, ManufacturingItems.ROPE_DRUM.get())
                .pattern("PPP").pattern("SFS").pattern("PPP").define('P', plate).define('S', steel).define('F', fasteners)
                .unlockedBy("has_fasteners", has(fasteners)).save(out, id("rope_drum"));
        // колодка: деревянная накладка на стальной башмак
        net.minecraft.data.recipes.ShapelessRecipeBuilder.shapeless(RecipeCategory.MISC, ManufacturingItems.BRAKE_SHOE.get(), 2)
                .requires(plate).requires(net.minecraft.tags.ItemTags.PLANKS)
                .unlockedBy("has_plate", has(plate)).save(out, id("brake_shoe"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, ManufacturingItems.CYLINDER_BLOCK.get())
                .pattern("PPP").pattern("PFP").pattern("PPP").define('P', plate).define('F', fasteners)
                .unlockedBy("has_fasteners", has(fasteners)).save(out, id("cylinder_block"));
        // поршень с пружинными кольцами
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, ManufacturingItems.PISTON.get())
                .pattern(" S ").pattern("RSR").define('S', steel).define('R', spring)
                .unlockedBy("has_spring", has(spring)).save(out, id("piston"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, ManufacturingItems.CONNECTING_ROD.get())
                .pattern("S  ").pattern(" S ").pattern("  S").define('S', steel)
                .unlockedBy("has_steel", has(steel)).save(out, id("connecting_rod"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, ManufacturingItems.CROSSHEAD.get())
                .pattern("PSP").define('P', plate).define('S', steel)
                .unlockedBy("has_plate", has(plate)).save(out, id("crosshead"));
        // центробежный регулятор: два шара на рычагах, пружина, муфта на вал
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, ManufacturingItems.GOVERNOR.get())
                .pattern("NSN").pattern(" R ").pattern(" C ").define('N', Items.IRON_INGOT).define('S', steel)
                .define('R', spring).define('C', ManufacturingItems.COUPLING.get())
                .unlockedBy("has_coupling", has(ManufacturingItems.COUPLING.get())).save(out, id("governor"));
        // коллектор: медные пластины, изолированные слюдой (здесь прессшпан), на стальной втулке
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, ManufacturingItems.COMMUTATOR.get())
                .pattern("CAC").pattern("CSC").pattern("CAC").define('C', Items.COPPER_INGOT).define('A', Items.PAPER).define('S', steel)
                .unlockedBy("has_copper", has(Items.COPPER_INGOT)).save(out, id("commutator"));
        net.minecraft.data.recipes.ShapelessRecipeBuilder.shapeless(RecipeCategory.MISC, ManufacturingItems.BRUSH_HOLDER.get(), 2)
                .requires(Items.COPPER_INGOT).requires(steel).requires(spring)
                .unlockedBy("has_spring", has(spring)).save(out, id("brush_holder"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, ManufacturingItems.SLIP_RING.get(), 2)
                .pattern("C").pattern("A").pattern("C").define('C', Items.COPPER_INGOT).define('A', Items.PAPER)
                .unlockedBy("has_copper", has(Items.COPPER_INGOT)).save(out, id("slip_ring"));
    }
}
