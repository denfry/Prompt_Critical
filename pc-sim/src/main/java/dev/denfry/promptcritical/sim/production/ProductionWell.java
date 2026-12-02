package dev.denfry.promptcritical.sim.production;

import dev.denfry.promptcritical.sim.drilling.NaturalGas;
import dev.denfry.promptcritical.sim.drilling.Trap;

/**
 * Добывающая скважина: залежь ({@link ProducingReservoir}), лифт по НКТ со штуцером ({@link Tubing}) или ШГН
 * ({@link BeamPump}). Пока пласт поднимает столб, скважина фонтанирует через штуцер; когда давление упало и точки
 * работы нет — скважина «умирает», и нужен станок-качалка. Закрытая или заглохшая скважина сама снова не
 * запускается, если без потока столб жидкости тяжелее пластового давления, даже когда при потоке газ облегчил бы
 * его ({@link Tubing#kicksOff}).
 *
 * <p>При насосной эксплуатации газ отводится по затрубью (насос с газовым якорем) и в насос идёт дегазированная
 * жидкость; насос откачивает до минимального давления на приёме 0,3 МПа: если подача больше притока, заполнение
 * падает («откачка до уровня»), если меньше — уровень поднимается до равенства подачи и притока (Brown, т. 2a; Брэдли,
 * «Petroleum Engineering Handbook», гл. 10).
 *
 * <p><b>ШГН</b> (09 §9.6.5): динамограмма — колонна из восьми масс ({@link RodPumpDynamics}), 200 точек; газ, не
 * отведённый газовым якорем ({@link #GAS_ANCHOR_EFFICIENCY}), занимает камеру насоса вместо жидкости. Противовес по
 * умолчанию — C = W_ж/2 + W_ш(1 − ρ_ж/ρ_ст) (§9.6.5), игрок его меняет; пиковый момент выше паспорта редуктора API 228
 * (25,8 кН·м) ломает зубья. Штанги рвутся, когда наибольшее напряжение выше допускаемого по модифицированной
 * диаграмме Гудмана (API RP 11BR, штанги класса D: σ_в = 793 МПа, S_A = σ_в/4 + 0,5625·σ_min); глубина обрыва
 * детерминирована. Нагнетательный клапан изнашивается с числом качаний ({@link #VALVE_LIFE_STROKES}) — утечка
 * наклоняет карту и снижает подачу. Уровень в затрубье — эхолотом: z = c·t/2.
 *
 * <p><b>Газлифт</b> (09 §9.6.4, {@link GasLift}): с клапанами в НКТ и закачкой газа без качалки скважина работает
 * через рабочий клапан; газ закачки возвращается с продукцией. Точка работы пересчитывается раз в 20 шагов или при
 * смене закачки — расчёт пуска перебирает клапаны.
 *
 * <p><b>Нагнетательная</b> (09 §9.4.6): та же скважина с отрицательным дебитом — {@link #inject}: q = J_нагн·(p_заб −
 * p̄), p_заб = p_устья + ρ_в·g·H (трение в НКТ не учитывается [допущение]); выше давления гидроразрыва — трещины
 * ({@link ProducingReservoir#inject}); взвесь в воде растит скин.
 *
 * <p><b>Автомат состояний</b> (09 §9.6.8): глушение {@link #pumpKill} заполняет ствол (НКТ изнутри и затрубье до
 * середины перфорации) раствором; когда его столб ρ_гл·g·h не меньше пластового давления, скважина {@code KILLED} —
 * притока нет, и только тогда разрешён подъём НКТ и штанг ({@link #workoverAllowed}). Освоение: качалка или газлифт
 * выносят раствор, свабирование ({@link #swab}) снимает его рейсами. Раствор выходит первым, водой, раньше нефти; сама
 * скважина начинает фонтан, только когда весь статический столб — раствор и пластовая жидкость над ним — легче пласта
 * за вычетом давления сепаратора. Сорванная арматура на скважине с давлением на устье — открытый фонтан
 * {@code BLOWOUT} ({@link #loseWellhead}): поток через колонну без штуцера, выход — только глушением (стек — §9.5.9).
 * Ликвидация ({@link #abandon}) — цементный мост на 20 м выше перфорации; {@code ABANDONED} конечное.
 */
public final class ProductionWell {
    public enum Mode { SHUT_IN, FLOWING, DEAD, PUMPING, GAS_LIFT, INJECTING, KILLED, ABANDONED, BLOWOUT }

    public static final double PUMP_ABOVE_PERFS_M = 30, MIN_INTAKE_PA = 0.3e6;
    public static final int MIN_CHOKE = 4, MAX_CHOKE = 64;

    private final ProducingReservoir reservoir;
    private int choke64 = 16;
    private Mode mode = Mode.SHUT_IN;
    private double oilM3s, waterM3s, gasStdM3s, pwfPa, wellheadPa, fluidLoadN, fillage;
    private RodPumpDynamics.DynoCard card;
    /** Паспорт редуктора API 228 (228 000 фунт·дюйм), Н·м (09 §9.6.5). */
    public static final double GEARBOX_RATED_NM = 25.8e3;
    /** Предел прочности штанг класса D (API Spec 11B), Па. */
    public static final double ROD_TENSILE_PA = 793e6;
    /** Доля свободного газа, которую газовый якорь отводит в затрубье [BALANCE]. */
    public static final double GAS_ANCHOR_EFFICIENCY = 0.8;
    /** Качаний до полного износа нагнетательного клапана (утечка 100 %) [BALANCE]. */
    public static final double VALVE_LIFE_STROKES = 1.5e6;
    /** Показатель адиабаты газа затрубья для скорости звука. */
    public static final double GAS_GAMMA = 1.3;

    private double counterbalanceN = Double.NaN, strokes, partDepthM = Double.NaN, peakTorqueNm, goodman, intakePa, gasFraction;
    private boolean gearboxBroken, rodPartEvent;
    private double cacheSpm = -1, cacheLoad = -1, cacheFill = -1, cacheLeak = -1, cachePart = -1, cacheIntake = -1;
    private int cacheAge;
    private final java.util.List<GasLift.Valve> valves = new java.util.ArrayList<>();
    private double injStdM3s, liftInjStdM3s = -1;
    private GasLift.Point lift = GasLift.Point.NONE;
    private int liftAge;
    private double injSkin = ProducingReservoir.SKIN, injM3s;
    private boolean fracturing;

    /** Эксплуатационная колонна 146×7,7 мм (ГОСТ 632-80): внутренний диаметр, м. */
    public static final double CASING_ID_M = 0.1306;
    /** Наружный диаметр НКТ 73 мм (2⅞″, ГОСТ 633-80; внутренний — {@link Tubing#DIAMETER_M}), м. */
    public static final double TUBING_OD_M = 0.073;
    /** Подача насосного агрегата при глушении, м³/с: ЦА-320М даёт 1,4–23 л/с [BALANCE]. */
    public static final double KILL_RATE_M3S = 0.010;
    /** Сваб на канате уходит под уровень на 200 м (обычно 100–300 м) и выносит столб в НКТ над собой за рейс. */
    public static final double SWAB_SUBMERGENCE_M = 200;
    /** Рейс сваба на ~1 км: спуск и подъём каната по 1 м/с, с, — время, за которое раствор приходит на поверхность. */
    public static final double SWAB_RUN_S = 1800;
    /** Газ на вынос раствора глушения газлифтом, нм³/м³ (≈ 1100 фут³/барр) [BALANCE]. */
    public static final double UNLOAD_GLR = 200;
    /** Цементный мост — на 20 м выше верхних отверстий перфорации (РД 08-492-02), с запасом 20 %. */
    public static final double PLUG_ABOVE_PERFS_M = 20, CEMENT_EXCESS = 1.2;
    /** Сухого цемента в 1 м³ раствора при В/Ц = 0,5 (1/(1/3150 + 0,5/1000), плотность 1,84 г/см³), кг. */
    public static final double CEMENT_KG_PER_M3 = 1224;
    /** Открытый фонтан без арматуры: «штуцер» — вся колонна 130,6 мм, в 1/64″. */
    static final double OPEN_HOLE_CHOKE64 = CASING_ID_M / 0.0254 * 64;

    /** Раствор глушения в стволе: объём, м³, и плотность, кг/м³. */
    private double killM3, killKgM3;

    public ProductionWell(ProducingReservoir reservoir) {
        this.reservoir = reservoir;
    }

    public ProducingReservoir reservoir() {
        return reservoir;
    }

    public int choke64() {
        return choke64;
    }

    public void setChoke64(int s) {
        choke64 = Math.clamp(s, MIN_CHOKE, MAX_CHOKE);
    }

    public double pumpDepthM() {
        return reservoir.perfTopM() - PUMP_ABOVE_PERFS_M;
    }

    /**
     * Шаг: {@code open} — арматура открыта и продукции есть куда идти; {@code spm} — ходы станка-качалки (0 — нет);
     * {@code separatorPa} — давление в сепараторе.
     */
    public void step(double dt, boolean open, double spm, double separatorPa) {
        if (gearboxBroken || !Double.isNaN(partDepthM)) spm = 0;
        Inflow ipr = reservoir.inflow();
        double wc = reservoir.waterCut(), gor = reservoir.gasOilRatio(), depth = reservoir.datumM();
        if (spm <= 0) card = null;
        fluidLoadN = 0;
        fillage = 0;
        peakTorqueNm = goodman = 0;
        if (mode == Mode.ABANDONED) {
            oilM3s = waterM3s = gasStdM3s = 0;
            pwfPa = ipr.reservoirPa();
            wellheadPa = 0;
            card = null;
            return;
        }
        if (killHolds(ipr)) {
            unload(dt, open, spm, ipr, wc, gor, depth, separatorPa, true);
            return;
        }
        if (mode == Mode.BLOWOUT) {
            blowout(dt, ipr, wc, gor, depth);
            return;
        }
        if (!open) {
            mode = Mode.SHUT_IN;
            oilM3s = waterM3s = gasStdM3s = 0;
            pwfPa = ipr.reservoirPa();
            wellheadPa = shutInWellheadPa(ipr);
            return;
        }
        if (killM3 > 0) {
            // столб раствора уже легче пласта, но раствор ещё в стволе: он выходит первым
            unload(dt, true, spm, ipr, wc, gor, depth, separatorPa, false);
            return;
        }
        if (spm <= 0 && injStdM3s > 0 && !valves.isEmpty() && gasLift(ipr, wc, gor, depth, separatorPa)) {
            waterM3s = oilM3s * wc / (1 - wc);
            gasStdM3s = oilM3s * gor + injStdM3s;
            reservoir.produce(oilM3s, dt);
            return;
        }
        if (spm > 0) {
            pump(ipr, wc, gor, spm, separatorPa);
            mechanics(dt, spm, separatorPa);
        } else {
            // закрытая или заглохшая скважина фонтан не начнёт, если пласт не поднимает столб без потока
            boolean running = mode == Mode.FLOWING;
            double q = running || Tubing.kicksOff(ipr, gor, wc, depth, separatorPa)
                    ? Tubing.flowingRateM3s(ipr, gor, wc, depth, choke64, separatorPa) : 0;
            mode = q > 0 ? Mode.FLOWING : Mode.DEAD;
            oilM3s = q;
            pwfPa = q > 0 ? ipr.pwfAtPa(q) : ipr.reservoirPa();
            double ql = q / (1 - wc);
            wellheadPa = q > 0 ? Math.max(separatorPa, Tubing.gilbertWellheadPa(ql, gor * (1 - wc), choke64)) : 0;
        }
        waterM3s = oilM3s * wc / (1 - wc);
        gasStdM3s = oilM3s * gor;
        reservoir.produce(oilM3s, dt);
    }

    private void pump(Inflow ipr, double wc, double gor, double spm, double separatorPa) {
        mode = Mode.PUMPING;
        double rho = (1 - wc) * ProducingReservoir.STOCK_OIL_KGM3 + wc * ProducingReservoir.WATER_KGM3;
        double l = pumpDepthM(), below = reservoir.datumM() - l;
        double discharge = separatorPa + rho * Tubing.G * l;
        double pwfMin = MIN_INTAKE_PA + rho * Tubing.G * below;
        double liquidMax = ipr.rateM3s(pwfMin) / (1 - wc);
        double intake = MIN_INTAKE_PA, liquid = 0, leak = valveLeak();
        for (int it = 0; it < 3; it++) {
            fluidLoadN = BeamPump.PLUNGER_AREA_M2 * Math.max(0, discharge - intake);
            double sp = BeamPump.strokeM() - BeamPump.rodStretchM(fluidLoadN, l);
            gasFraction = intakeGasFraction(gor, wc, intake);
            double qd = BeamPump.displacementM3s(spm, sp) * (1 - gasFraction) * (1 - leak / 2);
            if (qd >= liquidMax) {
                liquid = liquidMax;
                intake = MIN_INTAKE_PA;
                fillage = qd > 0 ? liquidMax / qd : 0;
            } else {
                liquid = qd;
                double pwf = ipr.pwfAtPa(qd * (1 - wc));
                intake = Math.max(MIN_INTAKE_PA, pwf - rho * Tubing.G * below);
                fillage = 1;
            }
        }
        fluidLoadN = BeamPump.PLUNGER_AREA_M2 * Math.max(0, discharge - intake);
        intakePa = intake;
        oilM3s = liquid * (1 - wc);
        pwfPa = intake + rho * Tubing.G * below;
        wellheadPa = separatorPa;
        double chamberLiquid = fillage * (1 - gasFraction);
        card = cachedCard(spm, l, rho, discharge, intake, chamberLiquid, leak);
    }

    /** Доля свободного газа в камере насоса на приёме: газ сверх растворённого при давлении приёма, за вычетом якоря. */
    private double intakeGasFraction(double gor, double wc, double intake) {
        double rs = Tubing.solutionGor(intake, reservoir.bubblePointPa(), Math.min(gor, ProducingReservoir.RS_M3M3));
        double freeStd = Math.max(0, gor - rs) * (1 - wc) * (1 - GAS_ANCHOR_EFFICIENCY);
        double t = reservoir.temperatureK();
        double gasAtIntake = freeStd * NaturalGas.STD_PRESSURE_PA / (intake + NaturalGas.STD_PRESSURE_PA) * t / NaturalGas.STD_TEMPERATURE_K
                * NaturalGas.Z;
        return gasAtIntake / (gasAtIntake + 1);
    }

    /**
     * Шаг нагнетательной скважины: устьевое давление закачки {@code wellheadPa}, плотность воды, взвесь, мг/л, и запас
     * воды на устье, м³. Возвращает закачанный объём, м³.
     */
    public double inject(double dt, boolean open, double wellheadPa, double waterKgM3, double tssMgL, double availableM3) {
        // открытый фонтан закачкой не прекращают: выход из него — только глушение или превентор (09 §9.6.8)
        if (mode == Mode.BLOWOUT) return 0;
        card = null;
        oilM3s = waterM3s = gasStdM3s = 0;
        injM3s = 0;
        fracturing = false;
        double pr = reservoir.pressurePa(), depth = reservoir.datumM();
        if (mode == Mode.ABANDONED) {
            pwfPa = pr;
            this.wellheadPa = 0;
            return 0;
        }
        if (!open) {
            mode = Mode.SHUT_IN;
            pwfPa = pr;
            this.wellheadPa = Math.max(0, pr - waterKgM3 * Tubing.G * depth);
            return 0;
        }
        mode = Mode.INJECTING;
        double pwf = Math.max(0, wellheadPa) + waterKgM3 * Tubing.G * depth;
        fracturing = pwf > reservoir.fracturePa();
        double j = reservoir.injectivity(injSkin) * (fracturing ? ProducingReservoir.FRACTURE_INJECTIVITY_FACTOR : 1);
        double q = Math.max(0, j * (pwf - pr));
        if (dt > 0) q = Math.min(q, Math.max(0, availableM3) / dt);
        reservoir.inject(q, dt, fracturing && q > 0);
        if (q > 0) injSkin += ProducingReservoir.SKIN_PER_MGL_S * Math.max(0, tssMgL - ProducingReservoir.TSS_LIMIT_MGL) * dt;
        injM3s = q;
        pwfPa = pwf;
        this.wellheadPa = wellheadPa;
        return q * dt;
    }

    /** Закачка воды, м³/с. */
    public double injectionM3s() {
        return injM3s;
    }

    /** Скин нагнетательной скважины (растёт со взвесью в воде). */
    public double injectionSkin() {
        return injSkin;
    }

    public void setInjectionSkin(double s) {
        injSkin = Double.isFinite(s) ? s : ProducingReservoir.SKIN;
    }

    /** Закачка идёт выше давления гидроразрыва. */
    public boolean fracturing() {
        return fracturing;
    }

    // --- автомат состояний 09 §9.6.8: глушение, освоение, фонтан, ликвидация ---

    /** Сечение ствола для раствора: НКТ изнутри плюс затрубье между НКТ и колонной, м². */
    public static double boreAreaM2() {
        return Math.PI / 4 * (CASING_ID_M * CASING_ID_M - TUBING_OD_M * TUBING_OD_M + Tubing.DIAMETER_M * Tubing.DIAMETER_M);
    }

    /** Объём ствола до середины перфорации — столько раствора нужно на глушение, м³. */
    public double boreVolumeM3() {
        return boreAreaM2() * reservoir.datumM();
    }

    /** Раствор глушения в стволе, м³. */
    public double killM3() {
        return killM3;
    }

    /** Плотность раствора в стволе, кг/м³ (0 — раствора нет). */
    public double killKgM3() {
        return killKgM3;
    }

    /** Высота столба раствора над серединой перфорации, м. */
    public double killColumnM() {
        return Math.min(reservoir.datumM(), killM3 / boreAreaM2());
    }

    /** Гидростатическое давление столба раствора ρ_гл·g·h на середине перфорации, Па. */
    public double killHeadPa() {
        return killKgM3 * Tubing.G * killColumnM();
    }

    /** Наименьшая плотность раствора, который полным стволом держит пласт: p̄/(g·H), кг/м³. */
    public double killDensityNeededKgM3() {
        return reservoir.pressurePa() / (Tubing.G * reservoir.datumM());
    }

    private boolean killHolds(Inflow ipr) {
        return killM3 > 0 && killHeadPa() >= ipr.reservoirPa();
    }

    /** Статическое давление на забое: раствор и над ним столб пластовой жидкости без потока, Па. */
    private double staticColumnPa(Inflow ipr) {
        double depth = reservoir.datumM();
        double fluid = Tubing.bottomholePa(0, 0, reservoir.gasOilRatio(), reservoir.waterCut(), depth, ipr.bubblePointPa());
        return fluid * (1 - killColumnM() / depth) + killHeadPa();
    }

    /** Давление на закрытом устье: пласт минус статический столб, Па. */
    private double shutInWellheadPa(Inflow ipr) {
        return Math.max(0, ipr.reservoirPa() - staticColumnPa(ipr));
    }

    /**
     * Закачать раствор глушения: {@code m3} плотностью {@code kgM3} задавкой в ствол (пластовый флюид уходит обратно в
     * пласт [допущение]). Разные растворы смешиваются по объёму. Возвращает принятый объём, м³: ствол полон — 0.
     */
    public double pumpKill(double kgM3, double m3) {
        if (mode == Mode.ABANDONED || !(kgM3 > 0) || !(m3 > 0)) return 0;
        double v = Math.min(m3, Math.max(0, boreVolumeM3() - killM3));
        if (v <= 0) return 0;
        killKgM3 = (killKgM3 * killM3 + kgM3 * v) / (killM3 + v);
        killM3 += v;
        return v;
    }

    /**
     * Сваб идёт в ствол с раствором, где нет потока: на заглушенной скважине и на заглохшей, у которой столб раствора уже
     * не держит пласт, но вместе с жидкостью над ним ещё тяжелее пласта за вычетом давления сепаратора.
     */
    public boolean swabbable() {
        return killM3 > 0 && (mode == Mode.KILLED || mode == Mode.DEAD);
    }

    /** Рейс сваба: выносит столб в НКТ над свабом. Возвращает поднятый раствор, м³. */
    public double swab() {
        if (!swabbable()) return 0;
        double v = Math.min(killM3, Math.PI / 4 * Tubing.DIAMETER_M * Tubing.DIAMETER_M * SWAB_SUBMERGENCE_M);
        killM3 -= v;
        if (killM3 <= 1e-9) killM3 = killKgM3 = 0;
        return v;
    }

    /** Подъём НКТ и штанг, смена насоса: только на заглушенной скважине (09 §9.6.8). */
    public boolean workoverAllowed() {
        return mode == Mode.KILLED;
    }

    /**
     * Потеря герметичности устья (сорвана фонтанная арматура): открытый фонтан, если скважина фонтанирует или на
     * закрытом устье есть давление; заглушенная или заглохшая скважина не фонтанирует (09 §9.6.8: из {@code DEAD}
     * перехода в {@code BLOWOUT} нет — даже если её держит только противодавление сепаратора).
     */
    public boolean loseWellhead() {
        if (mode == Mode.ABANDONED || mode == Mode.BLOWOUT || mode == Mode.INJECTING || mode == Mode.DEAD) return false;
        Inflow ipr = reservoir.inflow();
        if (killHolds(ipr) || mode != Mode.FLOWING && shutInWellheadPa(ipr) <= 0) return false;
        mode = Mode.BLOWOUT;
        card = null;
        return true;
    }

    /** Сухой цемент на мост от подошвы перфорации до 20 м выше кровли, с запасом 20 %, кг. */
    public double abandonCementKg() {
        double area = Math.PI / 4 * CASING_ID_M * CASING_ID_M;
        return area * (reservoir.perforatedM() + PLUG_ABOVE_PERFS_M) * CEMENT_EXCESS * CEMENT_KG_PER_M3;
    }

    /** Ликвидация: цементный мост и заглушка. Из закрытой, заглохшей или заглушенной скважины (09 §9.6.8). */
    public boolean abandon() {
        if (mode != Mode.SHUT_IN && mode != Mode.DEAD && mode != Mode.KILLED) return false;
        mode = Mode.ABANDONED;
        oilM3s = waterM3s = gasStdM3s = injM3s = 0;
        wellheadPa = 0;
        card = null;
        return true;
    }

    /**
     * Раствор глушения в стволе. Пока его столб держит пласт ({@code holds}), притока нет: включённая качалка или
     * газлифт выносят раствор (09 §9.6.8: «соотв.»), без них — {@code KILLED}. Когда столб раствора уже легче пласта,
     * остаток всё равно выходит первым, водой, раньше любой нефти: качалка — подачей насоса, газлифт — по
     * {@link #UNLOAD_GLR}, а без них приток вытесняет раствор, только если весь статический столб (раствор и пластовая
     * жидкость над ним) на открытом устье легче пласта. Дебит вытеснения — по IPR при этом столбе, не больше, чем через
     * штуцер без раствора; иначе {@code DEAD} — нужны ещё рейсы сваба, качалка или газ. Пластовая жидкость, занявшая
     * место раствора, в стволе и остаётся, отбор из залежи не считается — как и при задавке [допущение: объём ствола,
     * ~11 м³, мал против залежи].
     */
    private void unload(double dt, boolean open, double spm, Inflow ipr, double wc, double gor, double depth, double separatorPa,
            boolean holds) {
        oilM3s = waterM3s = gasStdM3s = 0;
        wellheadPa = 0;
        pwfPa = holds ? Math.max(ipr.reservoirPa(), killHeadPa()) : Math.min(ipr.reservoirPa(), separatorPa + staticColumnPa(ipr));
        lift = GasLift.Point.NONE;
        double top = depth - killColumnM(), lifted = 0;
        if (open && spm > 0) {
            mode = Mode.PUMPING;
            // насос откачивает раствор из затрубья: на приёме — столб раствора над ним
            double l = pumpDepthM(), leak = valveLeak();
            double discharge = separatorPa + killKgM3 * Tubing.G * l;
            double intake = Math.max(MIN_INTAKE_PA, killKgM3 * Tubing.G * (l - top));
            fluidLoadN = BeamPump.PLUNGER_AREA_M2 * Math.max(0, discharge - intake);
            intakePa = intake;
            gasFraction = 0;
            fillage = 1;
            card = cachedCard(spm, l, killKgM3, discharge, intake, 1, leak);
            mechanics(dt, spm, separatorPa);
            lifted = BeamPump.displacementM3s(spm, BeamPump.strokeM() - BeamPump.rodStretchM(fluidLoadN, l)) * (1 - leak / 2) * dt;
        } else if (open && spm <= 0 && injStdM3s > 0 && unloadsByGas(separatorPa, depth, top)) {
            mode = Mode.GAS_LIFT;
            lifted = injStdM3s / UNLOAD_GLR * dt;
            gasStdM3s = injStdM3s;
        } else if (!holds) {
            // приток снизу вытесняет раствор наверх: забой — статический столб плюс давление сепаратора
            double q = ipr.rateM3s(separatorPa + staticColumnPa(ipr));
            if (q > 0) q = Math.min(q, Tubing.flowingRateM3s(ipr, gor, wc, depth, choke64, separatorPa));
            mode = q > 0 ? Mode.FLOWING : Mode.DEAD;
            if (q > 0) {
                pwfPa = ipr.pwfAtPa(q);
                wellheadPa = separatorPa;
                lifted = q / (1 - wc) * dt;
            }
        } else {
            mode = Mode.KILLED;
        }
        lifted = Math.min(Math.max(0, lifted), killM3);
        killM3 -= lifted;
        if (killM3 <= 0) killM3 = killKgM3 = 0;
        if (dt > 0) waterM3s = lifted / dt;
    }

    /** Газ под давлением пуска оттесняет раствор в затрубье до верхнего клапана (как при пуске, §9.6.4). */
    private boolean unloadsByGas(double separatorPa, double depth, double fluidTopM) {
        java.util.List<GasLift.Valve> vs = GasLift.usable(valves, depth);
        if (vs.isEmpty()) return false;
        double z0 = vs.getFirst().depthM();
        return GasLift.casingAtDepthPa(GasLift.KICKOFF_PA, z0, depth)
                > separatorPa + killKgM3 * Tubing.G * Math.max(0, z0 - fluidTopM) + GasLift.VALVE_DP_PA;
    }

    /** Открытый фонтан: поток по НКТ на атмосферу без штуцера; иссяк — {@code DEAD}. */
    private void blowout(double dt, Inflow ipr, double wc, double gor, double depth) {
        double q = Tubing.flowingRateM3s(ipr, gor, wc, depth, OPEN_HOLE_CHOKE64, 0);
        wellheadPa = 0;
        if (q <= 0) {
            mode = Mode.DEAD;
            oilM3s = waterM3s = gasStdM3s = 0;
            pwfPa = ipr.reservoirPa();
            return;
        }
        oilM3s = q;
        waterM3s = q * wc / (1 - wc);
        gasStdM3s = q * gor;
        pwfPa = ipr.pwfAtPa(q);
        reservoir.produce(q, dt);
    }

    /** Раствор, его плотность и необратимое состояние (1 — ликвидирована, 2 — фонтан) для сохранения. */
    public double[] exportWellState() {
        return new double[] {killM3, killKgM3, mode == Mode.ABANDONED ? 1 : mode == Mode.BLOWOUT ? 2 : 0};
    }

    public void restoreWellState(double[] s) {
        if (s == null || s.length != 3) return;
        killM3 = Double.isFinite(s[0]) ? Math.clamp(s[0], 0, boreVolumeM3()) : 0;
        killKgM3 = killM3 > 0 && Double.isFinite(s[1]) ? Math.max(0, s[1]) : 0;
        mode = s[2] == 1 ? Mode.ABANDONED : s[2] == 2 ? Mode.BLOWOUT : killHolds(reservoir.inflow()) ? Mode.KILLED : Mode.SHUT_IN;
    }

    /** Газлифт: {@code true}, если скважина работает через клапан. */
    private boolean gasLift(Inflow ipr, double wc, double gor, double depth, double separatorPa) {
        if (lift == GasLift.Point.NONE || liftAge++ >= 20 || Math.abs(liftInjStdM3s - injStdM3s) > 1e-9) {
            lift = GasLift.operate(ipr, gor, wc, depth, choke64, separatorPa, injStdM3s, valves);
            liftInjStdM3s = injStdM3s;
            liftAge = 0;
        }
        if (lift.oilM3s() <= 0) return false;
        mode = Mode.GAS_LIFT;
        oilM3s = lift.oilM3s();
        pwfPa = ipr.pwfAtPa(oilM3s);
        double ql = oilM3s / (1 - wc);
        wellheadPa = Math.max(separatorPa, Tubing.gilbertWellheadPa(ql, gor * (1 - wc) + injStdM3s / ql, choke64));
        return true;
    }

    /** Газлифтные клапаны в НКТ (глубина и давление открытия). */
    public void setGasLiftValves(java.util.List<GasLift.Valve> v) {
        valves.clear();
        valves.addAll(v);
        lift = GasLift.Point.NONE;
    }

    public java.util.List<GasLift.Valve> gasLiftValves() {
        return java.util.List.copyOf(valves);
    }

    /** Закачка газлифтного газа, нм³/с (не больше {@link GasLift#MAX_INJECTION_STD_M3S}). */
    public void setGasInjectionStdM3s(double q) {
        injStdM3s = Math.clamp(q, 0, GasLift.MAX_INJECTION_STD_M3S);
    }

    public double gasInjectionStdM3s() {
        return injStdM3s;
    }

    /** Последняя точка работы газлифта. */
    public GasLift.Point gasLiftPoint() {
        return lift;
    }

    /** Карта считается заново, когда входы заметно сменились или раз в 200 шагов: она стоит сотни тысяч операций. */
    private RodPumpDynamics.DynoCard cachedCard(double spm, double l, double rho, double discharge, double intake, double fill, double leak) {
        double part = Double.isNaN(partDepthM) ? -1 : partDepthM;
        boolean same = card != null && cacheAge < 200 && Math.abs(spm - cacheSpm) < 0.01 * spm
                && Math.abs(fluidLoadN - cacheLoad) <= 0.01 * Math.max(1, fluidLoadN) && Math.abs(fill - cacheFill) < 0.01
                && Math.abs(leak - cacheLeak) < 0.01 && part == cachePart && Math.abs(intake - cacheIntake) < 0.02 * Math.max(intake, 1e5);
        if (same) {
            cacheAge++;
            return card;
        }
        cacheSpm = spm;
        cacheLoad = fluidLoadN;
        cacheFill = fill;
        cacheLeak = leak;
        cachePart = part;
        cacheIntake = intake;
        cacheAge = 0;
        return RodPumpDynamics.card(spm, l, rho, discharge, intake, fill, leak, partDepthM);
    }

    /** Противовес, редуктор, штанги и клапаны после шага насоса. */
    private void mechanics(double dt, double spm, double separatorPa) {
        if (card == null) return;
        if (Double.isNaN(counterbalanceN)) counterbalanceN = idealCounterbalanceN();
        peakTorqueNm = card.peakTorqueNm(counterbalanceN);
        double sMax = card.peakN() / BeamPump.ROD_AREA_M2, sMin = Math.max(0, card.minN()) / BeamPump.ROD_AREA_M2;
        goodman = sMax / (ROD_TENSILE_PA / 4 + 0.5625 * sMin);
        strokes += spm / 60 * dt;
        if (peakTorqueNm > GEARBOX_RATED_NM) gearboxBroken = true;
        if (goodman > 1 && Double.isNaN(partDepthM)) {
            // обрыв на муфте: глубина — детерминированная доля колонны по числу качаний
            double frac = 0.2 + 0.6 * new java.util.SplittableRandom(Double.doubleToLongBits(strokes) ^ 0x5DEECE66DL).nextDouble();
            partDepthM = Math.floor(frac * pumpDepthM());
            rodPartEvent = true;
        }
    }

    /** Противовес для уравновешенной качалки C = W_ж/2 + W_ш(1 − ρ_ж/ρ_ст), Н (09 §9.6.5). */
    public double idealCounterbalanceN() {
        if (card == null) return Double.isNaN(counterbalanceN) ? 0 : counterbalanceN;
        return card.fluidLoadN() / 2 + card.rodWeightInFluidN();
    }

    public double counterbalanceN() {
        return Double.isNaN(counterbalanceN) ? idealCounterbalanceN() : counterbalanceN;
    }

    public void setCounterbalanceN(double n) {
        counterbalanceN = Math.max(0, n);
    }

    /** Пиковый момент на редукторе за последний цикл, Н·м. */
    public double peakTorqueNm() {
        return peakTorqueNm;
    }

    /** Отношение наибольшего напряжения в штангах к допускаемому по Гудману. */
    public double goodmanRatio() {
        return goodman;
    }

    /** Утечка нагнетательного клапана, 0..1. */
    public double valveLeak() {
        return Math.min(1, strokes / VALVE_LIFE_STROKES);
    }

    public double strokes() {
        return strokes;
    }

    public boolean gearboxBroken() {
        return gearboxBroken;
    }

    public void repairGearbox() {
        gearboxBroken = false;
    }

    /** Глубина обрыва штанг, м; NaN — колонна цела. */
    public double rodPartDepthM() {
        return partDepthM;
    }

    /** Ловильные работы и замена оборванной штанги. */
    public void repairRods() {
        partDepthM = Double.NaN;
        card = null;
    }

    /** Смена насоса: новый нагнетательный клапан. */
    public void replacePump() {
        strokes = 0;
        card = null;
    }

    /** Обрыв штанг случился с прошлого вызова (для события {@code pc_well_rod_part}). */
    public boolean takeRodPartEvent() {
        boolean e = rodPartEvent;
        rodPartEvent = false;
        return e;
    }

    public double intakePa() {
        return intakePa;
    }

    public double gasFraction() {
        return gasFraction;
    }

    /** Глубина уровня жидкости в затрубье, м: столб над приёмом держит давление приёма сверх давления в затрубье. */
    public double fluidLevelM(double casingPa) {
        double rho = (1 - reservoir.waterCut()) * ProducingReservoir.STOCK_OIL_KGM3 + reservoir.waterCut() * ProducingReservoir.WATER_KGM3;
        double h = Math.max(0, intakePa - casingPa) / (rho * Tubing.G);
        return Math.clamp(pumpDepthM() - h, 0, pumpDepthM());
    }

    /** Скорость звука в газе затрубья c = √(γZRT/M), м/с, при средней температуре ствола. */
    public double annulusSoundSpeedMs() {
        double t = 0.5 * (Trap.SURFACE_K + reservoir.temperatureK());
        return Math.sqrt(GAS_GAMMA * NaturalGas.Z * NaturalGas.R * t / NaturalGas.MOLAR_MASS_KG_MOL);
    }

    /** Время эха до уровня, с (§9.6.5: z = c·t/2). */
    public double echoTimeS(double casingPa) {
        return 2 * fluidLevelM(casingPa) / annulusSoundSpeedMs();
    }

    /** Состояние механики качалки для сохранения: противовес, качания, обрыв, редуктор. */
    public double[] exportPumpState() {
        return new double[] {counterbalanceN, strokes, partDepthM, gearboxBroken ? 1 : 0};
    }

    public void restorePumpState(double[] s) {
        if (s == null || s.length != 4) return;
        counterbalanceN = s[0];
        strokes = Math.max(0, s[1]);
        partDepthM = s[2];
        gearboxBroken = s[3] > 0.5;
    }

    public Mode mode() {
        return mode;
    }

    /** Дебит нефти, м³/с (н. у.). */
    public double oilM3s() {
        return oilM3s;
    }

    public double waterM3s() {
        return waterM3s;
    }

    /** Попутный газ, нм³/с. */
    public double gasStdM3s() {
        return gasStdM3s;
    }

    public double bottomholePa() {
        return pwfPa;
    }

    /** Давление на буфере (перед штуцером), Па. */
    public double wellheadPa() {
        return wellheadPa;
    }

    public double fluidLoadN() {
        return fluidLoadN;
    }

    public double fillage() {
        return fillage;
    }

    /** Динамограмма последнего шага при насосной эксплуатации; иначе {@code null}. */
    public RodPumpDynamics.DynoCard card() {
        return card;
    }
}
