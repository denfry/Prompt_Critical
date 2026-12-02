package dev.denfry.promptcritical.sim.automation.sis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import dev.denfry.promptcritical.sim.automation.sis.SisLogic.ChannelState;
import dev.denfry.promptcritical.sim.automation.sis.SisLogic.FaultKind;
import dev.denfry.promptcritical.sim.automation.sis.SisLogic.ProofRecord;
import dev.denfry.promptcritical.sim.automation.sis.SisLogic.ProofResult;
import dev.denfry.promptcritical.sim.automation.sis.SisLogic.SoeEntry;
import dev.denfry.promptcritical.sim.automation.sis.SisLogic.SoeKind;
import dev.denfry.promptcritical.sim.automation.sis.SisLogic.TripCause;
import dev.denfry.promptcritical.sim.automation.sis.SisLogic.Voting;
import dev.denfry.promptcritical.sim.core.MutableStateTree;
import dev.denfry.promptcritical.sim.core.TreeStateReader;
import dev.denfry.promptcritical.sim.core.TreeStateWriter;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Регистратор последовательности событий и журнал проверок ПАЗ (03d §3d.14.2, события §3d.14.7). */
class SisEventLogTest {
    private static final double DT = 0.05, SP = 16, T = 8760;
    private static final Voting V = Voting.TWO_OO_THREE;

    private static void step(SisLogic s, double a, double b, double c) {
        s.step(DT, true, new double[] {a, b, c}, V, true, SP, false);
    }

    private static void reset(SisLogic s, double a, double b, double c) {
        s.step(DT, true, new double[] {a, b, c}, V, true, SP, true);
    }

    private static List<SoeEntry> since(SisLogic s, long from) {
        return s.eventLog((int) (s.soeSeq() - from));
    }

    @Test
    void aChannelCrossingTheSetpointIsLoggedBeforeTheTripItCompletes() {
        SisLogic s = new SisLogic();
        step(s, 12, 12, 12);
        assertThat(s.soeSeq()).as("healthy channels log nothing").isZero();
        step(s, 12, 17, 12); // канал B за уставкой — один голос из двух нужных
        step(s, 17, 17, 12); // канал A — второй голос, 2oo3 срабатывает
        List<SoeEntry> log = s.eventLog(10);
        assertThat(log).extracting(SoeEntry::kind).containsExactly(SoeKind.CHANNEL, SoeKind.CHANNEL, SoeKind.TRIP);
        assertThat(log.get(0).channel()).isEqualTo(1);
        assertThat(log.get(0).detail()).isEqualTo("TRIP");
        assertThat(log.get(0).value()).isEqualTo(17);
        assertThat(log.get(0).t()).isCloseTo(2 * DT, within(1e-12));
        assertThat(log.get(1).channel()).isZero();
        SoeEntry trip = log.get(2);
        assertThat(trip.channel()).as("first out is B, the earlier channel").isEqualTo(1);
        assertThat(trip.code()).isEqualTo(TripCause.VOTE.ordinal());
        assertThat(trip.t()).isCloseTo(3 * DT, within(1e-12));
        assertThat(s.firstOut()).isEqualTo(1);
        assertThat(log).extracting(SoeEntry::seq).containsExactly(0L, 1L, 2L);
    }

    @Test
    void aChannelReturnsOnlyBeyondTheHysteresis() {
        SisLogic s = new SisLogic();
        step(s, 16.1, 12, 12);
        step(s, 15.9, 12, 12); // ниже уставки, но в пределах 0,2 мА возврата — канал ещё TRIP
        assertThat(s.soeSeq()).isEqualTo(1);
        assertThat(s.channelState(0)).isEqualTo(ChannelState.TRIP);
        step(s, 15.7, 12, 12);
        assertThat(s.soeSeq()).isEqualTo(2);
        assertThat(s.eventLog(1).get(0).detail()).isEqualTo("OK");
    }

    @Test
    void ne43FaultsAreChannelEventsAndDetectedFaultsOnce() {
        SisLogic s = new SisLogic();
        step(s, 12, 2.0, 12); // обрыв линии AI2
        step(s, 12, 0.0, 12); // всё ещё обрыв — новой записи нет
        List<SoeEntry> log = s.eventLog(10);
        assertThat(log).extracting(SoeEntry::kind).containsExactly(SoeKind.CHANNEL, SoeKind.FAULT);
        assertThat(log.get(0).detail()).isEqualTo("FAULT");
        assertThat(log.get(1).code()).isEqualTo(FaultKind.LINE_OPEN.ordinal());
        assertThat(log.get(1).channel()).isEqualTo(1);
        assertThat(s.tripped()).as("one faulted channel of 2oo3 is one vote").isFalse();
        long from = s.soeSeq();
        step(s, 12, 0.0, 21.5); // AI3 выдаёт ток отказа — второй голос
        List<SoeEntry> more = since(s, from);
        assertThat(more).extracting(SoeEntry::kind).containsExactly(SoeKind.CHANNEL, SoeKind.FAULT, SoeKind.TRIP);
        assertThat(more.get(1).detail()).isEqualTo("DD");
        assertThat(more.get(2).channel()).as("the open line came first").isEqualTo(1);
    }

    @Test
    void resetIsDeniedWhileTheConditionStandsAndAcceptedAfter() {
        SisLogic s = new SisLogic();
        step(s, 17, 17, 12);
        long from = s.soeSeq();
        reset(s, 17, 17, 12);
        reset(s, 17, 17, 12); // кнопку держат: запрет пишется один раз, по нажатию
        assertThat(since(s, from)).singleElement().satisfies(e -> {
            assertThat(e.kind()).isEqualTo(SoeKind.RESET);
            assertThat(e.detail()).isEqualTo("DENIED");
        });
        step(s, 12, 12, 12);
        from = s.soeSeq();
        reset(s, 12, 12, 12);
        assertThat(s.tripped()).isFalse();
        assertThat(s.firstOut()).isEqualTo(-1);
        assertThat(since(s, from)).singleElement().extracting(SoeEntry::detail).isEqualTo("ACCEPTED");
    }

    @Test
    void lossOfPowerTripsWithoutAChannel() {
        SisLogic s = new SisLogic();
        step(s, 12, 12, 12);
        s.step(DT, false, new double[] {12, 12, 12}, V, true, SP, false);
        s.step(DT, false, new double[] {12, 12, 12}, V, true, SP, false);
        assertThat(s.eventLog(10)).singleElement().satisfies(e -> {
            assertThat(e.kind()).isEqualTo(SoeKind.TRIP);
            assertThat(e.detail()).isEqualTo("POWER_LOSS");
            assertThat(e.channel()).isEqualTo(-1);
        });
    }

    @Test
    void aFullProofTestLogsEveryStepAndLandsInTheJournal() {
        SisLogic s = new SisLogic();
        step(s, 12, 12, 12);
        s.setBypass(true);
        s.startProofTest();
        for (int i = 0; i < 3; i++) s.testChannel(i, V);
        s.setBypass(false);
        assertThat(s.signProofTest(V, T, "Steve")).isEqualTo(ProofResult.PASSED_ON_TIME);
        List<SoeEntry> log = s.eventLog(20);
        assertThat(log).extracting(SoeEntry::kind).containsExactly(SoeKind.BYPASS, SoeKind.TEST, SoeKind.TEST, SoeKind.TEST,
                SoeKind.TEST, SoeKind.TEST, SoeKind.BYPASS, SoeKind.TEST);
        assertThat(log).filteredOn(e -> e.kind() == SoeKind.TEST).extracting(SoeEntry::step).containsExactly(1, 2, 2, 3, 2, 5);
        SoeEntry signed = log.get(log.size() - 1);
        assertThat(signed.detail()).isEqualTo("PASSED_ON_TIME");
        // 03d §3d.6.8: датчик 0,9, логика 0,99 — среднее по трём датчикам и логике, полная проверка ниже 1
        double full = (3 * SisLogic.PTC_SENSOR + SisLogic.PTC_LOGIC) / 4;
        assertThat(signed.value()).as("coverage").isCloseTo(full, within(1e-12)).isLessThan(1.0);
        assertThat(s.proofHistory(32)).singleElement().satisfies(p -> {
            assertThat(p.result()).isEqualTo(ProofResult.PASSED_ON_TIME);
            assertThat(p.coverage()).isCloseTo(0.9225, within(1e-12));
            assertThat(p.findings()).isZero();
            assertThat(p.by()).isEqualTo("Steve");
        });
    }

    @Test
    void proofTestCoverageGrowsStepByStepAndStaysBelowOne() {
        SisLogic s = new SisLogic();
        step(s, 12, 12, 12);
        s.setBypass(true);
        s.startProofTest();
        for (int i = 0; i < 3; i++) s.testChannel(i, V);
        // шаг 1 — ничего; шаг 2 — +0,9 за датчик; шаг 3 — логика +0,99, когда имитация дала k = 2 голоса
        List<SoeEntry> steps = s.eventLog(5);
        assertThat(steps).extracting(SoeEntry::step).containsExactly(1, 2, 2, 3, 2);
        double[] expected = {0, 0.9 / 4, 1.8 / 4, (1.8 + 0.99) / 4, (2.7 + 0.99) / 4};
        for (int i = 0; i < expected.length; i++)
            assertThat(steps.get(i).value()).as("coverage after step %d", i).isCloseTo(expected[i], within(1e-12));
        assertThat(steps).extracting(SoeEntry::value).isSorted().allSatisfy(c -> assertThat(c).isLessThan(1.0));

        SisLogic one = new SisLogic();
        one.step(DT, true, new double[] {12, 12, 12}, Voting.ONE_OO_ONE, true, SP, false);
        one.setBypass(true);
        one.startProofTest();
        one.testChannel(0, Voting.ONE_OO_ONE);
        one.setBypass(false);
        one.signProofTest(Voting.ONE_OO_ONE, T, "Steve");
        assertThat(one.proofHistory(1).get(0).coverage()).as("1oo1: sensor and logic").isCloseTo((0.9 + 0.99) / 2, within(1e-12));
    }

    @Test
    void aFailedChannelCountsAsAVoteAsTheLogicCountsIt() {
        SisLogic s = new SisLogic();
        step(s, 12, 12, 12);
        step(s, 17, 0, 12); // A за уставкой, B — обрыв линии: на 2oo3 это два голоса
        assertThat(s.tripped()).isTrue();
        assertThat(s.channelState(1)).isEqualTo(ChannelState.FAULT);
        assertThat(s.votes(V.n)).isEqualTo(2);
        assertThat(s.votes(1)).as("only the first n channels vote").isEqualTo(1);
    }

    @Test
    void anAbortedTestWithAFoundFailureIsJournalledWithItsFindings() {
        SisLogic s = new SisLogic();
        step(s, 12, 2.0, 12);
        s.setBypass(true);
        s.startProofTest();
        assertThat(s.testChannel(1, V)).isEqualTo(ProofResult.CHANNEL_FAILED);
        s.testChannel(0, V);
        s.abortProofTest("Alex");
        assertThat(s.eventLog(1).get(0).detail()).isEqualTo("ABORTED");
        ProofRecord p = s.proofHistory(5).get(0);
        assertThat(p.result()).isEqualTo(ProofResult.CHANNEL_FAILED);
        assertThat(p.findings()).isEqualTo(0b010);
        assertThat(p.coverage()).as("two sensors exercised, the logic never saw k votes").isCloseTo(2 * 0.9 / 4, within(1e-12));
        s.startProofTest();
        s.abortProofTest();
        assertThat(s.proofHistory(5)).as("an abort without findings is no proof test").hasSize(1);
    }

    @Test
    void theRingKeepsTheLast256AndBothLogsSurviveSaveAndLoad() {
        SisLogic s = new SisLogic();
        step(s, 12, 12, 17);
        for (int i = 0; i < 300; i++) s.setBypass(i % 2 == 0);
        assertThat(s.soeSeq()).isEqualTo(301);
        assertThat(s.eventLog(1000)).hasSize(SisLogic.SOE_SIZE);
        assertThat(s.eventLog(1000).get(0).seq()).isEqualTo(301 - SisLogic.SOE_SIZE);
        assertThat(s.soe(0)).as("overwritten").isNull();
        s.setBypass(true);
        s.startProofTest();
        for (int i = 0; i < 3; i++) s.testChannel(i, V);
        s.setBypass(false);
        s.signProofTest(V, T, "Steve");

        MutableStateTree tree = new MutableStateTree();
        s.save(new TreeStateWriter(tree));
        SisLogic b = new SisLogic();
        b.load(new TreeStateReader(tree));
        assertThat(b.soeSeq()).isEqualTo(s.soeSeq());
        assertThat(b.clockS()).isEqualTo(s.clockS());
        assertThat(b.eventLog(SisLogic.SOE_SIZE)).isEqualTo(s.eventLog(SisLogic.SOE_SIZE));
        assertThat(b.proofHistory(32)).isEqualTo(s.proofHistory(32));
        assertThat(b.channelState(2)).isEqualTo(ChannelState.TRIP);
        step(b, 12, 12, 17);
        assertThat(b.soeSeq()).as("no channel edge is replayed after a load").isEqualTo(s.soeSeq());

        SisLogic fresh = new SisLogic();
        MutableStateTree empty = new MutableStateTree();
        fresh.save(new TreeStateWriter(empty));
        SisLogic c = new SisLogic();
        c.load(new TreeStateReader(empty));
        assertThat(c.eventLog(10)).isEmpty();
        assertThat(c.proofHistory(10)).isEmpty();
    }
}
