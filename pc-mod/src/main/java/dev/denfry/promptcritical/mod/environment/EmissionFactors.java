package dev.denfry.promptcritical.mod.environment;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.sim.environment.EmissionFactor;
import java.io.Reader;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.server.packs.resources.SimplePreparableReloadListener;
import net.minecraft.util.profiling.ProfilerFiller;

/**
 * Коэффициенты выбросов источников без модели горения из датапака (14 §14.1.3):
 * {@code data/<ns>/emission_factors/<источник>.json} с полями {@code pm_kg_per_t}, {@code so2_kg_per_t},
 * {@code nox_kg_per_t} (кг на единицу деятельности источника) и {@code wind_threshold_ms}; отсутствующее поле — 0,
 * прочие поля (например {@code _comment}) не читаются. Источники мода — {@code coke_oven} (т кокса),
 * {@code blast_furnace} (т чугуна), {@code bof} (т стали), {@code coal_stockpile} (т угля в сутки). Источника нет
 * в датапаке или файл битый — действует значение таблицы {@link EmissionFactor}, битый файл пишется в лог.
 */
public final class EmissionFactors extends SimplePreparableReloadListener<Map<String, EmissionFactor>> {
    public static final String DIR = "emission_factors";
    public static final String COKE_OVEN = "coke_oven", BLAST_FURNACE = "blast_furnace", BOF = "bof", COAL_STOCKPILE = "coal_stockpile";
    private static final Map<String, EmissionFactor> DEFAULTS = Map.of(COKE_OVEN, EmissionFactor.COKE_OVEN,
            BLAST_FURNACE, EmissionFactor.BLAST_FURNACE, BOF, EmissionFactor.BOF, COAL_STOCKPILE, EmissionFactor.COAL_STOCKPILE);
    private static volatile Map<String, EmissionFactor> loaded = Map.of();

    /**
     * Коэффициенты источника: из датапака, иначе по таблице §14.1.3. Источники мода — по короткому имени, чужие —
     * {@code ns:имя}.
     */
    public static EmissionFactor get(String source) {
        EmissionFactor f = loaded.get(key(source));
        if (f != null) return f;
        f = DEFAULTS.get(source);
        if (f == null) throw new IllegalArgumentException("no emission factors for " + source);
        return f;
    }

    /** Источники, прочитанные из датапака при последней перезагрузке. */
    public static Set<String> loadedSources() {
        return loaded.keySet();
    }

    private static String key(String source) {
        return source.indexOf(':') < 0 ? PromptCritical.MOD_ID + ":" + source : source;
    }

    @Override
    protected Map<String, EmissionFactor> prepare(ResourceManager rm, ProfilerFiller profiler) {
        Map<String, EmissionFactor> out = new LinkedHashMap<>();
        List<String> problems = new ArrayList<>();
        for (Map.Entry<ResourceLocation, Resource> r : rm.listResources(DIR, p -> p.getPath().endsWith(".json")).entrySet()) {
            ResourceLocation id = r.getKey();
            String name = id.getNamespace() + ":" + id.getPath().substring(DIR.length() + 1, id.getPath().length() - ".json".length());
            try (Reader reader = r.getValue().openAsReader()) {
                out.put(name, parse(JsonParser.parseReader(reader).getAsJsonObject()));
            } catch (Exception ex) {
                problems.add(name + ": " + ex.getMessage());
            }
        }
        for (String p : problems) PromptCritical.LOGGER.warn("emission_factors: {}", p);
        return Map.copyOf(out);
    }

    @Override
    protected void apply(Map<String, EmissionFactor> data, ResourceManager rm, ProfilerFiller profiler) {
        loaded = data;
    }

    static EmissionFactor parse(JsonObject o) {
        return new EmissionFactor(num(o, "pm_kg_per_t"), num(o, "so2_kg_per_t"), num(o, "nox_kg_per_t"), num(o, "wind_threshold_ms"));
    }

    private static double num(JsonObject o, String k) {
        return o.has(k) ? o.get(k).getAsDouble() : 0;
    }
}
