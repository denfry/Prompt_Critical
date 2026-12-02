package dev.denfry.promptcritical.mod.environment;

import dev.denfry.promptcritical.mod.panel.PanelLayout;
import dev.denfry.promptcritical.mod.panel.PanelLayout.LampColor;
import dev.denfry.promptcritical.mod.panel.PanelText;
import dev.denfry.promptcritical.mod.panel.PanelText.Tr;
import dev.denfry.promptcritical.mod.panel.PanelValues;
import dev.denfry.promptcritical.sim.environment.Pollution;
import java.util.List;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;

/**
 * Щит поста наблюдения за загрязнением {@code air_quality_station} (14 §14.10, подтип {@code AMBIENT}): PM₁₀, SO₂, NO₂
 * у земли, индекс кислотной нагрузки Φ чанка, pH последнего дождя и ветер на мачте. Надписи приборов — ключи
 * {@code env.air.*}, {@code env.rain.*}: под этими именами их видит компьютер (теги §14.10 без имени станции — станция и
 * есть периферия). Каналы — целые: мкг/м³, Φ и pH ×100, ветер ×10 м/с, направление — градусы, откуда дует.
 */
public final class AirQualityPanels {
    public static final int PM_UG = 0, SO2_UG = 1, NO2_UG = 2, PHI100 = 3, RAIN_PH100 = 4, WIND_MS10 = 5, WIND_DEG = 6, SO2_DAY_UG = 7,
            LEVEL = 8, FLAGS = 9, CHANNELS = 10;
    public static final int F_POWER = 0, F_RAIN = 1, F_SAMPLE = 2, F_ACID = 3, F_HARMFUL = 4;
    /** Кислотный дождь §14.4.1: pH ≤ 4,5. */
    public static final double ACID_RAIN_PH = 4.5;

    private static final Tr UG = PanelText.tr("unit.ugm3", "µg/m³", "мкг/м³"),
            MS = PanelText.tr("unit.ms", "m/s", "м/с"),
            PM = PanelText.tr("env.air.pm", "PM₁₀", "PM₁₀"),
            SO2 = PanelText.tr("env.air.so2", "SO₂", "SO₂"),
            NO2 = PanelText.tr("env.air.no2", "NO₂", "NO₂"),
            PHI = PanelText.tr("env.air.acid_index", "Acid load Φ", "Нагрузка Φ"),
            RAIN_PH = PanelText.tr("env.rain.ph", "Rain pH", "pH дождя"),
            WIND = PanelText.tr("env.wind", "Wind", "Ветер"),
            POWER = PanelText.tr("env.power", "Power", "Питание"),
            RAIN_NOW = PanelText.tr("env.rain.now", "Raining", "Дождь"),
            ACID = PanelText.tr("env.rain.acid", "Acid rain", "Кислотный дождь"),
            HARMFUL = PanelText.tr("env.air.harmful", "Harmful air", "Вредный воздух"),
            PM_TIP = PanelText.tr("aqs.pm_tip", "PM₁₀ %s µg/m³ · haze from 45, cough from 150, weakness from 500",
                    "PM₁₀ %s мкг/м³ · дымка от 45, кашель от 150, слабость от 500"),
            SO2_TIP = PanelText.tr("aqs.so2_tip", "SO₂ %s µg/m³ now, %s over the day · plants suffer from 30 a day, cough from 500",
                    "SO₂ %s мкг/м³ сейчас, %s за сутки · растения страдают от 30 за сутки, кашель от 500"),
            NO2_TIP = PanelText.tr("aqs.no2_tip", "Nitrogen oxides as NO₂ %s µg/m³ · WHO hourly guideline 200",
                    "Оксиды азота в пересчёте на NO₂ %s мкг/м³ · норматив ВОЗ за час 200"),
            PHI_TIP = PanelText.tr("aqs.phi_tip", "Acid settled on this chunk: Φ = %s of the critical load · plants suffer from 1",
                    "Осевшая на чанк кислота: Φ = %s критической нагрузки · растения страдают от 1"),
            PH_TIP = PanelText.tr("aqs.ph_tip", "Last rain pH %s from the six-hour mean air · clean rain 5.6, acid at 4.5 and below",
                    "pH последнего дождя %s по воздуху за шесть часов · чистый дождь 5,6, кислотный — 4,5 и ниже"),
            NO_RAIN = PanelText.tr("aqs.no_rain", "No rain has fallen on the collector yet", "В пробоотборник ещё не попал дождь"),
            WIND_TIP = PanelText.tr("aqs.wind_tip", "Wind %s m/s from %s° (%s) at the 10 m mast",
                    "Ветер %s м/с, направление %s° (%s), мачта 10 м"),
            STATUS = PanelText.tr("aqs.status", "%s · wind %s %s m/s", "%s · ветер %s %s м/с"),
            NO_POWER = PanelText.tr("aqs.no_power", "No power: the analyzers and the pump are off",
                    "Нет питания: анализаторы и насос выключены");
    /** Уровни §14.4.1 по {@link Pollution.Level}. */
    private static final Tr[] LEVELS = {
            PanelText.tr("aqs.level.clean", "Clean air", "Воздух чистый"),
            PanelText.tr("aqs.level.haze", "Haze", "Дымка"),
            PanelText.tr("aqs.level.smog", "Smog", "Смог"),
            PanelText.tr("aqs.level.withering", "Plants suffer", "Растения страдают"),
            PanelText.tr("aqs.level.cough", "Harmful: cough", "Вредно: кашель"),
            PanelText.tr("aqs.level.weakness", "Dangerous: weakness", "Опасно: слабость"),
            PanelText.tr("aqs.level.acid_rain", "Acid rain", "Кислотный дождь"),
    };
    /** Румбы, откуда дует ветер: север, по часовой. */
    private static final Tr[] POINTS = {
            PanelText.tr("aqs.dir.n", "N", "С"), PanelText.tr("aqs.dir.ne", "NE", "СВ"), PanelText.tr("aqs.dir.e", "E", "В"),
            PanelText.tr("aqs.dir.se", "SE", "ЮВ"), PanelText.tr("aqs.dir.s", "S", "Ю"), PanelText.tr("aqs.dir.sw", "SW", "ЮЗ"),
            PanelText.tr("aqs.dir.w", "W", "З"), PanelText.tr("aqs.dir.nw", "NW", "СЗ"),
    };

    static {
        if (LEVELS.length != Pollution.Level.values().length) throw new IllegalStateException("air quality levels out of step with Pollution.Level");
    }

    public static final PanelLayout STATION = PanelLayout.builder("air_quality_station", 280, 166, CHANNELS)
            .dial(8, 24, false, PM_UG, 1, 500, 150, 0, UG.get(), PM.get(), v -> PM_TIP.get(v.raw(PM_UG)))
            .dial(64, 24, false, SO2_UG, 1, 1000, 500, 0, UG.get(), SO2.get(), v -> SO2_TIP.get(v.raw(SO2_UG), v.raw(SO2_DAY_UG)))
            .dial(120, 24, false, NO2_UG, 1, 400, 200, 0, UG.get(), NO2.get(), v -> NO2_TIP.get(v.raw(NO2_UG)))
            .dial(8, 84, false, PHI100, 100, 2, 1, 2, Component.literal(""), PHI.get(), v -> PHI_TIP.get(v.num(PHI100, 100, 2)))
            .dial(64, 84, false, RAIN_PH100, 100, 7, Double.NaN, 1, Component.literal("pH"), RAIN_PH.get(),
                    v -> v.bit(FLAGS, F_SAMPLE) ? PH_TIP.get(v.num(RAIN_PH100, 100, 1)) : NO_RAIN.get())
            .dial(120, 84, false, WIND_MS10, 10, 30, Double.NaN, 1, MS.get(), WIND.get(),
                    v -> WIND_TIP.get(v.num(WIND_MS10, 10, 1), v.raw(WIND_DEG), point(v).get()))
            .lamp(176, 22, FLAGS, F_POWER, LampColor.GREEN, POWER.get())
            .lamp(176, 36, FLAGS, F_RAIN, LampColor.WHITE, RAIN_NOW.get())
            .lamp(176, 50, FLAGS, F_ACID, LampColor.RED, ACID.get())
            .lamp(176, 64, FLAGS, F_HARMFUL, LampColor.AMBER, HARMFUL.get())
            .readout(8, 146, 264, AirQualityPanels::status, null)
            .noInventory().build();

    private AirQualityPanels() {
    }

    public static List<PanelLayout> all() {
        return List.of(STATION);
    }

    /** Румб, откуда дует ветер, по градусам канала. */
    private static Tr point(PanelValues v) {
        return POINTS[Math.floorMod(Math.round(v.raw(WIND_DEG) / 45f), POINTS.length)];
    }

    private static Component status(PanelValues v) {
        if (!v.bit(FLAGS, F_POWER)) return NO_POWER.get().withStyle(ChatFormatting.GOLD);
        Component level = LEVELS[Math.floorMod(v.raw(LEVEL), LEVELS.length)].get();
        Component c = STATUS.get(level, point(v).get(), v.num(WIND_MS10, 10, 1));
        return v.bit(FLAGS, F_HARMFUL) ? c.copy().withStyle(ChatFormatting.RED) : c;
    }
}
