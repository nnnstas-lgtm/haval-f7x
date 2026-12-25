"""Точный перевод описаний по словарю «деталь + неисправность». Чего нет в словаре, остаётся на английском."""
import re
COMP = {
"engine coolant temperature sensor":"датчик температуры охлаждающей жидкости","engine coolant temperature":"датчик температуры охлаждающей жидкости",
"intake air temperature sensor":"датчик температуры воздуха на впуске","intake air temperature":"датчик температуры воздуха на впуске",
"ambient air temperature sensor":"датчик наружной температуры","mass or volume air flow sensor":"датчик расхода воздуха","mass or volume air flow":"датчик расхода воздуха",
"manifold absolute pressure":"датчик давления во впускном коллекторе","manifold absolute pressure/barometric pressure":"датчик давления во впускном коллекторе",
"barometric pressure sensor":"датчик атмосферного давления","throttle/pedal position sensor/switch":"датчик положения дросселя или педали газа",
"engine oil pressure sensor/switch":"датчик давления масла","engine oil pressure sensor":"датчик давления масла","engine oil temperature sensor":"датчик температуры масла",
"fuel temperature sensor":"датчик температуры топлива","fuel pressure sensor":"датчик давления топлива","fuel rail pressure sensor":"датчик давления в топливной рампе",
"fuel level sensor":"датчик уровня топлива","fuel pressure regulator":"регулятор давления топлива","fuel pump":"топливный насос","fuel pump primary circuit":"топливный насос",
"fuel shutoff valve":"клапан отсечки топлива","fuel volume regulator":"регулятор подачи топлива","fuel volume regulator control":"регулятор подачи топлива",
"crankshaft position sensor":"датчик положения коленвала","camshaft position sensor":"датчик положения распредвала",
"knock/combustion vibration sensor":"датчик детонации","knock sensor":"датчик детонации","o2 sensor":"датчик кислорода","ho2s heater":"подогрев датчика кислорода","o2 sensor heater":"подогрев датчика кислорода",
"turbocharger/supercharger boost sensor":"датчик давления наддува","turbocharger/supercharger bypass valve":"перепускной клапан турбины",
"turbocharger/supercharger boost control":"управление наддувом","turbocharger/supercharger wastegate solenoid":"клапан вестгейта турбины","turbocharger/supercharger wastegate actuator":"привод вестгейта турбины",
"turbocharger/supercharger inlet pressure sensor":"датчик давления перед турбиной","charge air cooler temperature sensor":"датчик температуры интеркулера",
"egr":"клапан EGR","egr sensor":"датчик клапана EGR","egr temperature sensor":"датчик температуры EGR","evap system purge control valve":"клапан продувки адсорбера",
"evap system vent valve":"вентиляционный клапан адсорбера","evap system pressure sensor/switch":"датчик давления паров топлива","evap system":"система паров топлива",
"catalyst temperature sensor":"датчик температуры катализатора","exhaust gas temperature sensor":"датчик температуры выхлопа","exhaust pressure sensor":"датчик давления выхлопа",
"crankcase pressure sensor":"датчик давления в картере","cylinder head temperature sensor":"датчик температуры головки блока","coolant pump":"насос охлаждающей жидкости","engine coolant bypass valve":"перепускной клапан охлаждения",
"starter relay":"реле стартера","brake switch":"выключатель стоп-сигнала","brake pedal position sensor":"датчик педали тормоза","clutch position sensor":"датчик положения сцепления",
"clutch pedal position sensor":"датчик педали сцепления","cruise control multi-function input":"кнопки круиз-контроля","a/c refrigerant pressure sensor":"датчик давления кондиционера",
"active grille air shutter":"активные жалюзи радиатора","sensor reference voltage":"опорное напряжение датчиков","sensor power supply":"питание датчиков","system voltage":"напряжение бортовой сети",
"actuator supply voltage":"питание исполнительных механизмов","generator":"генератор","ignition coil":"катушка зажигания","mil":"лампа Check Engine","malfunction indicator lamp":"лампа Check Engine",
"transmission fluid temperature sensor":"датчик температуры масла коробки","transmission fluid pressure sensor/switch":"датчик давления масла коробки","transmission range sensor":"датчик положения селектора",
"input/turbine shaft speed sensor":"датчик скорости входного вала коробки","output shaft speed sensor":"датчик скорости выходного вала коробки","intermediate shaft speed sensor":"датчик скорости промежуточного вала",
"pressure control solenoid":"соленоид давления коробки","shift solenoid":"соленоид переключения передач","shift fork":"вилка переключения передач","torque converter clutch":"муфта гидротрансформатора",
"torque converter clutch solenoid":"соленоид муфты гидротрансформатора","gear shift position":"положение селектора","gear lever position sensor":"датчик положения селектора",
"vehicle speed sensor":"датчик скорости автомобиля","left front wheel speed sensor":"датчик скорости переднего левого колеса","right front wheel speed sensor":"датчик скорости переднего правого колеса",
"left rear wheel speed sensor":"датчик скорости заднего левого колеса","right rear wheel speed sensor":"датчик скорости заднего правого колеса","brake pressure sensor":"датчик давления в тормозах",
"steering angle sensor":"датчик угла поворота руля","yaw rate sensor":"датчик рыскания","intake air heater":"подогрев воздуха на впуске","intake manifold runner":"заслонка впускного коллектора",
"particulate filter pressure sensor":"датчик давления фильтра частиц","vehicle communication bus":"шина связи блоков (CAN)","neutral position sensor":"датчик нейтрали","fan":"вентилятор охлаждения",
"camshaft position actuator":"привод фаз газораспределения","throttle actuator":"привод дроссельной заслонки","throttle actuator control motor":"мотор дроссельной заслонки","brake booster pressure sensor":"датчик вакуума усилителя тормозов"}
COMP["evap system switching valve"]="переключающий клапан паров топлива"
SUF = {"":"неисправность","malfunction":"неисправность","open":"обрыв цепи","short":"замыкание","low":"слишком низкий сигнал","high":"слишком высокий сигнал","low voltage":"низкое напряжение","high voltage":"высокое напряжение",
"range/performance":"показания вне нормы","performance":"работает неправильно","intermittent":"сигнал пропадает","intermittent/erratic":"сигнал пропадает или скачет","erratic":"сигнал скачет","electrical":"неисправность цепи",
"stuck on":"не выключается","stuck off":"не включается","stuck open":"не закрывается","stuck closed":"не открывается","no signal":"нет сигнала","no activity detected":"нет сигнала",
"slow response":"медленно реагирует","input low":"слишком низкий сигнал","input high":"слишком высокий сигнал","control":"неисправность управления","control low":"слишком низкий сигнал управления","control high":"слишком высокий сигнал управления","control open":"обрыв цепи управления","control/open":"неисправность или обрыв цепи управления","range":"показания вне нормы","/open":"неисправность или обрыв цепи","control range/performance":"управление вне нормы","control performance":"управление вне нормы"}
MOD = {"ecm/pcm":"блоком двигателя","tcm":"блоком коробки передач","transfer case control module":"блоком раздаточной коробки","gear shift control module":"блоком селектора передач",
"all wheel drive control module":"блоком полного привода","four-wheel drive clutch control module":"блоком муфты полного привода","anti-lock brake system (abs) control module":"блоком ABS",
"vehicle dynamics control module":"блоком стабилизации","yaw rate sensor module":"датчиком рыскания","steering angle sensor module":"датчиком угла руля","tire pressure monitor module":"блоком давления в шинах",
"park brake control module":"блоком стояночного тормоза","brake system control module":"блоком тормозов","power steering control module":"блоком усилителя руля","body control module":"блоком кузова (BCM)",
"instrument panel cluster (ipc) control module":"приборной панелью","instrument panel cluster control module":"приборной панелью","restraints control module":"блоком подушек безопасности","hvac control module":"блоком климата",
"radio":"магнитолой","telematic control module":"блоком телематики","gateway":"межсетевым шлюзом","immobilizer control module":"иммобилайзером","vehicle immobilizer control module":"иммобилайзером",
"steering column control module":"блоком рулевой колонки","driver's door control module":"блоком водительской двери","fuel pump control module":"блоком топливного насоса","cruise control module":"блоком круиз-контроля",
"front camera module":"передней камерой","image processing module":"модулем камеры","parking assist control module":"блоком парковки","remote function actuation":"блоком бесключевого доступа","headlamp control module":"блоком фар"}
EXACT = {
"P0011":"Фазы газораспределения: впускной распредвал опережает (ряд 1)","P0012":"Фазы газораспределения: впускной распредвал запаздывает (ряд 1)","P0014":"Фазы газораспределения: выпускной распредвал опережает (ряд 1)","P0015":"Фазы газораспределения: выпускной распредвал запаздывает (ряд 1)",
"P0016":"Положение коленвала и впускного распредвала не совпадает (ряд 1)","P0017":"Положение коленвала и выпускного распредвала не совпадает (ряд 1)","P0087":"Слишком низкое давление в топливной рампе","P0088":"Слишком высокое давление в топливной рампе",
"P0101":"Датчик расхода воздуха: показания вне нормы","P0106":"Датчик давления во впускном коллекторе: показания вне нормы","P0125":"Двигатель не прогревается до рабочей температуры","P0128":"Термостат: двигатель прогревается слишком медленно",
"P0171":"Бедная смесь: много воздуха или мало топлива (ряд 1)","P0172":"Богатая смесь: много топлива или мало воздуха (ряд 1)","P0174":"Бедная смесь (ряд 2)","P0175":"Богатая смесь (ряд 2)","P0217":"Двигатель перегревается",
"P0219":"Превышены допустимые обороты двигателя","P0234":"Слишком высокое давление наддува","P0299":"Недостаточное давление наддува","P0300":"Пропуски зажигания в нескольких цилиндрах","P0325":"Датчик детонации 1: неисправность цепи","P0335":"Датчик положения коленвала: неисправность цепи","P0340":"Датчик положения распредвала: неисправность цепи (ряд 1)",
"P0401":"Клапан EGR: недостаточный поток","P0420":"Катализатор работает хуже нормы (ряд 1)","P0430":"Катализатор работает хуже нормы (ряд 2)","P0440":"Система паров топлива: неисправность","P0441":"Продувка адсорбера: неправильный поток","P0442":"Система паров топлива: малая утечка","P0455":"Система паров топлива: большая утечка","P0456":"Система паров топлива: очень малая утечка",
"P0500":"Датчик скорости автомобиля: неисправность","P0505":"Неисправность холостого хода","P0506":"Холостые обороты ниже нормы","P0507":"Холостые обороты выше нормы","P0524":"Слишком низкое давление масла в двигателе",
"P0560":"Напряжение бортовой сети: неисправность","P0562":"Низкое напряжение бортовой сети","P0563":"Высокое напряжение бортовой сети","P0600":"Нарушена связь между блоками","P0601":"Блок управления: ошибка контрольной суммы памяти","P0602":"Блок управления не запрограммирован","P0603":"Блок управления: ошибка сохранённой памяти","P0604":"Блок управления: ошибка оперативной памяти","P0605":"Блок управления: ошибка постоянной памяти","P0606":"Блок управления: внутренняя неисправность процессора",
"P0700":"Коробка передач сообщает о неисправности: нужны коды блока коробки","P0705":"Датчик положения селектора: неисправность цепи","P0730":"Неправильное передаточное отношение","P0741":"Муфта гидротрансформатора не включается","P0868":"Низкое давление масла в коробке","P0420":"Катализатор работает хуже нормы (ряд 1)",
"P2187":"Бедная смесь на холостом ходу (ряд 1)","P2188":"Богатая смесь на холостом ходу (ряд 1)","P2096":"Бедная смесь после катализатора (ряд 1)","P2097":"Богатая смесь после катализатора (ряд 1)","P2263":"Турбина: давление наддува не соответствует норме",
"U0001":"Скоростная шина CAN: неисправность","U0073":"Шина связи A отключена","U3000":"Блок управления: внутренняя неисправность","U3003":"Напряжение аккумулятора вне нормы"}

def _tail(s):
    """Отделяет ряд, датчик, букву варианта."""
    add, m = [], True
    while m:
        m = re.search(r'\s*[,(]?\s*\b(?:(bank|sensor|stage)\s+(\d))\)?$', s)
        if m:
            add.insert(0, {"bank":"ряд","sensor":"датчик","stage":"ступень"}[m[1]] + " " + m[2]); s = s[:m.start()].strip()
    return s, add

def _comp(s):
    """Деталь целиком; допускаются номер цилиндра и буква/номер варианта."""
    s = s.strip().replace('"', '')
    if s in COMP: return COMP[s]
    m = re.fullmatch(r'cylinder (\d+) (injector|fuel injector|glow plug|pressure sensor|ignition coil)(?: ([a-h]))?', s)
    if m:
        n = {"injector":"форсунка","fuel injector":"форсунка","glow plug":"свеча накала","pressure sensor":"датчик давления","ignition coil":"катушка зажигания"}[m[2]]
        return f"{n} цилиндра {m[1]}" + (f" ({m[3].upper()})" if m[3] else "")
    m = re.fullmatch(r'(.+?) ([a-h]|\d)', s)
    if m and m[1] in COMP: return f"{COMP[m[1]]} {m[2].upper()}"
    m = re.fullmatch(r'o2 sensor|ho2s heater', s)
    return None

def translate(code, en):
    if code in EXACT: return EXACT[code]
    m = re.fullmatch(r'P03(0[1-9]|1[0-2])', code)
    if m and "Misfire" in en: return f"Пропуски зажигания в цилиндре {int(m[1])}"
    s = re.sub(r'\s+', ' ', en.lower()).strip()
    m = re.fullmatch(r'lost communication with (.+?)(?: ([a-h]|\d))?', s)
    if m and m[1] in MOD: return f"Нет связи с {MOD[m[1]]}" + (f" {m[2].upper()}" if m[2] else "")
    m = re.fullmatch(r'invalid data received from (.+?)(?: ([a-h]|\d))?', s)
    if m and m[1] in MOD: return "Неверные данные: обмен с " + MOD[m[1]] + (f" {m[2].upper()}" if m[2] else "")
    s, add = _tail(s)
    for suf in sorted(SUF, key=len, reverse=True):
        for mid in (" circuit", ""):
            end = mid + ((" " if suf[:1] != "/" else "") + suf if suf else "")
            if not end or not s.endswith(end): continue
            head, more = _tail(s[:-len(end)])
            ru = _comp(head)
            if ru:
                extra = more + add
                return ru[0].upper() + ru[1:] + (f" ({', '.join(extra)})" if extra else "") + ": " + SUF[suf]
    return None
