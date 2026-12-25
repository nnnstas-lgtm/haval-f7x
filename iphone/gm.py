"""Коды GM: у кодов B, C и части U и P здесь другой смысл, чем в общем стандарте. Строка: код | как у GM | по-русски.

Источники:
0  gsi.ext.gm.com/gmspo/mode6: 16OBDG07A Engine Diagnostics и Transmission Diagnostics (Escalade 2016, 6.2 L86)
1  gm.saturn.team/Cadillac/Escalade/2009/dtc: заводские описания, номера кодов у GM сквозные
2  бюллетени GM на static.nhtsa.gov и заводские описания других моделей GM
3  общий список Cadillac из data/dtc_codes.db, подставляет build.py"""

OFFICIAL = """
C124F | Lateral Acceleration Sensor Signal Low Voltage | Датчик бокового ускорения: слишком низкое напряжение
C1250 | Lateral Acceleration Sensor Signal High Voltage | Датчик бокового ускорения: слишком высокое напряжение
C1251 | Lateral Acceleration Signal Stuck In Range | Датчик бокового ускорения: сигнал застыл
C1252 | Longitudinal Acceleration Sensor Signal Low Voltage | Датчик продольного ускорения: слишком низкое напряжение
C1253 | Longitudinal Acceleration Sensor Signal High Voltage | Датчик продольного ускорения: слишком высокое напряжение
C1254 | Longitudinal Acceleration Signal Stuck In Range | Датчик продольного ускорения: сигнал застыл
P1101 | Inlet Airflow System Performance | Воздух на впуске: расход не сходится с расчётом
P111E | Engine Coolant Temperature Sensor Not Plausible | Датчик температуры двигателя: неправдоподобные показания
P112F | Radiator Coolant Temperature Sensor Not Plausible | Датчик температуры радиатора: неправдоподобные показания
P1248 | Injector 1 Low Side Circuit Shorted To High Side Circuit | Форсунка цилиндра 1: замыкание между проводами управления
P1249 | Injector 2 Low Side Circuit Shorted To High Side Circuit | Форсунка цилиндра 2: замыкание между проводами управления
P124A | Injector 3 Low Side Circuit Shorted To High Side Circuit | Форсунка цилиндра 3: замыкание между проводами управления
P124B | Injector 4 Low Side Circuit Shorted To High Side Circuit | Форсунка цилиндра 4: замыкание между проводами управления
P124C | Injector 5 Low Side Circuit Shorted To High Side Circuit | Форсунка цилиндра 5: замыкание между проводами управления
P124D | Injector 6 Low Side Circuit Shorted To High Side Circuit | Форсунка цилиндра 6: замыкание между проводами управления
P124E | Injector 7 Low Side Circuit Shorted To High Side Circuit | Форсунка цилиндра 7: замыкание между проводами управления
P124F | Injector 8 Low Side Circuit Shorted To High Side Circuit | Форсунка цилиндра 8: замыкание между проводами управления
P1255 | Fuel Pump Driver Over Temperature | Блок топливного насоса: перегрев
P1258 | Engine Metal Over Temperature Active | Двигатель перегрет: включилась защита от перегрева
P127C | High Pressure Sensor 2 Out Of Range Low | Датчик давления топлива 2: слишком низкий сигнал
P127D | High Pressure Sensor 2 Out Of Range High | Датчик давления топлива 2: слишком высокий сигнал
P129D | Fuel Pump Driver Module Ignition Switch Run/Start Position Circuit Low | Блок топливного насоса: слишком низкий сигнал зажигания
P129E | Fuel Pump Driver Control Module Signal Message Counter Incorrect | Блок топливного насоса: ошибка в сообщениях блоку двигателя
P12A6 | Fuel Pump Driver Control Module Enable Circuit Performance | Блок топливного насоса: неверный сигнал включения
P12A8 | Fuel Pump Control Status Signal Message Counter Incorrect | Блок топливного насоса: ошибка в сообщениях о состоянии
P12E3 | Cylinder Deactivation Exhaust Flow Valve Control Circuit/Open | Клапан выхлопа для отключения цилиндров: обрыв цепи управления
P12E4 | Cylinder Deactivation Exhaust Flow Valve Control Circuit Low | Клапан выхлопа для отключения цилиндров: слишком низкий сигнал управления
P12E5 | Cylinder Deactivation Exhaust Flow Valve Control Circuit High | Клапан выхлопа для отключения цилиндров: слишком высокий сигнал управления
P12E7 | Cylinder Deactivation Exhaust Flow Valve Feedback Circuit Low Duty Cycle (Bank 1) | Клапан выхлопа для отключения цилиндров (ряд 1): слишком низкое заполнение сигнала положения
P12E8 | Cylinder Deactivation Exhaust Flow Valve Feedback Circuit High Duty Cycle (Bank 1) | Клапан выхлопа для отключения цилиндров (ряд 1): слишком высокое заполнение сигнала положения
P12E9 | Cylinder Deactivation Exhaust Flow Valve Open Position (Bank 1) | Клапан выхлопа для отключения цилиндров (ряд 1): открытое положение вне нормы
P12EA | Cylinder Deactivation Exhaust Flow Valve Closed Position (Bank 1) | Клапан выхлопа для отключения цилиндров (ряд 1): закрытое положение вне нормы
P12EB | Cylinder Deactivation Exhaust Flow Valve Feedback Circuit Low Frequency (Bank 1) | Клапан выхлопа для отключения цилиндров (ряд 1): слишком низкая частота сигнала положения
P12EC | Cylinder Deactivation Exhaust Flow Valve Feedback Circuit High Frequency (Bank 1) | Клапан выхлопа для отключения цилиндров (ряд 1): слишком высокая частота сигнала положения
P12ED | Cylinder Deactivation Exhaust Flow Valve Feedback Circuit Incorrect Frequency (Bank 1) | Клапан выхлопа для отключения цилиндров (ряд 1): неверная частота сигнала положения
P12EF | Cylinder Deactivation Exhaust Flow Valve Stuck Closed (Bank 1) | Клапан выхлопа для отключения цилиндров (ряд 1): не открывается
P12F0 | Cylinder Deactivation Exhaust Flow Valve Stuck Open (Bank 1) | Клапан выхлопа для отключения цилиндров (ряд 1): не закрывается
P12F1 | Cylinder Deactivation Exhaust Flow Valve Position Not Learned (Bank 1) | Клапан выхлопа для отключения цилиндров (ряд 1): обучение положения не выполнено
P12F2 | Cylinder Deactivation Exhaust Flow Valve Actuator Performance (Bank 1) | Клапан выхлопа для отключения цилиндров (ряд 1): привод работает неправильно
P12F4 | Cylinder Deactivation Exhaust Flow Valve Feedback Circuit Low Duty Cycle (Bank 2) | Клапан выхлопа для отключения цилиндров (ряд 2): слишком низкое заполнение сигнала положения
P12F5 | Cylinder Deactivation Exhaust Flow Valve Feedback Circuit High Duty Cycle (Bank 2) | Клапан выхлопа для отключения цилиндров (ряд 2): слишком высокое заполнение сигнала положения
P12F6 | Cylinder Deactivation Exhaust Flow Valve Open Position (Bank 2) | Клапан выхлопа для отключения цилиндров (ряд 2): открытое положение вне нормы
P12F7 | Cylinder Deactivation Exhaust Flow Valve Closed Position (Bank 2) | Клапан выхлопа для отключения цилиндров (ряд 2): закрытое положение вне нормы
P12F8 | Cylinder Deactivation Exhaust Flow Valve Feedback Circuit Low Frequency (Bank 2) | Клапан выхлопа для отключения цилиндров (ряд 2): слишком низкая частота сигнала положения
P12F9 | Cylinder Deactivation Exhaust Flow Valve Feedback Circuit High Frequency (Bank 2) | Клапан выхлопа для отключения цилиндров (ряд 2): слишком высокая частота сигнала положения
P12FA | Cylinder Deactivation Exhaust Flow Valve Feedback Circuit Incorrect Frequency (Bank 2) | Клапан выхлопа для отключения цилиндров (ряд 2): неверная частота сигнала положения
P12FC | Cylinder Deactivation Exhaust Flow Valve Stuck Closed (Bank 2) | Клапан выхлопа для отключения цилиндров (ряд 2): не открывается
P12FD | Cylinder Deactivation Exhaust Flow Valve Stuck Open (Bank 2) | Клапан выхлопа для отключения цилиндров (ряд 2): не закрывается
P12FE | Cylinder Deactivation Exhaust Flow Valve Position Not Learned (Bank 2) | Клапан выхлопа для отключения цилиндров (ряд 2): обучение положения не выполнено
P12FF | Cylinder Deactivation Exhaust Flow Valve Actuator Performance (Bank 2) | Клапан выхлопа для отключения цилиндров (ряд 2): привод работает неправильно
P135A | Ignition Coil Positive Voltage Circuit Group 1 | Питание катушек зажигания, группа 1: неисправность
P135B | Ignition Coil Positive Voltage Circuit Group 2 | Питание катушек зажигания, группа 2: неисправность
P1380 | ABS Rough Road Malfunction | Нет данных от ABS о неровной дороге: пропуски зажигания проверяются не полностью
P1381 | ABS System Rough Road Detection Communication Fault | Сбой обмена с ABS о неровной дороге: пропуски зажигания проверяются не полностью
P1400 | Cold Start Emissions Reduction System Fault | Прогрев катализатора после холодного пуска: неисправность
P150A | Replicated Transmission Output Speed Signal, No Activity | Скорость на выходе коробки: нет сигнала
P150B | Replicated Transmission Output Speed Signal Intermittent | Скорость на выходе коробки: сигнал пропадает
P150C | Transmission Engine Speed Request Circuit | Запрос оборотов двигателя от коробки: ошибка в сообщениях
P1516 | Steady State Actuation Fault | Дроссельная заслонка не держит заданное положение
P151E | Communication Error With Active Grill Air Shutter Module A | Жалюзи радиатора A: ошибка связи
P151F | Communication Error With Active Grill Air Shutter Module B | Жалюзи радиатора B: ошибка связи
P1553 | Adaptive Cruise Control Signal Circuit | Адаптивный круиз-контроль: ошибка в сообщениях
P155A | Cruise Control Switch State Undetermined | Кнопки круиз-контроля: состояние не определяется
P155B | Cruise Control Set/Coast Signal 2 Circuit | Кнопка круиз-контроля SET, сигнал 2: неисправность
P155C | Cruise Control Resume/Acceleration Signal 2 Circuit | Кнопка круиз-контроля RES, сигнал 2: неисправность
P159F | Analog Mode Switch Circuit Low | Переключатель режимов движения: слишком низкий сигнал
P15A0 | Analog Mode Switch Circuit High | Переключатель режимов движения: слишком высокий сигнал
P15A1 | Analog Mode Switch Performance | Переключатель режимов движения: неверный сигнал
P15F6 | Front Object Detection Control Module Torque Request Signal Message Counter Incorrect | Обнаружение препятствий впереди: ошибка в запросе тяги
P15F8 | Automatic Braking Engine Torque Request Signal Message Incorrect | Автоматическое торможение: ошибка в запросе тяги
P163A | High Pressure Fuel Pump Current Monitor | Топливный насос высокого давления: ток вне нормы
P1682 | Ignition Voltage Correlation | Питание зажигания: напряжения двух цепей не сходятся
P16A0 | Throttle Position Sensor SENT Communication Circuit Low | Датчик положения дросселя: слишком низкий сигнал связи
P16A1 | Throttle Position Sensor SENT Communication Circuit High | Датчик положения дросселя: слишком высокий сигнал связи
P16A2 | Throttle Position Sensor SENT Communication Circuit Performance | Датчик положения дросселя: ошибка в сообщениях
P16E9 | Transmission Control Module, Secondary Processor Peripheral | Блок коробки передач: неисправность второго процессора
P16F0 | Transmission Control Module, No Secondary Processor Message | Блок коробки передач: второй процессор не отвечает
P16F3 | Internal Control Module Redundant Memory Performance | Блок управления: ошибка внутренней проверки данных
P16F4 | Transmission Control Module, Range Calculation | Блок коробки передач: ошибка внутреннего расчёта диапазона
P16FB | Transmission Control Module, Output Speed Calculation | Блок коробки передач: ошибка внутреннего расчёта скорости
P175F | Lateral Acceleration Signal Circuit | Боковое ускорение для коробки: ошибка в сообщениях
P1761 | Tap Up And Down Switch Signal Circuit | Кнопки ручного переключения передач: ошибка в сообщениях
P1762 | Transmission Mode Switch Signal Circuit | Переключатель режима коробки: ошибка в сообщениях
P1765 | Upshift Switch Circuit 2 | Кнопка повышения передачи, цепь 2: кнопка залипла
P1766 | Downshift Switch Circuit 2 | Кнопка понижения передачи, цепь 2: кнопка залипла
P1767 | Up And Down Shift Switch Circuit 2 | Кнопки ручного переключения передач, цепь 2: неверное напряжение
P176B | Transmission Intermediate Speed Sensor Performance | Промежуточный датчик скорости коробки: показания вне нормы
P176C | Transmission Intermediate Speed Sensor Circuit Low | Промежуточный датчик скорости коробки: слишком низкий сигнал
P176D | Transmission Intermediate Speed Sensor Circuit High | Промежуточный датчик скорости коробки: слишком высокий сигнал
P1824 | Internal Mode Switch P Circuit High Voltage | Датчик положения селектора, контакт P: слишком высокое напряжение
P182A | Internal Mode Switch A Circuit Low Voltage | Датчик положения селектора, контакт A: слишком низкое напряжение
P182B | Internal Mode Switch B Circuit Low Voltage | Датчик положения селектора, контакт B: слишком низкое напряжение
P182C | Internal Mode Switch B Circuit High Voltage | Датчик положения селектора, контакт B: слишком высокое напряжение
P182D | Internal Mode Switch P Circuit Low Voltage | Датчик положения селектора, контакт P: слишком низкое напряжение
P182E | Internal Mode Switch, Invalid Range | Датчик положения селектора: недопустимое сочетание сигналов
P182F | Internal Mode Switch C Circuit High Voltage | Датчик положения селектора, контакт C: слишком высокое напряжение
P1838 | Internal Mode Switch A Circuit High Voltage | Датчик положения селектора, контакт A: слишком высокое напряжение
P1839 | Internal Mode Switch C Circuit Low Voltage | Датчик положения селектора, контакт C: слишком низкое напряжение
P1840 | Internal Mode Switch S Circuit Low Voltage | Датчик положения селектора, контакт S: слишком низкое напряжение
P1841 | Internal Mode Switch S Circuit High Voltage | Датчик положения селектора, контакт S: слишком высокое напряжение
P184C | Transmission Cooling Fan Control Circuit Open/Low | Вентилятор охлаждения коробки: обрыв цепи управления или замыкание на массу
P184F | Transmission Cooling Fan Performance | Вентилятор охлаждения коробки: плохо охлаждает
P185F | Transfer Case Shift Pending | Раздаточная коробка: переключение не завершено
P1876 | Tap Up And Down Enable Switch Circuit | Включение ручного режима коробки: неверный сигнал
P18B5 | Internal Mode Switch A Circuit Shorted | Датчик положения селектора, контакт A: замыкание
P18B6 | Internal Mode Switch B Circuit Shorted | Датчик положения селектора, контакт B: замыкание
P18B7 | Internal Mode Switch C Circuit Shorted | Датчик положения селектора, контакт C: замыкание
P18B8 | Internal Mode Switch P Circuit Shorted | Датчик положения селектора, контакт P: замыкание
P18B9 | Internal Mode Switch S Circuit Shorted | Датчик положения селектора, контакт S: замыкание
P18BA | Internal Mode Switch A Stuck Off | Датчик положения селектора, контакт A: не включается
P18BB | Internal Mode Switch B Stuck Off | Датчик положения селектора, контакт B: не включается
P18BC | Internal Mode Switch C Stuck Off | Датчик положения селектора, контакт C: не включается
P18BD | Internal Mode Switch P Stuck Off | Датчик положения селектора, контакт P: не включается
P18BE | Internal Mode Switch S Stuck Off | Датчик положения селектора, контакт S: не включается
P18C0 | Internal Mode Switch B Stuck On | Датчик положения селектора, контакт B: не выключается
P18C1 | Internal Mode Switch C Stuck On | Датчик положения селектора, контакт C: не выключается
P18C2 | Internal Mode Switch P Stuck On | Датчик положения селектора, контакт P: не выключается
P18C3 | Internal Mode Switch S Stuck On | Датчик положения селектора, контакт S: не выключается
P18C4 | Gear Position Sensor Circuit A Low | Датчик включённой передачи, цепь A: слишком низкий сигнал
P18C5 | Gear Position Sensor Circuit A High | Датчик включённой передачи, цепь A: слишком высокий сигнал
P18C6 | Gear Position Sensor Circuit B Low | Датчик включённой передачи, цепь B: слишком низкий сигнал
P18C7 | Gear Position Sensor Circuit B High | Датчик включённой передачи, цепь B: слишком высокий сигнал
P18C9 | Gear Position Sensor Indicates Incorrect Gear Ratio | Датчик включённой передачи: показания не сходятся с передаточным числом
P18CA | Gear Position Sensor Not Learned | Датчик включённой передачи: обучение не выполнено
P1915 | Internal Mode Switch Does Not Indicate Park/Neutral During Start | Датчик положения селектора: при пуске не показал P и N
U1501 | Control Module Communication LIN Bus 1 Off | Шина LIN 1 отключена
U1510 | LIN Bus 1 Lost Communication With Device 0 (Shutter 1) | Нет связи с жалюзи радиатора 1
U1511 | LIN Bus 1 Lost Communication With Device 1 (Shutter 2) | Нет связи с жалюзи радиатора 2
U18A2 | Lost Communication With Fuel Pump Driver Control Module | Нет связи с блоком топливного насоса
U216A | Lost Communication With Front Object Detection Control Module | Нет связи с блоком обнаружения препятствий впереди
U2616 | Fuel Pump Driver Control Module Lost Communication With ECM/PCM | Блок топливного насоса не получает данные от блока двигателя
"""

ESCALADE_2009 = """
C0035 | Left Front Wheel Speed Sensor Circuit | Датчик скорости левого переднего колеса
C0040 | Right Front Wheel Speed Sensor Circuit | Датчик скорости правого переднего колеса
C0045 | Left Rear Wheel Speed Sensor Circuit | Датчик скорости левого заднего колеса
C0050 | Right Rear Wheel Speed Sensor Circuit | Датчик скорости правого заднего колеса
C005A | Simultaneous Dropout Of Both Wheel Speed Sensors On One Axle | Одновременно пропали сигналы обоих датчиков колёс одной оси
C0110 | Pump Motor Circuit | Мотор насоса ABS
C012A | Master Cylinder Pressure Sensor | Датчик давления в главном тормозном цилиндре
C0131 | ABS Pressure Circuit | Датчик давления в тормозах (ABS)
C0161 | ABS Brake Switch Circuit | Сигнал педали тормоза для ABS
C0176 | System Thermal Error | Электроусилитель руля: перегрев
C0179 | System Thermal | Клапаны ABS: перегрев
C0186 | Lateral Accelerometer | Датчик бокового ускорения
C0196 | Yaw Rate Circuit | Датчик поворота кузова (рыскания)
C0201 | ABS Enable Relay Contact Circuit | Реле питания ABS
C0242 | ECM Indicated TCS Malfunction | Блок двигателя сообщил о сбое противобуксовочной системы
C0245 | Wheel Speed Sensor Frequency Error | Показания датчиков колёс расходятся
C0252 | VSES Sensors Uncorrelated | Датчики стабилизации противоречат друг другу
C0253 | Centering Error | Неверное нулевое положение руля
C0256 | Valve Relay Contact Circuit | Реле клапанов тормозной системы
C0267 | Low Brake Fluid Indicated | Низкий уровень тормозной жидкости
C0277 | Brake Pedal Position Sensor | Датчик положения педали тормоза
C0292 | VSES Combination Sensor Circuit | Общий датчик стабилизации
C0297 | Brake Applied Output Circuit | Выходной сигнал нажатия тормоза
C0299 | Brake Booster Performance | Усилитель тормозов работает неправильно
C0306 | Motor A or B Circuit | Мотор переключения раздаточной коробки
C0321 | Transfer Case Lock Circuit | Блокировка раздаточной коробки
C0374 | General System Performance Temperature High | Раздаточная коробка: перегрев
C0379 | Front Axle System | Привод переднего моста
C0387 | Unable To Complete Shift | Раздаточная коробка: переключение не завершено
C0392 | Rotational Position Sensor Circuit | Датчик положения раздаточной коробки
C0396 | Incremental Position Sensor Circuit | Датчик хода привода раздаточной коробки
C0397 | Transfer Case Clutch Performance | Муфта раздаточной коробки
C0398 | Incremental Sensor - Rotational Position Sensor Correlation | Датчики раздаточной коробки не сходятся между собой
C0455 | Front Steering Position Sensor Circuit | Датчик угла поворота руля
C0460 | Steering Position Sensor | Датчик угла поворота руля
C0475 | Electric Steering Motor Circuit | Мотор электроусилителя руля
C0545 | Steering Wheel Torque Input Sensor | Датчик усилия на руле
C0550 | ECU Malfunction | Внутренняя неисправность блока
C0552 | Improper Shutdown | Блок неправильно завершил работу
C0558 | Calibration Data Not Programmed | Калибровки блока не записаны
C0561 | System Disabled Information Stored | Система отключилась из-за данных другого блока
C0569 | System Configuration Error | Ошибка настройки блока под машину
C056D | ECU Hardware Performance | Внутренняя неисправность электроники блока
C056E | ECU Software Performance | Программа и калибровки блока
C0574 | Circuit Board Temperature Sensor | Датчик температуры платы ABS
C0575 | Left Front Actuator Circuit | Управляемый амортизатор, левый передний
C0580 | Right Front Actuator Circuit | Управляемый амортизатор, правый передний
C0585 | Left Rear Actuator Circuit | Управляемый амортизатор, левый задний
C0590 | Right Rear Actuator Circuit | Управляемый амортизатор, правый задний
C0615 | Left Front Position Sensor Circuit | Датчик высоты кузова, левый передний
C0620 | Right Front Position Sensor Circuit | Датчик высоты кузова, правый передний
C0625 | Left Rear Position Sensor Circuit | Датчик высоты кузова, левый задний
C0630 | Right Rear Position Sensor Circuit | Датчик высоты кузова, правый задний
C0660 | Level Control Exhaust Circuit | Клапан сброса воздуха подвески
C0696 | Position Sensor Overcurrent | Датчики высоты кузова: слишком большой ток
C0710 | Steering Position Signal | Сигнал угла поворота руля
C0711 | Level Control Air Pressure Sensor Malfunction | Датчик давления пневмоподвески
C0712 | Level Control Compressor Relay Circuit | Реле компрессора подвески
C0750 | Left Front Low Tire Pressure Sensor | Датчик давления в левой передней шине
C0755 | Right Front Low Tire Pressure Sensor | Датчик давления в правой передней шине
C0760 | Left Rear Low Tire Pressure Sensor | Датчик давления в левой задней шине
C0765 | Right Rear Low Tire Pressure Sensor | Датчик давления в правой задней шине
C0774 | Low Tire Pressure System Performance | Система контроля давления в шинах
C0775 | Low Tire Pressure System Sensors Not Learned | Датчики давления в шинах не привязаны
C0800 | Device Power Circuit | Питание блока
C0845 | Device Ignition 1 Circuit | Питание блока от зажигания 1
C0870 | Device Voltage Reference Output | Питание датчиков от блока
C0880 | Device Voltage Reference Output | Питание датчиков от блока
C0890 | Device Voltage Reference Output 3 Circuit | Питание датчиков от блока, цепь 3
C0895 | Device Voltage | Напряжение питания блока
C0896 | Device Voltage Range | Напряжение питания блока раздаточной коробки
C0899 | Device Voltage Low - EBCM | Блок ABS: слишком низкое напряжение питания
C0900 | Device Voltage High - EBCM | Блок ABS: слишком высокое напряжение питания
C0914 | Device Voltage Output 1 Circuit | Выход питания блока, цепь 1
C1100 | Base Brake System Pressure Circuit | Датчик вакуума усилителя тормозов
C1112 | Trailer Brake Control Relay Low Control Circuit | Реле тормозов прицепа, минусовая цепь
C1113 | Trailer Brake Control Relay High Control Circuit | Реле тормозов прицепа, плюсовая цепь
C1114 | Trailer Brake Control Solenoids Control Circuit | Электромагниты тормозов прицепа
C1115 | Manual Trailer Brake Apply Request Switch Signal | Ручное торможение прицепом: переключатель
C1116 | Manual Trailer Brake Apply Request Signal 1 | Ручное торможение прицепом: сигнал 1
C1117 | Manual Trailer Brake Apply Request Signal 2 | Ручное торможение прицепом: сигнал 2
C1118 | Trailer Brake Control Sensitivity Switch Circuit | Регулятор усилия тормозов прицепа
C1119 | Trailer Brake Control Sensitivity Switch Circuit | Регулятор усилия тормозов прицепа
C1120 | Left Front Brake Hydraulic Circuit Blocked | Тормозной контур левого переднего колеса перекрыт
C1121 | Left Front Brake Hydraulic Circuit Leaking | Утечка в тормозном контуре левого переднего колеса
C1122 | Right Front Brake Hydraulic Circuit Blocked | Тормозной контур правого переднего колеса перекрыт
C1123 | Right Front Brake Hydraulic Circuit Leaking | Утечка в тормозном контуре правого переднего колеса
C1124 | Base Brake Hydraulic Circuit Normally Open Valve Actuator Stuck Closed | Клапан тормозного контура не открывается
C1126 | Base Brake Proportioning Valve Hydraulic Circuit Blocked | Регулятор тормозных сил: контур перекрыт
B0000 | Vehicle Speed Information Circuit | Сигнал скорости машины
B0005 | In Park Signal Circuit | Сигнал «селектор в P»
B0012 | Driver Frontal Deployment Loop Stage 1 | Передняя подушка водителя, ступень 1
B0013 | Driver Frontal Deployment Loop Stage 2 | Передняя подушка водителя, ступень 2
B0015 | Driver Pretensioner Deployment Loop | Преднатяжитель ремня водителя
B0016 | Left Roof Rail Initiator 1 Deployment Loop | Левая шторка безопасности, запал 1
B0019 | Passenger Frontal Deployment Loop Stage 1 | Передняя подушка пассажира, ступень 1
B0020 | Passenger Frontal Deployment Loop Stage 2 | Передняя подушка пассажира, ступень 2
B0022 | Passenger Pretensioner Deployment Loop | Преднатяжитель ремня пассажира
B0023 | Right Roof Rail Initiator 1 Deployment Loop | Правая шторка безопасности, запал 1
B0033 | Third Row Left Roof Rail Deployment Loop | Левая шторка безопасности третьего ряда
B0040 | Third Row Right Roof Rail Deployment Loop | Правая шторка безопасности третьего ряда
B0052 | Deployment Commanded | Записано срабатывание подушек безопасности
B0053 | Deployment Commanded With Loop DTCs Present | Записано срабатывание подушек при неисправных цепях
B0071 | Passenger Seat Belt Tension Sensor Circuit | Датчик натяжения ремня пассажира
B0072 | LF Seat Belt Sensor Circuit | Датчик ремня левого переднего сиденья
B0073 | RF Seat Belt Sensor Circuit | Датчик ремня правого переднего сиденья
B0074 | Passenger Occupant Classification | Датчик распознавания пассажира
B0079 | LF Seat Position Sensor Circuit | Датчик положения левого переднего сиденья
B0081 | Passenger Presence System | Система распознавания пассажира
B0083 | Electronic Front End Sensor 1 (Left) | Передний датчик удара 1, левый
B0084 | Electronic Front End Sensor 2 (Right) | Передний датчик удара 2, правый
B0085 | LF Side Impact Sensor | Датчик бокового удара, левый передний
B0086 | RF Side Impact Sensor | Датчик бокового удара, правый передний
B0087 | LR Side Impact Sensor | Датчик бокового удара, левый задний
B0088 | RR Side Impact Sensor | Датчик бокового удара, правый задний
B0090 | Rollover Sensor | Датчик опрокидывания
B0091 | Front End Sensor 3 | Передний датчик удара 3
B0158 | Outside Air Temperature Sensor Circuit | Датчик наружной температуры
B0163 | Passenger Compartment Temp Sensor 1 Circuit | Датчик температуры салона 1
B0168 | Passenger Compartment Temp Sensor 2 Circuit | Датчик температуры салона 2
B0173 | Output Air Temperature Sensor 1 Circuit | Датчик воздуха из дефлекторов 1
B0178 | Output Air Temperature Sensor 2 Circuit | Датчик воздуха из дефлекторов 2
B0183 | Solar Load Sensor 1 Circuit | Датчик солнца 1
B0188 | Solar Load Sensor 2 Circuit | Датчик солнца 2
B0283 | Electric Rear Defrost Circuit | Обогрев заднего стекла
B0413 | Temperature Control 1 Feedback Circuit | Заслонка температуры 1
B0423 | Temperature Control 2 | Заслонка температуры 2
B0433 | Temperature Control 3 | Заслонка температуры 3
B0509 | Output Air Temperature Sensor 3 Circuit | Датчик воздуха из дефлекторов 3
B0514 | Output Air Temperature Sensor 4 Circuit | Датчик воздуха из дефлекторов 4
B051A | Left Side Assist Step Motor Control Circuit | Мотор левой подножки
B051B | Right Side Assist Step Motor Control Circuit | Мотор правой подножки
B051C | Left Side Assist Step Position Sensor Circuit | Датчик положения левой подножки
B051D | Right Side Assist Step Position Sensor Circuit | Датчик положения правой подножки
B0770 | AWD Indicator Circuit | Лампа режима AWD
B0775 | 4 High Indicator Circuit | Лампа режима 4H
B0780 | 4 Low Indicator Circuit | Лампа режима 4L
B0785 | 2 High Indicator Circuit | Лампа режима 2H
B0790 | Neutral Indicator Circuit | Лампа нейтрали раздаточной коробки
B0835 | Cruise Control System Active Indicator Circuit | Лампа круиз-контроля
B0958 | Parking Aid Rear Sensor 1 Circuit | Задний датчик парковки 1
B0959 | Parking Aid Rear Sensor 2 Circuit | Задний датчик парковки 2
B0960 | Parking Aid Rear Sensor 3 Circuit | Задний датчик парковки 3
B0961 | Parking Aid Rear Sensor 4 Circuit | Задний датчик парковки 4
B0967 | Parking Aid Switch Circuit | Кнопка датчиков парковки
B0968 | Parking Aid Indicator Circuit | Индикатор датчиков парковки
B1000 | Electronic Control Unit (ECU) Performance | Внутренняя неисправность блока
B1001 | Option Configuration Error | Ошибка комплектации, записанной в блок
B1008 | Calibration Data Not Programmed | Калибровки блока не записаны
B1011 | System Disabled Information Stored | Система отключилась из-за данных другого блока
B1015 | Vehicle Identification Number (VIN) Information Error | Ошибка VIN, записанного в блок
B1019 | System Configuration Error | Настройка блока не подходит к машине
B101D | ECU Hardware Performance | Внутренняя неисправность электроники блока
B1023 | Integral Switch Performance | Кнопки, встроенные в блок
B1024 | Circuit Board Temperature Sensor | Датчик температуры платы
B1025 | Audio Output 1 Left Front Circuit | Динамики, канал 1, слева спереди
B1035 | Audio Output 2 Right Front Circuit | Динамики, канал 2, справа спереди
B1045 | Audio Output 3 Left Rear Circuit | Динамики, канал 3, слева сзади
B1055 | Audio Output 4 Right Rear Circuit | Динамики, канал 4, справа сзади
B1065 | Audio Output 5 Circuit | Динамики, канал 5
B1075 | Audio Output 6 Circuit | Динамики, канал 6
B1085 | Audio Output 7 Circuit | Динамики, канал 7
B1095 | Audio Output 8 Circuit | Динамики, канал 8
B1259 | Antenna Ground Circuit | Антенна радио, цепь массы
B1287 | Amplifier Control Signal Circuit | Сигнал управления усилителем звука
B1288 | Video Display Mode Control Signal | Сигнал режима экрана
B1289 | Video Display Brightness Control Signal | Сигнал яркости экрана
B1325 | Device Power Circuit Voltage | Питание блока
B1335 | Device Power 3 Circuit | Питание блока, цепь 3
B1370 | Device Ignition 1 | Сигнал зажигания 1
B1380 | Device Ignition Accessory Circuit | Сигнал зажигания ACC
B1395 | Device Voltage Reference Output Circuit | Питание датчиков от блока
B1424 | Device Voltage Low - Theft Deterrent Module | Иммобилайзер: слишком низкое напряжение питания
B1428 | Ignition Switched Power Run/Crank Relay Circuit | Реле зажигания RUN/CRANK
B1433 | Ignition Switched Power Relay 2 Circuit | Реле зажигания 2
B1440 | Power Mode Master Input Circuits Mismatch | Сигналы замка зажигания противоречат друг другу
B1441 | Device Ignition OFF, RUN, and CRANK Circuit | Сигналы замка зажигания OFF, RUN и CRANK
B1449 | Remote Device Voltage | Питание подключённого устройства
B1453 | Run And Crank/On And Start Power Circuit | Питание в режимах RUN и CRANK
B1475 | Retained Accessory Power Circuit | Питание после выключения зажигания (RAP)
B1516 | Battery Current Sensor Performance | Датчик тока аккумулятора
B1517 | Battery Voltage | Напряжение аккумулятора
B1527 | High Parasitic Load | Большой расход тока на стоянке
B1529 | Device Voltage Reference Output Circuit | Питание датчиков от блока
B153A | Liftgate Latch Switch Signal Circuit | Выключатель замка двери багажника
B153B | Liftgate Open Switch Signal Circuit | Кнопка открывания двери багажника
B153E | Liftgate Position Sensor Signal Circuit | Датчик положения двери багажника
B153F | Liftgate Object Sensor Signal Circuit | Датчик препятствия двери багажника
B1544 | Mirror Motors Common Circuit | Моторы зеркала, общая цепь
B1580 | Mirror Horizontal Position Sensor Circuit | Датчик положения зеркала по горизонтали
B1590 | Mirror Vertical Position Sensor Circuit | Датчик положения зеркала по вертикали
B1600 | Mirror Motor Vertical Circuit | Мотор зеркала по вертикали
B1605 | Mirror Motor Horizontal Circuit | Мотор зеркала по горизонтали
B1640 | Mirror Heater Circuit | Обогрев зеркала
B1722 | Mirror Power Fold Circuit | Складывание зеркала
B1735 | Seat Front Up Switch Circuit | Кнопка сиденья: передний край вверх
B1740 | Seat Front Down Switch Circuit | Кнопка сиденья: передний край вниз
B1745 | Seat Rear Up Switch Circuit | Кнопка сиденья: задний край вверх
B1750 | Seat Rear Down Switch Circuit | Кнопка сиденья: задний край вниз
B1755 | Seat Assembly Forward Switch Circuit | Кнопка сиденья: вперёд
B1760 | Seat Assembly Rearward Switch Circuit | Кнопка сиденья: назад
B1815 | Seat Recline Forward Switch Circuit | Кнопка спинки сиденья: вперёд
B1820 | Seat Recline Rearward Switch Circuit | Кнопка спинки сиденья: назад
B1825 | Seat Recline Position Sensor Circuit | Датчик наклона спинки сиденья
B1850 | Left Seat Lumbar Horizontal Position Sensor Circuit | Датчик поясничной опоры левого сиденья, по горизонтали
B1860 | Left Seat Lumbar Vertical Position Sensor Circuit | Датчик поясничной опоры левого сиденья, по вертикали
B1925 | Left Seat Heater Cushion Sensor Circuit | Датчик подогрева подушки левого сиденья
B1935 | Left Seat Back Heater Circuit | Подогрев спинки левого сиденья
B1E3A | Sensor Power Circuit Voltage | Питание датчиков парковки
B2170 | Right Seat Heater Cushion Sensor Circuit | Датчик подогрева подушки правого сиденья
B2180 | Right Seat Back Heater Circuit | Подогрев спинки правого сиденья
B2345 | Seat Heater Disable Circuit | Подогрев сидений отключён
B2355 | Left Seat Front Vertical Position Sensor Circuit | Датчик высоты переднего края левого сиденья
B2365 | Left Seat Rear Vertical Position Sensor Circuit | Датчик высоты заднего края левого сиденья
B2375 | Left Seat Assembly Horizontal Position Sensor Circuit | Датчик продольного положения левого сиденья
B2425 | Left Seat Heater Cushion Circuit | Подогрев подушки левого сиденья
B2430 | Right Seat Heater Cushion Circuit | Подогрев подушки правого сиденья
B2435 | Left Seat Back Heater Sensor Circuit | Датчик подогрева спинки левого сиденья
B2440 | Right Seat Back Heater Sensor Circuit | Датчик подогрева спинки правого сиденья
B2455 | Cellular Phone Microphone Circuit Malfunction | Микрофон громкой связи
B2462 | Global Positioning System (GPS) Antenna Malfunction | Антенна GPS
B2470 | Cellular Phone Antenna Circuit Malfunction | Антенна сотовой связи
B2474 | Navigation Display Head Backlighting Performance | Подсветка экрана навигации
B2476 | Cellular Phone Select Service Switch | Кнопки OnStar
B2482 | Cellular Phone Select Service Switch Range/Performance | Кнопки OnStar: неверный сигнал
B2485 | Wireless Communication Antenna Circuit (Bluetooth) | Антенна Bluetooth
B2494 | Liftgate Handle Switch Circuit | Кнопка ручки двери багажника
B2495 | Endgate/Liftgate Latch Control Circuit | Управление замком двери багажника
B2508 | Seat Heater Relay Circuit | Реле подогрева сидений
B2530 | Front Fog Lamps Control Circuit | Передние противотуманные фары
B2540 | Rear Fog Lamp Control Circuit | Задний противотуманный фонарь
B2545 | Backup Lamps Circuit | Фонари заднего хода
B2555 | Passenger Compartment Lamp Control Circuit | Свет в салоне
B2575 | Headlamp Low Beam Control Circuit | Ближний свет
B257A | Headlamp Switch Input Signal Mismatch | Переключатель света: сигналы противоречат друг другу
B2580 | Headlamp High Beam Control Circuit | Дальний свет
B2585 | Park Lamp Control Circuit | Габаритные огни
B2600 | Daytime Running Lamp Control Circuit | Дневные ходовые огни
B2610 | Passenger Compartment Dimming 1 Circuit | Подсветка салона, цепь 1
B2615 | Passenger Compartment Dimming 2 Circuit | Подсветка салона, цепь 2
B2625 | Display Dimming PWM Output Circuit | Управление яркостью экранов
B2645 | Ambient Light Sensor Circuit | Датчик освещённости
B2652 | Passenger Compartment Dimming 3 | Подсветка салона, цепь 3
B2705 | Gearshift Unlock Circuit | Разблокировка селектора
B2725 | Active Transfer Case Mode Switch Circuit | Переключатель режимов полного привода
B2750 | Horn Relay Coil Circuit | Реле звукового сигнала
B2870 | Tilt Up Switch Circuit | Кнопка регулировки руля вверх
B2875 | Tilt Down Switch Circuit | Кнопка регулировки руля вниз
B2880 | Tilt Position Sensor | Датчик наклона руля
B2890 | Tilt And Telescope Motor Circuit | Мотор регулировки руля
B3006 | Hood Ajar Circuit | Датчик открытого капота
B302A | Telematic Requested Immobilization | Пуск запрещён по команде OnStar
B3031 | Security System Controller In Learn Mode | Идёт обучение ключей
B3055 | No Transponder Modulation or No Transponder | Чип ключа не отвечает
B3060 | Unprogrammed Transponder Identification Code Received | Ключ не прописан в машине
B3105 | Keyless Entry System Key Fobs Not Programmed | Брелоки не прописаны
B3109 | Keyless Entry Transmitter 1 Low Battery | Брелок 1: села батарейка
B3110 | Keyless Entry Transmitter 2 Low Battery | Брелок 2: села батарейка
B3111 | Keyless Entry Transmitter 3 Low Battery | Брелок 3: села батарейка
B3112 | Keyless Entry Transmitter 4 Low Battery | Брелок 4: села батарейка
B3130 | All Door Unlock Circuit | Отпирание всех дверей
B3135 | All Door Lock Circuit | Запирание всех дверей
B3205 | Window Motor Over Current Fault | Стеклоподъёмник: слишком большой ток
B320A | Front Door Window Motor | Мотор стеклоподъёмника передней двери
B3265 | Trunk/Hatch/Liftglass Release Output Circuit | Открывание стекла багажника
B3445 | Stop Lamp Circuit | Стоп-сигналы
B3567 | Driver Information Center (DIC) Select Switch | Кнопки бортового компьютера
B3578 | Output Air Temperature Sensor 6 Circuit | Датчик воздуха из дефлекторов 6
B3583 | Output Air Temperature Sensor 7 Circuit | Датчик воздуха из дефлекторов 7
B3588 | Rear Fog Lamp Switch Circuit | Кнопка заднего противотуманного фонаря
B3600 | Interior Backlighting Reference Voltage | Напряжение регулятора подсветки
B3604 | Adjustable Foot Pedal Forward Switch Circuit | Кнопка педалей: вперёд
B3605 | Adjustable Foot Pedal Rearward Switch Circuit | Кнопка педалей: назад
B3606 | Adjustable Foot Pedal Position Sensor Circuit | Датчик положения педалей
B3622 | Steering Wheel Controls Signal Circuit | Кнопки на руле
B3631 | Adjustable Foot Pedal Inhibit Circuit | Запрет регулировки педалей
B3715 | Front Wiper Relay Drive Circuit | Реле передних дворников
B3779 | Air Flow Control 9 | Заслонка воздуха 9
B3782 | Air Flow Control 10 | Заслонка воздуха 10
B3794 | Cruise Control Function Request Circuit | Кнопки круиз-контроля
B3819 | Left Rear Window Up Control Circuit | Левое заднее стекло: подъём
B3820 | Left Rear Window Down Control Circuit | Левое заднее стекло: опускание
B3821 | Left Rear Window Relay Power Circuit | Левое заднее стекло: питание реле
B3822 | Right Rear Window Up Control Circuit | Правое заднее стекло: подъём
B3823 | Right Rear Window Down Control Circuit | Правое заднее стекло: опускание
B3824 | Right Rear Window Relay Power Circuit | Правое заднее стекло: питание реле
B3844 | Heater Core Pump Circuit | Насос отопителя
B3873 | Front Washer Relay Circuit | Реле омывателя лобового стекла
B3875 | Wiper High Speed Relay Circuit | Реле быстрой скорости дворников
B3884 | Center High Mounted Stop Lamp (CHMSL) Circuit | Верхний стоп-сигнал
B3891 | Trailer Fog Lamps Circuit | Противотуманные фонари прицепа
B3894 | Stop Lamp Switch Circuit | Выключатель стоп-сигнала
B3920 | Group 1 Seat Motors Common Circuit | Моторы сиденья, группа 1
B3921 | Group 2 Seat Motors Common Circuit | Моторы сиденья, группа 2
B3922 | Front Wiper Function Select Circuit | Переключатель дворников
B3935 | Transponder Authentication Error | Ключ не прошёл проверку
B396A | Liftgate Motor Control Circuit | Мотор двери багажника
B396B | Liftgate Motor Clutch Control Circuit | Муфта мотора двери багажника
B396F | Liftglass Ajar Output Signal Circuit | Сигнал открытого стекла багажника
B3976 | Unconfigured Transponder/Vehicle Configuration Not Programmed | Иммобилайзер не настроен
P1174 | Fuel Trim Cylinder Balance Bank 1 | Цилиндры получают разную смесь (ряд 1)
P1175 | Fuel Trim Cylinder Balance Bank 2 | Цилиндры получают разную смесь (ряд 2)
P15F0 | Engine Torque Delivered Circuit | Данные о тяге двигателя: ошибка в сообщениях
P15F1 | Axle Torque Request Circuit | Запрос тяги на колёсах: ошибка в сообщениях
P15F2 | Engine Torque Command Circuit | Команда тяги двигателя: ошибка в сообщениях
P1629 | Theft Deterrent Fuel Enable Signal Not Received | Иммобилайзер не прислал разрешение на подачу топлива
P1631 | Theft Deterrent Fuel Enable Signal Not Correct | Иммобилайзер прислал неверное разрешение на подачу топлива
P1632 | Theft Deterrent Fuel Disable Signal Received | Иммобилайзер запретил подачу топлива
P1668 | Generator L-Terminal Control Circuit | Управление генератором, вывод L: неисправность
P1684 | TCM Power Up Temperature Sensor Performance | Датчик температуры блока коробки: показания вне нормы
P1685 | TCM Power Up Temperature Sensor Circuit Low Voltage | Датчик температуры блока коробки: слишком низкое напряжение
P1686 | TCM Power Up Temperature Sensor Circuit High Voltage | Датчик температуры блока коробки: слишком высокое напряжение
P1751 | Shift Valve 1 Performance | Клапан переключения передач 1: работает неправильно
P1825 | Internal Mode Switch, Invalid Range | Датчик положения селектора: недопустимое сочетание сигналов
P1831 | Pressure Control/Shift Lock Solenoid Control Circuit Low Voltage | Соленоид давления и блокировки селектора: слишком низкое напряжение
P1832 | Pressure Control/Shift Lock Solenoid Control Circuit High Voltage | Соленоид давления и блокировки селектора: слишком высокое напряжение
U1500 | Inter-Device Dedicated Bus 1 | Отдельная шина связи 1
U1512 | Inter-Device Dedicated Bus Lost Communication With Device 2 | Нет связи с устройством 2 на отдельной шине
U1814 | Powertrain High Speed Communication Enable Circuit | Сигнал включения скоростной шины двигателя
U1842 | Lost Communication With ECM/PCM | Нет связи с блоком двигателя
U1843 | Lost Communication With ECM/PCM | Нет связи с блоком двигателя
U186A | Lost Communication With Transfer Case Control Module | Нет связи с блоком раздаточной коробки
U186B | Lost Communication With TCM | Нет связи с блоком коробки передач
U2099 | High Speed Communication Enable Circuit | Сигнал включения скоростной шины
U209A | High Speed Communication Enable Circuit Low | Сигнал включения скоростной шины: слишком низкое напряжение
U2100 | Controller Area Network (CAN) Bus Communication | Обмен по шине CAN
U2103 | Fewer Controllers On Than Programmed | На шине меньше блоков, чем записано в настройках
U2142 | Lost Communication With Yaw Rate Sensor | Нет связи с датчиком поворота кузова (рыскания)
"""

OTHER_GM = """
B0014 | Side Impact Module, Left, Deployment Loop | Левая боковая подушка безопасности
B0021 | Side Impact Module, Right, Deployment Loop | Правая боковая подушка безопасности
B001A | Left Front Pretensioner Deployment Loop | Преднатяжитель замка ремня, левый передний
B001B | Right Front Pretensioner Deployment Loop | Преднатяжитель замка ремня, правый передний
C0055 | Right Rear Wheel Speed Sensor Circuit | Датчик скорости правого заднего колеса
U2105 | Lost Communication With Engine Control Module (ECM) | Нет связи с блоком двигателя
U2106 | Lost Communication With Transmission Control Module (TCM) | Нет связи с блоком коробки передач
"""

# Признак после кода: gm.saturn.team/Chevrolet/Cobalt/2006/dtc/76586. У GM он свой, не как в ISO.
SYMPTOM = """
01 замыкание на плюс; 02 замыкание на массу; 03 напряжение ниже нормы; 04 обрыв цепи; 05 замыкание на плюс или обрыв; 06 замыкание на массу или обрыв; 07 напряжение выше нормы; 08 недостоверный сигнал
09 сигнал меняется слишком быстро; 0A сигнал меняется слишком медленно; 0B ток выше нормы; 0C ток ниже нормы; 0D сопротивление выше нормы; 0E сопротивление ниже нормы; 0F сигнал скачет
11 выше допустимого предела; 12 ниже допустимого предела; 13 низкое напряжение или высокая температура; 14 высокое напряжение или низкая температура; 15 искажён подъём сигнала; 16 искажён спад сигнала
17 неверная форма сигнала; 18 сигнал слишком слабый; 19 сигнал слишком сильный; 1A смещение сигнала вне нормы; 1F появляется временами; 21 неверный период сигнала; 22 низкий уровень сигнала слишком короткий
23 низкий уровень сигнала слишком длинный; 24 высокий уровень сигнала слишком короткий; 25 высокий уровень сигнала слишком длинный; 26 частота слишком низкая; 27 частота слишком высокая; 28 неверная частота
29 слишком мало импульсов; 2A слишком много импульсов; 2B нет опорного сигнала; 2C расхождение с опорным сигналом; 31 ошибка контрольной суммы; 32 ошибка общей памяти; 33 ошибка специальной памяти
34 ошибка оперативной памяти; 35 ошибка постоянной памяти; 36 ошибка энергонезависимой памяти; 37 сбой контрольного процессора; 38 сбой контроля программы; 39 внутренняя неисправность электроники
3A установлена неподходящая деталь; 3C сбой внутренней связи; 41 программа и калибровки не записаны; 42 калибровки не записаны; 43 ошибка энергонезависимой памяти; 44 защитный доступ не включён
45 вариант исполнения не записан; 46 комплектация не записана; 47 VIN не записан; 48 данные охраны не записаны; 49 ошибка оперативной памяти; 4A ошибка контрольной суммы; 4B обучение не выполнено
51 ошибка вычисления; 52 сигналы не совпадают; 53 низкая температура; 54 высокая температура; 55 нужное число срабатываний не достигнуто; 56 слишком много срабатываний; 57 нет ожидаемой реакции
58 неверная реакция; 59 сработала защита по времени; 5A неправдоподобные показания; 61 привод заклинил; 62 привод заклинил открытым; 63 привод заклинил закрытым; 64 привод проскальзывает
65 аварийное положение недостижимо; 66 деталь установлена неправильно; 71 неверные данные от другого блока; 72 счётчик сообщений не меняется; 73 ошибка чётности; 74 неверная защита сигнала
75 сигнал выше допустимого; 76 сигнал ниже допустимого; 7F сигнал скачет
"""

# Не стираются после ремонта, пока на 30 секунд не отключить аккумулятор: бюллетень 14-08-117-001 (Escalade 2015).
SLEEP = """B0005 B0283 B058A B059E B059F B0685 B074A B074B B074C B074D B074E B0855 B093F B0969 B096A B096F B0978 B097B B097C B097D B1370 B1380 B1441 B1445 B1448 B144A B144B B147E B147F B1480 B148A
B152A B242C B242D B248C B248D B249A B251A B251B B252E B2530 B2540 B2545 B2555 B255D B255F B2560 B256A B2570 B2575 B2580 B2585 B258A B2590 B2595 B259A B259B B25F0 B25F1 B25F8 B25F9 B2600 B2605 B260B
B260C B260D B260E B2610 B2615 B2625 B263A B2652 B2657 B2699 B2705 B270A B270B B273A B2745 B274E B274F B2750 B3006 B305E B3125 B3130 B3135 B313A B313B B316B B316C B316D B317A B318A B319A B3245 B324A
B324D B3265 B3631 B3664 B3667 B369B B369C B370B B3715 B371B B3785 B3797 B3803 B3810 B3811 B3867 B3873 B3875 B3881 B3882 B3883 B3884 B3887 B3888 B388A B3890 B3916 B3930 B3938 B393D B393F B3948 B3949
B3950 B3951 C0297 U1814 U2099""".split()

ROWS = [(*(x.strip() for x in line.split(" | ")), n) for n, t in enumerate((OFFICIAL, ESCALADE_2009, OTHER_GM)) for line in t.strip().split("\n")]
SIGNS = {x.strip()[:2]: x.strip()[3:] for x in SYMPTOM.replace("\n", ";").split(";") if x.strip()}
