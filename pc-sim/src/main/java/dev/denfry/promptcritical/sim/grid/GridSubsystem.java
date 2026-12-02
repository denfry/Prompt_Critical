package dev.denfry.promptcritical.sim.grid;

import dev.denfry.promptcritical.sim.core.FastContext;
import dev.denfry.promptcritical.sim.core.Severity;
import dev.denfry.promptcritical.sim.core.SimConfig;
import dev.denfry.promptcritical.sim.core.SimId;
import dev.denfry.promptcritical.sim.core.StateReader;
import dev.denfry.promptcritical.sim.core.StateWriter;
import dev.denfry.promptcritical.sim.core.Subsystem;
import dev.denfry.promptcritical.sim.core.TimeDomain;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.Objects;
import java.util.SplittableRandom;
import java.util.TreeMap;

/**
 * Электросеть измерения (07 §7.1–7.6, этап 8 M3): двойники устройств мира ({@link GridUnit}) и пролёты ВЛ
 * ({@link LineUnit}) собираются в одну {@link PowerGrid}. Узлы — ключи связных частей кабелей и шин, которые считает
 * мод; класс шины задают генераторы, обмотки трансформаторов, ячейки КРУ и щиты 0,4 кВ (наибольший из них).
 *
 * <p>Любая смена схемы (выводы, устройства, пролёты, касание провода) пересобирает сеть в начале следующего тика:
 * состояние машин, выключателей, двигателей и нагрев переносятся, электрические переходные — нет
 * ({@link PowerGrid#startCold}). Команды игрока (выключатели, возбуждение, пускатели) — прямые вызовы юнитов на
 * серверном потоке между тиками; ход выключателя, начатый до пересборки, завершается мгновенно.
 */
public final class GridSubsystem implements Subsystem, GridEventSink {
    public static final String ID = "power_grid";
    /** Вехи для достижений и маршрута (11): включение на параллельную работу, действие РЗА, отключение АЧР. */
    public static final String SYNC_CLOSED = "promptcritical:sync_closed", RELAY_OPERATED = "promptcritical:relay_operated",
            LOAD_SHED = "promptcritical:load_shed";
    /**
     * Блэкстарт (11 §11.2.2 {@code black_start}, урок 11 «Блэкаут»): после обесточивания острова машина, стоявшая во
     * время блэкаута, снова питает нагрузку его узлов. Тег {@code load_kw} — поднятая нагрузка острова.
     */
    public static final String BLACK_START = "promptcritical:black_start";
    /** Машина ниже этой частоты вращения, о.е., за время блэкаута считается остановленной (пуск «с нуля»). */
    static final double BLACK_START_STOPPED_PU = 0.1;
    /** Поднятый остров несёт хотя бы столько нагрузки, Вт: не ток холостого хода, а принятые потребители. [BALANCE] */
    static final double BLACK_START_MIN_LOAD_W = 10e3;
    /** Фаза SLOW-шага нагрева проводов и трансформаторов. */
    static final int SLOW_PHASE = 5;

    private GridConfig cfg;
    private final NavigableMap<SimId, GridUnit> units = new TreeMap<>();
    private final NavigableMap<Long, LineUnit> lines = new TreeMap<>();
    private final Map<Long, BusId> buses = new HashMap<>();
    private final GridOutputs out = new GridOutputs();
    private final Inputs inputs = new Inputs();
    private final SplittableRandom rng = new SplittableRandom(0x5f3759dfL);
    private PowerGrid grid;
    private boolean dirty = true;
    /** Сеть после пересборки уже сделала шаг: до него напряжения и частоты шин — нули холодного старта, а не замер. */
    private boolean solved;
    private GeneratorUnit[] machineUnits = new GeneratorUnit[0];
    private Object[] branchOwners = new Object[0];
    private ConsumerUnit[] loadUnits = new ConsumerUnit[0];
    /** Владельцы асинхронных машин по индексу сети: {@link MotorUnit} или {@link WindTurbineUnit}. */
    private GridUnit[] motorUnits = new GridUnit[0];
    private GridUnit[] relayOwners = new GridUnit[0];
    /** Номер уставки в {@link GridUnit#relays} у каждого реле сети — для переноса памяти реле через пересборку. */
    private int[] relaySlots = new int[0];
    private final java.util.List<Integer> buildingSlots = new java.util.ArrayList<>();
    private double ambientC = 15, convectionWm2K = 15, solarWPerM;
    private FastContext ctx;
    private int rebuilds;
    /** Узлы, обесточенные блэкаутом и ещё не поднятые; машины, стоявшие за это время (07, {@link #BLACK_START}). */
    private final java.util.Set<Long> blackoutNodes = new java.util.HashSet<>();
    private final java.util.Set<SimId> stoppedInBlackout = new java.util.HashSet<>();
    /** Час суток для графика нагрузки (07 §7.6.4); NaN — график выключен, потребители берут договорную мощность. */
    private double hourOfDay = Double.NaN, profileTimer;
    private final SplittableRandom profileRng = new SplittableRandom(0x6a09e667f3bcc908L);
    /** Шаг пересчёта графика нагрузки, с: шум τ = 10 мин, час суток — минуты реального времени. */
    static final double PROFILE_STEP_S = 1;

    public GridSubsystem(GridConfig cfg) {
        this.cfg = Objects.requireNonNull(cfg, "cfg");
    }

    @Override
    public String id() {
        return ID;
    }

    public GridConfig config() {
        return cfg;
    }

    // ================================================================ двойники

    public GeneratorUnit generator(SimId id) {
        return unit(id, GeneratorUnit.class, () -> new GeneratorUnit(id));
    }

    /** Дизель-генератор §7.11: синхронная машина 750 об/мин со своим дизелем, {@code ratedVa} — её S_ном. */
    public GeneratorUnit dieselGenerator(SimId id, double ratedVa) {
        GeneratorUnit g = unit(id, GeneratorUnit.class, () -> new GeneratorUnit(id));
        g.makeDiesel(ratedVa);
        return g;
    }

    public SwitchUnit switchUnit(SimId id, SwitchUnit.Kind kind) {
        GridUnit u = units.get(id);
        if (u instanceof SwitchUnit s && s.kind == kind) return s;
        return add(new SwitchUnit(id, kind));
    }

    public TransformerUnit transformer(SimId id) {
        return unit(id, TransformerUnit.class, () -> new TransformerUnit(id));
    }

    public MotorUnit motor(SimId id) {
        return unit(id, MotorUnit.class, () -> new MotorUnit(id));
    }

    public ConsumerUnit consumer(SimId id) {
        return unit(id, ConsumerUnit.class, () -> new ConsumerUnit(id));
    }

    public CapacitorBankUnit capacitorBank(SimId id) {
        return unit(id, CapacitorBankUnit.class, () -> new CapacitorBankUnit(id));
    }

    public ArcFurnaceUnit arcFurnace(SimId id) {
        return unit(id, ArcFurnaceUnit.class, () -> new ArcFurnaceUnit(id));
    }

    /** Вход блока питания автоматики от шины 0,4 кВ (этап 9). */
    public AuxSupplyUnit auxSupply(SimId id) {
        return unit(id, AuxSupplyUnit.class, () -> new AuxSupplyUnit(id));
    }

    /** Щиток освещения на шине 0,4 кВ. */
    public LightingBoardUnit lightingBoard(SimId id) {
        return unit(id, LightingBoardUnit.class, () -> new LightingBoardUnit(id));
    }

    /** Зарядный стеллаж ламповой (выпрямители на 0,4 кВ). */
    public LampRackUnit lampRack(SimId id) {
        return unit(id, LampRackUnit.class, () -> new LampRackUnit(id));
    }

    /** Обратимый агрегат ГАЭС. */
    public FeInterfaceUnit feInterface(SimId id) {
        return unit(id, FeInterfaceUnit.class, () -> new FeInterfaceUnit(id));
    }

    /** Солнечный или батарейный инвертор (15 §15.9). */
    public InverterUnit inverter(SimId id) {
        return unit(id, InverterUnit.class, () -> new InverterUnit(id));
    }

    /** Розетка, силовой щит или ИБП машин. */
    public PowerBoardUnit powerBoard(SimId id) {
        return unit(id, PowerBoardUnit.class, () -> new PowerBoardUnit(id));
    }

    public PumpedStorageUnit pumpedStorage(SimId id) {
        return unit(id, PumpedStorageUnit.class, () -> new PumpedStorageUnit(id));
    }

    /** Электродный котёл 6,3 кВ. */
    public ElectrodeBoilerUnit electrodeBoiler(SimId id) {
        return unit(id, ElectrodeBoilerUnit.class, () -> new ElectrodeBoilerUnit(id));
    }

    /** Выпрямительный агрегат электролиза на 6,3 кВ. */
    public RectifierUnit rectifier(SimId id) {
        return unit(id, RectifierUnit.class, () -> new RectifierUnit(id));
    }

    /** Сетевая ВЭУ с асинхронным генератором. */
    public WindTurbineUnit windTurbine(SimId id) {
        return unit(id, WindTurbineUnit.class, () -> new WindTurbineUnit(id));
    }

    public ConnectorUnit connector(SimId id, boolean mediumVoltage) {
        GridUnit u = units.get(id);
        if (u instanceof ConnectorUnit c && c.mediumVoltage == mediumVoltage) return c;
        return add(new ConnectorUnit(id, mediumVoltage));
    }

    /** Двойник устройства; {@code null} — его нет. */
    public GridUnit unit(SimId id) {
        return units.get(id);
    }

    public Collection<GridUnit> units() {
        return Collections.unmodifiableCollection(units.values());
    }

    private <U extends GridUnit> U unit(SimId id, Class<U> type, java.util.function.Supplier<U> create) {
        GridUnit u = units.get(id);
        return type.isInstance(u) ? type.cast(u) : add(create.get());
    }

    private <U extends GridUnit> U add(U u) {
        u.owner = this;
        units.put(u.id, u);
        markDirty();
        return u;
    }

    @Override
    public void onDeviceRemoved(SimId device) {
        if (units.remove(device) != null) markDirty();
        if (lines.values().removeIf(l -> l.a.equals(device) || l.b.equals(device))) markDirty();
    }

    // ================================================================ пролёты ВЛ

    /** Натянуть пролёт между коннекторами {@code a} и {@code b} (ключ — его выбирает мир). */
    public LineUnit putLine(long key, SimId a, SimId b, String conductor, boolean insulated, double lengthM) {
        LineUnit l = new LineUnit(key, a, b, conductor, insulated, lengthM);
        LineUnit old = lines.put(key, l);
        if (old != null) {
            l.carried = old.carried;
            l.touchAt = old.touchAt;
        }
        markDirty();
        return l;
    }

    public void removeLine(long key) {
        if (lines.remove(key) != null) markDirty();
    }

    public LineUnit line(long key) {
        return lines.get(key);
    }

    public Collection<LineUnit> lines() {
        return Collections.unmodifiableCollection(lines.values());
    }

    /** Блок в габарите пролёта (точка вдоль пролёта 0…1) или NaN — габарит свободен. */
    public void setLineTouch(long key, double at) {
        LineUnit l = lines.get(key);
        if (l == null) return;
        boolean was = l.touching(), now = !Double.isNaN(at);
        if (was == now && (!now || Math.abs(l.touchAt - at) < 1e-9)) return;
        l.touchAt = at;
        if (!l.insulated) markDirty();
    }

    /**
     * Молния в пролёт (§7.15.1): перекрытие изоляции — однофазное КЗ, самоустраняющееся с вероятностью
     * {@code grid.ar_success_lightning} (гаснет в бестоковую паузу АПВ). {@code false} — пролёт не в сети.
     */
    public boolean strikeLine(long key, double at) {
        return strikeLine(key, at, Lightning.Stroke.PHASE, Double.POSITIVE_INFINITY, 0, 0) != null;
    }

    /** Удар молнии и его последствия (§7.15.1): ток, перекрытие пролёта, трансформаторы, пробитые волной. */
    public record Strike(double currentKa, Lightning.Outcome outcome, List<SimId> burntTransformers) {
    }

    /**
     * Удар в пролёт {@code key} или рядом с ним: ток — по распределению IEEE Std 1243, перенапряжение и перекрытие —
     * {@link Lightning#stroke}. Перекрытие — однофазное КЗ, самоустраняющееся с вероятностью
     * {@code grid.ar_success_lightning}. Волна уходит к концам пролёта: трансформатор, подключённый к узлу конца, без ОПН
     * пробивается с вероятностью min(1, U/BIL − 0,8), с ОПН волна срезана до 2,75 U_ф,max. {@code null} — пролёт не в сети.
     */
    public Strike strikeLine(long key, double at, Lightning.Stroke kind, double groundOhm, double heightM, double distanceM) {
        LineUnit l = lines.get(key);
        if (l == null || l.branch == null || !ready()) return null;
        double iKa = Lightning.currentKa(Math.max(1e-9, rng.nextDouble()));
        VoltageClass vc = lineClass(l);
        Lightning.Outcome o = Lightning.stroke(iKa, kind, Lightning.lineCfoKv(vc), groundOhm, heightM, distanceM);
        if (o.flashover()) {
            boolean selfClearing = rng.nextDouble() < cfg.arSuccessLightning();
            grid.applyBranchFault(l.branch, Math.max(0.01, Math.min(0.99, at)), FaultType.SINGLE_LINE_GROUND, 0, selfClearing);
        }
        List<SimId> burnt = new ArrayList<>();
        if (o.surgeKv() > 0 && !Double.isNaN(vc.bilKv)) {
            for (SimId end : List.of(l.a, l.b)) {
                GridUnit c = units.get(end);
                if (c == null || c.node(0) == GridUnit.NO_NODE) continue;
                for (GridUnit u : units.values()) {
                    if (!(u instanceof TransformerUnit t) || t.damaged() || t.node(0) != c.node(0)) continue;
                    double surge = t.arrester() ? Math.min(o.surgeKv(), Lightning.arresterLimitKv(vc)) : o.surgeKv();
                    if (rng.nextDouble() < Lightning.transformerBreakdownProbability(surge, vc.bilKv)) {
                        t.breakDown();
                        burnt.add(t.id());
                    }
                }
            }
        }
        return new Strike(iKa, o, burnt);
    }

    /** Класс напряжения пролёта: по соединителям его концов (6 кВ или 0,4 кВ). */
    private VoltageClass lineClass(LineUnit l) {
        return units.get(l.a) instanceof ConnectorUnit c && c.mediumVoltage || units.get(l.b) instanceof ConnectorUnit d && d.mediumVoltage
                ? VoltageClass.MV_6_3 : VoltageClass.LV_0_4;
    }

    /** Температура провода пролёта, °C. */
    public double lineTemperatureC(long key) {
        LineUnit l = lines.get(key);
        if (l == null) return 20;
        if (l.branch != null && ready()) return grid.branchTemperatureC(l.branch);
        return l.carried != null ? l.carried[4] : 20;
    }

    public double lineCurrentA(long key) {
        LineUnit l = lines.get(key);
        return l != null && l.branch != null && ready() ? grid.branchCurrentA(l.branch) : 0;
    }

    /** Погода для нагрева проводов: температура воздуха, теплоотдача (ветер, дождь), солнце. */
    public void setWeather(double ambientC, double convectionWm2K, double solarWPerM) {
        this.ambientC = ambientC;
        this.convectionWm2K = convectionWm2K;
        this.solarWPerM = solarWPerM;
        if (grid != null) grid.setWeather(ambientC, convectionWm2K, solarWPerM);
    }

    // ================================================================ состояние сети

    void markDirty() {
        dirty = true;
    }

    /**
     * Сеть собрана хотя бы раз: юниты читают и командуют ей напрямую. Пока новая схема ждёт пересборки (до
     * следующего FAST-шага), это прежняя сеть: её индексы согласованы с юнитами до самой пересборки, а команды
     * переносятся в новую через {@link GridUnit#capture}. Иначе любая постройка в измерении на тик показывала все
     * выключатели отключёнными, а токи и напряжения — нулевыми.
     */
    public boolean ready() {
        return grid != null;
    }

    /** Напряжения и частоты шин — замер, а не нули только что пересобранной сети. */
    boolean solved() {
        return grid != null && solved;
    }

    /** Модель сети (тесты и отладка); {@code null} до первой сборки. */
    public PowerGrid grid() {
        return grid;
    }

    /** Сколько раз сеть пересобиралась. */
    public int rebuilds() {
        return rebuilds;
    }

    BusId busOf(long node) {
        return buses.get(node);
    }

    /** Двигатели и потребители на острове узла {@code node} (по включённым ветвям, а не по напряжению). */
    List<GridUnit> loadsOnIsland(long node) {
        List<GridUnit> out = new ArrayList<>();
        BusId at = ready() ? buses.get(node) : null;
        if (at == null) return out;
        int island = grid.islandOf(at);
        for (GridUnit u : units.values()) {
            if (!(u instanceof MotorUnit || u instanceof ConsumerUnit)) continue;
            BusId b = buses.get(u.node(0));
            if (b != null && grid.islandOf(b) == island) out.add(u);
        }
        return out;
    }

    // ================================================================ диспетчер (07 §7.6.6, pc_grid §7.17.4)

    /** Шина для диспетчера: номер, подпись, класс напряжения, напряжение, угол, частота, остров. */
    public record BusInfo(int id, String label, double kv, double voltageV, double angleRad, double frequencyHz, int island) {
    }

    /** Ветвь для диспетчера: концы, мощность и ток с конца from, замкнута ли. */
    public record BranchInfo(int id, int from, int to, double powerW, double currentA, boolean closed) {
    }

    /** Острова сети (пусто, пока сеть не собрана). */
    public java.util.List<IslandView> islandViews() {
        java.util.List<IslandView> out = new ArrayList<>();
        if (!ready()) return out;
        for (int i = 0; i < grid.islandCount(); i++) out.add(grid.island(i));
        return out;
    }

    /**
     * Источники островов по виду (07 §7.7.1, 15 §15.9.3), по номеру острова, как {@link #islandViews}. Экспорт —
     * замеренная мощность в сеть ({@link PowerGrid#loadPowerW}), а не задание: отключённый окном шкаф не в счёте.
     * Инвертор с синтетической инерцией ($H_{синт}$ &gt; 0) в долю без инерции не входит.
     */
    public java.util.List<SourceMix> sourceMixes() {
        if (!ready()) return java.util.List.of();
        int n = grid.islandCount();
        double[] fe = new double[n], low = new double[n];
        for (GridUnit u : units.values()) {
            LoadId load;
            boolean isFe;
            if (u instanceof FeInterfaceUnit f) {
                load = f.load;
                isFe = true;
            } else if (u instanceof InverterUnit v) {
                if (v.source != null && v.source.syntheticH() > 0) continue;
                load = v.load;
                isFe = false;
            } else continue;
            BusId b = load == null ? null : buses.get(u.node(0));
            if (b == null) continue;
            int island = grid.islandOf(b);
            double w = Math.max(0, -grid.loadPowerW(load));
            if (isFe) fe[island] += w;
            low[island] += w;
        }
        java.util.List<SourceMix> out = new ArrayList<>(n);
        for (int i = 0; i < n; i++) out.add(new SourceMix(fe[i], low[i], grid.islandSupplyW(i)));
        return out;
    }

    public java.util.List<BusInfo> busInfos() {
        java.util.List<BusInfo> out = new ArrayList<>();
        if (!ready()) return out;
        for (int i = 0; i < grid.busCount(); i++) {
            BusId b = new BusId(i);
            out.add(new BusInfo(i, grid.busLabel(b), grid.busVoltageV(b) / 1e3 / Math.max(1e-9, grid.busVoltagePu(b) > 0 ? grid.busVoltagePu(b) : 1),
                    grid.busVoltageV(b), grid.busAngleRad(b), grid.busFrequencyHz(b), grid.islandOf(b)));
        }
        return out;
    }

    public java.util.List<BranchInfo> branchInfos() {
        java.util.List<BranchInfo> out = new ArrayList<>();
        if (!ready()) return out;
        for (int i = 0; i < grid.branchCount(); i++) {
            BranchId k = new BranchId(i);
            BusId[] e = grid.branchEnds(k);
            boolean c = grid.branchClosed(k);
            out.add(new BranchInfo(i, e[0].index(), e[1].index(), c ? grid.branchPowerFromW(k) : 0, c ? grid.branchCurrentA(k) : 0, c));
        }
        return out;
    }

    /** Час суток MC для суточного графика нагрузки (07 §7.6.4); NaN выключает график. */
    public void setHourOfDay(double hour) {
        hourOfDay = hour;
    }

    public double hourOfDay() {
        return hourOfDay;
    }

    /** Прогноз графика на час {@code hour}: $\hat p(h)\,k_T$ при текущей погоде, доли договорной мощности. */
    public double forecastFactor(double hour) {
        return Double.isNaN(hour) ? 1 : DailyLoadProfile.shape(hour) * DailyLoadProfile.temperatureFactor(ambientC);
    }

    /** Суточный график: раз в {@link #PROFILE_STEP_S} новая мощность NPC-потребителей $P_{дог}\hat p(h)k_T(1+\xi)$. */
    private void profile(double dt) {
        if (Double.isNaN(hourOfDay)) return;
        profileTimer += dt;
        if (profileTimer < PROFILE_STEP_S) return;
        double step = profileTimer;
        profileTimer = 0;
        double base = forecastFactor(hourOfDay);
        for (GridUnit u : units.values()) {
            if (!(u instanceof ConsumerUnit c) || !Double.isNaN(c.machineW)) continue;
            c.xi = DailyLoadProfile.noiseStep(c.xi, step, profileRng);
            double f = Math.max(0, base * (1 + c.xi));
            if (Math.abs(f - c.profileFactor) <= 0.005) continue;
            c.profileFactor = f;
            if (c.load != null && ready()) grid.setLoadPowerW(c.load, c.targetW());
        }
    }

    /** Заявленная нагрузка потребителей сети, Вт (договорная, без суточного графика). */
    public double contractedLoadW() {
        double w = 0;
        for (GridUnit u : units.values()) if (u instanceof ConsumerUnit c && c.switchedOn()) w += c.demandW();
        return w;
    }

    GridUnit unitById(SimId id) {
        return units.get(id);
    }

    /** Линейное напряжение узла, В (0 — без источника или узла нет в сети). */
    public double voltageV(long node) {
        BusId b = ready() ? buses.get(node) : null;
        return b == null ? 0 : grid.busVoltageV(b);
    }

    public double frequencyHz(long node) {
        BusId b = ready() ? buses.get(node) : null;
        return b == null ? 0 : grid.busFrequencyHz(b);
    }

    SplittableRandom random() {
        return rng;
    }

    /** Выключатель (не разъединитель) на общем узле с {@code d} включён — оперативная блокировка (§7.4.6). */
    boolean adjacentBreakerClosed(SwitchUnit d) {
        for (GridUnit u : units.values()) {
            if (!(u instanceof SwitchUnit s) || s == d) continue;
            if (s.kind != SwitchUnit.Kind.MV_BREAKER && s.kind != SwitchUnit.Kind.LV_BREAKER) continue;
            boolean shared = false;
            for (int t = 0; t < 2; t++) {
                long n = s.node(t);
                shared |= n != GridUnit.NO_NODE && (n == d.node(0) || n == d.node(1));
            }
            if (shared && s.closed()) return true;
        }
        return false;
    }

    // ================================================================ тик

    @Override
    public void stepFast(FastContext ctx) {
        this.ctx = ctx;
        if (dirty) rebuild();
        double dt = ctx.dt();
        long tick = ctx.tick();
        for (GridUnit u : units.values()) {
            if (u instanceof GeneratorUnit g) g.beforeTick(grid, dt, tick);
            else if (u instanceof WindTurbineUnit w) w.beforeTick(grid, dt);
            else if (u instanceof PumpedStorageUnit s) s.beforeTick(grid, dt);
            else if (u instanceof FeInterfaceUnit f) f.beforeTick(grid, dt);
            else if (u instanceof PowerBoardUnit p) p.beforeTick(grid, dt);
            else if (u instanceof MotorUnit m) m.beforeTick(grid, dt);
            else if (u instanceof InverterUnit i) i.beforeTick(grid, dt);
            else if (u instanceof ElectrodeBoilerUnit e) e.beforeTick(grid, dt);
        }
        profile(dt);
        if (grid.busCount() > 0) {
            grid.stepFast(dt, inputs, out);
            solved = true;
            grid.drainEvents(this);
            if (!blackoutNodes.isEmpty()) blackStart(tick);
            if (ctx.clock().due(TimeDomain.SLOW, SLOW_PHASE)) grid.stepSlow(ctx.clock().slowDtPhys());
            for (GridUnit u : units.values()) if (u instanceof SwitchUnit s) s.meter(grid, dt);
        }
        this.ctx = null;
    }

    /** Итоги последнего тика (баланс мощности, острова). */
    public GridOutputs outputs() {
        return out;
    }

    private void rebuild() {
        // память реле (выдержки МТЗ, циклы АПВ, защёлки АЧР) переживает пересборку: иначе любая постройка в
        // измерении обнуляла все идущие выдержки защит
        Map<GridUnit, Map<Integer, Map.Entry<RelaySetting, RelayState>>> carried = new java.util.IdentityHashMap<>();
        if (grid != null) {
            for (GridUnit u : units.values()) u.capture(grid);
            for (LineUnit l : lines.values()) l.capture(grid);
            for (int r = 0; r < relayOwners.length; r++) {
                GridUnit u = relayOwners[r];
                int slot = relaySlots[r];
                if (slot < u.relays.size())
                    carried.computeIfAbsent(u, x -> new java.util.HashMap<>())
                            .put(slot, Map.entry(u.relays.get(slot), grid.relayState(new RelayId(r))));
            }
        }
        buildingSlots.clear();
        for (GridUnit u : units.values()) u.unbind();
        for (LineUnit l : lines.values()) l.branch = null;
        grid = new PowerGrid(cfg);
        grid.setRandomSeed(rng.nextLong());
        buses.clear();
        TreeMap<Long, VoltageClass> defined = new TreeMap<>(), fallback = new TreeMap<>();
        for (GridUnit u : units.values()) {
            for (int t = 0; t < u.terminals(); t++) {
                long n = u.node(t);
                if (n == GridUnit.NO_NODE) continue;
                classify(u.definesClass(t) ? defined : fallback, n, u.terminalClass(t));
            }
        }
        fallback.putAll(defined);
        for (Map.Entry<Long, VoltageClass> e : fallback.entrySet())
            buses.put(e.getKey(), grid.addBus(e.getValue(), Long.toHexString(e.getKey())));
        Build b = new Build(grid, cfg, buses);
        for (GridUnit u : units.values()) u.build(b);
        for (LineUnit l : lines.values()) {
            l.classMismatch = false;
            if (l.broken || !(units.get(l.a) instanceof ConnectorUnit ca) || !(units.get(l.b) instanceof ConnectorUnit cb))
                continue;
            long na = ca.node(0), nb = cb.node(0);
            if (na == GridUnit.NO_NODE || nb == GridUnit.NO_NODE || na == nb) continue;
            VoltageClass va = fallback.get(na), vb = fallback.get(nb);
            if (va != vb) {
                l.classMismatch = true;
                continue;
            }
            l.build(b, va, buses.get(na), buses.get(nb));
        }
        for (GridUnit u : units.values()) mountRelays(b, u, carried.get(u));
        grid.setWeather(ambientC, convectionWm2K, solarWPerM);
        grid.startCold();
        machineUnits = b.machines.toArray(new GeneratorUnit[0]);
        branchOwners = b.branches.toArray();
        loadUnits = b.loads.toArray(new ConsumerUnit[0]);
        motorUnits = b.motors.toArray(new GridUnit[0]);
        relayOwners = b.relays.toArray(new GridUnit[0]);
        relaySlots = buildingSlots.stream().mapToInt(Integer::intValue).toArray();
        dirty = false;
        solved = false;
        rebuilds++;
    }

    private static void classify(Map<Long, VoltageClass> m, long node, VoltageClass vc) {
        m.merge(node, vc, (x, y) -> x.volts >= y.volts ? x : y);
    }

    private void mountRelays(Build b, GridUnit u, Map<Integer, Map.Entry<RelaySetting, RelayState>> carried) {
        for (int i = 0; i < u.relays.size(); i++) {
            RelaySetting s = u.relays.get(i);
            ProtectionRelay relay = s.toRelay(cfg);
            RelayMount mount = mount(u, s);
            if (relay == null || mount == null) continue;
            try {
                RelayId id = grid.addRelay(relay, mount);
                b.relays.add(u);
                buildingSlots.add(i);
                Map.Entry<RelaySetting, RelayState> old = carried == null ? null : carried.get(i);
                if (old != null && old.getKey().equals(s)) grid.relayState(id).carryFrom(old.getValue());
            } catch (IllegalArgumentException | IllegalStateException e) {
                // модуль не применим к присоединению: в шкафу он стоит, но не работает
            }
        }
    }

    private RelayMount mount(GridUnit u, RelaySetting s) {
        switch (u) {
            case SwitchUnit sw -> {
                if (sw.branch == null || s.kind().consumerOnly()) return null;
                if (sw.kind != SwitchUnit.Kind.MV_BREAKER && sw.kind != SwitchUnit.Kind.LV_BREAKER) return null;
                if (s.kind() == RelaySetting.Kind.REVERSE_POWER) {
                    for (GridUnit o : units.values()) {
                        if (o instanceof GeneratorUnit g && g.machine != null
                                && (g.node(0) == sw.node(1) || g.node(0) == sw.node(0)))
                            return new RelayMount.Generator(g.machine, sw.branch);
                    }
                    return null;
                }
                return new RelayMount.Feeder(sw.branch, true);
            }
            case MotorUnit m -> {
                return m.motor == null ? null : new RelayMount.Motor(m.motor);
            }
            case ConsumerUnit c -> {
                return c.load == null || s.kind() == RelaySetting.Kind.THERMAL ? null : new RelayMount.Load(c.load);
            }
            default -> {
                return null;
            }
        }
    }

    // ================================================================ события сети

    @Override
    public void syncClosed(SyncClosing c) {
        GeneratorUnit g = c.machine() < machineUnits.length ? machineUnits[c.machine()] : null;
        if (g == null) return;
        g.lastSync = c;
        g.syncCount++;
        g.pendingShockW += c.createShockW();
        if (ctx == null) return;
        Severity sev = c.result() == SyncResult.OK ? Severity.INFO : Severity.WARNING;
        ctx.events().journal(ctx.tick(), g.id, sev, String.format(java.util.Locale.ROOT,
                "generator synchronized: angle %.0f deg, slip %.3f Hz, torque %.2f pu, %s",
                Math.toDegrees(c.scope().angleRad()), c.scope().slipHz(), c.torquePu(), c.result()));
        ctx.events().milestone(ctx.tick(), g.id, SYNC_CLOSED, c.result().name().toLowerCase(java.util.Locale.ROOT),
                c.torquePu());
    }

    @Override
    public void islandDeenergized(int island) {
        for (Map.Entry<Long, BusId> e : buses.entrySet()) if (grid.islandOf(e.getValue()) == island) blackoutNodes.add(e.getKey());
    }

    /** Блэкстарт: остановленная за блэкаут машина в сети снова питает нагрузку острова с обесточенными узлами. */
    private void blackStart(long tick) {
        for (GridUnit u : units.values()) {
            if (!(u instanceof GeneratorUnit g)) continue;
            if (g.speedPu() < BLACK_START_STOPPED_PU) stoppedInBlackout.add(g.id);
            BusId bus = buses.get(g.node(0));
            if (g.machine == null || bus == null || !stoppedInBlackout.contains(g.id) || !grid.machineOnline(g.machine)) continue;
            int isl = grid.islandOf(bus);
            IslandView v = grid.island(isl);
            if (!v.energized() || v.loadW() < BLACK_START_MIN_LOAD_W) continue;
            boolean restores = false;
            for (long n : blackoutNodes) {
                BusId b = buses.get(n);
                if (b != null && grid.islandOf(b) == isl) {
                    restores = true;
                    break;
                }
            }
            if (!restores) continue;
            blackoutNodes.clear();
            stoppedInBlackout.clear();
            if (ctx != null) {
                ctx.events().journal(tick, g.id, Severity.INFO, String.format(java.util.Locale.ROOT,
                        "black start: island restored, %.0f kW", v.loadW() / 1e3));
                ctx.events().milestone(tick, g.id, BLACK_START, "load_kw", v.loadW() / 1e3);
            }
            return;
        }
    }

    @Override
    public void relayOperated(int relay, ProtectionFunction function) {
        GridUnit u = relay < relayOwners.length ? relayOwners[relay] : null;
        if (u == null) return;
        if (u instanceof SwitchUnit s) s.trips++;
        if (ctx == null) return;
        ctx.events().journal(ctx.tick(), u.id, Severity.WARNING, "protection " + function + " operated");
        ctx.events().milestone(ctx.tick(), u.id, RELAY_OPERATED, function.name(), 1);
    }

    @Override
    public void loadSwitched(int load, boolean connected) {
        ConsumerUnit c = load < loadUnits.length ? loadUnits[load] : null;
        if (c == null) return;
        if (connected) {
            c.shed = false;
            return;
        }
        c.shed = true;
        c.shedCount++;
        if (ctx != null) ctx.events().milestone(ctx.tick(), c.id, LOAD_SHED, "ufls", c.demandW() / 1e3);
    }

    @Override
    public void conductorBroken(int branch) {
        if (branch < branchOwners.length && branchOwners[branch] instanceof LineUnit l) {
            l.broken = true;
            markDirty();
            if (ctx != null) ctx.events().journal(ctx.tick(), l.a, Severity.WARNING, "overhead conductor annealed and broke");
        }
    }

    @Override
    public void insulationBreakdown(int bus) {
        if (ctx != null) ctx.events().journal(ctx.tick(), SimId.NONE, Severity.CRITICAL,
                "insulation breakdown on bus " + grid.busLabel(new BusId(bus)) + ": equipment of a lower voltage class");
    }

    @Override
    public void poleSlip(int machine) {
        GeneratorUnit g = machine < machineUnits.length ? machineUnits[machine] : null;
        if (g != null && ctx != null) ctx.events().journal(ctx.tick(), g.id, Severity.WARNING, "pole slip: generator out of step");
    }

    @Override
    public void breakerStateChanged(int branch, BreakerState state) {
        if (state == BreakerState.FAILED_TO_INTERRUPT && ctx != null && branch < branchOwners.length
                && branchOwners[branch] instanceof GridUnit u)
            ctx.events().journal(ctx.tick(), u.id, Severity.CRITICAL, "breaker failed to interrupt the fault current");
    }

    /** Входы тика от Create: мощность вала генераторов, момент нагрузки двигателей. Без аллокаций. */
    private final class Inputs implements GridInputs {
        @Override
        public double createShaftPowerW(int machine) {
            GeneratorUnit g = machine < machineUnits.length ? machineUnits[machine] : null;
            return g == null ? 0 : g.shaftPower(grid.omega[machine]);
        }

        @Override
        public double motorLoadTorquePu(int motor) {
            GridUnit u = motor < motorUnits.length ? motorUnits[motor] : null;
            if (u instanceof MotorUnit m) return m.loadTorquePu();
            if (u instanceof WindTurbineUnit w) return w.loadTorquePu();
            return 0;
        }
    }

    /** Сборка сети: юниты добавляют элементы и регистрируют их для событий. */
    static final class Build {
        final PowerGrid grid;
        final GridConfig cfg;
        private final Map<Long, BusId> buses;
        final List<GeneratorUnit> machines = new ArrayList<>();
        final List<Object> branches = new ArrayList<>();
        final List<ConsumerUnit> loads = new ArrayList<>();
        final List<GridUnit> motors = new ArrayList<>();
        final List<GridUnit> relays = new ArrayList<>();

        Build(PowerGrid grid, GridConfig cfg, Map<Long, BusId> buses) {
            this.grid = grid;
            this.cfg = cfg;
            this.buses = buses;
        }

        BusId bus(long node) {
            return Objects.requireNonNull(buses.get(node), "node");
        }

        void machine(MachineId id, GeneratorUnit u) {
            put(machines, id.index(), u);
        }

        void branch(BranchId id, Object owner) {
            put(branches, id.index(), owner);
        }

        void load(LoadId id, ConsumerUnit u) {
            put(loads, id.index(), u);
        }

        void motor(MotorId id, GridUnit u) {
            put(motors, id.index(), u);
        }

        private static <T> void put(List<T> list, int index, T value) {
            while (list.size() <= index) list.add(null);
            list.set(index, value);
        }
    }

    // ================================================================ конфиг и сохранение

    @Override
    public void onConfigReload(SimConfig config) {
        GridConfig next = config.section(GridConfig.class, cfg);
        if (!next.equals(cfg)) {
            cfg = next;
            markDirty();
        }
    }

    @Override
    public void save(StateWriter w) {
        if (grid != null) {
            for (GridUnit u : units.values()) u.capture(grid);
            for (LineUnit l : lines.values()) l.capture(grid);
        }
        w.putDouble("ambient_c", ambientC);
        w.putDouble("convection", convectionWm2K);
        w.putDouble("solar", solarWPerM);
        w.putInt("units", units.size());
        int i = 0;
        for (GridUnit u : units.values()) {
            w.beginObject("u" + i++);
            w.putLong("id", u.id.raw());
            w.putString("type", typeOf(u));
            u.save(w);
            w.endObject();
        }
        w.putInt("lines", lines.size());
        i = 0;
        for (LineUnit l : lines.values()) {
            w.beginObject("l" + i++);
            l.save(w);
            w.endObject();
        }
    }

    private static String typeOf(GridUnit u) {
        return switch (u) {
            case GeneratorUnit g -> "generator";
            case SwitchUnit s -> "switch:" + s.kind.name();
            case TransformerUnit t -> "transformer";
            case MotorUnit m -> "motor";
            case ConsumerUnit c -> "consumer";
            case CapacitorBankUnit c -> "capacitor_bank";
            case ArcFurnaceUnit a -> "arc_furnace";
            case ConnectorUnit c -> c.mediumVoltage ? "connector:mv" : "connector:lv";
            case AuxSupplyUnit a -> "aux_supply";
            case LightingBoardUnit l -> "lighting_board";
            case WindTurbineUnit w -> "wind_turbine";
            case LampRackUnit r -> "lamp_rack";
            case PumpedStorageUnit s -> "pumped_storage";
            case ElectrodeBoilerUnit e -> "electrode_boiler";
            case RectifierUnit r -> "rectifier";
            case FeInterfaceUnit f -> "fe_interface";
            case PowerBoardUnit p -> "power_board";
            case InverterUnit i -> "inverter";
        };
    }

    @Override
    public void load(StateReader r) {
        units.clear();
        lines.clear();
        grid = null;
        dirty = true;
        ambientC = r.optDouble("ambient_c", 15);
        convectionWm2K = r.optDouble("convection", 15);
        solarWPerM = r.optDouble("solar", 0);
        int n = r.optInt("units", 0);
        for (int i = 0; i < n; i++) {
            r.beginObject("u" + i);
            SimId id = new SimId(r.getLong("id"));
            String type = r.getString("type");
            GridUnit u = switch (type) {
                case "generator" -> new GeneratorUnit(id);
                case "transformer" -> new TransformerUnit(id);
                case "motor" -> new MotorUnit(id);
                case "consumer" -> new ConsumerUnit(id);
                case "capacitor_bank" -> new CapacitorBankUnit(id);
                case "arc_furnace" -> new ArcFurnaceUnit(id);
                case "connector:mv" -> new ConnectorUnit(id, true);
                case "connector:lv" -> new ConnectorUnit(id, false);
                case "aux_supply" -> new AuxSupplyUnit(id);
                case "lighting_board" -> new LightingBoardUnit(id);
                case "wind_turbine" -> new WindTurbineUnit(id);
                case "lamp_rack" -> new LampRackUnit(id);
                case "pumped_storage" -> new PumpedStorageUnit(id);
                case "electrode_boiler" -> new ElectrodeBoilerUnit(id);
                case "rectifier" -> new RectifierUnit(id);
                case "fe_interface" -> new FeInterfaceUnit(id);
                case "power_board" -> new PowerBoardUnit(id);
                case "inverter" -> new InverterUnit(id);
                default -> type.startsWith("switch:") ? new SwitchUnit(id, SwitchUnit.Kind.valueOf(type.substring(7))) : null;
            };
            if (u != null) {
                u.load(r);
                u.owner = this;
                units.put(id, u);
            }
            r.endObject();
        }
        int nl = r.optInt("lines", 0);
        for (int i = 0; i < nl; i++) {
            r.beginObject("l" + i);
            LineUnit l = LineUnit.load(r);
            lines.put(l.key, l);
            r.endObject();
        }
    }
}
