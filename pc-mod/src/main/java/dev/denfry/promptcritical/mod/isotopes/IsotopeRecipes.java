package dev.denfry.promptcritical.mod.isotopes;

import com.simibubi.create.AllBlocks;
import com.simibubi.create.AllItems;
import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.registry.PcBlocks;
import dev.denfry.promptcritical.mod.registry.PcItems;
import dev.denfry.promptcritical.mod.steelworks.SteelworksComponents;
import dev.denfry.promptcritical.sim.metallurgy.Ferroalloy;
import java.util.concurrent.CompletableFuture;
import net.minecraft.core.HolderLookup;
import net.minecraft.data.CachedOutput;
import net.minecraft.data.DataProvider;
import net.minecraft.data.PackOutput;
import net.minecraft.data.recipes.RecipeCategory;
import net.minecraft.data.recipes.RecipeOutput;
import net.minecraft.data.recipes.RecipeProvider;
import net.minecraft.data.recipes.ShapedRecipeBuilder;
import net.minecraft.data.recipes.ShapelessRecipeBuilder;
import net.minecraft.data.recipes.SpecialRecipeBuilder;
import net.minecraft.world.item.Items;
import net.neoforged.neoforge.common.crafting.DataComponentIngredient;

/**
 * Рецепты изотопов (12): канал облучения, капсулы, кобальт из ферросплава, иридий из концентрата сперрилита,
 * дефектоскоп, плёнка, РИТЭГ и изотопные операции по компонентам ({@link IsotopeCraftRecipe}). Диоксид нептуния
 * рецепта не имеет: его даёт стадия извлечения нептуния PUREX (02 §2.8, {@code np_recovery}), которой пока нет.
 */
public final class IsotopeRecipes extends RecipeProvider {
    public IsotopeRecipes(PackOutput output, CompletableFuture<HolderLookup.Provider> registries) {
        super(output, registries);
    }

    public static DataProvider provider(PackOutput output, CompletableFuture<HolderLookup.Provider> registries) {
        DataProvider inner = new IsotopeRecipes(output, registries);
        return new DataProvider() {
            @Override
            public CompletableFuture<?> run(CachedOutput cache) {
                return inner.run(cache);
            }

            @Override
            public String getName() {
                return "Recipes: isotopes and RTG";
            }
        };
    }

    private static String id(String name) {
        return PromptCritical.id("isotopes/" + name).toString();
    }

    @Override
    protected void buildRecipes(RecipeOutput out) {
        var graphite = PcBlocks.MODERATOR_BLOCK_GRAPHITE.get();
        var sheet = AllItems.IRON_SHEET.get();
        // канал: графитовый блок со сквозной гильзой и пробкой
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.IRRADIATION_CHANNEL.get())
                .pattern(" S ").pattern("GPG").pattern(" S ").define('S', sheet).define('G', graphite).define('P', AllBlocks.FLUID_PIPE.get())
                .unlockedBy("has_graphite", has(graphite)).save(out, id("irradiation_channel"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcItems.IRRADIATION_CAPSULE.get(), 4)
                .pattern(" S ").pattern("S S").pattern(" S ").define('S', sheet)
                .unlockedBy("has_sheet", has(sheet)).save(out, id("irradiation_capsule"));
        // кобальт — из ферросплава кобальта сталеплавильного цеха (08)
        ShapelessRecipeBuilder.shapeless(RecipeCategory.MISC, PcItems.COBALT_INGOT.get())
                .requires(DataComponentIngredient.of(false, SteelworksComponents.FERROALLOY, Ferroalloy.COBALT.id, PcItems.FERROALLOY.get()))
                .unlockedBy("has_ferroalloy", has(PcItems.FERROALLOY.get())).save(out, id("cobalt_ingot"));
        // иридий — платиноид концентрата сперрилита: в рудах его в десятки раз меньше платины
        ShapelessRecipeBuilder.shapeless(RecipeCategory.MISC, PcItems.IRIDIUM_INGOT.get())
                .requires(PcItems.RAW_SPERRYLITE.get(), 9)
                .unlockedBy("has_sperrylite", has(PcItems.RAW_SPERRYLITE.get())).save(out, id("iridium_ingot"));
        // дефектоскопия
        ShapelessRecipeBuilder.shapeless(RecipeCategory.MISC, PcItems.RADIOGRAPHY_FILM.get(), 3)
                .requires(Items.PAPER, 3).requires(Items.GLOWSTONE_DUST)
                .unlockedBy("has_paper", has(Items.PAPER)).save(out, id("radiography_film"));
        ShapedRecipeBuilder.shaped(RecipeCategory.TOOLS, PcItems.RADIOGRAPHY_CRANK.get())
                .pattern("SH").pattern("S ").define('S', sheet).define('H', AllBlocks.HAND_CRANK.get())
                .unlockedBy("has_sheet", has(sheet)).save(out, id("radiography_crank"));
        ShapedRecipeBuilder.shaped(RecipeCategory.TOOLS, PcItems.RADIOGRAPHY_CAMERA.get())
                .pattern("LSL").pattern("LCL").pattern("LLL").define('L', PcBlocks.LEAD_BLOCK.get()).define('S', sheet)
                .define('C', PcItems.RADIOGRAPHY_CRANK.get())
                .unlockedBy("has_crank", has(PcItems.RADIOGRAPHY_CRANK.get())).save(out, id("radiography_camera"));
        // РИТЭГ: корпус с рёбрами, термобатарея (медные коммутационные шины), защитный вкладыш
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.RTG_THERMOELECTRIC.get())
                .pattern("BSB").pattern("CLC").pattern("BSB").define('B', Items.IRON_BARS).define('S', sheet).define('C', Items.COPPER_BLOCK)
                .define('L', PcBlocks.LEAD_BLOCK.get())
                .unlockedBy("has_lead", has(PcBlocks.LEAD_BLOCK.get())).save(out, id("rtg_thermoelectric"));
        // TRIGA (12 §12.6.1): твэл — диоксид урана, восстановленный и сплавленный с цирконием в гидрид [допущение], в
        // стальной оболочке; мост — пневмоцилиндр импульсного стержня, приводы регулирующих, зона из твэлов
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcItems.TRIGA_FUEL_ELEMENT.get(), 4)
                .pattern("SZS").pattern("ZUZ").pattern("SZS").define('S', sheet).define('Z', PcItems.ZIRCONIUM_SPONGE.get())
                .define('U', PcItems.UO2_POWDER.get())
                .unlockedBy("has_zirconium", has(PcItems.ZIRCONIUM_SPONGE.get())).save(out, id("triga_fuel_element"));
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.TRANSIENT_ROD_DRIVE.get())
                .pattern("SPS").pattern("CFC").pattern("FFF").define('S', sheet).define('P', AllBlocks.MECHANICAL_PISTON.get())
                .define('C', PcBlocks.CONTROL_ROD_DRIVE.get()).define('F', PcItems.TRIGA_FUEL_ELEMENT.get())
                .unlockedBy("has_triga_fuel", has(PcItems.TRIGA_FUEL_ELEMENT.get())).save(out, id("transient_rod_drive"));
        SpecialRecipeBuilder.special(IsotopeCraftRecipe::new).save(out, id("isotope_craft"));
        // очистка дымовых газов (14 §14.2): электроды и коронирующие провода, башня с форсунками, газоанализатор
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.ELECTROSTATIC_PRECIPITATOR.get()).pattern("SWS").pattern("SBS").pattern("SWS")
                .define('S', sheet).define('W', PcItems.COPPER_WIRE.get()).define('B', Items.IRON_BARS)
                .unlockedBy("has_sheet", has(sheet)).save(out, PromptCritical.id("environment/electrostatic_precipitator").toString());
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.FGD_ABSORBER.get()).pattern("SPS").pattern("SCS").pattern("STS")
                .define('S', sheet).define('P', AllBlocks.FLUID_PIPE.get()).define('C', Items.CALCITE).define('T', AllBlocks.FLUID_TANK.get())
                .unlockedBy("has_calcite", has(Items.CALCITE)).save(out, PromptCritical.id("environment/fgd_absorber").toString());
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.CEMS_ANALYZER.get()).pattern("SGS").pattern("WRW").pattern("SSS")
                .define('S', sheet).define('G', Items.GLASS_PANE).define('W', PcItems.COPPER_WIRE.get()).define('R', Items.REDSTONE)
                .unlockedBy("has_sheet", has(sheet)).save(out, PromptCritical.id("environment/cems_analyzer").toString());
        // пост наблюдения (14 §14.10): будка из листа, газоанализаторы, анемометр на мачте
        ShapedRecipeBuilder.shaped(RecipeCategory.MISC, PcBlocks.AIR_QUALITY_STATION.get()).pattern(" P ").pattern("SAS").pattern("SWS")
                .define('P', AllItems.PROPELLER.get()).define('S', sheet).define('A', PcBlocks.CEMS_ANALYZER.get())
                .define('W', PcItems.COPPER_WIRE.get())
                .unlockedBy("has_cems_analyzer", has(PcBlocks.CEMS_ANALYZER.get()))
                .save(out, PromptCritical.id("environment/air_quality_station").toString());
    }
}
