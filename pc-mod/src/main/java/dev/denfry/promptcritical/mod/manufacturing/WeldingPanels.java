package dev.denfry.promptcritical.mod.manufacturing;

import dev.denfry.promptcritical.mod.PromptCritical;
import dev.denfry.promptcritical.mod.panel.PanelLayout;
import dev.denfry.promptcritical.mod.panel.PanelLayout.LampColor;
import dev.denfry.promptcritical.mod.panel.PanelText;
import dev.denfry.promptcritical.mod.panel.PanelText.Tr;
import dev.denfry.promptcritical.mod.panel.PanelValues;
import net.minecraft.network.chat.Component;

/** Щиты сварки (18 §18.6.10): ацетиленовый генератор и сварочный пост. Фоны — smithy.author.js. */
public final class WeldingPanels {
    public static final int FLAGS = 0;
    // генератор
    public static final int G_BASKET_G = 1, G_WATER_L = 2, G_HOLDER_L = 3, G_RATE_LPH = 4, G_CHANNELS = 5;
    public static final int GF_RUNNING = 0, GF_NO_WATER = 1, GF_NO_CARBIDE = 2, GF_FULL = 3;
    // сварочный пост
    public static final int W_MODE = 1, W_AMPS = 2, W_RATED_A = 3, W_SPEED_MM10 = 4, W_FLOW_LPH = 5, W_BETA100 = 6,
            W_SUPPLY_W = 7, W_THICK_MM10 = 8, W_LEN_MM = 9, W_PASSES = 10, W_PROGRESS = 11, W_RESULT = 12, W_LOF = 13,
            W_POR = 14, W_C2H2_L = 15, W_O2_L = 16, W_POWER_PCT = 17, W_CHANNELS = 18;
    public static final int WF_PIECES = 0, WF_WELDING = 1, WF_ELECTRODE = 2, WF_GAS = 3;
    public static final int BUTTON_MODE = 0, BUTTON_A_DOWN = 1, BUTTON_A_UP = 2, BUTTON_B_DOWN = 3, BUTTON_B_UP = 4,
            BUTTON_WELD = 5;

    /** Итог последней сварки; порядок — канал {@link #W_RESULT}. */
    public enum Result { NONE, SOUND, DEFECTS, MISMATCH, NO_PIECES, NO_ELECTRODE, NO_POWER, NO_GAS, ELECTRODE_OUT, GAS_OUT, REFUSED }

    private static final Tr BASKET = PanelText.tr("weld.gen.basket", "Carbide in the basket %s kg", "Карбид в корзине %s кг"),
            WATER = PanelText.tr("weld.gen.water", "Water %s L", "Вода %s л"),
            HOLDER = PanelText.tr("weld.gen.holder", "Gas holder %s of %s L C₂H₂", "Газгольдер %s из %s л C₂H₂"),
            RATE = PanelText.tr("weld.gen.rate", "CaC₂ + 2H₂O → C₂H₂ + Ca(OH)₂ · %s L/h", "CaC₂ + 2H₂O → C₂H₂ + Ca(OH)₂ · %s л/ч"),
            RUNNING = PanelText.tr("weld.gen.running", "Gas", "Газ"),
            NO_WATER = PanelText.tr("weld.gen.no_water", "No water", "Нет воды"),
            NO_CARBIDE = PanelText.tr("weld.gen.no_carbide", "No carbide", "Нет карбида"),
            FULL = PanelText.tr("weld.gen.full", "Holder full", "Газгольдер полон"),
            CARBIDE_SLOT = PanelText.tr("weld.gen.carbide_slot", "Calcium carbide", "Карбид кальция"),
            JOINT = PanelText.tr("weld.post.joint", "Butt joint %s mm thick, %s mm long, %s pass(es)",
                    "Стык толщиной %s мм, длиной %s мм, проходов: %s"),
            NO_JOINT = PanelText.tr("weld.post.no_joint", "Put two matching pieces in the slots", "Положите в слоты два подходящих куска"),
            ARC = PanelText.tr("weld.post.arc", "Arc · %s A (electrode 4 mm: %s A) · %s mm/s", "Дуга · %s А (электрод 4 мм: %s А) · %s мм/с"),
            ARC_SUPPLY = PanelText.tr("weld.post.arc_supply", "Transformer takes %s kW from the 0.4 kV board · got %s %%",
                    "Трансформатор берёт %s кВт от щита 0,4 кВ · получил %s %%"),
            GAS = PanelText.tr("weld.post.gas", "Flame · C₂H₂ %s L/h · O₂/C₂H₂ %s", "Пламя · C₂H₂ %s л/ч · O₂/C₂H₂ %s"),
            GAS_SUPPLY = PanelText.tr("weld.post.gas_supply", "Flame %s kW · C₂H₂ at hand %s L · O₂ %s L",
                    "Пламя %s кВт · C₂H₂ под рукой %s л · O₂ %s л"),
            PROGRESS = PanelText.tr("weld.post.progress", "Seam", "Шов"),
            MODE = PanelText.tr("weld.post.mode", "Arc / gas", "Дуга / газ"),
            A_DOWN = PanelText.tr("weld.post.a_down", "− I/Q", "− I/Q"),
            A_UP = PanelText.tr("weld.post.a_up", "+ I/Q", "+ I/Q"),
            A_TIP = PanelText.tr("weld.post.a_tip", "Arc: current ±10 A. Gas: acetylene flow ±25 L/h (rule of thumb 100–120 L/h per mm)",
                    "Дуга: ток ±10 А. Газ: расход ацетилена ±25 л/ч (правило: 100–120 л/ч на миллиметр)"),
            B_DOWN = PanelText.tr("weld.post.b_down", "− v/β", "− v/β"),
            B_UP = PanelText.tr("weld.post.b_up", "+ v/β", "+ v/β"),
            B_TIP = PanelText.tr("weld.post.b_tip", "Arc: travel speed ±0.5 mm/s. Gas: oxygen to acetylene ±0.05 (neutral flame 1.05–1.25)",
                    "Дуга: скорость ±0,5 мм/с. Газ: кислород к ацетилену ±0,05 (нормальное пламя 1,05–1,25)"),
            WELD = PanelText.tr("weld.post.weld", "Weld", "Варить"),
            WELD_TIP = PanelText.tr("weld.post.weld_tip", "Hot work: a HOT permit is needed near flammable media",
                    "Огневые работы: рядом с горючей средой нужен наряд HOT"),
            WELDING = PanelText.tr("weld.post.welding", "Welding", "Сварка"),
            PIECES = PanelText.tr("weld.post.pieces", "Joint", "Стык"),
            ELECTRODE = PanelText.tr("weld.post.electrode", "Electrode", "Электрод"),
            GAS_LAMP = PanelText.tr("weld.post.gas_lamp", "C₂H₂+O₂", "C₂H₂+O₂"),
            PIECE_SLOT = PanelText.tr("weld.post.piece_slot", "Piece", "Кусок"),
            ELECTRODE_SLOT = PanelText.tr("weld.post.electrode_slot", "Electrodes", "Электроды"),
            LAST = PanelText.tr("weld.post.last", "Last seam: %s", "Последний шов: %s"),
            DEFECTS = PanelText.tr("weld.post.defects", "lack of fusion %s, porosity %s (of 3)", "непровар %s, поры %s (из 3)");
    private static final Tr[] RESULTS = {
            PanelText.tr("weld.result.none", "—", "—"),
            PanelText.tr("weld.result.sound", "sound", "здоровый"),
            null,
            PanelText.tr("weld.result.mismatch", "pieces of different steel or section", "куски разной стали или сечения"),
            PanelText.tr("weld.result.no_pieces", "two pieces needed", "нужны два куска"),
            PanelText.tr("weld.result.no_electrode", "no electrodes", "нет электродов"),
            PanelText.tr("weld.result.no_power", "the arc went out: not enough power from the board", "дуга погасла: щит не даёт мощности"),
            PanelText.tr("weld.result.no_gas", "no acetylene or oxygen", "нет ацетилена или кислорода"),
            PanelText.tr("weld.result.electrode_out", "electrodes ran out mid-seam", "электроды кончились посреди шва"),
            PanelText.tr("weld.result.gas_out", "the flame went out mid-seam", "пламя погасло посреди шва"),
            PanelText.tr("weld.result.refused", "hot work refused without a permit", "огневые работы запрещены без наряда")};

    private WeldingPanels() {
    }

    public static final PanelLayout GENERATOR = PanelLayout.builder("acetylene_generator", 200, 150, G_CHANNELS)
            .art(PromptCritical.id("textures/gui/panel/acetylene_generator.png"))
            .readout(8, 8, 184, v -> BASKET.get(v.num(G_BASKET_G, 1000, 2)), null)
            .readout(8, 22, 184, v -> WATER.get(v.raw(G_WATER_L)), null)
            .readout(8, 36, 184, v -> HOLDER.get(v.raw(G_HOLDER_L), (int) Math.round(dev.denfry.promptcritical.sim.manufacturing.Acetylene.GENERATOR_HOLDER_NM3 * 1000)), null)
            .bar(84, 52, 108, G_HOLDER_L, 1, dev.denfry.promptcritical.sim.manufacturing.Acetylene.GENERATOR_HOLDER_NM3 * 1000,
                    0xFFD8D0A0, Component.empty(), null)
            .readout(8, 66, 184, v -> RATE.get(v.raw(G_RATE_LPH)), null)
            .lamp(8, 104, FLAGS, GF_RUNNING, LampColor.GREEN, RUNNING.get())
            .lamp(48, 104, FLAGS, GF_FULL, LampColor.WHITE, FULL.get())
            .lamp(8, 120, FLAGS, GF_NO_WATER, LampColor.RED, NO_WATER.get())
            .lamp(72, 120, FLAGS, GF_NO_CARBIDE, LampColor.AMBER, NO_CARBIDE.get())
            .slot(170, 126, 0, s -> s.is(ManufacturingItems.CALCIUM_CARBIDE.get()), CARBIDE_SLOT.get())
            .build();

    public static final PanelLayout POST = PanelLayout.builder("welding_post", 200, 190, W_CHANNELS)
            .art(PromptCritical.id("textures/gui/panel/welding_post.png"))
            .readout(8, 8, 184, v -> v.bit(FLAGS, WF_PIECES)
                    ? JOINT.get(v.num(W_THICK_MM10, 10, 1), v.raw(W_LEN_MM), v.raw(W_PASSES)) : NO_JOINT.get(), null)
            .readout(8, 22, 184, WeldingPanels::modeLine, null)
            .readout(8, 36, 184, WeldingPanels::supplyLine, null)
            .bar(84, 52, 108, W_PROGRESS, 10, 100, 0xFFE0E8FF, PROGRESS.get(), null)
            .readout(8, 66, 184, v -> LAST.get(result(v)), null)
            .lamp(8, 80, FLAGS, WF_WELDING, LampColor.AMBER, WELDING.get())
            .lamp(58, 80, FLAGS, WF_PIECES, LampColor.GREEN, PIECES.get())
            .lamp(100, 80, FLAGS, WF_ELECTRODE, LampColor.WHITE, ELECTRODE.get())
            .lamp(150, 80, FLAGS, WF_GAS, LampColor.WHITE, GAS_LAMP.get())
            .button(8, 100, 56, BUTTON_MODE, MODE.get(), null)
            .button(68, 100, 60, BUTTON_A_DOWN, A_DOWN.get(), A_TIP.get())
            .button(132, 100, 60, BUTTON_A_UP, A_UP.get(), A_TIP.get())
            .button(68, 122, 60, BUTTON_B_DOWN, B_DOWN.get(), B_TIP.get())
            .button(132, 122, 60, BUTTON_B_UP, B_UP.get(), B_TIP.get())
            .button(8, 122, 56, BUTTON_WELD, WELD.get(), WELD_TIP.get())
            .slot(130, 166, 0, Smithy::forgeable, PIECE_SLOT.get())
            .slot(150, 166, 1, Smithy::forgeable, PIECE_SLOT.get())
            .slot(170, 166, 2, s -> s.is(ManufacturingItems.WELDING_ELECTRODE.get()), ELECTRODE_SLOT.get())
            .build();

    private static Component modeLine(PanelValues v) {
        return v.raw(W_MODE) == 0 ? ARC.get(v.raw(W_AMPS), v.raw(W_RATED_A), v.num(W_SPEED_MM10, 10, 1))
                : GAS.get(v.raw(W_FLOW_LPH), v.num(W_BETA100, 100, 2));
    }

    private static Component supplyLine(PanelValues v) {
        return v.raw(W_MODE) == 0 ? ARC_SUPPLY.get(PanelText.num(v.raw(W_SUPPLY_W) / 1000.0, 1), v.raw(W_POWER_PCT))
                : GAS_SUPPLY.get(PanelText.num(v.raw(W_SUPPLY_W) / 1000.0, 1), v.raw(W_C2H2_L), v.raw(W_O2_L));
    }

    private static Component result(PanelValues v) {
        int r = v.raw(W_RESULT);
        if (r == Result.DEFECTS.ordinal()) return DEFECTS.get(v.raw(W_LOF), v.raw(W_POR));
        return r >= 0 && r < RESULTS.length && RESULTS[r] != null ? RESULTS[r].get() : RESULTS[0].get();
    }

    /** Щиты сварки для регистрации меню. */
    public static java.util.List<PanelLayout> all() {
        return java.util.List.of(GENERATOR, POST);
    }
}
