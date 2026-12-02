package dev.denfry.promptcritical.sim.environment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import dev.denfry.promptcritical.sim.environment.Orography.Relief;
import dev.denfry.promptcritical.sim.environment.Orography.Survey;
import java.util.Arrays;
import java.util.function.DoubleBinaryOperator;
import org.junit.jupiter.api.Test;

/** Ускорение ветра рельефом Taylor & Lee и обзор формы рельефа по восьми лучам (GDD 15 §15.1.2). */
class OrographyTest {
    private static final int RAY = 64;
    private static final double LN2 = Math.log(2);

    /** Отметки вдоль восьми лучей длиной 64 м с шагом 1 м по функции рельефа z(x на восток, y на юг). */
    private static double[][] rays(DoubleBinaryOperator terrain) {
        double[][] g = new double[Orography.RAYS][RAY];
        for (int r = 0; r < Orography.RAYS; r++) {
            double a = r * Math.PI / 4;
            for (int i = 0; i < RAY; i++) {
                double d = i + 1;
                g[r][i] = terrain.applyAsDouble(d * Math.sin(a), -d * Math.cos(a));
            }
        }
        return g;
    }

    /** Гауссов профиль высотой h: половина высоты ровно на расстоянии l. */
    private static double bell(double h, double l, double x) {
        return h * Math.exp(-LN2 * (x / l) * (x / l));
    }

    @Test
    void taylorAndLeeSpeedUpWithTheCap() {
        assertThat(Orography.speedUp(Relief.RIDGE, 20, 100)).isCloseTo(1.40, within(1e-9));
        assertThat(Orography.speedUp(Relief.HILL, 20, 100)).isCloseTo(1.32, within(1e-9));
        assertThat(Orography.speedUp(Relief.ESCARPMENT, 20, 100)).isCloseTo(1.16, within(1e-9));
        // 2·60/50 = 2,4 — за пределом пологих склонов: не больше +80 %
        assertThat(Orography.speedUp(Relief.RIDGE, 60, 50)).isCloseTo(1.80, within(1e-9));
        assertThat(Orography.speedUp(Relief.FLAT, 20, 100)).isEqualTo(1.0);
        assertThat(Orography.speedUp(Relief.HILL, 10, 0)).isCloseTo(1.80, within(1e-9));
    }

    @Test
    void flatGroundAndLowBumpsGiveNoSpeedUp() {
        assertThat(Orography.survey(64, rays((x, y) -> 64), 1)).isEqualTo(Survey.FLAT);
        // бугор 2 м — мельче порога в 3 м
        Survey bump = Orography.survey(66, rays((x, y) -> 64 + bell(2, 10, Math.hypot(x, y))), 1);
        assertThat(bump.relief()).isEqualTo(Relief.FLAT);
        assertThat(bump.factor()).isEqualTo(1.0);
        // ВЭУ в лощине: земля вокруг выше — разгона нет
        assertThat(Orography.survey(60, rays((x, y) -> 60 + 8 * (1 - Math.exp(-LN2 * (x * x + y * y) / 400))), 1))
                .isEqualTo(Survey.FLAT);
    }

    /** Хребет север—юг высотой 6 м, половина высоты в 20 м от гребня: падает на восток, запад и косые лучи. */
    @Test
    void ridgeAcrossTheRaysIsFoundWithItsCrossSection() {
        Survey s = Orography.survey(70, rays((x, y) -> 64 + bell(6, 20, x)), 1);
        assertThat(s.relief()).isEqualTo(Relief.RIDGE);
        assertThat(s.hillHeightM()).isCloseTo(6, within(0.5));
        assertThat(s.halfLengthM()).isCloseTo(20, within(1.0));
        assertThat(s.factor()).isCloseTo(1 + 2.0 * 6 / 20, within(0.05));
    }

    /** Тот же хребет под углом 45° (северо-восток—юго-запад): вдоль остаются высокими косые лучи. */
    @Test
    void diagonalRidgeIsStillARidge() {
        Survey s = Orography.survey(70, rays((x, y) -> 64 + bell(6, 20, (x + y) / Math.sqrt(2))), 1);
        assertThat(s.relief()).isEqualTo(Relief.RIDGE);
        assertThat(s.halfLengthM()).isCloseTo(20, within(1.0));
    }

    @Test
    void isolatedHillFallsAllRound() {
        Survey s = Orography.survey(74, rays((x, y) -> 64 + bell(10, 25, Math.hypot(x, y))), 1);
        assertThat(s.relief()).isEqualTo(Relief.HILL);
        assertThat(s.hillHeightM()).isCloseTo(10, within(0.8));
        assertThat(s.halfLengthM()).isCloseTo(25, within(1.0));
        assertThat(s.factor()).isCloseTo(1 + 1.6 * 10 / 25, within(0.06));
    }

    /** Бровка уступа: плато на западе, на восток земля уходит на 12 м, половина перепада в 15 м от бровки. */
    @Test
    void escarpmentFallsOnOneSideOnly() {
        Survey s = Orography.survey(76, rays((x, y) -> x <= 0 ? 76 : 76 - (12 - bell(12, 15, x))), 1);
        assertThat(s.relief()).isEqualTo(Relief.ESCARPMENT);
        assertThat(s.hillHeightM()).isCloseTo(12, within(0.5));
        assertThat(s.halfLengthM()).isCloseTo(15, within(1.0));
        assertThat(s.factor()).isCloseTo(1 + 0.8 * 12 / 15, within(0.04));
    }

    /**
     * Столб и фундамент — не вершина: башня на столбе 1×1 в 3 и 20 м над равниной и на крыше дома 9×9 высотой 5 м
     * ветра не получает (у дома L_h = 5 м, уже порога в 8 м).
     */
    @Test
    void pillarsAndPlinthsAreNoRelief() {
        assertThat(Orography.survey(67, rays((x, y) -> 64), 1)).isEqualTo(Survey.FLAT);
        assertThat(Orography.survey(84, rays((x, y) -> 64), 1)).isEqualTo(Survey.FLAT);
        assertThat(Orography.survey(69, rays((x, y) -> Math.abs(x) < 4.5 && Math.abs(y) < 4.5 ? 69 : 64), 1))
                .isEqualTo(Survey.FLAT);
    }

    /** Столб на вершине холма не прибавляет высоты холму: та же форма и тот же разгон, что без столба. */
    @Test
    void pillarOnAHillTopDoesNotRaiseTheHill() {
        double[][] g = rays((x, y) -> 64 + bell(10, 25, Math.hypot(x, y)));
        Survey bare = Orography.survey(74, g, 1), onPillar = Orography.survey(77, g, 1);
        assertThat(onPillar.relief()).isEqualTo(Relief.HILL);
        assertThat(onPillar.hillHeightM()).isCloseTo(bare.hillHeightM(), within(0.2));
        assertThat(onPillar.factor()).isCloseTo(bare.factor(), within(0.02));
        assertThat(onPillar.factor()).isCloseTo(1 + 1.6 * 10 / 25, within(0.06));
    }

    /** Шурф глубиной 10 м в двух блоках от вершины — не склон: L_h берётся там, где земля и дальше держится низко. */
    @Test
    void shaftNearTheTopIsNoSlope() {
        double[][] g = rays((x, y) -> 64 + bell(10, 25, Math.hypot(x, y)));
        g[2][1] = 64;
        Survey s = Orography.survey(74, g, 1);
        assertThat(s.relief()).isEqualTo(Relief.HILL);
        assertThat(s.halfLengthM()).isCloseTo(25, within(1.0));
    }

    /** Склон горы в 10 и 30 % — не вершина: с одной стороны земля уходит вниз, с другой поднимается. */
    @Test
    void mountainSlopesGiveNoSpeedUp() {
        assertThat(Orography.survey(64, rays((x, y) -> 64 - 0.1 * x), 1)).isEqualTo(Survey.FLAT);
        assertThat(Orography.survey(64, rays((x, y) -> 64 - 0.3 * x), 1)).isEqualTo(Survey.FLAT);
        // тот же склон по диагонали
        assertThat(Orography.survey(64, rays((x, y) -> 64 - 0.3 * (x + y) / Math.sqrt(2)), 1)).isEqualTo(Survey.FLAT);
    }

    /** Дно долины, уходящее на восток на 10 %, между стенами, поднимающимися на 0,6 м на метр, — укрытие, а не бровка. */
    @Test
    void valleyFloorGivesNoSpeedUp() {
        assertThat(Orography.survey(64, rays((x, y) -> 64 - 0.1 * x + 0.6 * Math.max(0, Math.abs(y) - 6)), 1))
                .isEqualTo(Survey.FLAT);
    }

    /** Узкий хребет (гребень 3 м, плечи по 1 м) на лучах 5 м: хребет при пороге 2 м, ровная местность при 8 м. */
    @Test
    void narrowRidgeCountsOnlyWithASmallerThreshold() {
        double[][] g = new double[Orography.RAYS][5];
        for (int r = 0; r < Orography.RAYS; r++) {
            double a = r * Math.PI / 4;
            for (int i = 0; i < 5; i++) {
                int x = (int) Math.round((i + 1) * Math.sin(a));
                g[r][i] = 64 + (Math.abs(x) <= 1 ? 6 : Math.abs(x) == 2 ? 3 : 0);
            }
        }
        assertThat(Orography.survey(70, g, 1)).isEqualTo(Survey.FLAT);
        Survey small = Orography.survey(70, g, 1, 2);
        assertThat(small.relief()).isEqualTo(Relief.RIDGE);
        assertThat(small.hillHeightM()).isCloseTo(6, within(1e-9));
        assertThat(small.halfLengthM()).isCloseTo(2, within(1e-9));
    }

    /** Незагруженные чанки (NaN) не считаются ни подъёмом, ни спуском; без данных — ровная местность. */
    @Test
    void unknownGroundIsSkipped() {
        double[][] g = rays((x, y) -> 64 + bell(10, 25, Math.hypot(x, y)));
        for (int i = 40; i < RAY; i++) g[2][i] = Double.NaN;
        assertThat(Orography.survey(74, g, 1).relief()).isEqualTo(Relief.HILL);
        double[][] none = new double[Orography.RAYS][RAY];
        for (double[] r : none) Arrays.fill(r, Double.NaN);
        assertThat(Orography.survey(74, none, 1)).isEqualTo(Survey.FLAT);
    }
}
