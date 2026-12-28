import type { Place } from './roads';
import type { Action,Phase,State } from './engine';
import type { Weather } from './weather';
import type { Issue } from './passengers';

export const languages=['en','pl','ru'] as const;
export type Language=typeof languages[number];
type Triplet=readonly [string,string,string];
export const local=(lang:Language, words:Triplet)=>words[languages.indexOf(lang)]!;
const words={
  title:['Five Stars, Please.','Pięć gwiazdek, proszę.','Пять звёзд, пожалуйста.'],
  subtitle:['One night. Warsaw. Twelve passengers. Fourteen opinions.','Jedna noc. Warszawa. Dwanaście osób. Czternaście opinii.','Одна ночь. Варшава. Двенадцать пассажиров. Четырнадцать мнений.'],
  lead:['Take the wheel for the evening shift. Passengers have their own routes in mind. The fares, delays and decisions are yours to account for.','Przejmij kierownicę na wieczornej zmianie. Pasażerowie mają w głowie własne trasy. Kursy, opóźnienia i decyzje rozliczysz na koniec.','Выходите на вечернюю смену. У пассажиров свои представления о маршруте. В конце смены придётся свести счёт за поездки, пробки и решения.'],
  dispatch:['Night dispatch','Nocna dyspozytornia','Ночная диспетчерская'],
  fictional:['Fictional evening · Warsaw','Fikcyjna noc · Warszawa','Вымышленная смена · Варшава'],
  setup:['Set up your shift','Ustaw zmianę','Настройка смены'],
  start:['Start the shift','Rozpocznij zmianę','Начать смену'],
  weather:['Weather','Pogoda','Погода'],
  district:['Starting area','Miejsce startu','Район старта'],
  vehicle:['Vehicle','Samochód','Автомобиль'],
  setupNote:['17:00–02:00 · Choose by voice, keyboard or touch. Safe decisions only.','17:00–02:00 · Wybieraj głosem, klawiaturą lub dotykiem. Jedź bezpiecznie.','17:00–02:00 · Выбирайте голосом, клавишами или касанием. Только безопасные решения.'],
  assumptions:['Economy and weather assumptions','Założenia kosztów i pogody','Параметры экономики и погоды'],
  assumed:['Illustrative assumptions for a fictional platform. Weather sets the quoted fare once, then changes demand, travel and energy use. Higher fares can mean fewer completed trips.','Przykładowe założenia fikcyjnej platformy. Pogoda raz wpływa na wycenę, a potem zmienia popyt, czas jazdy i zużycie energii. Wyższe stawki mogą oznaczać mniej kursów.','Условные параметры вымышленной платформы. Погода один раз влияет на цену, а затем меняет спрос, время в пути и расход энергии. Высокие цены могут сочетаться с меньшим числом поездок.'],
  clear:['Clear','Bez opadów','Ясно'],rain:['Rain','Deszcz','Дождь'],heavy:['Heavy rain','Ulewa','Ливень'],snow:['Snow','Śnieg','Снег'],dynamic:['Changing weather','Zmienna pogoda','Переменная погода'],wet:['Wet roads','Mokre drogi','Мокрые дороги'],fog:['Fog','Mgła','Туман'],
  petrol:['Petrol','Benzyna','Бензин'],hybrid:['Hybrid','Hybryda','Гибрид'],electric:['Electric','Elektryczny','Электромобиль'],
  unitPrice:['Fuel / energy price (PLN per L or kWh)','Cena paliwa lub energii (zł/l lub zł/kWh)','Цена топлива или энергии (зл/л или зл/кВт·ч)'],
  efficiency:['Consumption (L or kWh per 100 km)','Zużycie (l lub kWh na 100 km)','Расход (л или кВт·ч на 100 км)'],
  commissionPct:['Commission (%)','Prowizja (%)','Комиссия (%)'],
  wearRate:['Vehicle costs (PLN/km)','Koszty auta (zł/km)','Расходы на автомобиль (зл/км)'],
  rentRate:['Shift rental (PLN)','Wynajem na zmianę (zł)','Аренда за смену (зл)'],
  baseRate:['Base fare (PLN)','Opłata początkowa (zł)','Посадка (зл)'],
  kmRate:['Fare rate (PLN/km)','Stawka za kilometr (zł/km)','Тариф за километр (зл/км)'],
  coefFare:['Fare','Cena','Тариф'],coefDemand:['Demand','Popyt','Спрос'],coefTime:['Travel time','Czas jazdy','Время в пути'],coefEnergy:['Energy use','Zużycie energii','Расход'],coefMood:['Impatience','Niecierpliwość','Нетерпение'],coefFatigue:['Fatigue','Zmęczenie','Усталость'],
  languages:['Language','Język','Язык'],pause:['Pause','Pauza','Пауза'],resume:['Resume','Wznów','Продолжить'],reset:['New shift','Nowa zmiana','Новая смена'],
  resetQ:['Start a new shift and replace this saved session?','Rozpocząć nową zmianę i zastąpić ten zapis?','Начать новую смену и заменить сохранение?'],
  paused:['Shift paused. Your clock is stopped.','Pauza. Zegar zmiany stoi.','Смена на паузе. Часы остановлены.'],
  endQ:['End this shift and open its report?','Zakończyć zmianę i otworzyć raport?','Завершить смену и открыть отчёт?'],
  confirm:['Confirm','Potwierdź','Подтвердить'],close:['Close','Zamknij','Закрыть'],back:['Go back','Wróć','Назад'],
  effects:['Reduced effects','Mniej efektów','Меньше эффектов'],sound:['Sound','Dźwięk','Звук'],wipers:['Wipers','Wycieraczki','Дворники'],
  off:['Off','Wył.','Выкл.'],intermittent:['Intermittent','Przerywane','Прерывисто'],normal:['Normal','Normalne','Обычно'],fastWipe:['Fast','Szybkie','Быстро'],
  voice:['Voice controls','Sterowanie głosem','Голосовое управление'],
  voiceGuide:['Enable the microphone. Say the number beside a choice, or say “pause”, “resume”, “map” or “close”.','Włącz mikrofon. Wypowiedz numer opcji albo „pauza”, „wznów”, „mapa” lub „zamknij”.','Включите микрофон. Назовите номер действия или скажите «пауза», «продолжить», «карта» или «закрыть».'],
  voiceOn:['Enable voice','Włącz mikrofon','Включить микрофон'],
  voiceOff:['Stop listening','Wyłącz mikrofon','Выключить микрофон'],
  voiceLocal:['Uses the browser’s on-device speech pack. The browser may need to download it once.','Wykorzystuje lokalny pakiet rozpoznawania mowy. Przeglądarka może pobrać go przy pierwszym uruchomieniu.','Распознавание выполняется на устройстве. При первом запуске браузер может скачать языковой пакет.'],
  voiceUnavailable:['On-device speech is unavailable here. Touch and keyboard controls are available.','Brak lokalnego rozpoznawania mowy w tej przeglądarce. Możesz użyć dotyku lub klawiatury.','Локальное распознавание в этом браузере недоступно. Можно пользоваться экраном или клавиатурой.'],
  voiceLoading:['Preparing local speech recognition…','Uruchamianie lokalnego rozpoznawania…','Подготовка локального распознавания…'],
  voiceActive:['Listening on this device','Mikrofon aktywny lokalnie','Слушаю на этом устройстве'],
  voiceError:['Check microphone permission and try again.','Sprawdź uprawnienia mikrofonu i spróbuj ponownie.','Проверьте доступ к микрофону и попробуйте снова.'],
  voiceEnglish:['English voice pack active. Numbers and commands can be spoken in English.','Działa pakiet angielski. Wypowiadaj liczby i polecenia po angielsku.','Включён английский пакет. Произносите числа и команды по-английски.'],
  voiceUnknown:['That command does not match an available action.','To polecenie nie pasuje do dostępnych działań.','Команда не соответствует доступному действию.'],
  fatigue:['Fatigue','Zmęczenie','Усталость'],stress:['Stress','Stres','Стресс'],rating:['Rating','Ocena','Оценка'],net:['Operating earnings','Wynik operacyjny','Операционный доход'],hourly:['Operating earnings per hour','Wynik operacyjny na godzinę','Операционный доход в час'],
  map:['Open route map','Otwórz mapę trasy','Открыть карту маршрута'],mapNote:['Illustrative road graph · fictional traffic','Uproszczony schemat dróg · fikcyjny ruch','Условная схема дорог · вымышленный трафик'],
  nav:['Navigation','Nawigacja','Навигация'],position:['Current location','Obecne miejsce','Текущее положение'],
  offer:['Ride offer','Oferta kursu','Новый заказ'],pickup:['Pickup','Odbiór','Посадка'],route:['Choose a route','Wybierz trasę','Выберите маршрут'],voicePhase:['From the back seat','Z tylnego siedzenia','С заднего сиденья'],receipt:['Ride receipt','Rachunek za kurs','Итог поездки'],ready:['Between rides','Między kursami','Между поездками'],
  mapLegendRoad:['Road bridges','Mosty drogowe','Автомобильные мосты'],
  mapLegendTransit:['Rail, tram and foot crossings','Przeprawy kolejowe, tramwajowe i piesze','Железнодорожные, трамвайные и пешеходные переправы'],
  mapLegendAccess:['Restricted approaches','Dojazd z ograniczeniami','Подъезд с ограничениями'],
  eta:['Estimated travel','Szacowany dojazd','Примерное время в пути'],fare:['Quoted fare','Wycena kursu','Цена поездки'],unpaid:['Unpaid kilometres','Kilometry bez pasażera','Километры без пассажира'],paid:['Paid kilometres','Kilometry płatne','Оплаченные километры'],tip:['Tip','Napiwek','Чаевые'],minutes:['min','min','мин'],hours:['h','godz.','ч'],
  madeDeadline:['Arrived in time','Na czas','Успели вовремя'],
  missedDeadline:['The deadline passed during the ride','Termin minął w trakcie kursu','Время вышло по дороге'],
  soundError:['Audio is unavailable here.','Dźwięk jest tutaj niedostępny.','Звук здесь недоступен.'],
  deadline:['Time pressure','Presja czasu','Спешка'],low:['Low','Mała','Низкая'],med:['Moderate','Średnia','Средняя'],high:['High','Duża','Высокая'],
  fatigueWarn:['You’re too tired for another pickup. Rest or finish the shift.','Zmęczenie jest za duże na kolejny kurs. Odpocznij lub zakończ zmianę.','Вы слишком устали для следующей поездки. Отдохните или завершите смену.'],
  lowDemand:['Return demand is low. Plan for unpaid kilometres on the way back.','Mało zamówień w okolicy celu. Uwzględnij pusty powrót.','В районе высадки мало заказов. Учтите обратный путь без пассажира.'],
  dispatchMsg:['Look for another offer, move to a busier area, or take a break. All three use shift time.','Poszukaj zlecenia, przejedź w bardziej ruchliwe miejsce albo zrób przerwę. Każda opcja kosztuje czas zmiany.','Найдите новый заказ, переезжайте в оживлённый район или отдохните. Все варианты расходуют время смены.'],
  pickupInfo:['Choose a legal meeting point. A loop costs unpaid distance and can shorten the wait.','Wybierz dozwolone miejsce postoju. Objazd zwiększa pusty przebieg, ale może skrócić oczekiwanie.','Выберите разрешённое место посадки. Объезд добавит холостой пробег, но может сократить ожидание.'],
  routeInfo:['Both routes are legal. Compare time, distance and the passenger’s priorities.','Obie trasy są dozwolone. Porównaj czas, odległość i priorytety pasażera.','Оба маршрута разрешены. Сравните время, расстояние и приоритеты пассажира.'],
  routeSame:['Both priorities currently lead to the same route.','Przy tych warunkach oba warianty prowadzą tą samą trasą.','Сейчас оба варианта ведут по одному маршруту.'],
  feedbackGood:['They thanked you at the door. You can still hear their route advice.','Przy wysiadaniu padło „dziękuję”. Wskazówki nadal dźwięczą w uszach.','На выходе вас поблагодарили. Советы по маршруту всё ещё звучат в ушах.'],
  feedbackMixed:['You got them there safely. The rating reflects the delays and the conversation.','Kurs zakończył się bezpiecznie. Ocena uwzględnia opóźnienia i rozmowę.','Вы довезли пассажира безопасно. В оценке сказались задержки и разговор.'],
  cancelled:['Ride cancelled','Kurs anulowany','Поездка отменена'],
  cancelledInfo:['Pickup time and distance still count. Eligible passenger cancellations receive a small payment.','Dojazd i czas nadal obciążają zmianę. Za niektóre anulowania przez pasażera przysługuje mała opłata.','Время и пробег подачи остались в расходах. За некоторые отмены пассажиром предусмотрена небольшая выплата.'],
  breath:['Short break · 9 min','Krótka przerwa · 9 min','Короткий отдых · 9 мин'],
  drink:['Coffee or tea · 14 min','Kawa lub herbata · 14 min','Кофе или чай · 14 мин'],
  eat:['Meal break · 26 min','Przerwa na posiłek · 26 min','Перерыв на еду · 26 мин'],
  move:['Reposition','Zmień rejon','Сменить район'],
  event:['Fictional city update','Fikcyjny komunikat miejski','Вымышленная городская сводка'],
  tram:['A stalled tram is slowing Marszałkowska.','Awaria tramwaju spowalnia ruch na Marszałkowskiej.','Сломавшийся трамвай замедляет движение на Marszałkowska.'],
  train:['A delayed train has arrived at Central Station.','Na Centralny wjechał opóźniony pociąg.','На Центральный прибыл задержанный поезд.'],
  concert:['The concert at PGE Narodowy has just ended.','Właśnie skończył się koncert na PGE Narodowym.','На PGE Narodowy только что закончился концерт.'],
  closure:['A temporary closure blocks the Książęca approach.','Tymczasowo zamknięty jest dojazd ulicą Książęcą.','Временно закрыт подъезд по улице Książęca.'],
  airport:['The airport pickup lane is crowded.','Pod terminalem tłoczno na pasie odbioru.','У терминала загружена полоса посадки.'],
  report:['End of shift','Koniec zmiany','Конец смены'],receiptTitle:['Your night on the meter','Noc na taksometrze','Ночь на счётчике'],
  completed:['Completed rides','Ukończone kursy','Завершённые поездки'],cancels:['Cancelled rides','Anulowane kursy','Отменённые поездки'],
  duration:['Shift duration','Czas zmiany','Длительность смены'],waiting:['Pickup and passenger waiting','Czas przy odbiorze i oczekiwanie','Ожидание у места посадки и в пути'],
  idle:['Idle and break time','Postój i przerwy','Простой и перерывы'],
  gross:['Gross fares','Przychód z kursów','Валовая выручка'],tips:['Tips','Napiwki','Чаевые'],
  cancellation:['Cancellation payments','Opłaty za anulowanie','Выплаты за отмену'],cancelLoss:['Unrecovered cancellation costs','Koszty anulowań bez pokrycia','Невозмещённые расходы при отмене'],
  commission:['Platform commission','Prowizja platformy','Комиссия платформы'],
  energy:['Fuel / electricity','Paliwo lub energia','Топливо или электричество'],wear:['Vehicle costs','Koszty auta','Расходы на автомобиль'],rental:['Shift rental','Wynajem na zmianę','Аренда за смену'],
  operatingNote:['Operating earnings are before personal tax. Cancellation losses are already included in operating costs.','Wynik operacyjny podano przed podatkiem osobistym. Straty z anulowań są już uwzględnione w kosztach.','Показан операционный доход до личных налогов. Потери от отмен уже учтены в расходах.'],
  routes:['Routes driven','Przejechane trasy','Пройденные маршруты'],finances:['Shift accounts','Rozliczenie zmiany','Расчёт смены'],
  highest:['Most profitable ride','Najbardziej opłacalny kurs','Самая выгодная поездка'],
  lowest:['Least profitable ride','Najmniej opłacalny kurs','Наименее выгодная поездка'],
  demanding:['Most demanding passenger','Najbardziej wymagający pasażer','Самый требовательный пассажир'],
  helpful:['Most useful suggestion','Najbardziej pomocna wskazówka','Самый полезный совет'],
  summaryQuiet:['The quietest seat in Warsaw tonight was yours.','Najcichsze miejsce w Warszawie tej nocy było u ciebie.','Самое тихое место в Варшаве этой ночью было в вашей машине.'],
  summaryShift:['Warsaw had notes on your route. The ledger kept notes of its own.','Warszawa miała uwagi do twojej trasy. Taksometr też prowadził notatki.','У Варшавы были замечания к маршруту. Счётчик тоже вёл записи.'],
  diplomat:['The Diplomat','Dyplomata','Дипломат'],expert:['The Local Expert','Znawca miasta','Знаток города'],patient:['The Patient Professional','Cierpliwy profesjonalista','Терпеливый профессионал'],champion:['The Empty Kilometre Champion','Mistrz pustych kilometrów','Чемпион холостого пробега'],rainPro:['The Rain Specialist','Specjalista od deszczu','Специалист по дождю'],
  timeline:['Decision log','Dziennik decyzji','Журнал решений'],history:['Weather history','Historia pogody','История погоды'],ratings:['Rating by passenger','Oceny pasażerów','Оценки пассажиров'],
  replay:['Replay and choose again','Powtórz i zdecyduj inaczej','Переиграть и выбрать заново'],
  compare:['Apply recorded decisions','Zastosuj zapisane decyzje','Применить записанные решения'],
  compareTitle:['Was the surge actually worth it?','Czy podwyżka stawek się opłaciła?','Окупились ли повышенные тарифы?'],
  compareIntro:['The same seed, passengers and city event schedule. Choose another weather mode and replay by hand or reapply the recorded decisions.','To samo ziarno losowania, pasażerowie i plan zdarzeń. Wybierz inną pogodę i podejmuj decyzje od nowa lub użyj zapisu.','То же зерно генерации, пассажиры и расписание событий. Выберите другую погоду и переиграйте вручную или повторите записанные решения.'],
  autoLabel:['Weather change with recorded decisions','Zmiana pogody przy zapisanych decyzjach','Другая погода с записанными решениями'],
  manualLabel:['Weather and new decisions','Zmiana pogody i nowe decyzje','Другая погода и новые решения'],
  original:['Original shift','Pierwsza zmiana','Первая смена'],compared:['Comparison shift','Zmiana porównawcza','Смена для сравнения'],difference:['Difference','Różnica','Разница'],
  fallback:['Fallback decisions','Decyzje zastępcze','Резервные решения'],unused:['Recorded choices that did not recur','Zapisane decyzje bez odpowiednika','Записанные решения без повтора'],
  fallbackNote:['Timing and fatigue can change which choices come up. Where a recorded choice was unavailable, a safe default was used.','Czas i zmęczenie wpływają na dostępne opcje. Gdy zapisana decyzja była niedostępna, wybrano bezpieczną opcję.','Время и усталость меняют набор вариантов. Если записанного действия не было, выбран безопасный вариант.'],
  compareNote:['This comparison belongs to the fictional simulation. It keeps the same underlying evening and assumptions.','To porównanie w ramach fikcyjnej symulacji. Zachowuje ten sam przebieg zdarzeń i założenia.','Сравнение относится к вымышленной симуляции. Расписание событий и базовые параметры сохранены.'],
  compareWhy:['The difference combines fares, time spent and the cost of the distance driven.','Na różnicę składają się stawki, czas i koszt przejechanych kilometrów.','Разница складывается из тарифов, затрат времени и стоимости пробега.'],
  download:['Save report PNG','Zapisz raport PNG','Сохранить отчёт PNG'],
  saved:['Report downloaded.','Raport pobrany.','Отчёт скачан.'],
  exportError:['Could not save the report.','Nie udało się zapisać raportu.','Не удалось сохранить отчёт.'],
  noData:['—','—','—'],
  netRide:['Trip contribution','Wynik kursu','Доход от поездки'],
  clock:['Shift clock','Zegar zmiany','Часы смены'],
  storageProtected:['Saved progress is protected. You can play in memory or review the saved record.','Zapis jest chroniony. Możesz grać bez zapisywania lub sprawdzić zapis.','Сохранение защищено. Можно играть без записи или проверить сохранение.'],
  storageUnavailable:['Saved progress could not be read. You can keep playing in memory.','Nie udało się odczytać zapisu. Możesz grać bez zapisywania.','Не удалось прочитать сохранение. Можно продолжать игру без записи.'],
  storageFailed:['Changes are in memory. The last saved shift is unchanged or could not be verified.','Zmiany są w pamięci. Zapis pozostał bez zmian lub nie udało się go sprawdzić.','Изменения в памяти. Сохранение не изменилось или его не удалось проверить.'],
  storageConflict:['The save changed or was removed elsewhere. Your current progress is in memory.','Zapis zmienił się lub został usunięty w innym oknie. Bieżące postępy są w pamięci.','Сохранение изменено или удалено в другом окне. Текущий прогресс в памяти.'],
  storageRetry:['Retry loading','Ponów odczyt','Повторить чтение'],
  storageLoad:['Load stored progress','Wczytaj zapisane postępy','Загрузить сохранение'],
  storageRetryWrite:['Retry saving','Zapisz ponownie','Повторить запись'],
  storageReview:['Review replacement','Sprawdź zastąpienie zapisu','Проверить замену'],
  storageReplace:['Replace the reviewed record with this session? You can download the stored bytes first or continue without a backup.','Zastąpić sprawdzony zapis bieżącą sesją? Możesz najpierw pobrać kopię lub kontynuować bez niej.','Заменить проверенное сохранение текущей сессией? Можно сначала скачать копию или продолжить без неё.'],
  storageBackup:['Download raw backup','Pobierz kopię zapisu','Скачать исходную копию'],
  storageBackupFailed:['Could not download the backup.','Nie udało się pobrać kopii.','Не удалось скачать копию.'],
  exactChoices:['Matched decisions','Zgodne decyzje','Совпавшие решения'],
  substitutedChoices:['Substituted decisions','Decyzje zastępcze','Заменённые решения'],
  unusedChoices:['Unused recorded decisions','Niewykorzystane zapisane decyzje','Неиспользованные решения'],
  replayLimited:['This history is incomplete or uses earlier model rules. Exact reproduction is unverified.','Historia jest niepełna lub używa wcześniejszych reguł. Nie potwierdzono dokładnego odtworzenia.','История неполная или использует прежние правила. Точное воспроизведение не подтверждено.'],
  replayUnavailable:['Automatic comparison needs a usable decision history.','Porównanie automatyczne wymaga prawidłowej historii decyzji.','Для автоматического сравнения нужна пригодная история решений.'],
  replayTruncated:['The comparison stopped at its decision limit.','Porównanie przerwano po osiągnięciu limitu decyzji.','Сравнение остановлено на пределе числа решений.'],
  historicAccounting:['Original historical totals are shown, including amounts recorded by earlier rules.','Pokazano pierwotne wyniki, w tym wartości zapisane według wcześniejszych reguł.','Показаны исходные итоги, включая значения, записанные по прежним правилам.'],
  supplementaryRecovered:['Some report details were recalculated from the recorded decisions.','Część szczegółów raportu przeliczono na podstawie zapisanych decyzji.','Некоторые данные отчёта пересчитаны по записанным решениям.'],
  supplementaryUnavailable:['Some report details are unavailable because the saved history could not verify them.','Niektóre szczegóły raportu są niedostępne, ponieważ nie można ich potwierdzić na podstawie zapisu.','Некоторые данные отчёта недоступны, поскольку их нельзя подтвердить по сохранённой истории.'],
  overtime:['Overtime after 02:00','Czas po 02:00','Время после 02:00'],
  shortcutHint:['Passenger advice comes with uncertainty. Check if it is worth the time.','Wskazówki pasażerów bywają zawodne. Sprawdź, czy warto poświęcić na nie czas.','Советы пассажиров иногда подводят. Решите, стоит ли проверять их.'],
} satisfies Record<string,Triplet>;
export type Word=keyof typeof words;
export const t=(lang:Language,key:Word)=>local(lang,words[key]);
export const weatherName=(lang:Language,w:Weather|'dynamic')=>t(lang,w);
const acts:Record<Exclude<Action,`move:${string}`>,Triplet>={
  accept:['Accept ride','Przyjmij kurs','Принять заказ'],decline:['Decline','Odrzuć','Отклонить'],
  meet:['Agree on a safe pickup','Ustal bezpieczny odbiór','Договориться о безопасной посадке'],
  loop:['Drive around to the legal bay','Podjedź do zatoki od drugiej strony','Объехать к разрешённому карману'],
  cancel:['Cancel pickup','Anuluj odbiór','Отменить подачу'],fast:['Take the quickest route','Wybierz najszybszą trasę','Выбрать самый быстрый маршрут'],
  short:['Take the shortest route','Wybierz najkrótszą trasę','Выбрать самый короткий маршрут'],
  follow:['Try the passenger’s route','Jedź trasą pasażera','Попробовать маршрут пассажира'],
  explain:['Explain the route and fare','Wyjaśnij trasę i cenę','Объяснить маршрут и цену'],
  check:['Check the alternatives','Sprawdź alternatywy','Проверить варианты'],
  safe:['Keep a legal speed and confirm the entrance','Jedź przepisowo i potwierdź wejście','Соблюдать скорость и уточнить вход'],
  cabin:['Adjust the cabin','Dostosuj warunki w aucie','Настроить салон'],
  change:['Confirm the new drop-off','Potwierdź nowy cel','Подтвердить новую точку'],
  quiet:['Give them some quiet','Zachowaj ciszę','Оставить пассажира в тишине'],
  next:['Back to dispatch','Wróć do dyspozytorni','Вернуться к заказам'],
  wait:['Look for the next ride','Szukaj kolejnego kursu','Искать следующий заказ'],
  shortBreak:words.breath,tea:words.drink,meal:words.eat,end:['End the shift','Zakończ zmianę','Завершить смену'],
};
export function actionName(lang:Language,a:Action|'cancellation'){
  if(a.startsWith('move:'))return t(lang,'move');
  if(a==='cancellation')return t(lang,'cancelled');
  return local(lang,acts[a as keyof typeof acts]);
}
const phaseKeys:Record<Phase,Word>={offer:'offer',pickup:'pickup',route:'route',voice:'voicePhase',receipt:'receipt',dispatch:'ready',end:'report'};
export const phaseName=(l:Language,p:Phase)=>t(l,phaseKeys[p]);
export const money=(l:Language,n:number)=>(n===0?0:n).toLocaleString(l==='pl'?'pl-PL':l==='ru'?'ru-RU':'en-GB',{style:'currency',currency:'PLN',currencyDisplay:l==='pl'?'symbol':'code',maximumFractionDigits:2});
export const num=(l:Language,n:number,digits=1)=>n.toLocaleString(l==='pl'?'pl-PL':l==='ru'?'ru-RU':'en-GB',{maximumFractionDigits:digits});
export function clock(n:number){const m=Math.floor(n)+17*60;return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
const issues:Record<Issue,Triplet>={
  exit:['There are two station exits. I’m under the one with the clock. Which clock? Fair question.','Są dwa wyjścia. Stoję pod tym z zegarem. Z którym zegarem? Dobre pytanie.','Тут два выхода. Я у того, что с часами. С какими часами? Хороший вопрос.'],
  airport:['I can see the terminal door. Which bay should I walk to?','Widzę drzwi terminala. Do której zatoki podejść?','Вижу двери терминала. К какому карману подойти?'],
  bags:['Two suitcases. One of them has ambitious ideas about its size.','Dwie walizki. Jedna ma bardzo ambitne wyobrażenie o swoich wymiarach.','Два чемодана. Один из них переоценил свои габариты.'],
  wrong:['I see you. I’m on the other side. There’s a barrier in the middle.','Widzę pana auto. Jestem po drugiej stronie. Pośrodku jest barierka.','Вижу вашу машину. Я на другой стороне. Посередине ограждение.'],
  event:['Everyone seems to have ordered a car at the same time. I’ll head to the marked pickup.','Chyba wszyscy zamówili auto naraz. Pójdę do oznaczonego punktu.','Кажется, все вызвали машину одновременно. Пойду к обозначенному месту посадки.'],
  none:['I’m at the curb. Thanks for coming.','Czekam przy krawężniku. Dzięki za podjazd.','Я у тротуара. Спасибо, что подъехали.'],
};
const eastPickups:Partial<Record<Place,Triplet>>={
  praga:['I came out on the cathedral side. My pin’s by the gallery. I’ll use the crossing on Targowa.','Wyszedłem od strony cerkwi, a pinezkę mam przy galerii. Przejdę pasami przez Targową.','Я вышел со стороны собора, а точку поставил у торгового центра. Перейду Targowa по зебре.'],
  koneser:['The pin is in the courtyard. I can walk out to Białostocka if we meet by the car park entrance.','Pinezka jest na dziedzińcu. Mogę wyjść na Białostocką, spotkajmy się przy wjeździe na parking.','Точка стоит во дворе. Могу выйти на Białostocka, встретимся у въезда на парковку.'],
  stadium:['The concert’s out. The crowd is heading to Rondo Waszyngtona. I’ll walk to the pickup on al. Zieleniecka.','Koncert się skończył. Wszyscy idą na rondo Waszyngtona. Podejdę do punktu odbioru przy alei Zielenieckiej.','Концерт закончился. Толпа идёт к рондо Waszyngtona. Я подойду к месту посадки на аллее Zieleniecka.'],
};
export const pickupLine=(lang:Language,issue:Issue,from?:Place)=>local(lang,(from&&eastPickups[from])||issues[issue]);
const voices:Triplet[]=[
  ['If we take Żwirki i Wigury, I can still make bag drop. My calendar is having a very different evening from me.', 'Przez Żwirki i Wigury zdążę jeszcze nadać bagaż. Kalendarz najwyraźniej ma dziś inne plany niż ja.','Через Żwirki i Wigury я ещё успею сдать багаж. У моего календаря явно другие планы на вечер.'],
  ['Is Nowy Świat the street with the little lights? I walked out of the station three times and into it twice.','Nowy Świat to ta ulica z lampkami? Z dworca wyszedłem trzy razy, a wszedłem dwa.','Nowy Świat — это улица с огоньками? Я трижды вышел с вокзала и дважды в него вернулся.'],
  ['Take the short way by the river. I used it every day in 2019. Surely they haven’t changed all of it.', 'Jedźmy skrótem nad Wisłą. W 2019 jeździłam tędy codziennie. Przecież nie mogli pozmieniać wszystkiego.','Давайте короткой дорогой вдоль реки. В 2019-м я ездила там каждый день. Не могли же они всё переделать.'],
  ['Could we turn down the heat? My laptop has a fan. I’m starting to envy it.', 'Można trochę przykręcić ogrzewanie? Mój laptop ma wentylator. Zaczynam mu zazdrościć.','Можно чуть убавить отопление? У ноутбука есть вентилятор. Я уже начинаю ему завидовать.'],
  ['Could you put me near the building entrance? The blue suitcase has lost a wheel and its sense of adventure.', 'Można wysadzić mnie przy wejściu? Niebieska walizka straciła kółko i ochotę na przygody.','Можно высадить меня у входа? Синий чемодан потерял колесо и тягу к приключениям.'],
  ['They’re holding the stadium exit. Maybe skip the first bridge approach? We’ve had enough queueing for one night.', 'Wstrzymują wyjazd spod stadionu. Może ominiemy pierwszy wjazd na most? Już się dziś nastaliśmy w kolejkach.','Выезд со стадиона задерживают. Может, объедем первый съезд на мост? Очередей нам на сегодня хватило.'],
  ['I’ve spent the whole shift listening for my name. Would you mind if we kept it quiet for a while?', 'Całą zmianę nasłuchiwałam, czy ktoś mnie woła. Możemy przez chwilę pojechać w ciszy?','Всю смену прислушивалась, не зовут ли меня. Можно часть дороги проехать в тишине?'],
  ['The last ride was twenty-five złoty. Is this price for the route, or for the weather?', 'Ostatnio płaciłem dwadzieścia pięć złotych. Ta cena jest za trasę czy za pogodę?','В прошлый раз я заплатил двадцать пять злотых. Здесь цена за маршрут или за погоду?'],
  ['Can we ride without conversation? I’m having an argument with a spreadsheet and I think I’m winning.', 'Możemy jechać bez rozmowy? Kłócę się z arkuszem kalkulacyjnym i chyba wygrywam.','Можно без разговора? Я спорю с таблицей и, кажется, побеждаю.'],
  ['Could we go to Plac Konstytucji instead? I picked my old address. Apparently my thumb hasn’t moved out.', 'Możemy jednak na Plac Konstytucji? Wybrałam stary adres. Mój kciuk chyba jeszcze się nie wyprowadził.','Можно вместо этого на Plac Konstytucji? Выбрала старый адрес. Похоже, мой палец ещё не переехал.'],
  ['My train leaves soon. Can you go faster? Or tell me which station entrance actually gets me to the platform.', 'Zaraz mam pociąg. Da się szybciej? Albo proszę mi powiedzieć, które wejście naprawdę prowadzi na peron.','У меня скоро поезд. Можно быстрее? Или скажите, какой вход действительно ведёт к платформе.'],
  ['Are we taking Modlińska? There’s a longer-looking way that actually has fewer lights this late.', 'Pojedziemy Modlińską? Jest trasa, która wygląda na dłuższą, ale o tej porze ma mniej świateł.','Поедем по Modlińska? Есть путь, который кажется длиннее, но в это время на нём меньше светофоров.'],
];
const motives:Triplet[]=[
  ['A flight with a tight bag-drop deadline','Lot i mało czasu na nadanie bagażu','До конца регистрации багажа мало времени'],
  ['Meeting a friend across town','Spotkanie ze znajomym w mieście','Встреча с другом в городе'],
  ['A familiar route after several years away','Znajoma trasa po kilku latach nieobecności','Знакомый маршрут после нескольких лет отсутствия'],
  ['Leaving the office with a running laptop','Powrót z biura z włączonym laptopem','Из офиса с работающим ноутбуком'],
  ['A flight, a long day and two heavy bags','Po locie i długim dniu, z dwiema ciężkimi walizkami','Долгий день, перелёт и два тяжёлых чемодана'],
  ['Two concertgoers trying to beat the crowd','Dwie osoby wracające z koncertu','Двое после концерта, подальше от толпы'],
  ['Going home after a hospital shift','Powrót po dyżurze w szpitalu','Домой после смены в больнице'],
  ['Watching the fare on a student budget','Studencki budżet pod kontrolą','Следит за ценой на студенческий бюджет'],
  ['A quiet ride to finish the day','Spokojny przejazd na koniec dnia','Тихая поездка в конце дня'],
  ['A pickup pin and an address both need checking','Do sprawdzenia pinezka i adres','Нужно проверить и точку подачи, и адрес'],
  ['A train to catch and unfamiliar exits','Pociąg do złapania i nieznane wyjścia','Поезд скоро, а выходы незнакомы'],
  ['Travelling north after most of the city clocks off','Powrót na północ po zakończeniu większości zmian','Поздняя поездка на север города'],
];
const eastVoices:Partial<Record<number,Triplet>>={
  2:['Could we take Most Śląsko-Dąbrowski? Al. Solidarności used to get me straight to Targowa.','Może mostem Śląsko-Dąbrowskim? Aleją Solidarności dojeżdżałam prosto na Targową.','Может, через мост Śląsko-Dąbrowski? Раньше по аллее Solidarności я доезжала прямо до Targowa.'],
  5:['Could we take Most Świętokrzyski? Everyone from the concert seems to be heading for Rondo Waszyngtona.','Może pojedziemy mostem Świętokrzyskim? Chyba wszyscy po koncercie jadą na rondo Waszyngtona.','Может, по мосту Świętokrzyski? Похоже, все после концерта едут к рондо Waszyngtona.'],
  11:['Out of Ząbkowska and up Modlińska, right? The lights on Jagiellońska are kinder when the trams thin out.','Z Ząbkowskiej na Modlińską, prawda? Na Jagiellońskiej światła są łaskawsze, kiedy tramwaje jeżdżą rzadziej.','С Ząbkowska на Modlińska, да? На Jagiellońska проще поймать зелёную волну, когда трамваи ходят реже.'],
};
export const voiceLine=(lang:Language,id:number,original=false)=>local(lang,(!original&&eastVoices[id])||voices[id]!);
export const motivation=(lang:Language,id:number)=>local(lang,motives[id]!);

export function shiftSummary(lang:Language,s:State) {
  if(!s.finished.length)return t(lang,'summaryQuiet');
  const km=num(lang,s.ledger.unpaid);
  const rides=s.finished.length;
  const frequent=s.finished.filter(ride=>ride.rating>=4.5).length;
  return local(lang,[
    `You completed ${rides} ${rides===1?'ride':'rides'}, earned ${frequent} ${frequent===1?'rating':'ratings'} of 4.5 or better, and drove ${km} km without a passenger.`,
    `Ukończone kursy: ${rides}. Ocen co najmniej 4,5: ${frequent}. Bez pasażera: ${km} km.`,
    `Завершено поездок: ${rides}. Оценок от 4,5: ${frequent}. Пробег без пассажира: ${km} км.`,
  ]);
}
