package dev.denfry.promptcritical.sim.automation.sis;

import dev.denfry.promptcritical.sim.core.StateReader;
import dev.denfry.promptcritical.sim.core.StateWriter;
import java.util.ArrayList;
import java.util.List;

/**
 * Логический блок ПАЗ (противоаварийной автоматической защиты, SIS по IEC 61511): три аналоговых датчика 4–20 мА,
 * голосование MooN, выход «снятием питания» (de-energize to trip), диагностика линии, байпас и квитирование.
 *
 * <p>Принципы, которые и делают систему защитной, а не просто ещё одним регулятором:
 * <ul>
 *   <li>Отказ в безопасную сторону: пропало 24 В — реле отпадает и защита срабатывает; канал с током вне
 *       3,6…20,8 мА (NAMUR NE 43: обрыв, КЗ, отказ датчика) голосует «за останов».</li>
 *   <li>Срабатывание защёлкивается: снять его может только квитирование, и только когда все каналы снова исправны и
 *       ниже уставки с гистерезисом — защита не перезапускает процесс сама.</li>
 *   <li>Байпас (на время проверки датчика) держит выход во взведённом состоянии, но зажигает сигнализацию и
 *       копит своё время: это записывается и видно на щите.</li>
 * </ul>
 *
 * <p>Голосование k-из-n по исправным и неисправным каналам: неисправный канал считается голосом за останов, поэтому
 * 2oo3 с одним отказавшим датчиком работает как 1oo2 из оставшихся (типовая деградация).
 */
public final class SisLogic {
    /** Пределы исправной линии по NAMUR NE 43, мА. */
    public static final double FAULT_LOW_MA = 3.6, FAULT_HIGH_MA = 20.8;
    /** Гистерезис возврата, мА. */
    public static final double RETURN_MA = 0.2;
    public static final int CHANNELS = 3;

    /** Схема голосования: сколько голосов нужно ({@code k}) из скольких каналов ({@code n}). */
    public enum Voting {
        ONE_OO_ONE(1, 1), ONE_OO_TWO(1, 2), TWO_OO_TWO(2, 2), TWO_OO_THREE(2, 3);

        public final int k, n;

        Voting(int k, int n) {
            this.k = k;
            this.n = n;
        }
    }

    /** Состояние защиты для щита и журнала. */
    public enum State { NORMAL, TRIPPED, BYPASSED, OFF }

    /**
     * Наибольшая длительность одного байпаса, с: смена, 8 ч (03d §3d.6.5, {@code sis.bypass_max_s = 28800} [BALANCE]).
     * Дальше байпас просрочен: сигнализация P1 «БАЙПАС ПРОСРОЧЕН», но сам он не снимается — ключ держит (§3d.6.4).
     */
    public static final double BYPASS_MAX_S = 28800;

    /** Глубина регистратора последовательности событий и журнала проверок (03d §3d.14.2: {@code getEventLog(n)}, n ≤ 256). */
    public static final int SOE_SIZE = 256, PROOF_LOG_SIZE = 32;

    /**
     * Покрытие проверки (PTC) по таблице 03d §3d.6.8: имитация на датчике (шаг 2) выявляет 0,9 его скрытых опасных
     * отказов, срабатывание логики от неё (шаг 3) — 0,99.
     */
    public static final double PTC_SENSOR = 0.9, PTC_LOGIC = 0.99;

    /** Вид записи регистратора последовательности событий (SOE). */
    public enum SoeKind { CHANNEL, TRIP, RESET, BYPASS, TEST, FAULT }

    /** Состояние канала по 03d §3d.6.4; байпас и проверка у этого блока — состояния функции, а не канала. */
    public enum ChannelState { OK, TRIP, FAULT }

    /**
     * Обнаруженный отказ канала по NAMUR NE 43 (03d §3d.14.7 {@code pc_sis_fault}): ток ниже 3,6 мА — обрыв линии,
     * выше 20,8 мА — датчик сам выставил ток отказа или линия закорочена (обнаруженный опасный отказ, λ_DD).
     */
    public enum FaultKind { LINE_OPEN, DD }

    /** Чем вызвано срабатывание: голосованием каналов или пропажей питания шкафа (fail-safe, §3d.6.4). */
    public enum TripCause { VOTE, POWER_LOSS }

    /**
     * Запись регистратора. {@code t} — часы блока, с; {@code channel} — 0…2 или −1 (не канальное событие);
     * {@code value} — ток канала, мА (CHANNEL, FAULT, TRIP по первопричине) или покрытие проверки PTC после этого
     * шага, 0…1 (TEST, см. {@link #PTC_SENSOR});
     * {@code code} — порядковый номер {@link ChannelState} (CHANNEL), {@link TripCause} (TRIP), {@link FaultKind}
     * (FAULT), {@link ProofResult} (TEST), 1/0/2 — байпас вкл/выкл/просрочен (BYPASS) и 1/0 — сброс принят/запрещён (RESET);
     * {@code step} — шаг проверки 03d §3d.6.8 (TEST), иначе 0.
     */
    public record SoeEntry(long seq, double t, SoeKind kind, int channel, double value, int code, int step) {
        /** Расшифровка {@code code} строкой для журнала и Lua. */
        public String detail() {
            return switch (kind) {
                case CHANNEL -> name(ChannelState.values(), code);
                case TRIP -> name(TripCause.values(), code);
                case FAULT -> name(FaultKind.values(), code);
                case TEST -> name(ProofResult.values(), code);
                case BYPASS -> code == 2 ? "EXPIRED" : code == 1 ? "ON" : "OFF";
                case RESET -> code == 1 ? "ACCEPTED" : "DENIED";
            };
        }

        private static String name(Enum<?>[] values, int code) {
            return code >= 0 && code < values.length ? values[code].name() : "UNKNOWN";
        }
    }

    /**
     * Запись журнала проверок (03d §3d.14.2 {@code getProofTests}): кто и когда закрыл проверку, итог, покрытие PTC
     * датчиков и логики (03d §3d.6.8, у полной проверки меньше 1) и маска каналов, где найден отказ.
     */
    public record ProofRecord(double t, String by, ProofResult result, double coverage, int findings) {
    }

    private boolean tripped, bypass;
    private double bypassS;
    /** Текущий байпас: время с поворота ключа, с; просрочен ли; кто и каким ключом его поставил или снял (03c §3c.2.6). */
    private double bypassOnS;
    private boolean bypassOverdue;
    private String bypassBy = "", bypassKey = "";
    private int trips;
    private final boolean[] channelFault = new boolean[CHANNELS], channelDemand = new boolean[CHANNELS];
    // периодическая проверка (03d §3d.6.8)
    private double sinceTestH;
    private int proofTests, proofTestsOnTime, testedMask, failedMask;
    private boolean testing;
    // регистратор последовательности событий и журнал проверок (03d §3d.14.2)
    private double clockS;
    private long soeSeq;
    private final double[] soeT = new double[SOE_SIZE], soeValue = new double[SOE_SIZE];
    private final int[] soeKind = new int[SOE_SIZE], soeChannel = new int[SOE_SIZE], soeCode = new int[SOE_SIZE],
            soeStep = new int[SOE_SIZE];
    /** Состояние канала ({@link ChannelState}) и момент, когда он ушёл из OK, с часов блока (NaN — в норме). */
    private final int[] chState = new int[CHANNELS];
    private final double[] chOnsetS = {Double.NaN, Double.NaN, Double.NaN};
    private int firstOut = -1;
    private boolean resetPrev;
    /** Схема последнего шага — для покрытия при прерывании проверки. */
    private Voting lastVoting = Voting.TWO_OO_THREE;
    private int proofLogged;
    private final double[] proofT = new double[PROOF_LOG_SIZE], proofCoverage = new double[PROOF_LOG_SIZE];
    private final int[] proofResult = new int[PROOF_LOG_SIZE], proofFindings = new int[PROOF_LOG_SIZE];
    private final String[] proofBy = new String[PROOF_LOG_SIZE];

    /**
     * Шаг логики. {@code ma} — токи каналов (используются первые {@code voting.n}); {@code high} — защита по
     * превышению (иначе по понижению); {@code reset} — квитирование. Возвращает {@code true}, если выходное реле
     * должно быть под током (процесс разрешён).
     */
    public boolean step(double dtS, boolean powered, double[] ma, Voting voting, boolean high, double setpointMa, boolean reset) {
        clockS += dtS;
        lastVoting = voting;
        boolean resetEdge = reset && !resetPrev;
        resetPrev = reset;
        if (!powered) {
            if (!tripped) { // питание пропало — защита сработала и останется сработавшей до квитирования
                tripped = true;
                firstOut = -1;
                log(SoeKind.TRIP, -1, 0, TripCause.POWER_LOSS.ordinal(), 0);
            }
            return false;
        }
        int votes = 0;
        boolean allClear = true;
        for (int i = 0; i < CHANNELS; i++) {
            double x = ma[i];
            boolean fault = !(x >= FAULT_LOW_MA && x <= FAULT_HIGH_MA);
            boolean demand = high ? x >= setpointMa : x <= setpointMa;
            boolean clear = high ? x < setpointMa - RETURN_MA : x > setpointMa + RETURN_MA;
            channelFault[i] = fault;
            channelDemand[i] = demand;
            if (i < voting.n) {
                if (fault || demand) votes++;
                if (fault || !clear) allClear = false;
                trackChannel(i, x, fault, demand, clear);
            }
        }
        if (votes >= voting.k && !tripped) {
            tripped = true;
            if (!bypass) trips++;
            firstOut = pickFirstOut(voting.n);
            log(SoeKind.TRIP, firstOut, firstOut >= 0 ? ma[firstOut] : 0, TripCause.VOTE.ordinal(), 0);
        }
        if (reset && tripped && allClear) {
            tripped = false;
            firstOut = -1;
            log(SoeKind.RESET, -1, 0, 1, 0);
        } else if (resetEdge && tripped) {
            log(SoeKind.RESET, -1, 0, 0, 0); // «сброс запрещён»: условие ещё есть (§3d.6.4)
        }
        if (bypass) {
            bypassS += dtS;
            bypassOnS += dtS;
            if (!bypassOverdue && bypassOnS >= BYPASS_MAX_S) {
                bypassOverdue = true; // P1, но ключ держит: байпас не снимается сам (03d §3d.6.4)
                log(SoeKind.BYPASS, -1, bypassOnS, 2, 0);
            }
        }
        return !tripped || bypass;
    }

    /**
     * Смена состояния канала для регистратора: в TRIP — по уставке, обратно в OK — только за гистерезисом
     * {@link #RETURN_MA}, чтобы шум у уставки не забивал журнал; FAULT — ток вне 3,6…20,8 мА (NE 43).
     */
    private void trackChannel(int i, double ma, boolean fault, boolean demand, boolean clear) {
        int prev = chState[i];
        int now = fault ? ChannelState.FAULT.ordinal()
                : demand || prev == ChannelState.TRIP.ordinal() && !clear ? ChannelState.TRIP.ordinal() : ChannelState.OK.ordinal();
        if (now == prev) return;
        chState[i] = now;
        if (prev == ChannelState.OK.ordinal()) chOnsetS[i] = clockS;
        else if (now == ChannelState.OK.ordinal()) chOnsetS[i] = Double.NaN;
        log(SoeKind.CHANNEL, i, ma, now, 0);
        if (now == ChannelState.FAULT.ordinal())
            log(SoeKind.FAULT, i, ma, (ma > FAULT_HIGH_MA ? FaultKind.DD : FaultKind.LINE_OPEN).ordinal(), 0);
    }

    /** Первопричина среди голосующих каналов: тот, что раньше всех ушёл из нормы (при равенстве — меньший номер). */
    private int pickFirstOut(int n) {
        int best = -1;
        for (int i = 0; i < n; i++) {
            if (!(channelFault[i] || channelDemand[i]) || Double.isNaN(chOnsetS[i])) continue;
            if (best < 0 || chOnsetS[i] < chOnsetS[best]) best = i;
        }
        return best;
    }

    public void setBypass(boolean on) {
        setBypass(on, "", "");
    }

    /**
     * Байпас функции ключом (03c §3c.2.6, 03d §3d.6.5): {@code by} — кто повернул ключ, {@code key} — номер ключа.
     * Новый байпас начинает свой отсчёт {@link #BYPASS_MAX_S} заново; снятие гасит просрочку.
     */
    public void setBypass(boolean on, String by, String key) {
        if (on != bypass) {
            log(SoeKind.BYPASS, -1, 0, on ? 1 : 0, 0);
            bypassOnS = 0;
            bypassOverdue = false;
        }
        bypass = on;
        bypassBy = by == null ? "" : by;
        bypassKey = key == null ? "" : key;
    }

    /** Время текущего байпаса, с (0 — байпаса нет). */
    public double bypassOnSeconds() {
        return bypass ? bypassOnS : 0;
    }

    /** Байпас стоит дольше {@link #BYPASS_MAX_S}: сигнализация P1, ключ всё ещё держит его. */
    public boolean bypassOverdue() {
        return bypass && bypassOverdue;
    }

    /** Кто последним поставил или снял байпас (пусто — с щита или из теста). */
    public String bypassBy() {
        return bypassBy;
    }

    /** Номер ключа последнего байпаса (пусто — без ключа). */
    public String bypassKey() {
        return bypassKey;
    }

    public boolean bypass() {
        return bypass;
    }

    public boolean tripped() {
        return tripped;
    }

    public State state(boolean powered) {
        if (!powered) return State.OFF;
        if (bypass) return State.BYPASSED;
        return tripped ? State.TRIPPED : State.NORMAL;
    }

    public boolean channelFault(int i) {
        return channelFault[i];
    }

    public boolean channelDemand(int i) {
        return channelDemand[i];
    }

    /**
     * Голоса за останов на последнем шаге среди первых {@code n} каналов — ровно как их считает логика: канал за
     * уставкой или в отказе по NE 43 (03d §3d.6.3, §3d.6.4).
     */
    public int votes(int n) {
        int votes = 0;
        for (int i = 0; i < n && i < CHANNELS; i++) if (channelFault[i] || channelDemand[i]) votes++;
        return votes;
    }

    /** Время в байпасе с последнего сброса счётчика, с. */
    public double bypassSeconds() {
        return bypassS;
    }

    /** Число срабатываний (без срабатываний в байпасе). */
    public int trips() {
        return trips;
    }

    // ---------------------------------------------------------------- периодическая проверка

    /** Итог шага проверки. */
    public enum ProofResult {
        /** Шаг сделан. */
        OK,
        /** Проверка подписана в срок: t_test обнулено. */
        PASSED_ON_TIME,
        /** Подписана, но после просрочки. */
        PASSED_LATE,
        /** Без байпаса имитация на датчике вызовет настоящий останов (шаг 1). */
        NEEDS_BYPASS,
        /** Подписывают после снятия байпаса (шаг 5). */
        BYPASS_STILL_ON,
        /** Проверка не начата. */
        NOT_TESTING,
        /** Ещё не все каналы схемы проверены имитацией. */
        CHANNELS_UNTESTED,
        /** Имитация не прошла: канал в отказе по NE 43 — найден отказ, функция деградирована до ремонта. */
        CHANNEL_FAILED,
        /** Каналы проверены, но голосов имитации меньше k — логика не сработала бы. */
        LOGIC_NOT_SEEN,
        /** Проверку прервали без подписи; t_test не обнулено. */
        ABORTED
    }

    /** Время физики с последней полной проверки, ч (растёт в SLOW: k_slow ч физики на час игры). */
    public double sinceTestH() {
        return sinceTestH;
    }

    /** Состарить функцию на {@code dtPhysH} часов физики. */
    public void ageProofTest(double dtPhysH) {
        if (dtPhysH > 0) sinceTestH += dtPhysH;
    }

    /** Проверка просрочена: t − t_test &gt; T (сигнализация P3 «ПРОВЕРКА ПАЗ ПРОСРОЧЕНА»). */
    public boolean proofTestOverdue(double intervalH) {
        return sinceTestH > intervalH;
    }

    public boolean testing() {
        return testing;
    }

    /** Битовая маска каналов, проверенных имитацией в текущей проверке. */
    public int testedMask() {
        return testedMask;
    }

    /** Битовая маска каналов, на которых проверка нашла отказ. */
    public int failedMask() {
        return failedMask;
    }

    public int proofTests() {
        return proofTests;
    }

    public int proofTestsOnTime() {
        return proofTestsOnTime;
    }

    /** Шаг 1: начать проверку — функция должна быть в байпасе, иначе имитация остановит процесс. */
    public ProofResult startProofTest() {
        if (!bypass) return logTest(1, -1, ProofResult.NEEDS_BYPASS, 0);
        testing = true;
        testedMask = 0;
        failedMask = 0;
        return logTest(1, -1, ProofResult.OK, 0);
    }

    /**
     * Шаги 2–3: имитация срабатывания на канале {@code ch} (тест петли коммуникатором). Исправный канал отзывается
     * голосом за останов; канал в отказе по NE 43 (обрыв, КЗ, выход за шкалу) — найденный отказ. Когда имитацией
     * набрано k голосов, в регистратор ложится и шаг 3 — логика сработала бы.
     */
    public ProofResult testChannel(int ch, Voting v) {
        if (!testing) return logTest(2, ch, ProofResult.NOT_TESTING, 0);
        if (!bypass) return logTest(2, ch, ProofResult.NEEDS_BYPASS, coverage(v));
        if (ch < 0 || ch >= v.n) return ProofResult.OK;
        if (channelFault[ch]) {
            failedMask |= 1 << ch;
            return logTest(2, ch, ProofResult.CHANNEL_FAILED, coverage(v));
        }
        int all = (1 << v.n) - 1, before = Integer.bitCount(testedMask & all);
        testedMask |= 1 << ch;
        // шаг 2 добавляет покрытие датчика; логику засчитывает только следующий за ним шаг 3
        logTest(2, ch, ProofResult.OK, coverage(v, before >= v.k));
        if (before < v.k && Integer.bitCount(testedMask & all) >= v.k) logTest(3, -1, ProofResult.OK, coverage(v));
        return ProofResult.OK;
    }

    /**
     * Шаг 5: байпас снят, результат подписан. Нужны все n каналов схемы без отказов; t_test обнуляется.
     *
     * @param intervalH интервал проверки T, ч физики — для отметки «в срок»
     */
    public ProofResult signProofTest(Voting v, double intervalH) {
        return signProofTest(v, intervalH, null);
    }

    /** Шаг 5 с подписью {@code by} (имя игрока; {@code null} — без подписи) в журнале проверок. */
    public ProofResult signProofTest(Voting v, double intervalH, String by) {
        if (!testing) return logTest(5, -1, ProofResult.NOT_TESTING, 0);
        double cov = coverage(v);
        if (bypass) return logTest(5, -1, ProofResult.BYPASS_STILL_ON, cov);
        if (failedMask != 0) return logTest(5, -1, ProofResult.CHANNEL_FAILED, cov);
        int all = (1 << v.n) - 1;
        if ((testedMask & all) != all) return logTest(5, -1, ProofResult.CHANNELS_UNTESTED, cov);
        if (Integer.bitCount(testedMask & all) < v.k) return logTest(5, -1, ProofResult.LOGIC_NOT_SEEN, cov);
        boolean onTime = !proofTestOverdue(intervalH);
        ProofResult r = onTime ? ProofResult.PASSED_ON_TIME : ProofResult.PASSED_LATE;
        recordProof(r, cov, 0, by);
        testing = false;
        testedMask = 0;
        sinceTestH = 0;
        proofTests++;
        if (onTime) proofTestsOnTime++;
        return logTest(5, -1, r, cov);
    }

    /** Прервать проверку без подписи. */
    public void abortProofTest() {
        abortProofTest(null);
    }

    /**
     * Прервать проверку. Если она уже нашла отказ, это её итог: запись {@link ProofResult#CHANNEL_FAILED} с маской
     * найденного ложится в журнал проверок за подписью {@code by}, а t_test не обнуляется.
     */
    public void abortProofTest(String by) {
        if (testing) {
            double cov = coverage(lastVoting);
            if (failedMask != 0) recordProof(ProofResult.CHANNEL_FAILED, cov, failedMask, by);
            logTest(5, -1, ProofResult.ABORTED, cov);
        }
        testing = false;
        testedMask = 0;
        failedMask = 0;
    }

    /**
     * Покрытие проверки PTC, 0…1 (03d §3d.6.8): доля опасных необнаруживаемых отказов датчиков и логики функции,
     * которую эта проверка уже выявила бы. При одинаковой λ_DU элементов (так блок и считает PFD — одна λ_DU на канал,
     * {@link #pfdAvg}) взвешенное по λ_DU покрытие сводится к среднему по n + 1 элементам: датчик, прошедший
     * имитацию исправным или с найденным отказом, даёт {@link #PTC_SENSOR}, логика, набравшая от имитации k голосов,
     * — {@link #PTC_LOGIC}. Поэтому и полная проверка остаётся ниже 1 (2oo3: (3·0,9 + 0,99)/4 ≈ 0,92): остаток
     * 1 − PTC копится до остановочного ремонта — «ползущая PFD». Ход крана (шаг 4) — проверка исполнительного
     * элемента, а не логического блока, в это покрытие он не входит.
     */
    private double coverage(Voting v) {
        return coverage(v, Integer.bitCount(testedMask & ((1 << v.n) - 1)) >= v.k);
    }

    private double coverage(Voting v, boolean logicSeen) {
        int sensors = Integer.bitCount((testedMask | failedMask) & ((1 << v.n) - 1));
        return (PTC_SENSOR * sensors + (logicSeen ? PTC_LOGIC : 0)) / (v.n + 1);
    }

    private ProofResult logTest(int step, int ch, ProofResult r, double coverage) {
        log(SoeKind.TEST, ch, coverage, r.ordinal(), step);
        return r;
    }

    private void recordProof(ProofResult r, double coverage, int findings, String by) {
        int i = proofLogged % PROOF_LOG_SIZE;
        proofT[i] = clockS;
        proofResult[i] = r.ordinal();
        proofCoverage[i] = coverage;
        proofFindings[i] = findings;
        proofBy[i] = by == null ? "" : by;
        proofLogged++;
    }

    /** Последние {@code n} (≤ {@link #PROOF_LOG_SIZE}) записей журнала проверок, от старых к новым. */
    public List<ProofRecord> proofHistory(int n) {
        int have = Math.min(proofLogged, PROOF_LOG_SIZE), take = Math.max(0, Math.min(n, have));
        List<ProofRecord> out = new ArrayList<>(take);
        for (int k = proofLogged - take; k < proofLogged; k++) {
            int i = k % PROOF_LOG_SIZE;
            out.add(new ProofRecord(proofT[i], proofBy[i], ProofResult.values()[proofResult[i]], proofCoverage[i], proofFindings[i]));
        }
        return out;
    }

    // ---------------------------------------------------------------- регистратор последовательности событий

    private void log(SoeKind kind, int ch, double value, int code, int step) {
        int i = (int) (soeSeq % SOE_SIZE);
        soeT[i] = clockS;
        soeKind[i] = kind.ordinal();
        soeChannel[i] = ch;
        soeValue[i] = value;
        soeCode[i] = code;
        soeStep[i] = step;
        soeSeq++;
    }

    /** Часы блока, с: сумма шагов {@link #step}; время записей регистратора и журнала проверок. */
    public double clockS() {
        return clockS;
    }

    /** Сколько записей легло в регистратор за всё время; номер следующей записи. */
    public long soeSeq() {
        return soeSeq;
    }

    /** Запись с номером {@code seq}; {@code null} — её ещё нет или она вытеснена (буфер на {@link #SOE_SIZE}). */
    public SoeEntry soe(long seq) {
        if (seq < 0 || seq >= soeSeq || seq < soeSeq - SOE_SIZE) return null;
        int i = (int) (seq % SOE_SIZE);
        return new SoeEntry(seq, soeT[i], SoeKind.values()[soeKind[i]], soeChannel[i], soeValue[i], soeCode[i], soeStep[i]);
    }

    /** Последние {@code n} (≤ {@link #SOE_SIZE}) записей регистратора, от старых к новым. */
    public List<SoeEntry> eventLog(int n) {
        int take = (int) Math.max(0, Math.min(n, Math.min(soeSeq, SOE_SIZE)));
        List<SoeEntry> out = new ArrayList<>(take);
        for (long k = soeSeq - take; k < soeSeq; k++) out.add(soe(k));
        return out;
    }

    /** Канал-первопричина последнего срабатывания (0…2); −1 — не сработала или сработала от пропажи питания. */
    public int firstOut() {
        return firstOut;
    }

    /** Состояние канала для регистратора, с гистерезисом возврата. */
    public ChannelState channelState(int i) {
        return ChannelState.values()[chState[i]];
    }

    // ---------------------------------------------------------------- надёжность

    /**
     * Средняя вероятность отказа по требованию PFDavg по упрощённым формулам IEC 61508-6, прил. B (без времени
     * восстановления и диагностического покрытия): λ_DU — интенсивность опасных необнаруживаемых отказов одного
     * канала, 1/ч; {@code tiH} — интервал контрольных испытаний, ч; β — доля отказов по общей причине.
     * <ul>
     *   <li>1oo1: λT/2</li>
     *   <li>1oo2: ((1−β)λT)²/3 + βλT/2</li>
     *   <li>2oo2: λT (два канала последовательно)</li>
     *   <li>2oo3: ((1−β)λT)² + βλT/2</li>
     * </ul>
     */
    public static double pfdAvg(Voting v, double lambdaDuPerH, double tiH, double beta) {
        double lt = lambdaDuPerH * tiH, ind = (1 - beta) * lt, ccf = beta * lt / 2;
        return switch (v) {
            case ONE_OO_ONE -> lt / 2;
            case ONE_OO_TWO -> ind * ind / 3 + ccf;
            case TWO_OO_TWO -> lt;
            case TWO_OO_THREE -> ind * ind + ccf;
        };
    }

    /**
     * Текущая (мгновенная) вероятность отказа по требованию PFD(t) через {@code tH} часов после проверки — пилообразная
     * кривая 03d §3d.6.7, растущая от последней проверки. Канал: q = 1 − e^(−(1−β)λt); схема MooN отказывает, когда
     * отказали n − k + 1 каналов (2oo3: 3q² − 2q³); отказ по общей причине q_c = 1 − e^(−βλt) (у 1oo1 и 2oo2 — полная λ без β, как в их PFDavg). Среднее этой кривой за интервал T при λT ≪ 1 даёт
     * формулы {@link #pfdAvg}: ⟨3q²⟩ = ((1−β)λT)², ⟨q²⟩ = ((1−β)λT)²/3, ⟨βλt⟩ = βλT/2. Монотонна по t и не больше 1.
     */
    public static double pfdInstant(Voting v, double lambdaDuPerH, double tH, double beta) {
        double t = Math.max(0, tH);
        double q = -Math.expm1(-(1 - beta) * lambdaDuPerH * t), qc = -Math.expm1(-beta * lambdaDuPerH * t);
        double sys = switch (v) {
            case ONE_OO_ONE -> -Math.expm1(-lambdaDuPerH * t);
            case ONE_OO_TWO -> q * q;
            case TWO_OO_TWO -> {
                double q1 = -Math.expm1(-lambdaDuPerH * t);
                yield 1 - (1 - q1) * (1 - q1);
            }
            case TWO_OO_THREE -> 3 * q * q - 2 * q * q * q;
        };
        if (v == Voting.ONE_OO_ONE || v == Voting.TWO_OO_TWO) return sys; // последовательные каналы: β не меняет λT
        return 1 - (1 - sys) * (1 - qc);
    }

    /** Уровень полноты безопасности по PFDavg (IEC 61508-1, табл. 2, режим с низкой частотой запросов); 0 — ниже SIL 1. */
    public static int sil(double pfdAvg) {
        if (pfdAvg < 1e-4) return 4;
        if (pfdAvg < 1e-3) return 3;
        if (pfdAvg < 1e-2) return 2;
        if (pfdAvg < 1e-1) return 1;
        return 0;
    }

    // ---------------------------------------------------------------- сохранение

    public void save(StateWriter w) {
        w.putBoolean("tripped", tripped);
        w.putBoolean("bypass", bypass);
        w.putDouble("bypass_s", bypassS);
        w.putDouble("bypass_on_s", bypassOnS);
        w.putBoolean("bypass_overdue", bypassOverdue);
        w.putString("bypass_by", bypassBy);
        w.putString("bypass_key", bypassKey);
        w.putInt("trips", trips);
        w.putDouble("since_test_h", sinceTestH);
        w.putInt("proof_tests", proofTests);
        w.putInt("proof_on_time", proofTestsOnTime);
        w.putBoolean("testing", testing);
        w.putInt("tested_mask", testedMask);
        w.putInt("failed_mask", failedMask);
        w.putDouble("clock_s", clockS);
        w.putInts("ch_state", chState, CHANNELS);
        w.putDoubles("ch_onset_s", chOnsetS, CHANNELS);
        w.putInt("first_out", firstOut);
        w.putBoolean("reset_prev", resetPrev);
        // регистратор и журнал — в хронологическом порядке, только занятая часть кольца
        int n = (int) Math.min(soeSeq, SOE_SIZE);
        double[] t = new double[n], v = new double[n];
        int[] kind = new int[n], ch = new int[n], code = new int[n], step = new int[n];
        for (int j = 0; j < n; j++) {
            int i = (int) ((soeSeq - n + j) % SOE_SIZE);
            t[j] = soeT[i];
            v[j] = soeValue[i];
            kind[j] = soeKind[i];
            ch[j] = soeChannel[i];
            code[j] = soeCode[i];
            step[j] = soeStep[i];
        }
        w.beginObject("soe");
        w.putLong("seq", soeSeq);
        w.putDoubles("t", t, n);
        w.putDoubles("value", v, n);
        w.putInts("kind", kind, n);
        w.putInts("channel", ch, n);
        w.putInts("code", code, n);
        w.putInts("step", step, n);
        w.endObject();
        int m = Math.min(proofLogged, PROOF_LOG_SIZE);
        double[] pt = new double[m], pc = new double[m];
        int[] pr = new int[m], pf = new int[m];
        w.beginObject("proof_log");
        w.putInt("count", proofLogged);
        for (int j = 0; j < m; j++) {
            int i = (proofLogged - m + j) % PROOF_LOG_SIZE;
            pt[j] = proofT[i];
            pc[j] = proofCoverage[i];
            pr[j] = proofResult[i];
            pf[j] = proofFindings[i];
            w.putString("by" + j, proofBy[i]);
        }
        w.putDoubles("t", pt, m);
        w.putDoubles("coverage", pc, m);
        w.putInts("result", pr, m);
        w.putInts("findings", pf, m);
        w.endObject();
    }

    public void load(StateReader r) {
        tripped = r.getBoolean("tripped");
        bypass = r.getBoolean("bypass");
        bypassS = r.optDouble("bypass_s", 0);
        bypassOnS = r.optDouble("bypass_on_s", 0);
        bypassOverdue = r.optInt("bypass_overdue", 0) != 0;
        bypassBy = r.optString("bypass_by", "");
        bypassKey = r.optString("bypass_key", "");
        trips = r.optInt("trips", 0);
        sinceTestH = r.optDouble("since_test_h", 0);
        proofTests = r.optInt("proof_tests", 0);
        proofTestsOnTime = r.optInt("proof_on_time", 0);
        testing = r.optInt("testing", 0) != 0;
        testedMask = r.optInt("tested_mask", 0);
        failedMask = r.optInt("failed_mask", 0);
        clockS = r.optDouble("clock_s", 0);
        firstOut = r.optInt("first_out", -1);
        resetPrev = r.optInt("reset_prev", 0) != 0;
        int[] cs = r.has("ch_state") ? r.getInts("ch_state") : new int[0];
        double[] co = r.has("ch_onset_s") ? r.getDoubles("ch_onset_s") : new double[0];
        for (int i = 0; i < CHANNELS; i++) {
            chState[i] = i < cs.length ? Math.floorMod(cs[i], ChannelState.values().length) : ChannelState.OK.ordinal();
            chOnsetS[i] = i < co.length ? co[i] : Double.NaN;
        }
        soeSeq = 0;
        if (r.has("soe")) {
            r.beginObject("soe");
            double[] t = r.getDoubles("t"), v = r.getDoubles("value");
            int[] kind = r.getInts("kind"), ch = r.getInts("channel"), code = r.getInts("code"), step = r.getInts("step");
            int n = Math.min(SOE_SIZE, Math.min(Math.min(t.length, v.length),
                    Math.min(Math.min(kind.length, ch.length), Math.min(code.length, step.length))));
            long seq = r.optLong("seq", n);
            soeSeq = n == SOE_SIZE ? Math.max(n, seq) : n; // неполное кольцо: номер следующей записи — их число
            for (int j = 0; j < n; j++) {
                int i = (int) ((soeSeq - n + j) % SOE_SIZE);
                soeT[i] = t[j];
                soeValue[i] = v[j];
                soeKind[i] = Math.floorMod(kind[j], SoeKind.values().length);
                soeChannel[i] = ch[j];
                soeCode[i] = code[j];
                soeStep[i] = step[j];
            }
            r.endObject();
        }
        proofLogged = 0;
        if (r.has("proof_log")) {
            r.beginObject("proof_log");
            double[] t = r.getDoubles("t"), c = r.getDoubles("coverage");
            int[] res = r.getInts("result"), f = r.getInts("findings");
            int m = Math.min(PROOF_LOG_SIZE, Math.min(Math.min(t.length, c.length), Math.min(res.length, f.length)));
            int count = r.optInt("count", m);
            proofLogged = m == PROOF_LOG_SIZE ? Math.max(m, count) : m;
            for (int j = 0; j < m; j++) {
                int i = (proofLogged - m + j) % PROOF_LOG_SIZE;
                proofT[i] = t[j];
                proofCoverage[i] = c[j];
                proofResult[i] = Math.floorMod(res[j], ProofResult.values().length);
                proofFindings[i] = f[j];
                proofBy[i] = r.optString("by" + j, "");
            }
            r.endObject();
        }
    }
}
