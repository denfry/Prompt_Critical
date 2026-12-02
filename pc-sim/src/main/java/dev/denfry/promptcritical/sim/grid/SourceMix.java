package dev.denfry.promptcritical.sim.grid;

/**
 * Источники электрического острова по виду (07 §7.7.1, 15 §15.9.3), Вт. Сетевой инвертор и FE-интерфейс на экспорте
 * ведомы сетью: частоту они не держат и в $H_{sys}$ входят только синтетической инерцией (15 §15.9.3). Чем больше их
 * доля в мощности острова, тем меньше $H_{sys}$ на ватт генерации и круче провал частоты при небалансе. Выше предела
 * {@code grid.fe_max_share} = 0,5 диспетчер получает предупреждение — это не запрет и не отключение.
 *
 * @param feExportW   экспорт FE-интерфейсов (07 §7.7.1)
 * @param lowInertiaW инверторные источники без синтетической инерции: экспорт FE, солнечные, батарейные без
 *                    регулирования частоты, топливные элементы (15 §15.9.3)
 * @param supplyW     мощность всех источников острова: синхронные машины, инверторы, ГАЭС, ВЭУ
 */
public record SourceMix(double feExportW, double lowInertiaW, double supplyW) {
    public static final SourceMix NONE = new SourceMix(0, 0, 0);

    /** Доля экспорта FE в мощности острова (07 §7.7.1). */
    public double feShare() {
        return share(feExportW);
    }

    /** Доля инверторных источников без синтетической инерции, экспорт FE включён (15 §15.9.3). */
    public double lowInertiaShare() {
        return share(lowInertiaW);
    }

    /** Предупреждение диспетчеру: доля инверторов без инерции выше предела {@code maxShare} (07 §7.7.1, 15 §15.9.3). */
    public boolean lowInertia(double maxShare) {
        return lowInertiaShare() > maxShare;
    }

    private double share(double w) {
        return supplyW > 0 ? Math.min(1, w / supplyW) : 0;
    }
}
