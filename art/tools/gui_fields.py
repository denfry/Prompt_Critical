"""Фоны полей щитов машин (textures/gui/panel/<id>.png) вдвое детальнее GUI, по настоящим местным щитам.

Каждая машина получает фон по своему прототипу: материал (дверца шкафа в эмали, чугунная лицевая плита котла, дубовая
доска кузни, клёпаная сталь рудничного агрегата, мозаичный щит БЩУ, взрывозащищённый литой корпус, нержавейка чистой
комнаты, мраморный распределительный щит, бетон хранилища, бежевая стойка автоматики), обстановку (угольная пыль,
копоть, масло, химические потёки, сырость), мнемосхему по свободному месту щита в цвете среды по ГОСТ 14202 с символом
машины, знак опасности и заводскую табличку. Под приборы прорезаны гнёзда, под подписи (их рисует игра краской)
поставлены тёмные гравированные таблички, у ламп — гайки арматуры, у кнопок — накладки, у слотов — лотки.

Геометрия берётся из art/gui/layouts.json (./gradlew :pc-mod:runGameTestServer -PpanelDump), ширины подписей — по
шрифту Minecraft из клиентского jar в pc-mod/build/moddev/artifacts. Детерминирован: зерно — имя машины.

    python art/tools/gui_fields.py <repo> [id ...]
"""
import hashlib
import io
import json
import math
import random
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 2                      # пикселей текстуры на пиксель GUI
K = 4                      # пикселей холста на пиксель GUI (рисуем крупнее, уменьшаем до S)
OUT = "pc-mod/src/main/resources/assets/promptcritical/textures/gui/panel"
LAYOUTS = "art/gui/layouts.json"

# --- шрифт Minecraft: ширины строк, как у Font.width ------------------------------------------------------------

WIDTH = {" ": 4}


def load_font(root):
    jars = sorted((root / "pc-mod/build/moddev/artifacts").glob("neoforge-*-client-extra*.jar"))
    if not jars:
        sys.exit("no client-extra jar in pc-mod/build/moddev/artifacts: run ./gradlew :pc-mod:compileJava first")
    with zipfile.ZipFile(jars[0]) as z:
        providers = json.loads(z.read("assets/minecraft/font/include/default.json"))["providers"]
        for p in providers:
            if p.get("type") != "bitmap" or p.get("height", 8) != 8:
                continue
            ns, path = p["file"].split(":", 1) if ":" in p["file"] else ("minecraft", p["file"])
            img = Image.open(io.BytesIO(z.read(f"assets/{ns}/textures/{path}"))).convert("RGBA")
            rows = p["chars"]
            cw, ch = img.width // len(rows[0]), img.height // len(rows)
            a = np.asarray(img)[..., 3]
            for r, row in enumerate(rows):
                for c, char in enumerate(row):
                    if char in WIDTH or char == "\0":
                        continue
                    cell = a[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
                    cols = np.nonzero(cell.any(axis=0))[0]
                    WIDTH[char] = (int(cols.max()) + 1) * 8 // ch + 1 if len(cols) else 0


def text_width(s):
    s = s.replace("%%", "%")
    return sum(WIDTH.get(c, 6) for c in s)


# --- машины: материал, обстановка, среда мнемосхемы, символ, знак опасности ---------------------------------------
# среды по ГОСТ 14202: вода — зелёный, пар — красный, воздух — синий, газы — жёлтый, кислоты — оранжевый,
# щёлочи — фиолетовый, горючие жидкости — коричневый, прочие — серый
MEDIA = {"water": (0, 130, 60), "steam": (190, 30, 30), "air": (30, 90, 190), "gas": (230, 180, 0),
         "acid": (232, 110, 20), "alkali": (120, 60, 150), "oil": (110, 60, 30), "other": (110, 110, 110),
         "power": (40, 40, 40)}


def groups():
    g = {}

    def put(names, **kw):
        for n in names.split():
            g[n] = kw

    # кузня и ранний I0: дубовая доска на железных полосах, копоть
    put("bloomery forge_hearth smithing_anvil", mat="oak", env="soot", medium="air", sym="furnace")
    put("assembly_stand assembly_jig draw_plate winding_machine molding_station", mat="oak", env="dust", medium=None, sym=None)
    # котлы, паровые машины, печи: чугунная лицевая плита
    put("fire_tube_boiler water_tube_boiler grate_stoker", mat="castiron", env="soot", medium="steam", sym="boiler")
    put("steam_engine power_hammer", mat="castiron", env="oil", medium="steam", sym="engine")
    put("crucible_furnace cupola_furnace hot_blast_stove heating_furnace hardening_furnace heat_treatment_furnace "
        "reheating_furnace baking_furnace coke_battery sinter_strand matte_smelter peirce_smith_converter bof_vessel "
        "reduction_furnace sintering_furnace pyrolysis_furnace blast_furnace ladle_station", mat="castiron", env="soot",
        medium="air", sym="furnace")
    put("hrsg", mat="castiron", env="soot", medium="steam", sym="boiler")
    # рудник, обогащение, прокат, прессы: клёпаная сталь
    put("main_mine_fan", mat="riveted", env="dust", medium="air", sym="fan")
    put("degasification_pump", mat="riveted", env="dust", medium="gas", sym="pump")
    put("shaft_generator", mat="riveted", env="dust", medium="power", sym="generator")
    put("coal_jig dense_medium_separator flotation_cell magnetic_separator shakeout_grate", mat="riveted", env="dust",
        medium="water", sym="vessel")
    put("rolling_mill_stand sheet_mill wire_mill piercing_mill", mat="riveted", env="oil", medium="power", sym="motor")
    put("crank_press notching_press pellet_press", mat="riveted", env="oil", medium="power", sym="motor")
    # рудничные шкафы
    put("mine_drainage_pump", mat="cabinet", color="7032", env="dust", medium="water", sym="pump")
    put("mine_dispatch_cabinet", mat="cabinet", color="7032", env="dust", medium=None, sym=None)
    # станки: станочная зелёная эмаль
    put("machine_lathe milling_machine shaping_machine surface_grinder drill_press electrode_extruder hydrotest_bench",
        mat="cabinet", color="6011", env="oil", medium="power", sym="motor")
    put("welding_post welding_manipulator acetylene_generator pipe_welder", mat="cabinet", color="6011", env="soot", medium="gas", sym="vessel")
    put("electric_motor", mat="cabinet", color="5012", env="oil", medium="power", sym="motor")
    # химия, металлургия цветных, топливный цикл: шкафы в эмали
    chem = ("acid_plant acid_concentrator ammonia_converter amine_unit chlor_alkali_cell chlorine_liquefier claus_unit "
            "co2_absorber edc_cracker edc_unit pvc_reactor ldpe_reactor methanol_column methanol_converter "
            "nitric_acid_unit steam_reformer cracked_gas_unit air_separator helium_recovery_unit brine_treater "
            "byproduct_plant gs_exchange_tower heavy_water_column fluorination_reactor fluorine_cell hf_kiln "
            "hydrofluorination_reactor uo2_conversion uranium_ion_exchange alumina_calciner alumina_precipitator "
            "bayer_digester leach_tank precipitation_tank rotary_calciner electrorefining_cell pgm_refinery reduction_pot "
            "acheson_furnace submerged_arc_furnace centrifuge_cascade centrifugal_compressor electrode_boiler "
            "lrw_evaporator waste_compactor reactor_water_cleanup trichlorosilane_reactor siemens_reactor")
    put(chem, mat="cabinet", color="7035", env="chem", medium="other", sym="vessel")
    put("h2_electrolyser h2_fuel_cell h2_storage h2_compressor", mat="stainless", env="clean", medium="gas", sym="vessel",
        sign="flame")
    put("czochralski_puller ultrasonic_bath cleanroom_airlock wafer_saw quality_lab", mat="stainless", env="clean",
        medium=None, sym=None)
    # нефть и газ: взрывозащищённый литой корпус
    oil = ("crude_column vacuum_column catalytic_reformer fcc_unit delayed_coker hydrotreater gasoline_blender "
           "electrostatic_desalter ngl_fractionator low_temperature_separator three_phase_separator "
           "three_phase_separator_real line_heater_real wellhead pumpjack_real mud_pump mud_pump_real mainline_pump_real "
           "oil_tank_real oil_tank_floating_real gas_storage_bullet flare_ignition_panel vent_stack pig_trap tank_gauge "
           "drawworks_real drillers_console bop_accumulator logging_unit")
    put(oil, mat="exproof", env="oil", medium="oil", sym="vessel", sign="flame")
    put("cp_rectifier", mat="cabinet", color="7032", env="wet", medium="power", sym="transformer", sign="volt")
    # реакторы и пульты: мозаичный щит БЩУ
    nuc = ("pwr_reactor bwr_reactor candu_reactor candu_npd vver70_bpu bor60 sfr_reactor power_reactor reactor_controller "
           "control_room_core control_desk simulator_console training_simulator instructor_station transient_rod_drive "
           "irradiation_channel fuel_channel fuel_rack rod_loading_station annunciator_panel")
    put(nuc, mat="mosaic", env="clean", medium="water", sym="reactor", sign="rad")
    put("control_room_core control_desk simulator_console training_simulator instructor_station annunciator_panel",
        mat="mosaic", env="clean", medium=None, sym=None)
    # пульты прототипов: БПУ ВВЭР-70 (Райнсберг) и БОР-60 — серо-зелёная эмаль, NPD — кремовая эмаль AECL
    put("vver70_bpu bor60", mat="cabinet", color="6021", env="clean", medium="water", sym="reactor", sign="rad")
    put("candu_npd candu_reactor", mat="cabinet", color="1015", env="clean", medium="water", sym="reactor", sign="rad")
    put("grid_dispatch_center", mat="mosaic", env="clean", medium="power", sym="transformer")
    put("rtg_thermoelectric", mat="cabinet", color="7035", env="clean", medium="power", sym="generator", sign="rad")
    put("deep_geological_repository near_surface_repository hlw_vault purex_cell", mat="concrete", env="clean",
        medium=None, sym=None, sign="rad")
    # электрика: мраморный щит и шкафы КРУ
    put("lv_switchboard instrument_synchroscope energy_meter", mat="marble", env="clean", medium="power",
        sym="transformer", sign="volt")
    put("lv_distribution_box switchgear_cell distribution_transformer rectifier_unit grid_consumer grid_fe_interface",
        mat="cabinet", color="7035", env="clean", medium="power", sym="transformer", sign="volt")
    put("diesel_generator", mat="cabinet", color="6011", env="oil", medium="oil", sym="generator")
    put("wind_turbine tidal_unit pumped_storage_unit", mat="cabinet", color="7035", env="wet", medium="power",
        sym="generator", sign="volt")
    put("tide_gauge", mat="cabinet", color="7032", env="wet", medium="water", sym=None)
    # автоматика, связь, ЭВМ: бежевые стойки
    auto = ("automation_analog_comparator automation_analog_differentiator automation_analog_function "
            "automation_analog_integrator automation_analog_multiplier automation_analog_summer automation_cam_controller "
            "automation_gas_detector automation_manual_station automation_power_supply automation_process_switch "
            "automation_relay automation_signal_converter automation_sis_logic automation_stepping_switch "
            "automation_time_relay relay_cabinet watchdog_relay operator_terminal simulation_workstation mes_server "
            "historian_server market_terminal intercom_station plant_loudspeaker permit_board maintenance_panel lamp_rack "
            "manway")
    put(auto, mat="rack", env="clean", medium=None, sym=None)
    put("operator_terminal simulation_workstation mes_server historian_server market_terminal", mat="vdu", env="clean",
        medium=None, sym=None)
    return g


DEFAULT = dict(mat="cabinet", color="7032", env="clean", medium=None, sym=None)
RAL = {"6021": (150, 168, 140), "1015": (222, 210, 180), "7032": (186, 182, 164), "7035": (204, 206, 200), "6011": (122, 146, 116), "5012": (96, 140, 178)}
DARK = {"oak": (40, 44, 48), "castiron": (34, 30, 26), "mosaic": (30, 30, 30), "exproof": (30, 30, 30)}


# --- холст -------------------------------------------------------------------------------------------------------

class Field:
    def __init__(self, ident, lay):
        self.id = ident
        self.W, self.H = lay["w"], lay["h"]
        self.w, self.h = self.W * K, self.H * K
        seed = int(hashlib.md5(ident.encode()).hexdigest()[:8], 16)
        self.rnd = random.Random(seed)
        self.rng = np.random.default_rng(seed)
        self.yy, self.xx = np.mgrid[0:self.h, 0:self.w]
        self.busy = np.zeros((self.H, self.W), bool)     # занятые элементами клетки поля (GUI px)

    def noise(self, sigma, amp=1.0):
        """Гладкий шум с нулевым средним и СКО amp; sigma в пикселях GUI."""
        n = Image.fromarray((self.rng.random((self.h, self.w)) * 255).astype(np.uint8))
        a = np.asarray(n.filter(ImageFilter.GaussianBlur(max(0.5, sigma * K))), float)
        return (a - a.mean()) / (a.std() + 1e-6) * amp

    def mark(self, x0, y0, x1, y1, pad=0):
        x0, y0 = max(0, int(x0 - pad)), max(0, int(y0 - pad))
        x1, y1 = min(self.W, int(math.ceil(x1 + pad))), min(self.H, int(math.ceil(y1 + pad)))
        if x1 > x0 and y1 > y0:
            self.busy[y0:y1, x0:x1] = True

    def free(self, x0, y0, x1, y1):
        if x0 < 3 or y0 < 3 or x1 > self.W - 3 or y1 > self.H - 3:
            return False
        return not self.busy[int(y0):int(math.ceil(y1)), int(x0):int(math.ceil(x1))].any()


def R(*v):
    return [c * K for c in v]


def layer(f):
    return Image.new("RGBA", (f.w, f.h), (0, 0, 0, 0))


def over(img, lay, blur=0.0):
    if blur:
        lay = lay.filter(ImageFilter.GaussianBlur(blur * K))
    return Image.alpha_composite(img, lay)


def to_img(a):
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert("RGBA")


def tone(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c[:3])


def light(f, a, k=0.08):
    """Свет сверху слева на плоской поверхности."""
    return a * (1 + k / 2 - k * (0.6 * f.yy / f.h + 0.4 * f.xx / f.w))[..., None]


# --- материалы ---------------------------------------------------------------------------------------------------

def edge(img, f, gap=(26, 26, 24), hi=1.14, lo=0.7):
    """Щель вокруг поля и отогнутая кромка: светлая сверху и слева, тёмная снизу и справа."""
    a = np.asarray(img, float).copy()
    a[:K, :, :3] = gap; a[-K:, :, :3] = gap; a[:, :K, :3] = gap; a[:, -K:, :3] = gap
    a[K:2 * K, K:-K, :3] *= hi; a[K:-K, K:2 * K, :3] *= hi * 0.97
    a[-2 * K:-K, K:-K, :3] *= lo; a[K:-K, -2 * K:-K, :3] *= lo * 1.05
    return to_img(a)


def screw(d, x, y, r=1.2, rnd=None, metal=(176, 176, 172)):
    d.ellipse(R(x - r - 0.2, y - r - 0.1, x + r + 0.3, y + r + 0.4), fill=(0, 0, 0, 90))
    d.ellipse(R(x - r, y - r, x + r, y + r), fill=tone(metal, 0.6) + (255,))
    d.ellipse(R(x - r * 0.8, y - r * 0.8, x + r * 0.7, y + r * 0.7), fill=metal + (255,))
    a = (rnd.random() if rnd else 0.3) * math.pi
    d.line(R(x - r * 0.7 * math.cos(a), y - r * 0.7 * math.sin(a), x + r * 0.7 * math.cos(a), y + r * 0.7 * math.sin(a)),
           fill=(50, 50, 48, 255), width=max(1, int(0.4 * K)))


def mat_cabinet(f, spec):
    base = np.array(RAL[spec.get("color", "7032")], float)
    a = np.ones((f.h, f.w, 3)) * base + (f.noise(0.5, 1.8) + f.noise(3, 2.6))[..., None]
    img = edge(to_img(light(f, a)), f)
    d = ImageDraw.Draw(img)
    for x, y in ((4, 4), (f.W - 5, 4), (4, f.H - 5), (f.W - 5, f.H - 5)):
        screw(d, x, y, rnd=f.rnd)
        f.mark(x - 2, y - 2, x + 2, y + 2)
    # петли слева, замок под ключ справа
    for hy in (f.H * 0.22, f.H * 0.7):
        hy = int(hy)
        d.rectangle(R(1, hy, 4, hy + 12), fill=(64, 64, 62, 255))
        for i in range(3 * K):
            c = int(90 + 90 * math.sin(math.pi * i / (3 * K)))
            d.line([K + i, hy * K, K + i, (hy + 12) * K], fill=(c, c, c, 255))
        d.line(R(1, hy + 6, 4, hy + 6), fill=(40, 40, 40, 255), width=1)
        f.mark(0, hy, 5, hy + 12)
    ly = int(f.H * 0.45)
    if f.free(f.W - 9, ly - 4, f.W - 2, ly + 4):
        d.ellipse(R(f.W - 8, ly - 3, f.W - 2, ly + 3), fill=(70, 70, 70, 255))
        d.ellipse(R(f.W - 7.6, ly - 2.6, f.W - 2.4, ly + 2.6), fill=(150, 150, 148, 255))
        d.rectangle(R(f.W - 5.8, ly - 0.8, f.W - 4.2, ly + 0.8), fill=(30, 30, 30, 255))
        f.mark(f.W - 9, ly - 4, f.W, ly + 4)
    return img


def mat_rack(f, spec):
    """Стойка автоматики: бежевая эмаль, тёмная рама, вентиляционные прорези вверху, винты 19-дюймовых направляющих."""
    base = np.array((200, 194, 172), float)
    a = np.ones((f.h, f.w, 3)) * base + (f.noise(0.5, 1.5) + f.noise(4, 2.0))[..., None]
    img = edge(to_img(light(f, a)), f, gap=(60, 58, 52))
    d = ImageDraw.Draw(img)
    for x in (2.5, f.W - 2.5):
        d.rectangle(R(x - 1.5, 1, x + 1.5, f.H - 1), fill=(84, 82, 76, 255))
        d.line(R(x - 1.5, 1, x - 1.5, f.H - 1), fill=(130, 128, 120, 255), width=K // 2)
        for y in range(8, f.H - 4, 16):
            screw(d, x, y, r=0.9, rnd=f.rnd, metal=(190, 190, 186))
        f.mark(x - 2, 0, x + 2, f.H)
    return img


def mat_vdu(f, spec):
    """Видеотерминал: корпус из пластика цвета замазки, за табло и трендом — экран ЭЛТ со скруглёнными углами,
    выпуклым стеклом (темнее к краям) и строками развёртки, в утопленной рамке."""
    a = np.ones((f.h, f.w, 3)) * np.array((206, 198, 176), float) + (f.noise(0.3, 1.6) + f.noise(5, 2))[..., None]
    img = edge(to_img(light(f, a, 0.06)), f, gap=(70, 66, 58))
    boxes = [body_box(e) for e in spec["_lay"]["elements"] if e["k"] in ("readout", "trace", "plot")]
    if not boxes:
        return img
    x0, y0 = min(b[0] for b in boxes) - 5, min(b[1] for b in boxes) - 5
    x1, y1 = max(b[2] for b in boxes) + 5, max(b[3] for b in boxes) + 5
    x0, y0, x1, y1 = max(3, x0), max(3, y0), min(f.W - 3, x1), min(f.H - 3, y1)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle(R(x0 - 3, y0 - 3, x1 + 3, y1 + 3), radius=5 * K, fill=(150, 144, 126, 255))
    d.rounded_rectangle(R(x0 - 2, y0 - 2, x1 + 2, y1 + 2), radius=4 * K, fill=(48, 46, 42, 255))
    crt = np.zeros((f.h, f.w, 3)) + np.array((14, 24, 18), float)
    cx, cy = (x0 + x1) / 2 * K, (y0 + y1) / 2 * K
    r = np.hypot((f.xx - cx) / ((x1 - x0) / 2 * K), (f.yy - cy) / ((y1 - y0) / 2 * K))
    crt *= (1.25 - 0.45 * r ** 2)[..., None]
    crt[(f.yy // (K // 2)) % 2 == 0] *= 0.85
    m = Image.new("L", (f.w, f.h), 0)
    ImageDraw.Draw(m).rounded_rectangle(R(x0, y0, x1, y1), radius=3 * K, fill=255)
    img.paste(to_img(crt), (0, 0), m)
    d = ImageDraw.Draw(img)
    d.arc(R(x0 + 2, y0 + 2, x0 + 40, y0 + 30), 190, 250, fill=(255, 255, 255, 40), width=K)
    f.mark(x0 - 3, y0 - 3, x1 + 3, y1 + 3)
    return img


def mat_castiron(f, spec):
    """Лицевая плита отливкой: чёрный чугун с песчаной коркой, литой бортик, болты по краю."""
    a = np.ones((f.h, f.w, 3)) * np.array((56, 54, 52), float)
    a += (f.noise(0.25, 3.0) + f.noise(1.5, 3.5) + f.noise(8, 3))[..., None]
    a = light(f, a, 0.18)
    img = edge(to_img(a), f, gap=(14, 12, 10), hi=1.5, lo=0.6)
    d = ImageDraw.Draw(img)
    # литой бортик в 3 px: свет сверху слева
    d.rectangle(R(3, 3, f.W - 3, f.H - 3), outline=(84, 82, 78, 255), width=K)
    d.line(R(3, f.H - 3, f.W - 3, f.H - 3), fill=(26, 24, 22, 255), width=K)
    d.line(R(f.W - 3, 3, f.W - 3, f.H - 3), fill=(30, 28, 26, 255), width=K)
    f.mark(0, 0, f.W, 4); f.mark(0, f.H - 4, f.W, f.H); f.mark(0, 0, 4, f.H); f.mark(f.W - 4, 0, f.W, f.H)
    for x in list(range(10, f.W - 6, 36)) + [f.W - 6]:
        for y in (1.6, f.H - 1.6):
            d.regular_polygon((x * K, y * K, 1.2 * K), 6, rotation=f.rnd.uniform(0, 60), fill=(96, 92, 86, 255))
    return img


def mat_oak(f, spec):
    """Доска из дубовых плах по горизонтали, тёмные щели, две железные полосы на гвоздях."""
    a = np.zeros((f.h, f.w, 3))
    oak = np.array((120, 84, 50), float)
    plank = 13
    grain = f.noise(0.3, 1.0)
    grain = np.asarray(Image.fromarray(((grain + 4) * 30).clip(0, 255).astype(np.uint8)).resize(
        (f.w, f.h // 6)).resize((f.w, f.h)), float) / 30 - 4
    for i in range(0, f.H, plank):
        k = 1 + f.rnd.uniform(-0.12, 0.1)
        sl = slice(i * K, min(f.h, (i + plank) * K))
        a[sl] = oak * k
    a += (grain * 7 + f.noise(5, 4))[..., None]
    a = light(f, a, 0.2)
    for i in range(plank, f.H, plank):
        a[i * K - K // 2:i * K + K // 2] *= 0.35
        a[i * K + K // 2:i * K + K] *= 1.1
    img = edge(to_img(a), f, gap=(20, 14, 10))
    d = ImageDraw.Draw(img)
    for x in (int(f.W * 0.06), int(f.W * 0.94)):
        d.rectangle(R(x - 2, 1, x + 2, f.H - 1), fill=(46, 44, 42, 255))
        d.line(R(x - 2, 1, x - 2, f.H - 1), fill=(96, 92, 86, 255), width=K // 2)
        for y in range(plank // 2, f.H, plank):
            d.ellipse(R(x - 0.8, y - 0.8, x + 0.8, y + 0.8), fill=(110, 104, 96, 255))
        f.mark(x - 3, 0, x + 3, f.H)
    return img


def mat_riveted(f, spec):
    """Листовая сталь, окрашенная по сурику: шов посередине с рядом заклёпок, заклёпки по краю, сколы до ржавчины."""
    base = np.array(f.rnd.choice([(96, 110, 96), (112, 100, 86), (84, 98, 110)]), float)
    a = np.ones((f.h, f.w, 3)) * base + (f.noise(0.4, 2.5) + f.noise(5, 4))[..., None]
    chips = (f.noise(1.2, 1) > 2.2) & ((f.yy < 6 * K) | (f.yy > f.h - 6 * K) | (f.xx < 6 * K) | (f.xx > f.w - 6 * K))
    a[chips] = (118, 62, 34)
    img = edge(to_img(light(f, a, 0.14)), f, gap=(24, 22, 20))
    d = ImageDraw.Draw(img)
    for x in range(5, f.W - 3, 8):
        for y in (2.6, f.H - 2.6):
            screw(d, x, y, r=0.9, metal=tone(base, 1.3))
    for y in range(10, f.H - 6, 8):
        for x in (2.6, f.W - 2.6):
            screw(d, x, y, r=0.9, metal=tone(base, 1.3))
    f.mark(0, 0, f.W, 4); f.mark(0, f.H - 4, f.W, f.H); f.mark(0, 0, 4, f.H); f.mark(f.W - 4, 0, f.W, f.H)
    return img


def mat_mosaic(f, spec):
    """Мозаичный щит БЩУ: светлые плитки 6 px (24 мм на настоящем щите) с тонкими швами, рамка из анодированного профиля."""
    base = np.array((196, 200, 190), float)
    a = np.ones((f.h, f.w, 3)) * base + f.noise(0.6, 1.2)[..., None]
    tile = 6
    for gx in range(0, f.W, tile):
        for gy in range(0, f.H, tile):
            a[gy * K:(gy + tile) * K, gx * K:(gx + tile) * K] *= 1 + f.rnd.uniform(-0.02, 0.02)
    for g in range(0, f.W, tile):
        a[:, g * K:g * K + 1] *= 0.72
    for g in range(0, f.H, tile):
        a[g * K:g * K + 1, :] *= 0.72
    img = edge(to_img(light(f, a, 0.05)), f, gap=(70, 72, 74), hi=1.05, lo=0.8)
    d = ImageDraw.Draw(img)
    d.rectangle(R(0, 0, f.W, f.H), outline=(120, 124, 126, 255), width=K * 2)
    d.line(R(0, 0.5, f.W, 0.5), fill=(180, 184, 186, 255), width=K)
    f.mark(0, 0, f.W, 3); f.mark(0, f.H - 3, f.W, f.H); f.mark(0, 0, 3, f.H); f.mark(f.W - 3, 0, f.W, f.H)
    return img


def mat_exproof(f, spec):
    """Взрывозащищённая оболочка: литой алюминий, широкий фланец на частых болтах, крышка в серо-голубой эмали."""
    al = np.array((170, 172, 170), float)
    a = np.ones((f.h, f.w, 3)) * al + (f.noise(0.25, 2.5) + f.noise(3, 3))[..., None]
    inner = (f.xx > 5 * K) & (f.xx < f.w - 5 * K) & (f.yy > 5 * K) & (f.yy < f.h - 5 * K)
    a[inner] = a[inner] * 0 + np.array((128, 146, 160)) + f.noise(2, 2.0)[inner][..., None]   # серо-голубая эмаль
    img = edge(to_img(light(f, a, 0.12)), f, gap=(30, 30, 30))
    d = ImageDraw.Draw(img)
    d.rectangle(R(5, 5, f.W - 5, f.H - 5), outline=(110, 110, 104, 255), width=K // 2)
    step = 14
    for x in range(8, f.W - 4, step):
        for y in (2.5, f.H - 2.5):
            d.regular_polygon((x * K, y * K, 1.3 * K), 6, fill=(120, 122, 120, 255))
            d.ellipse(R(x - 0.6, y - 0.6, x + 0.6, y + 0.6), fill=(60, 60, 60, 255))
    for y in range(10, f.H - 6, step):
        for x in (2.5, f.W - 2.5):
            d.regular_polygon((x * K, y * K, 1.3 * K), 6, fill=(120, 122, 120, 255))
            d.ellipse(R(x - 0.6, y - 0.6, x + 0.6, y + 0.6), fill=(60, 60, 60, 255))
    f.mark(0, 0, f.W, 5); f.mark(0, f.H - 5, f.W, f.H); f.mark(0, 0, 5, f.H); f.mark(f.W - 5, 0, f.W, f.H)
    return img


def mat_stainless(f, spec):
    """Шлифованная нержавейка: штрихи шлифовки по горизонтали, холодный блик, винты с потайной головкой."""
    st = np.array((188, 192, 196), float)
    brush = f.rng.normal(0, 1, (f.h, 1)) * 3.5 + f.noise(0.2, 1.0)
    brush = np.asarray(Image.fromarray(((brush + 10) * 10).clip(0, 255).astype(np.uint8)).filter(
        ImageFilter.BoxBlur(0)).resize((f.w // 24, f.h)).resize((f.w, f.h)), float) / 10 - 10
    a = np.ones((f.h, f.w, 3)) * st + brush[..., None] + 10 * np.exp(-((f.xx / f.w - 0.3) ** 2) / 0.05)[..., None]
    img = edge(to_img(light(f, a, 0.06)), f, gap=(80, 84, 88))
    d = ImageDraw.Draw(img)
    for x, y in ((3.5, 3.5), (f.W - 3.5, 3.5), (3.5, f.H - 3.5), (f.W - 3.5, f.H - 3.5)):
        screw(d, x, y, r=1.0, rnd=f.rnd, metal=(206, 208, 210))
        f.mark(x - 2, y - 2, x + 2, y + 2)
    return img


def mat_marble(f, spec):
    """Распределительный щит на мраморной доске: белый мрамор с серыми прожилками, латунные болты креплений."""
    a = np.ones((f.h, f.w, 3)) * np.array((222, 220, 212), float) + f.noise(2, 2)[..., None]
    v = f.noise(4, 1)
    veins = np.exp(-np.abs(np.sin(v * 2.4 + f.xx / f.w * 3 + f.yy / f.h * 2)) * 18)
    a -= (veins * 46)[..., None] * np.array((1, 1, 0.9))
    img = edge(to_img(light(f, a, 0.05)), f, gap=(40, 36, 30))
    d = ImageDraw.Draw(img)
    for x, y in ((5, 5), (f.W - 5, 5), (5, f.H - 5), (f.W - 5, f.H - 5)):
        d.ellipse(R(x - 2, y - 2, x + 2, y + 2), fill=(120, 92, 40, 255))
        d.ellipse(R(x - 1.6, y - 1.6, x + 1.4, y + 1.4), fill=(206, 170, 92, 255))
        f.mark(x - 3, y - 3, x + 3, y + 3)
    return img


def mat_concrete(f, spec):
    """Окрашенный бетон стены хранилища: швы щитовой опалубки, отверстия от стяжек, ниже — полоса масляной краски."""
    a = np.ones((f.h, f.w, 3)) * np.array((168, 166, 158), float)
    a += (f.noise(0.3, 3) + f.noise(2, 4) + f.noise(10, 4))[..., None]
    pores = f.noise(0.25, 1) > 2.6
    a[pores] *= 0.7
    a[f.yy > f.h * 0.82] = a[f.yy > f.h * 0.82] * 0.55 + np.array((60, 90, 80)) * 0.45
    img = edge(to_img(light(f, a, 0.1)), f, gap=(50, 50, 48))
    d = ImageDraw.Draw(img)
    for x in range(0, f.W, 60):
        d.line(R(x, 0, x, f.H), fill=(130, 128, 122, 255), width=K // 2)
    for x in range(30, f.W, 60):
        for y in (12, f.H * 0.5):
            if f.free(x - 2, y - 2, x + 2, y + 2):
                d.ellipse(R(x - 1.2, y - 1.2, x + 1.2, y + 1.2), fill=(90, 88, 84, 255))
    return img


MATERIALS = {"cabinet": mat_cabinet, "rack": mat_rack, "vdu": mat_vdu, "castiron": mat_castiron, "oak": mat_oak,
             "riveted": mat_riveted, "mosaic": mat_mosaic, "exproof": mat_exproof, "stainless": mat_stainless,
             "marble": mat_marble, "concrete": mat_concrete}


# --- элементы щита: гнёзда, накладки, таблички -------------------------------------------------------------------

def label_box(e, lab):
    """Прямоугольник подписи, которую рисует игра краской (PanelArt), по самой широкой из en и ru."""
    k, x, y = e["k"], e["x"], e["y"]
    tw = max(text_width(e.get("en", "")), text_width(e.get("ru", ""))) if "en" in e else 0
    if not tw:
        return None
    if k in ("dial", "scope"):
        s = e["size"]
        tw = min(tw, s + 24)
        return (x + s / 2 - tw / 2 - 3, y + s + 1, x + s / 2 + tw / 2 + 3, y + s + 11)
    if k == "glass":
        tw = min(tw, 60)
        return (x + 6 - tw / 2 - 3, y + e["h"] + 1, x + 6 + tw / 2 + 3, y + e["h"] + 11)
    if k == "lamp":
        return (x + 15, y + 1, x + 16 + tw + 2, y + 12)
    if k == "bar":
        return (x - 2, y - 11, x + min(tw, e["w"]) + 2, y - 1)
    if k == "caption":
        return (x - 2, y - 2, x + tw + 2, y + 9)
    if k in ("utube", "firebox", "indicator", "plot"):
        tw = min(tw, e["w"] + 20)
        return (x + e["w"] / 2 - tw / 2 - 3, y + e["h"] + 1, x + e["w"] / 2 + tw / 2 + 3, y + e["h"] + 11)
    return None


def clip_label(lb, e, lay):
    """Табличка не заходит под соседние приборы: игра сжимает подпись до свободного места, табличка тоже."""
    x0, y0, x1, y1 = lb
    left = e["k"] in ("lamp", "bar", "caption")
    mid = (x0 + x1) / 2
    boxes = [body_box(o) for o in lay["elements"] if o is not e] +             [(s["x"] - 2, s["y"] - 2, s["x"] + 18, s["y"] + 18) for s in lay.get("slots", [])]
    for b in boxes:
        if not b or b[1] >= y1 or b[3] <= y0 or b[2] <= x0 or b[0] >= x1:
            continue
        if left:
            if b[0] <= x0 + 6:
                return None
            x1 = b[0] - 1
        elif b[0] >= mid:
            x1 = b[0] - 1
        elif b[2] <= mid:
            x0 = b[2] + 1
        else:
            return None
    return (x0, y0, x1, y1) if x1 - x0 >= 8 else None


def body_box(e):
    k, x, y = e["k"], e["x"], e["y"]
    if k in ("dial", "scope"):
        return (x, y, x + e["size"], y + e["size"])
    if k == "glass":
        return (x - 2, y, x + 14, y + e["h"])
    if k == "lamp":
        return (x - 1, y - 1, x + 15, y + 15)
    if k == "bar":
        return (x, y, x + e["w"], y + 8)
    if k == "readout":
        return (x, y, x + e["w"], y + 13)
    if k == "button":
        return (x, y, x + e["w"], y + 16)
    if k == "text":
        return (x, y, x + e["w"] + 40, y + 16)
    if k == "caption":
        return None
    return (x, y, x + e["w"], y + e["h"])


def plate_color(spec):
    return DARK.get(spec["mat"], (24, 24, 24))


def engraved(d, box, spec, f):
    """Тёмная гравированная табличка на двух заклёпках под подписью краской."""
    x0, y0, x1, y1 = box
    x0, x1 = max(2, x0), min(f.W - 2, x1)
    if x1 - x0 < 6:
        return
    c = plate_color(spec)
    d.rectangle(R(x0 + 0.4, y0 + 0.5, x1 + 0.4, y1 + 0.5), fill=(0, 0, 0, 80))
    d.rectangle(R(x0, y0, x1, y1), fill=tone(c, 0.7) + (255,))
    d.rectangle(R(x0 + 0.5, y0 + 0.5, x1 - 0.5, y1 - 0.5), fill=c + (255,))
    d.line(R(x0, y0, x1, y0), fill=tone(c, 2.6) + (255,), width=max(1, K // 3))
    if spec["mat"] == "oak":                        # грифельная табличка: сколотые края, без заклёпок
        return
    for x in (x0 + 1.4, x1 - 1.4):
        cy = (y0 + y1) / 2
        d.ellipse(R(x - 0.6, cy - 0.6, x + 0.6, cy + 0.6), fill=(150, 150, 146, 255))


def fittings(img, f, lay, spec):
    """Сначала тени гнёзд и накладок (под ними), затем сами гнёзда, накладки, лотки и таблички подписей."""
    sh = layer(f)
    sd = ImageDraw.Draw(sh)
    for e in lay["elements"]:
        b = body_box(e)
        if b:
            f.mark(*b, pad=1)
            if e["k"] in ("dial", "scope"):
                s = e["size"]
                cx, cy, r = e["x"] + s / 2, e["y"] + s / 2, s / 2 + 0.6
                sd.ellipse(R(cx - r + 0.3, cy - r + 0.5, cx + r + 0.8, cy + r + 1.2), fill=(0, 0, 0, 150))
            elif e["k"] == "button":
                sd.rectangle(R(b[0] - 0.6, b[1] - 0.4, b[2] + 1.2, b[3] + 1.2), fill=(0, 0, 0, 110))
            elif e["k"] not in ("lamp", "glass"):
                sd.rectangle(R(b[0] - 1, b[1] - 1, b[2] + 1.6, b[3] + 1.8), fill=(0, 0, 0, 120))
        lb = label_box(e, spec)
        if lb:
            lb = clip_label(lb, e, lay)
        if lb:
            f.mark(*lb, pad=1)
    for s in lay.get("slots", []):
        x, y = s["x"] - 1, s["y"] - 1
        sd.rectangle(R(x - 1.5, y - 1.5, x + 19.5, y + 19.5), fill=(0, 0, 0, 130))
        f.mark(x - 2, y - 2, x + 20, y + 20, pad=1)
    img = over(img, sh, 0.8)
    d = ImageDraw.Draw(img)
    for e in lay["elements"]:
        k, x, y = e["k"], e["x"], e["y"]
        if k in ("dial", "scope"):
            s = e["size"]
            cx, cy, r = x + s / 2, y + s / 2, s / 2 + 0.6
            ring = tone(img.getpixel((int(max(1, x - 3) * K), int(cy * K))), 0.72)
            d.ellipse(R(cx - r, cy - r, cx + r, cy + r), fill=ring + (255,))
        elif k == "lamp":
            d.ellipse(R(x - 1, y - 1, x + 15, y + 15), fill=(88, 88, 84, 255))
            d.ellipse(R(x - 0.5, y - 0.5, x + 14.5, y + 14.5), fill=(160, 158, 148, 255))
        elif k == "button":
            d.rectangle(R(x - 1, y - 1, x + e["w"] + 1, y + 17), fill=(58, 58, 60, 255))
            words = (e.get("en", "") + " " + e.get("ru", "")).lower().replace("(", " ").replace(")", " ").split()
            if any(w in ("scram", "trip", "dump", "аз", "аз-5") or w.startswith(("emergenc", "аварийн")) for w in words):
                # аварийная кнопка в красно-белой рамке
                hatch = Image.new("RGBA", ((e["w"] + 6) * K, 22 * K), (236, 232, 224, 255))
                hd = ImageDraw.Draw(hatch)
                for i in range(-24, e["w"] + 30, 4):
                    hd.line(R(i, 0, i - 22, 22), fill=(200, 30, 24, 255), width=2 * K)
                img.paste(hatch, (int((x - 3) * K), int((y - 3) * K)))
                d = ImageDraw.Draw(img)
                d.rectangle(R(x - 1, y - 1, x + e["w"] + 1, y + 17), fill=(58, 58, 60, 255))
        elif k == "glass":
            g = tone(MEDIA["water"], 0.8) + (255,)
            d.rectangle(R(x + 4.5, y - 3, x + 7.5, y), fill=g)
            d.rectangle(R(x + 4.5, y + e["h"], x + 7.5, y + e["h"] + 2), fill=g)
            for yy in (y + 2, y + e["h"] - 3):
                d.rectangle(R(x - 2.5, yy - 1, x + 14.5, yy + 1.5), fill=(70, 72, 74, 255))
    for s in lay.get("slots", []):
        x, y = s["x"] - 1, s["y"] - 1
        d.rectangle(R(x - 2, y - 2, x + 20, y + 20), fill=(72, 74, 74, 255))
        d.line(R(x - 2, y + 20, x + 20, y + 20), fill=(170, 172, 170, 255), width=K // 2)
    for e in lay["elements"]:
        lb = label_box(e, spec)
        lb = lb and clip_label(lb, e, lay)
        if lb:
            engraved(d, lb, spec, f)
    return img


# --- мнемосхема, знаки, табличка ---------------------------------------------------------------------------------

def free_run(f, minlen, band=3):
    """Самая длинная свободная горизонталь с просветом band сверху и снизу: (y, x0, x1) или None."""
    best = None
    for y in range(24, f.H - 6):
        rows = f.busy[y - band:y + band + 1].any(axis=0)
        x = 0
        while x < f.W:
            if rows[x]:
                x += 1
                continue
            x0 = x
            while x < f.W and not rows[x]:
                x += 1
            x0, x1 = max(x0, 6), min(x, f.W - 6)
            if x1 - x0 >= minlen and (best is None or x1 - x0 > best[2] - best[1] or
                                      (x1 - x0 == best[2] - best[1] and y > best[0])):
                best = (y, x0, x1)
    return best


def symbol(d, kind, cx, cy, col, bg):
    """Условное обозначение машины на мнемосхеме (ГОСТ 2.780/2.721 упрощённо), высотой 8 px."""
    w = max(1, int(0.8 * K))
    if kind == "pump":
        d.ellipse(R(cx - 4, cy - 4, cx + 4, cy + 4), fill=bg, outline=col, width=w)
        d.polygon(R(cx - 2, cy - 3, cx - 2, cy + 3, cx + 3.5, cy), fill=col)
    elif kind == "fan":
        d.ellipse(R(cx - 4, cy - 4, cx + 4, cy + 4), fill=bg, outline=col, width=w)
        for a in (0, 120, 240):
            r = math.radians(a)
            d.line(R(cx, cy, cx + 3.4 * math.cos(r), cy + 3.4 * math.sin(r)), fill=col, width=w)
    elif kind in ("motor", "generator"):
        d.ellipse(R(cx - 4, cy - 4, cx + 4, cy + 4), fill=bg, outline=col, width=w)
        if kind == "motor":
            d.line(R(cx - 2, cy + 2, cx - 2, cy - 2, cx, cy, cx + 2, cy - 2, cx + 2, cy + 2), fill=col, width=w)
        else:
            d.arc(R(cx - 2.4, cy - 1.6, cx, cy + 1.6), 180, 360, fill=col, width=w)
            d.arc(R(cx, cy - 1.6, cx + 2.4, cy + 1.6), 0, 180, fill=col, width=w)
    elif kind == "transformer":
        d.ellipse(R(cx - 5, cy - 3.2, cx + 1.4, cy + 3.2), fill=bg, outline=col, width=w)
        d.ellipse(R(cx - 1.4, cy - 3.2, cx + 5, cy + 3.2), outline=col, width=w)
    elif kind == "boiler":
        d.rounded_rectangle(R(cx - 6, cy - 3.5, cx + 6, cy + 3.5), radius=3 * K, fill=bg, outline=col, width=w)
        d.line(R(cx - 4, cy + 1.5, cx - 2, cy - 1.5, cx, cy + 1.5, cx + 2, cy - 1.5, cx + 4, cy + 1.5), fill=col, width=w)
    elif kind == "engine":
        d.rectangle(R(cx - 6, cy - 3, cx + 1, cy + 3), fill=bg, outline=col, width=w)
        d.line(R(cx - 4, cy, cx + 3, cy), fill=col, width=w)
        d.ellipse(R(cx + 1.5, cy - 3.5, cx + 8.5, cy + 3.5), fill=bg, outline=col, width=w)
    elif kind == "furnace":
        d.rectangle(R(cx - 5, cy - 4, cx + 5, cy + 4), fill=bg, outline=col, width=w)
        d.polygon(R(cx - 2.5, cy + 3, cx, cy - 2.5, cx + 2.5, cy + 3), fill=(200, 60, 20))
    elif kind == "reactor":
        d.rectangle(R(cx - 5, cy - 4, cx + 5, cy + 4), fill=bg, outline=col, width=w)
        d.ellipse(R(cx - 2.6, cy - 2.6, cx + 2.6, cy + 2.6), outline=col, width=w)
        d.ellipse(R(cx - 0.9, cy - 0.9, cx + 0.9, cy + 0.9), fill=col)
    else:                                           # аппарат: колонна, ёмкость, реактор химический
        d.rounded_rectangle(R(cx - 3, cy - 4.5, cx + 3, cy + 4.5), radius=int(2.6 * K), fill=bg, outline=col, width=w)


def valve(d, x, y, col):
    d.polygon(R(x - 2.6, y - 2, x - 2.6, y + 2, x + 2.6, y - 2, x + 2.6, y + 2), fill=col)


def mimic(img, f, spec):
    medium, sym = spec.get("medium"), spec.get("sym")
    if not medium:
        return img
    run = free_run(f, 50)
    if not run:
        run = free_run(f, 34, band=2)
    if not run:
        return img
    y, x0, x1 = run
    d = ImageDraw.Draw(img)
    col = MEDIA[medium] + (255,)
    bg = img.getpixel((int((x0 + x1) / 2 * K), int((y - 3) * K)))
    w = 1.5 if medium != "power" else 0.8
    d.rectangle(R(x0, y - w / 2 + 0.3, x1 - 3, y + w / 2 + 0.3), fill=(0, 0, 0, 60))
    d.rectangle(R(x0, y - w / 2, x1 - 3, y + w / 2), fill=col)
    d.polygon(R(x1 - 5, y - 2.4, x1 - 5, y + 2.4, x1, y), fill=col)
    d.line(R(x0, y - 3, x0, y + 3), fill=col, width=max(1, int(0.8 * K)))
    L = x1 - x0
    if sym and L >= 40:
        symbol(d, sym, x0 + L * 0.45, y, col, bg)
    if medium != "power" and L >= 90:
        valve(d, x0 + L * 0.18, y, col)
        valve(d, x0 + L * 0.75, y, col)
    f.mark(x0, y - 5, x1, y + 5)
    return img


def sign(img, f, kind):
    """Наклейка знака опасности 11×11 в свободном углу (ГОСТ 12.4.026): треугольник или жёлтый квадрат с трилистником."""
    if not kind:
        return img
    for y in range(f.H - 16, 22, -2):
        for x in range(f.W - 16, 6, -2):
            if f.free(x - 1, y - 1, x + 12, y + 12):
                d = ImageDraw.Draw(img)
                Y, B = (246, 196, 0, 255), (20, 20, 20, 255)
                if kind == "rad":
                    d.rectangle(R(x, y, x + 11, y + 11), fill=Y, outline=B, width=max(1, K // 3))
                    cx, cy = x + 5.5, y + 5.5
                    for a in (90, 210, 330):
                        d.pieslice(R(cx - 4.2, cy - 4.2, cx + 4.2, cy + 4.2), -a - 30, -a + 30, fill=B)
                    d.ellipse(R(cx - 1.6, cy - 1.6, cx + 1.6, cy + 1.6), fill=Y)
                    d.ellipse(R(cx - 1.0, cy - 1.0, cx + 1.0, cy + 1.0), fill=B)
                else:
                    d.polygon(R(x + 5.5, y + 0.5, x + 11, y + 10.5, x, y + 10.5), fill=B)
                    d.polygon(R(x + 5.5, y + 2.2, x + 9.6, y + 9.6, x + 1.4, y + 9.6), fill=Y)
                    if kind == "volt":
                        d.polygon(R(x + 6.2, y + 3.6, x + 4.2, y + 6.8, x + 5.8, y + 6.8, x + 4.8, y + 9.2,
                                    x + 7.2, y + 5.8, x + 5.6, y + 5.8), fill=B)
                    else:
                        d.polygon(R(x + 5.5, y + 3.8, x + 7.4, y + 7.2, x + 6.6, y + 9.2, x + 4.4, y + 9.2,
                                    x + 3.6, y + 7.2), fill=B)
                f.mark(x - 1, y - 1, x + 12, y + 12)
                return img
    return img


def nameplate(img, f, spec, glyphs):
    """Заводская табличка: штампованный алюминий, год выпуска и заводской номер."""
    year = {"oak": 1890, "castiron": 1912, "riveted": 1934, "marble": 1928, "cabinet": 1958, "exproof": 1966,
            "mosaic": 1974, "rack": 1979, "vdu": 1984, "stainless": 1983, "concrete": 1981}[spec["mat"]] + f.rnd.randint(0, 9)
    txt = f"{year}  {f.rnd.randint(100, 9999):04d}"
    pw = text_width(txt) / 2 + 5
    for y in range(f.H - 9, 22, -1):
        for x in range(6, f.W - int(pw) - 6):
            if f.free(x - 1, y - 1, x + pw + 1, y + 7):
                d = ImageDraw.Draw(img)
                d.rectangle(R(x + 0.3, y + 0.4, x + pw + 0.3, y + 6.4), fill=(0, 0, 0, 80))
                d.rectangle(R(x, y, x + pw, y + 6), fill=(196, 198, 196, 255), outline=(120, 122, 120, 255),
                            width=max(1, K // 4))
                stamp(img, txt, (x + 2.5) * K, (y + 1) * K, glyphs, (60, 62, 64))
                f.mark(x - 1, y - 1, x + pw + 1, y + 7)
                return img
    return img


def stamp(img, s, px, py, glyphs, col):
    """Мелкий шрифт: глифы Minecraft 8 px текстуры, то есть полпикселя GUI на точку."""
    k = K // S
    x = px
    for ch in s:
        g = glyphs.get(ch)
        if g is not None:
            m = g.resize((g.width * k, g.height * k), Image.NEAREST)
            img.paste(Image.new("RGBA", m.size, col + (255,)), (int(x), int(py)), m)
        x += WIDTH.get(ch, 6) * k


def ascii_glyphs(root):
    jar = sorted((root / "pc-mod/build/moddev/artifacts").glob("neoforge-*-client-extra*.jar"))[0]
    with zipfile.ZipFile(jar) as z:
        a = Image.open(io.BytesIO(z.read("assets/minecraft/textures/font/ascii.png"))).convert("RGBA")
    out = {}
    for ch in "0123456789 ":
        o = ord(ch)
        out[ch] = a.crop(((o % 16) * 8, (o // 16) * 8, (o % 16) * 8 + 8, (o // 16) * 8 + 8)).split()[3]
    return out


# --- обстановка --------------------------------------------------------------------------------------------------

def weather(img, f, env):
    a = np.asarray(img, float).copy()
    rgb = a[..., :3]
    if env == "dust":
        dust = np.clip((f.yy / f.h - 0.6) / 0.4, 0, 1) ** 1.6 * (0.55 + 0.45 * (f.noise(3) > 0))
        rgb[:] = rgb * (1 - 0.45 * dust[..., None]) + np.array((40, 38, 36)) * 0.45 * dust[..., None]
        specks = f.rng.random((f.h, f.w)) < 0.0012 * np.clip((f.yy / f.h - 0.65) / 0.35, 0, 1)
        rgb[specks] *= 0.55
    elif env == "soot":
        soot = np.clip((0.4 - f.yy / f.h) / 0.4, 0, 1) ** 1.4 * (0.6 + 0.4 * (f.noise(6) > -0.3))
        rgb[:] = rgb * (1 - 0.4 * soot[..., None]) + np.array((22, 20, 18)) * 0.4 * soot[..., None]
    elif env == "oil":
        for _ in range(f.rnd.randint(2, 4)):
            x = f.rnd.uniform(0.1, 0.9) * f.w
            y0 = f.rnd.uniform(0.5, 0.8) * f.h
            m = np.exp(-((f.xx - x) / (1.2 * K)) ** 2) * (f.yy > y0) * np.clip((f.yy - y0) / (12 * K), 0, 1)
            rgb[:] = rgb * (1 - 0.35 * m[..., None]) + np.array((50, 34, 18)) * 0.35 * m[..., None]
        bottom = np.clip((f.yy / f.h - 0.85) / 0.15, 0, 1) * 0.35
        rgb[:] = rgb * (1 - bottom[..., None]) + np.array((44, 36, 26)) * bottom[..., None]
    elif env == "chem":
        for _ in range(f.rnd.randint(1, 3)):
            x, y = f.rnd.uniform(0.1, 0.9) * f.w, f.rnd.uniform(0.6, 0.95) * f.h
            r = f.rnd.uniform(5, 10) * K
            m = np.clip(1 - np.hypot(f.xx - x, (f.yy - y) * 1.6) / r, 0, 1) ** 0.7 * (0.5 + 0.5 * (f.noise(1) > 0))
            rgb[:] = rgb * (1 - 0.25 * m[..., None]) + np.array((214, 200, 140)) * 0.25 * m[..., None]
    elif env == "wet":
        for _ in range(f.rnd.randint(3, 6)):
            x, y0 = f.rnd.uniform(0.05, 0.95) * f.w, f.rnd.uniform(0.1, 0.6) * f.h
            m = np.exp(-((f.xx - x) / (0.8 * K)) ** 2) * (f.yy > y0) * np.exp(-(f.yy - y0) / (14 * K))
            rgb[:] = rgb * (1 - 0.4 * m[..., None]) + np.array((120, 66, 30)) * 0.4 * m[..., None]
    vign = 1 - 0.06 * (((f.xx / f.w - 0.5) * 2) ** 2 + ((f.yy / f.h - 0.5) * 2) ** 2)
    rgb[:] = rgb * vign[..., None]
    return to_img(a)


# --- сборка ------------------------------------------------------------------------------------------------------

def paint(ident, lay, spec, glyphs):
    f = Field(ident, lay)
    f.mark(f.W / 2 - 64, 2, f.W / 2 + 64, 21)          # латунная табличка с названием машины
    img = MATERIALS[spec["mat"]](f, dict(spec, _lay=lay))
    img = fittings(img, f, lay, spec)
    img = weather(img, f, spec.get("env"))
    img = mimic(img, f, spec)
    img = sign(img, f, spec.get("sign"))
    img = nameplate(img, f, spec, glyphs)
    return img.resize((f.W * S, f.H * S), Image.LANCZOS)


def main():
    root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    load_font(root)
    glyphs = ascii_glyphs(root)
    layouts = json.loads((root / LAYOUTS).read_text(encoding="utf-8"))
    table = groups()
    only = sys.argv[2:]
    out = root / OUT
    out.mkdir(parents=True, exist_ok=True)
    unknown = [i for i in layouts if i not in table]
    for ident, lay in layouts.items():
        if only and ident not in only:
            continue
        spec = dict(DEFAULT, **table.get(ident, {}))
        paint(ident, lay, spec, glyphs).save(out / f"{ident}.png", optimize=True)
    print(f"panels: {len(only) or len(layouts)}" + (f"; default style for {len(unknown)}: {' '.join(unknown)}" if unknown else ""))


if __name__ == "__main__":
    main()
