package dev.denfry.promptcritical.mod.film;

import com.google.gson.GsonBuilder;
import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.logging.LogUtils;
import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.panel.PanelLayout;
import dev.denfry.promptcritical.mod.panel.PanelLayouts;
import dev.denfry.promptcritical.mod.panel.PanelText;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.fml.event.lifecycle.FMLCommonSetupEvent;

/**
 * Геометрия всех раскладок щитов без клиента — для рисования фонов полей ({@code art/tools/gui_fields.py}):
 * {@code ./gradlew :pc-mod:runGameTestServer -PpanelDump} пишет {@code art/gui/layouts.json} после общей настройки
 * мода и сразу выходит, тестов не запуская. В отличие от {@code /pcgui dump} ширин подписей здесь нет (нет шрифта):
 * вместо них английский и русский текст, ширину считает генератор по шрифту Minecraft.
 */
@EventBusSubscriber(modid = PromptCritical.MOD_ID, bus = EventBusSubscriber.Bus.MOD)
public final class PanelDump {
    private static final String PROPERTY = "promptcritical.panelDump";

    private PanelDump() {
    }

    @SubscribeEvent
    static void setup(FMLCommonSetupEvent event) {
        String out = System.getProperty(PROPERTY);
        if (out == null) return;
        event.enqueueWork(() -> {
            int code = 0;
            try {
                dump(Path.of(out));
            } catch (Exception e) {
                LogUtils.getLogger().error("panel dump", e);
                code = 1;
            }
            Runtime.getRuntime().halt(code);
        });
    }

    static void dump(Path out) throws Exception {
        Map<String, String[]> lang = PanelText.lang();
        JsonObject root = new JsonObject();
        for (PanelLayout l : PanelLayouts.all().values()) {
            JsonObject o = new JsonObject();
            o.addProperty("w", l.width);
            o.addProperty("h", l.height);
            o.addProperty("inventory", l.inventory);
            JsonArray els = new JsonArray();
            for (PanelLayout.Element e : l.elements) {
                JsonObject j = new JsonObject();
                j.addProperty("x", e.x());
                j.addProperty("y", e.y());
                switch (e) {
                    case PanelLayout.Dial d -> {
                        j.addProperty("k", "dial");
                        j.addProperty("size", d.size());
                        label(j, d.label(), lang);
                    }
                    case PanelLayout.Scope sc -> {
                        j.addProperty("k", "scope");
                        j.addProperty("size", PanelLayout.Scope.SIZE);
                        label(j, sc.label(), lang);
                    }
                    case PanelLayout.Glass gl -> {
                        j.addProperty("k", "glass");
                        j.addProperty("h", gl.h());
                        label(j, gl.label(), lang);
                    }
                    case PanelLayout.Bar b -> {
                        j.addProperty("k", "bar");
                        j.addProperty("w", b.w());
                        label(j, b.label(), lang);
                    }
                    case PanelLayout.Lamp lp -> {
                        j.addProperty("k", "lamp");
                        label(j, lp.label(), lang);
                    }
                    case PanelLayout.Firebox f -> {
                        j.addProperty("k", "firebox");
                        j.addProperty("w", f.w());
                        j.addProperty("h", f.h());
                        label(j, f.label(), lang);
                    }
                    case PanelLayout.UTube u -> {
                        j.addProperty("k", "utube");
                        j.addProperty("w", PanelLayout.UTube.W);
                        j.addProperty("h", u.h());
                        label(j, u.label(), lang);
                    }
                    case PanelLayout.IndicatorCard ic -> {
                        j.addProperty("k", "indicator");
                        j.addProperty("w", ic.w());
                        j.addProperty("h", ic.h());
                        label(j, ic.label(), lang);
                    }
                    case PanelLayout.Trace tr -> {
                        j.addProperty("k", "trace");
                        j.addProperty("w", tr.w());
                        j.addProperty("h", tr.h());
                    }
                    case PanelLayout.Plot pl -> {
                        j.addProperty("k", "plot");
                        j.addProperty("w", pl.w());
                        j.addProperty("h", pl.h());
                        label(j, pl.label(), lang);
                    }
                    case PanelLayout.Readout r -> {
                        j.addProperty("k", "readout");
                        j.addProperty("w", r.w());
                    }
                    case PanelLayout.Caption c -> {
                        j.addProperty("k", "caption");
                        label(j, c.text(), lang);
                    }
                    case PanelLayout.TextField t -> {
                        j.addProperty("k", "text");
                        j.addProperty("w", t.w());
                    }
                    case PanelLayout.Button b -> {
                        j.addProperty("k", "button");
                        j.addProperty("w", b.w());
                        label(j, b.label(), lang);
                    }
                }
                els.add(j);
            }
            o.add("elements", els);
            JsonArray slots = new JsonArray();
            for (PanelLayout.SlotSpec s : l.slots) {
                JsonObject j = new JsonObject();
                j.addProperty("x", s.x());
                j.addProperty("y", s.y());
                j.addProperty("output", s.output());
                slots.add(j);
            }
            o.add("slots", slots);
            root.add(l.id, o);
        }
        Files.createDirectories(out.getParent());
        Files.writeString(out, new GsonBuilder().setPrettyPrinting().disableHtmlEscaping().create().toJson(root) + "\n");
        System.out.println("panels: " + root.size() + " -> " + out);
    }

    /** Английский и русский текст подписи (формат без подстановок); чужой ключ — как есть. */
    private static void label(JsonObject j, Component c, Map<String, String[]> lang) {
        if (c.getContents() instanceof TranslatableContents t) {
            String[] text = lang.get(t.getKey());
            j.addProperty("en", text == null ? t.getKey() : text[0]);
            j.addProperty("ru", text == null ? t.getKey() : text[1]);
        } else {
            j.addProperty("en", c.getString());
            j.addProperty("ru", c.getString());
        }
    }
}
