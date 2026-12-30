// Localise the interface while keeping owner-written listing details unchanged.
const localeRows = [
  ["Connexion", "Log in", "Iniciar sesión", "Accedi"],
  ["Déconnexion", "Log out", "Cerrar sesión", "Esci"],
  ["Mon espace", "My account", "Mi cuenta", "Il mio account"],
  ["Tableau de bord", "Dashboard", "Panel de control", "Pannello di controllo"],
  ["Publier mon logement", "List your property", "Publicar alojamiento", "Pubblica il tuo alloggio"],
  ["Les séjours", "Stays", "Alojamientos", "Soggiorni"],
  ["Devenir hôte", "Become a host", "Ser anfitrión", "Diventa host"],
  ["Les avis", "Reviews", "Opiniones", "Recensioni"],
  ["Votre parenthèse paradisiaque vous attend", "Your paradise getaway awaits", "Te espera una escapada al paraíso", "La tua fuga paradisiaca ti aspetta"],
  ["L’île idéale,", "The perfect island,", "La isla perfecta,", "L’isola perfetta,"],
  ["votre chez-vous.", "your home away from home.", "tu hogar lejos de casa.", "la tua casa lontano da casa."],
  ["Un hôtel au bord du lagon, une plage de sable blanc, le temps de souffler… Votre prochaine escapade commence ici.", "A lagoon-side hotel, a white-sand beach, and time to unwind. Your next getaway starts here.", "Un hotel junto a la laguna, una playa de arena blanca y tiempo para desconectar. Tu próxima escapada empieza aquí.", "Un hotel sulla laguna, una spiaggia di sabbia bianca e tempo per rilassarti. La tua prossima vacanza inizia qui."],
  ["Explorer les séjours", "Explore stays", "Explorar alojamientos", "Esplora i soggiorni"],
  ["Je propose un logement", "I host a property", "Ofrezco un alojamiento", "Offro un alloggio"],
  ["Où souhaitez-vous aller ?", "Where would you like to go?", "¿Adónde quieres ir?", "Dove vuoi andare?"],
  ["Arrivée", "Check-in", "Llegada", "Arrivo"], ["Voyageurs", "Guests", "Viajeros", "Ospiti"],
  ["Combien ?", "How many?", "¿Cuántos?", "Quanti?"],
  ["La sélection Échappée belle", "Échappée belle picks", "Selección Échappée belle", "Selezione Échappée belle"],
  ["Un endroit à part.", "Somewhere special.", "Un lugar especial.", "Un posto speciale."],
  ["Des hôtels et des refuges choisis pour vous évader.", "Hotels and retreats chosen for your escape.", "Hoteles y refugios elegidos para desconectar.", "Hotel e rifugi scelti per la tua fuga."],
  ["Tous les séjours", "All stays", "Todos los alojamientos", "Tutti i soggiorni"],
  ["Montagne", "Mountains", "Montaña", "Montagna"], ["Bord de mer", "Seaside", "Costa", "Mare"],
  ["Campagne", "Countryside", "Campo", "Campagna"], ["Île", "Island", "Isla", "Isola"], ["Îles", "Islands", "Islas", "Isole"],
  ["Votre logement a une histoire", "Your property has a story", "Tu alojamiento tiene una historia", "Il tuo alloggio ha una storia"],
  ["10 €", "€10", "10 €", "10 €"], ["/ mois, sans frais cachés", "/ month, no hidden fees", "/ mes, sin cargos ocultos", "/ mese, senza costi nascosti"],
  ["Créer mon annonce", "Create my listing", "Crear mi anuncio", "Crea il mio annuncio"],
  ["Trouver un séjour", "Find a stay", "Buscar alojamiento", "Trova un soggiorno"],
  ["Règlement d’utilisation", "Terms of use", "Condiciones de uso", "Condizioni d’uso"],
  ["Messages", "Messages", "Mensajes", "Messaggi"], ["Mes voyages", "My trips", "Mis viajes", "I miei viaggi"],
  ["Mes logements", "My properties", "Mis alojamientos", "I miei alloggi"], ["Abonnement", "Subscription", "Suscripción", "Abbonamento"],
  ["Annuler cette réservation", "Cancel this booking", "Cancelar esta reserva", "Annulla questa prenotazione"],
  ["Annuler", "Cancel", "Cancelar", "Annulla"], ["Réserver maintenant", "Book now", "Reservar ahora", "Prenota ora"],
  ["Souscrire à 10 € / mois", "Subscribe for €10/month", "Suscríbete por 10 €/mes", "Abbonati a 10 €/mese"],
  ["Tarif prévu : 10 € par mois. Vérifiez la périodicité indiquée par PayPal avant de valider le paiement.", "Planned price: €10 per month. Check the billing frequency shown by PayPal before confirming payment.", "Precio previsto: 10 € al mes. Comprueba la periodicidad que muestra PayPal antes de confirmar el pago.", "Prezzo previsto: 10 € al mese. Verifica la periodicità indicata da PayPal prima di confermare il pagamento."],
  ["Le tarif propriétaire est de 10 € par mois. Vérifiez le renouvellement indiqué sur PayPal avant le paiement.", "The host plan costs €10 per month. Check the renewal terms shown on PayPal before paying.", "El plan para anfitriones cuesta 10 € al mes. Comprueba las condiciones de renovación que muestra PayPal antes de pagar.", "Il piano host costa 10 € al mese. Verifica le condizioni di rinnovo indicate da PayPal prima di pagare."],
  ["Le bouton Abonnement ouvre PayPal. Le renouvellement automatique dépend des réglages du lien PayPal. Cette maquette ne bloque pas la publication après paiement.", "The subscription button opens PayPal. Automatic renewal depends on the PayPal link settings. This demo does not restrict listings based on payment.", "El botón de suscripción abre PayPal. La renovación automática depende de la configuración del enlace de PayPal. Esta demo no limita la publicación según el pago.", "Il pulsante dell’abbonamento apre PayPal. Il rinnovo automatico dipende dalle impostazioni del link PayPal. Questa demo non limita la pubblicazione in base al pagamento."],
  ["Les comptes et contenus de cette démo restent enregistrés sur cet appareil. Le bouton Abonnement ouvre PayPal. Le renouvellement automatique dépend des réglages du lien PayPal. Les paiements de réservation et les remboursements ne sont pas intégrés.", "Accounts and content in this demo stay on this device. The subscription button opens PayPal. Automatic renewal depends on the PayPal link settings. Booking payments and refunds are not integrated.", "Las cuentas y el contenido de esta demo se guardan en este dispositivo. El botón de suscripción abre PayPal. La renovación automática depende de la configuración del enlace de PayPal. Los pagos de reservas y los reembolsos no están integrados.", "Gli account e i contenuti di questa demo restano su questo dispositivo. Il pulsante dell’abbonamento apre PayPal. Il rinnovo automatico dipende dalle impostazioni del link PayPal. I pagamenti delle prenotazioni e i rimborsi non sono integrati."],
  ["Payer avec PayPal · 10 € / mois", "Pay with PayPal · €10 / month", "Pagar con PayPal · 10 € / mes", "Paga con PayPal · 10 € / mese"],
  ["Gérer mon abonnement existant", "Manage my existing subscription", "Gestionar mi suscripción existente", "Gestisci il mio abbonamento esistente"],
  ["Vous avez déjà un abonnement ?", "Already subscribed?", "¿Ya tienes una suscripción?", "Hai già un abbonamento?"],
  ["Écrire à l’hôte", "Message the host", "Escribir al anfitrión", "Scrivi all’host"],
  ["Découvrir & réserver", "Explore & book", "Descubrir y reservar", "Scopri e prenota"],
  ["Tout voir", "See all", "Ver todo", "Vedi tutto"], ["Créer un compte", "Create an account", "Crear una cuenta", "Crea un account"],
  ["Votre prénom", "Your first name", "Tu nombre", "Il tuo nome"], ["Adresse e-mail", "Email address", "Correo electrónico", "Indirizzo e-mail"],
  ["Code de connexion", "Password", "Contraseña", "Password"], ["Au moins 4 caractères", "At least 4 characters", "Al menos 4 caracteres", "Almeno 4 caratteri"],
  ["Créer mon compte", "Create my account", "Crear mi cuenta", "Crea il mio account"],
  ["Nom du logement", "Property name", "Nombre del alojamiento", "Nome dell’alloggio"],
  ["Ville ou région", "City or region", "Ciudad o región", "Città o regione"],
  ["Prix par nuit (€)", "Price per night (€)", "Precio por noche (€)", "Prezzo per notte (€)"],
  ["Photos du logement", "Property photos", "Fotos del alojamiento", "Foto dell’alloggio"],
  ["Décrivez votre logement", "Describe your property", "Describe tu alojamiento", "Descrivi il tuo alloggio"],
  ["Réservation immédiate", "Instant booking", "Reserva inmediata", "Prenotazione immediata"],
  ["Règles et remboursements", "Cancellation & refunds", "Cancelaciones y reembolsos", "Cancellazioni e rimborsi"],
  ["Annulation par le voyageur", "Guest cancellations", "Cancelaciones del viajero", "Cancellazione da parte dell’ospite"],
  ["Annulation par le propriétaire", "Host cancellations", "Cancelaciones del anfitrión", "Cancellazione da parte dell’host"],
  ["Annulation au moins 7 jours avant l’arrivée : remboursement intégral. Entre 2 et 7 jours avant l’arrivée : remboursement de 50 %. Moins de 48 heures avant l’arrivée ou en cas d’absence : aucun remboursement. Le délai se calcule selon l’heure locale du logement.", "Cancel at least 7 days before arrival for a full refund. Cancel 2 to 7 days before arrival for a 50% refund. Cancellations less than 48 hours before arrival and no-shows are non-refundable. Deadlines use the property’s local time.", "Cancela al menos 7 días antes de la llegada para recibir un reembolso completo. Entre 2 y 7 días antes, recibirás un reembolso del 50 %. Con menos de 48 horas o si no te presentas, no hay reembolso. Los plazos siguen la hora local del alojamiento.", "Annulla almeno 7 giorni prima dell’arrivo per un rimborso completo. Tra 2 e 7 giorni prima, rimborso del 50 %. Meno di 48 ore prima o in caso di mancata presentazione, nessun rimborso. Le scadenze seguono l’ora locale dell’alloggio."],
  ["Aucun paiement ni remboursement réel n’est traité tant que le prestataire de paiement n’est pas connecté.", "No real payments or refunds are processed until a payment provider is connected.", "No se procesan pagos ni reembolsos reales hasta conectar un proveedor de pagos.", "Nessun pagamento o rimborso reale viene elaborato finché non è collegato un gestore dei pagamenti."],
  ["Choisissez des dates valides.", "Choose valid dates.", "Elige fechas válidas.", "Scegli date valide."],
  ["Ces dates ne sont plus disponibles.", "These dates are no longer available.", "Estas fechas ya no están disponibles.", "Queste date non sono più disponibili."],
  ["Nous contacter", "Contact us", "Contactar", "Contattaci"]
];

const extraRows = [
  ["Échappée belle", "Бегство к прекрасному", "إقامة جميلة"],
  ["Connexion", "Войти", "تسجيل الدخول"], ["Déconnexion", "Выйти", "تسجيل الخروج"],
  ["Mon espace", "Мой кабинет", "حسابي"], ["Tableau de bord", "Панель управления", "لوحة التحكم"],
  ["Publier mon logement", "Разместить жильё", "أضف مكان إقامتك"], ["Les séjours", "Варианты проживания", "أماكن الإقامة"],
  ["Devenir hôte", "Стать хозяином", "كن مضيفًا"], ["Les avis", "Отзывы", "التقييمات"],
  ["Votre parenthèse paradisiaque vous attend", "Ваш райский отдых ждёт вас", "إجازتك في الجنة بانتظارك"],
  ["L’île idéale,", "Идеальный остров —", "الجزيرة المثالية،"], ["votre chez-vous.", "ваш дом вдали от дома.", "منزلك بعيدًا عن الديار."],
  ["Un hôtel au bord du lagon, une plage de sable blanc, le temps de souffler… Votre prochaine escapade commence ici.", "Отель у лагуны, пляж с белым песком и время для отдыха… Ваше путешествие начинается здесь.", "فندق على ضفاف البحيرة وشاطئ برمال بيضاء ووقت للاسترخاء… تبدأ رحلتك القادمة من هنا."],
  ["Explorer les séjours", "Найти жильё", "استكشف أماكن الإقامة"], ["Je propose un logement", "Я сдаю жильё", "أعرض مكانًا للإقامة"],
  ["Où souhaitez-vous aller ?", "Куда вы хотите поехать?", "إلى أين تريد الذهاب؟"], ["Arrivée", "Заезд", "تاريخ الوصول"],
  ["Voyageurs", "Гости", "الضيوف"], ["Combien ?", "Сколько?", "كم عددهم؟"],
  ["La sélection Échappée belle", "Подборка «Бегство к прекрасному»", "اختيارات إقامة جميلة"],
  ["Un endroit à part.", "Особенное место.", "مكان استثنائي."], ["Des hôtels et des refuges choisis pour vous évader.", "Отели и уединённые места для вашего отдыха.", "فنادق وأماكن هادئة لتستمتع بإجازتك."],
  ["Tous les séjours", "Все варианты", "كل أماكن الإقامة"], ["Montagne", "Горы", "الجبال"], ["Bord de mer", "Море", "شاطئ البحر"],
  ["Campagne", "Загородный отдых", "الريف"], ["Îles", "Острова", "جزر"], ["Île", "Остров", "جزيرة"],
  ["Votre logement a une histoire", "У вашего жилья есть своя история", "لمكان إقامتك حكاية"],
  ["Et si vous la", "Почему бы не", "ما رأيك أن"], ["partagiez ?", "поделиться ею?", "تشاركها؟"],
  ["/ mois, sans frais cachés", "/ месяц, без скрытых платежей", "/ شهريًا، بلا رسوم خفية"],
  ["Créer mon annonce", "Создать объявление", "أنشئ إعلانك"], ["Trouver un séjour", "Найти жильё", "اعثر على مكان للإقامة"],
  ["Règlement d’utilisation", "Правила использования", "شروط الاستخدام"], ["Messages", "Сообщения", "الرسائل"],
  ["Mes voyages", "Мои поездки", "رحلاتي"], ["Mes logements", "Моё жильё", "أماكن إقامتي"], ["Abonnement", "Подписка", "الاشتراك"],
  ["Annuler cette réservation", "Отменить это бронирование", "ألغِ هذا الحجز"], ["Annuler", "Отменить", "إلغاء"],
  ["Réserver maintenant", "Забронировать", "احجز الآن"], ["Écrire à l’hôte", "Написать хозяину", "راسل المضيف"],
  ["Souscrire à 10 € / mois", "Оформить подписку за 10 € в месяц", "اشترك مقابل 10 € شهريًا"],
  ["Tarif prévu : 10 € par mois. Vérifiez la périodicité indiquée par PayPal avant de valider le paiement.", "Цена: 10 € в месяц. Перед оплатой проверьте периодичность, указанную в PayPal.", "السعر: 10 € شهريًا. تحقّق من دورية الدفع الموضحة في PayPal قبل تأكيد الدفع."],
  ["Le tarif propriétaire est de 10 € par mois. Vérifiez le renouvellement indiqué sur PayPal avant le paiement.", "Тариф для хозяев — 10 € в месяц. Перед оплатой проверьте условия продления в PayPal.", "تبلغ تكلفة اشتراك المضيف 10 € شهريًا. تحقّق من شروط التجديد الموضحة في PayPal قبل الدفع."],
  ["Le bouton Abonnement ouvre PayPal. Le renouvellement automatique dépend des réglages du lien PayPal. Cette maquette ne bloque pas la publication après paiement.", "Кнопка подписки открывает PayPal. Автопродление зависит от настроек ссылки PayPal. В этой демонстрации публикация не зависит от оплаты.", "يفتح زر الاشتراك PayPal. يعتمد التجديد التلقائي على إعدادات رابط PayPal. لا تمنع هذه النسخة التجريبية نشر الإعلان بعد الدفع."],
  ["Les comptes et contenus de cette démo restent enregistrés sur cet appareil. Le bouton Abonnement ouvre PayPal. Le renouvellement automatique dépend des réglages du lien PayPal. Les paiements de réservation et les remboursements ne sont pas intégrés.", "Данные этой демонстрации хранятся на этом устройстве. Кнопка подписки открывает PayPal. Автопродление зависит от настроек ссылки PayPal. Оплата бронирований и возвраты не подключены.", "تُحفظ بيانات هذه النسخة التجريبية على هذا الجهاز. يفتح زر الاشتراك PayPal. يعتمد التجديد التلقائي على إعدادات رابط PayPal. لم يتم ربط مدفوعات الحجوزات أو المبالغ المستردة."],
  ["Payer avec PayPal · 10 € / mois", "Оплатить через PayPal · 10 € в месяц", "ادفع عبر PayPal · 10 € شهريًا"],
  ["Gérer mon abonnement existant", "Управлять подпиской", "إدارة اشتراكي الحالي"],
  ["Vous avez déjà un abonnement ?", "Уже есть подписка?", "هل لديك اشتراك بالفعل؟"],
  ["Découvrir & réserver", "Подробнее и бронирование", "اكتشف واحجز"], ["Tout voir", "Показать всё", "عرض الكل"],
  ["Créer un compte", "Создать аккаунт", "إنشاء حساب"], ["Votre prénom", "Ваше имя", "اسمك الأول"],
  ["Adresse e-mail", "Электронная почта", "البريد الإلكتروني"], ["Code de connexion", "Пароль", "كلمة المرور"],
  ["Au moins 4 caractères", "Не менее 4 символов", "أربعة أحرف على الأقل"], ["Créer mon compte", "Создать аккаунт", "أنشئ حسابي"],
  ["Nom du logement", "Название жилья", "اسم مكان الإقامة"], ["Ville ou région", "Город или регион", "المدينة أو المنطقة"],
  ["Prix par nuit (€)", "Цена за ночь (€)", "السعر لليلة (€)"], ["Photos du logement", "Фотографии жилья", "صور مكان الإقامة"],
  ["Décrivez votre logement", "Опишите жильё", "صِف مكان الإقامة"], ["Réservation immédiate", "Мгновенное бронирование", "حجز فوري"],
  ["Règles et remboursements", "Правила отмены и возврата", "سياسة الإلغاء والاسترداد"],
  ["Annulation par le voyageur", "Отмена гостем", "إلغاء الحجز من قِبل الضيف"],
  ["Annulation par le propriétaire", "Отмена хозяином", "إلغاء الحجز من قِبل المضيف"],
  ["Annulation au moins 7 jours avant l’arrivée : remboursement intégral. Entre 2 et 7 jours avant l’arrivée : remboursement de 50 %. Moins de 48 heures avant l’arrivée ou en cas d’absence : aucun remboursement. Le délai se calcule selon l’heure locale du logement.", "Отмена не менее чем за 7 дней до заезда — полный возврат. За 2–7 дней — возврат 50%. Менее чем за 48 часов до заезда или при незаезде возврат не предусмотрен. Сроки рассчитываются по местному времени жилья.", "الإلغاء قبل 7 أيام على الأقل من الوصول: استرداد كامل. قبل الوصول بيومين إلى 7 أيام: استرداد 50٪. قبل أقل من 48 ساعة أو عند عدم الحضور: لا يوجد استرداد. تُحسب المواعيد حسب التوقيت المحلي لمكان الإقامة."],
  ["Le remboursement est renvoyé vers le moyen de paiement initial, généralement sous 5 à 10 jours ouvrés après validation. Le délai dépend de la banque et du prestataire.", "Возврат отправляется на исходный способ оплаты, обычно в течение 5–10 рабочих дней после подтверждения. Срок зависит от банка и платёжного сервиса.", "يُعاد المبلغ إلى وسيلة الدفع الأصلية عادةً خلال 5 إلى 10 أيام عمل بعد الموافقة. وتعتمد المدة على البنك ومزوّد الدفع."],
  ["Aucun paiement ni remboursement réel n’est traité tant que le prestataire de paiement n’est pas connecté.", "Реальные платежи и возвраты не обрабатываются, пока платёжный сервис не подключён.", "لن تُعالج المدفوعات أو عمليات الاسترداد الفعلية حتى يتم ربط مزوّد الدفع."],
  ["Choisissez des dates valides.", "Выберите корректные даты.", "يرجى اختيار تواريخ صحيحة."],
  ["Ces dates ne sont plus disponibles.", "Эти даты больше недоступны.", "هذه التواريخ لم تعد متاحة."],
  ["Nous contacter", "Связаться с нами", "اتصل بنا"]
];


const added=[
 [
  "Connexion",
  "Iniciar sessão",
  "Anmelden"
 ],
 [
  "Déconnexion",
  "Terminar sessão",
  "Abmelden"
 ],
 [
  "Mon espace",
  "A minha conta",
  "Mein Bereich"
 ],
 [
  "Tableau de bord",
  "Painel",
  "Übersicht"
 ],
 [
  "Publier mon logement",
  "Publicar alojamento",
  "Unterkunft veröffentlichen"
 ],
 [
  "Les séjours",
  "Estadias",
  "Unterkünfte"
 ],
 [
  "Devenir hôte",
  "Ser anfitrião",
  "Gastgeber werden"
 ],
 [
  "Les avis",
  "Avaliações",
  "Bewertungen"
 ],
 [
  "Votre parenthèse paradisiaque vous attend",
  "Uma pausa no paraíso espera por si",
  "Ihre Auszeit im Paradies wartet"
 ],
 [
  "L’île idéale,",
  "A ilha ideal,",
  "Die ideale Insel,"
 ],
 [
  "votre chez-vous.",
  "a sua casa.",
  "Ihr Zuhause."
 ],
 [
  "Un hôtel au bord du lagon, une plage de sable blanc, le temps de souffler… Votre prochaine escapade commence ici.",
  "Um hotel junto à lagoa, uma praia de areia branca e tempo para relaxar… A sua próxima escapadinha começa aqui.",
  "Ein Hotel an der Lagune, ein weißer Sandstrand und Zeit zum Durchatmen… Hier beginnt Ihre nächste Reise."
 ],
 [
  "Explorer les séjours",
  "Explorar estadias",
  "Unterkünfte entdecken"
 ],
 [
  "Je propose un logement",
  "Tenho um alojamento",
  "Unterkunft anbieten"
 ],
 [
  "Où souhaitez-vous aller ?",
  "Para onde quer ir ?",
  "Wohin möchten Sie reisen?"
 ],
 [
  "Arrivée",
  "Chegada",
  "Anreise"
 ],
 [
  "Voyageurs",
  "Hóspedes",
  "Gäste"
 ],
 [
  "Combien ?",
  "Quantos?",
  "Wie viele?"
 ],
 [
  "La sélection Échappée belle",
  "A seleção Échappée belle",
  "Die Auswahl von Échappée belle"
 ],
 [
  "Un endroit à part.",
  "Um lugar especial.",
  "Ein besonderer Ort."
 ],
 [
  "Des hôtels et des refuges choisis pour vous évader.",
  "Hotéis e refúgios escolhidos para a sua escapadinha.",
  "Ausgewählte Hotels und Rückzugsorte für Ihre Auszeit."
 ],
 [
  "Tous les séjours",
  "Todas as estadias",
  "Alle Unterkünfte"
 ],
 [
  "Montagne",
  "Montanha",
  "Berge"
 ],
 [
  "Bord de mer",
  "À beira-mar",
  "Am Meer"
 ],
 [
  "Campagne",
  "Campo",
  "Auf dem Land"
 ],
 [
  "Île",
  "Ilha",
  "Insel"
 ],
 [
  "Îles",
  "Ilhas",
  "Inseln"
 ],
 [
  "Votre logement a une histoire",
  "O seu alojamento tem uma história",
  "Ihre Unterkunft hat eine Geschichte"
 ],
 [
  "10 €",
  "10 €",
  "10 €"
 ],
 [
  "/ mois, sans frais cachés",
  "/ mês, sem custos ocultos",
  "/ Monat, ohne versteckte Kosten"
 ],
 [
  "Créer mon annonce",
  "Criar anúncio",
  "Inserat erstellen"
 ],
 [
  "Trouver un séjour",
  "Encontrar estadia",
  "Unterkunft finden"
 ],
 [
  "Règlement d’utilisation",
  "Termos de utilização",
  "Nutzungsbedingungen"
 ],
 [
  "Messages",
  "Mensagens",
  "Nachrichten"
 ],
 [
  "Mes voyages",
  "As minhas viagens",
  "Meine Reisen"
 ],
 [
  "Mes logements",
  "Os meus alojamentos",
  "Meine Unterkünfte"
 ],
 [
  "Abonnement",
  "Subscrição",
  "Abonnement"
 ],
 [
  "Annuler cette réservation",
  "Cancelar esta reserva",
  "Diese Buchung stornieren"
 ],
 [
  "Annuler",
  "Cancelar",
  "Abbrechen"
 ],
 [
  "Réserver maintenant",
  "Reservar agora",
  "Jetzt buchen"
 ],
 [
  "Souscrire à 10 € / mois",
  "Subscrever por 10 € / mês",
  "Für 10 € / Monat abonnieren"
 ],
 [
  "Gérer mon abonnement existant",
  "Gerir subscrição",
  "Abonnement verwalten"
 ],
 [
  "Vous avez déjà un abonnement ?",
  "Já tem uma subscrição?",
  "Haben Sie bereits ein Abo?"
 ],
 [
  "Écrire à l’hôte",
  "Escrever ao anfitrião",
  "Gastgeber kontaktieren"
 ],
 [
  "Découvrir & réserver",
  "Descobrir e reservar",
  "Entdecken und buchen"
 ],
 [
  "Tout voir",
  "Ver tudo",
  "Alle anzeigen"
 ],
 [
  "Créer un compte",
  "Criar conta",
  "Konto erstellen"
 ],
 [
  "Votre prénom",
  "Nome próprio",
  "Vorname"
 ],
 [
  "Adresse e-mail",
  "E-mail",
  "E-Mail-Adresse"
 ],
 [
  "Code de connexion",
  "Palavra-passe",
  "Passwort"
 ],
 [
  "Au moins 4 caractères",
  "Pelo menos 4 caracteres",
  "Mindestens 4 Zeichen"
 ],
 [
  "Créer mon compte",
  "Criar a minha conta",
  "Mein Konto erstellen"
 ],
 [
  "Nom du logement",
  "Nome do alojamento",
  "Name der Unterkunft"
 ],
 [
  "Ville ou région",
  "Cidade ou região",
  "Stadt oder Region"
 ],
 [
  "Prix par nuit (€)",
  "Preço por noite (€)",
  "Preis pro Nacht (€)"
 ],
 [
  "Photos du logement",
  "Fotografias do alojamento",
  "Fotos der Unterkunft"
 ],
 [
  "Décrivez votre logement",
  "Descreva o alojamento",
  "Beschreiben Sie Ihre Unterkunft"
 ],
 [
  "Réservation immédiate",
  "Reserva imediata",
  "Sofortbuchung"
 ],
 [
  "Règles et remboursements",
  "Regras e reembolsos",
  "Regeln und Erstattungen"
 ],
 [
  "Annulation par le voyageur",
  "Cancelamento pelo viajante",
  "Stornierung durch den Gast"
 ],
 [
  "Annulation par le propriétaire",
  "Cancelamento pelo anfitrião",
  "Stornierung durch den Gastgeber"
 ],
 [
  "Choisissez des dates valides.",
  "Escolha datas válidas.",
  "Bitte gültige Daten auswählen."
 ],
 [
  "Ces dates ne sont plus disponibles.",
  "Estas datas já não estão disponíveis.",
  "Diese Daten sind nicht mehr verfügbar."
 ],
 [
  "Nous contacter",
  "Contacte-nos",
  "Kontakt"
 ],
 [
  "Langue",
  "Idioma",
  "Sprache"
 ],
 [
  "LE GOÛT",
  "O SABOR",
  "DER GESCHMACK"
 ],
 [
  "DES ÎLES",
  "DAS ILHAS",
  "SONNIGER"
 ],
 [
  "ENSOLEILLÉES ☼",
  "ENSOLARADAS ☼",
  "INSELN ☼"
 ],
 [
  "De beaux souvenirs",
  "Belas memórias",
  "Schöne Erinnerungen"
 ],
 [
  "Partout, tout simplement.",
  "Em qualquer lugar.",
  "Überall, ganz einfach."
 ],
 [
  "Montagne, mer, campagne…",
  "Montanha, mar, campo…",
  "Berge, Meer, Land…"
 ],
 [
  "Et si vous la",
  "Que tal",
  "Möchten Sie sie"
 ],
 [
  "partagiez ?",
  "partilhá-la?",
  "teilen?"
 ],
 [
  "Leurs mots, leurs souvenirs",
  "Palavras e memórias",
  "Worte und Erinnerungen"
 ],
 [
  "On se sent bien, ici.",
  "Aqui sentimo-nos bem.",
  "Hier fühlt man sich wohl."
 ],
 [
  "Des séjours inoubliables, sous le soleil.",
  "Estadias inesquecíveis ao sol.",
  "Unvergessliche Aufenthalte in der Sonne."
 ],
 [
  "Aucun logement publié pour le moment. Revenez bientôt découvrir de nouvelles adresses.",
  "Ainda não há alojamentos. Volte em breve.",
  "Noch keine Unterkünfte verfügbar. Schauen Sie bald wieder vorbei."
 ],
 [
  "/ nuit",
  "/ noite",
  "/ Nacht"
 ],
 [
  "Bienvenue chez Échappée belle",
  "Bem-vindo à Échappée belle",
  "Willkommen bei Échappée belle"
 ],
 [
  "Votre prochaine parenthèse.",
  "A sua próxima escapadinha.",
  "Ihre nächste Auszeit."
 ],
 [
  "Un compte sécurisé pour retrouver vos séjours et échanger avec vos hôtes.",
  "Uma conta segura para gerir estadias e falar com anfitriões.",
  "Ein sicheres Konto für Ihre Reisen und Nachrichten."
 ],
 [
  "Choisissez au moins 12 caractères. Votre code est chiffré avant son enregistrement.",
  "Escolha pelo menos 12 caracteres. A palavra-passe é protegida antes de ser guardada.",
  "Wählen Sie mindestens 12 Zeichen. Ihr Passwort wird geschützt gespeichert."
 ],
 [
  "Départ",
  "Partida",
  "Abreise"
 ],
 [
  "Voir les conditions",
  "Ver condições",
  "Bedingungen anzeigen"
 ],
 [
  "Chargement…",
  "A carregar…",
  "Wird geladen…"
 ],
 [
  "Noter",
  "Avaliar",
  "Bewerten"
 ],
 [
  "Aucun séjour réservé pour le moment.",
  "Ainda não há reservas.",
  "Noch keine Buchungen."
 ],
 [
  "Un abonnement actif est nécessaire pour publier et maintenir vos annonces visibles.",
  "Precisa de uma subscrição ativa para manter os anúncios visíveis.",
  "Für sichtbare Inserate ist ein aktives Abo erforderlich."
 ],
 [
  "Vos annonces",
  "Os seus anúncios",
  "Ihre Inserate"
 ],
 [
  "En ligne",
  "Publicado",
  "Online"
 ],
 [
  "Aucun logement publié.",
  "Nenhum alojamento publicado.",
  "Keine veröffentlichten Unterkünfte."
 ],
 [
  "Réservations reçues",
  "Reservas recebidas",
  "Eingegangene Buchungen"
 ],
 [
  "Aucune réservation reçue.",
  "Sem reservas recebidas.",
  "Keine Buchungen erhalten."
 ],
 [
  "Vos avis",
  "As suas avaliações",
  "Ihre Bewertungen"
 ],
 [
  "Aucun avis pour le moment.",
  "Ainda sem avaliações.",
  "Noch keine Bewertungen."
 ],
 [
  "Ajouter un logement",
  "Adicionar alojamento",
  "Unterkunft hinzufügen"
 ],
 [
  "Abonnement propriétaire",
  "Subscrição de anfitrião",
  "Gastgeber-Abo"
 ],
 [
  "10 € par mois. La publication nécessite un abonnement actif.",
  "10 € por mês. É necessária uma subscrição ativa para publicar.",
  "10 € pro Monat. Zum Veröffentlichen ist ein aktives Abo erforderlich."
 ],
 [
  "Votre abonnement est actif. Vos annonces sont éligibles à la publication.",
  "Subscrição ativa. Pode publicar anúncios.",
  "Ihr Abo ist aktiv. Sie können Inserate veröffentlichen."
 ],
 [
  "Résilier mon abonnement",
  "Cancelar subscrição",
  "Abo kündigen"
 ],
 [
  "Bienvenue parmi les hôtes",
  "Boas-vindas aos anfitriões",
  "Willkommen als Gastgeber"
 ],
 [
  "Faites découvrir votre lieu.",
  "Apresente o seu espaço.",
  "Stellen Sie Ihre Unterkunft vor."
 ],
 [
  "Le tarif propriétaire est de 10 € par mois. Vérifiez le renouvellement indiqué sur Stripe avant le paiement.",
  "A subscrição custa 10 € por mês. Confirme a renovação no Stripe antes de pagar.",
  "Das Gastgeber-Abo kostet 10 € im Monat. Prüfen Sie die Verlängerung bei Stripe vor der Zahlung."
 ],
 [
  "Votre compte vendeur PayPal est connecté.",
  "Conta de vendedor PayPal associada.",
  "Ihr PayPal-Verkäuferkonto ist verbunden."
 ],
 [
  "Connectez votre compte vendeur PayPal pour recevoir automatiquement le montant de vos réservations.",
  "Associe a conta de vendedor PayPal para receber os pagamentos das reservas.",
  "Verbinden Sie Ihr PayPal-Verkäuferkonto für automatische Auszahlungen."
 ],
 [
  "Connecter mon compte vendeur PayPal",
  "Associar conta PayPal",
  "PayPal-Verkäuferkonto verbinden"
 ],
 [
  "Type de séjour",
  "Tipo de estadia",
  "Art der Unterkunft"
 ],
 [
  "Choisissez jusqu’à 3 photos.",
  "Escolha até 3 fotografias.",
  "Bis zu 3 Fotos auswählen."
 ],
 [
  "J’accepte le",
  "Aceito os",
  "Ich akzeptiere die"
 ],
 [
  "règlement d’utilisation",
  "termos de utilização",
  "Nutzungsbedingungen"
 ],
 [
  "Publier mon annonce",
  "Publicar anúncio",
  "Inserat veröffentlichen"
 ],
 [
  "Votre espace",
  "A sua área",
  "Ihr Bereich"
 ],
 [
  "Messagerie",
  "Mensagens",
  "Postfach"
 ],
 [
  "Échangez au sujet de vos séjours avec vos hôtes et voyageurs.",
  "Fale com anfitriões e hóspedes sobre estadias.",
  "Tauschen Sie sich mit Gästen und Gastgebern aus."
 ],
 [
  "Aucune conversation. Contactez un hôte depuis une annonce.",
  "Sem conversas. Contacte um anfitrião através de um anúncio.",
  "Keine Nachrichten. Kontaktieren Sie einen Gastgeber über sein Inserat."
 ],
 [
  "Envoyer",
  "Enviar",
  "Senden"
 ],
 [
  "Comment était votre séjour ?",
  "Como foi a sua estadia?",
  "Wie war Ihr Aufenthalt?"
 ],
 [
  "Votre avis sera lié à une réservation confirmée.",
  "A avaliação será associada a uma reserva confirmada.",
  "Ihre Bewertung wird mit einer bestätigten Buchung verknüpft."
 ],
 [
  "Votre note",
  "Classificação",
  "Ihre Bewertung"
 ],
 [
  "Votre commentaire",
  "Comentário",
  "Ihr Kommentar"
 ],
 [
  "Publier mon avis",
  "Publicar avaliação",
  "Bewertung veröffentlichen"
 ],
 [
  "Conditions de séjour",
  "Condições da estadia",
  "Aufenthaltsbedingungen"
 ],
 [
  "Versement du remboursement",
  "Pagamento do reembolso",
  "Auszahlung der Erstattung"
 ],
 [
  "10 € par mois. Le renouvellement et la résiliation suivent les conditions confirmées lors du paiement Stripe.",
  "10 € por mês. A renovação e o cancelamento seguem as condições aceites no Stripe.",
  "10 € monatlich. Für Verlängerung und Kündigung gelten die bei Stripe bestätigten Bedingungen."
 ],
 [
  "Fonctionnement du service",
  "Funcionamento do serviço",
  "Funktionsweise"
 ],
 [
  "Respect et sécurité",
  "Respeito e segurança",
  "Respekt und Sicherheit"
 ],
 [
  "Avis et messagerie",
  "Avaliações e mensagens",
  "Bewertungen und Nachrichten"
 ],
 [
  "1 voyageur",
  "1 hóspede",
  "1 Gast"
 ],
 [
  "2 voyageurs",
  "2 hóspedes",
  "2 Gäste"
 ],
 [
  "3 voyageurs",
  "3 hóspedes",
  "3 Gäste"
 ],
 [
  "4 voyageurs",
  "4 hóspedes",
  "4 Gäste"
 ],
 [
  "5 voyageurs et +",
  "5 ou mais hóspedes",
  "5 oder mehr Gäste"
 ]
];
added.push(...[["Statut","Estado","Status"],["Inactif","Inativo","Inaktiv"],["Actif","Ativo","Aktiv"],["Stripe confirme le premier paiement avant activation.","A ativação ocorre após a confirmação do primeiro pagamento pelo Stripe.","Stripe bestätigt die erste Zahlung vor der Aktivierung."],["Au moins 12 caractères","Pelo menos 12 caracteres","Mindestens 12 Zeichen"],["Votre code","Palavra-passe","Passwort"],["Votre message…","A sua mensagem…","Ihre Nachricht…"],["Parlez de l’espace, du quartier, des petits plus…","Descreva o espaço, o bairro e as comodidades…","Beschreiben Sie die Unterkunft, die Umgebung und Extras…"],["Racontez ce qui vous a plu…","Conte-nos o que apreciou…","Was hat Ihnen gefallen?"],["« Le lagon au réveil, le petit-déjeuner sur la terrasse… une parenthèse dont on rêvait. »","« Acordar com vista para a lagoa, tomar o pequeno-almoço no terraço… uma pausa de sonho. »","„Morgens die Lagune, Frühstück auf der Terrasse… unsere Traumauszeit.“"],["« L’hôtel était superbe et la plage à deux pas. Nous reviendrons, c’est certain. »","« O hotel era magnífico e a praia ficava a dois passos. Voltaremos de certeza. »","„Das Hotel war wunderschön und der Strand ganz nah. Wir kommen bestimmt wieder.“"],["Camille · séjour à Bora Bora","Camille · estadia em Bora Bora","Camille · Aufenthalt auf Bora Bora"],["Thomas · séjour à Zanzibar","Thomas · estadia em Zanzibar","Thomas · Aufenthalt auf Sansibar"]]);
const originals=new WeakMap();
function setLocale(locale){
 if(!['fr','en','es','it','ru','ar','de','pt'].includes(locale))return;
 localStorage.setItem('echappeebelle_locale',locale); applyLocale(); if(typeof render==='function')render();
}
const destinations=[
["Pays d’établissement du propriétaire","Host’s country of establishment","País de establecimiento del anfitrión","Paese di stabilimento dell’host","País de estabelecimento do anfitrião","Sitzland des Gastgebers","Страна регистрации владельца","بلد تسجيل نشاط المضيف"],
["Indiquez le pays de votre activité, même si le logement est ailleurs. Stripe vérifie votre éligibilité. Le paiement sur place reste possible.","Select your business country even if the property is elsewhere. Stripe checks eligibility. Payment on arrival remains available.","Indica el país de tu actividad aunque el alojamiento esté en otro lugar. Stripe verifica los requisitos. Se puede pagar al llegar.","Indica il paese della tua attività anche se l’alloggio è altrove. Stripe verifica i requisiti. Resta possibile pagare sul posto.","Indique o país da atividade, mesmo se o alojamento for noutro país. A Stripe verifica a elegibilidade. Pode pagar no local.","Wähle deinen Geschäftssitz, auch wenn die Unterkunft woanders liegt. Stripe prüft die Voraussetzungen. Zahlung vor Ort bleibt möglich.","Укажите страну деятельности, даже если жильё в другой стране. Stripe проверит доступность. Оплата на месте доступна.","اختر بلد نشاطك حتى لو كان السكن في بلد آخر. تتحقق Stripe من أهليتك. يبقى الدفع عند الوصول متاحًا."],
 [
  "En France ou à l’étranger, cherchez par ville ou pays et échangez directement avec les propriétaires.",
  "Search by city or country in France and abroad, and talk directly to owners.",
  "Busca por ciudad o país en Francia y en el extranjero y habla con los propietarios.",
  "Cerca per città o paese in Francia e all’estero e parla con i proprietari.",
  "Pesquise por cidade ou país em França e no estrangeiro e fale com os proprietários.",
  "Suche in Frankreich und weltweit nach Stadt oder Land und kontaktiere die Gastgeber direkt.",
  "Ищите жильё по городу или стране во Франции и за её пределами и общайтесь с владельцами.",
  "ابحث بالمدينة أو البلد في فرنسا وخارجها وتواصل مباشرة مع المالكين."
 ],
 [
  "Ville, pays ou région…",
  "City, country or region…",
  "Ciudad, país o región…",
  "Città, paese o regione…",
  "Cidade, país ou região…",
  "Stadt, Land oder Region…",
  "Город, страна или регион…",
  "المدينة أو البلد أو المنطقة…"
 ],
 [
  "Pays du logement",
  "Property country",
  "País del alojamiento",
  "Paese dell’alloggio",
  "País do alojamento",
  "Land der Unterkunft",
  "Страна размещения",
  "بلد الإقامة"
 ],
 [
  "Catégorie du logement",
  "Property category",
  "Categoría del alojamiento",
  "Categoria dell’alloggio",
  "Categoria do alojamento",
  "Art der Unterkunft",
  "Категория жилья",
  "فئة السكن"
 ],
 [
  "Meublé en France",
  "Furnished rental in France",
  "Alquiler amueblado en Francia",
  "Alloggio ammobiliato in Francia",
  "Alojamento mobilado em França",
  "Möblierte Unterkunft in Frankreich",
  "Меблированное жильё во Франции",
  "سكن مفروش في فرنسا"
 ],
 [
  "Autre hébergement en France",
  "Other accommodation in France",
  "Otro alojamiento en Francia",
  "Altro alloggio in Francia",
  "Outro alojamento em França",
  "Andere Unterkunft in Frankreich",
  "Другое жильё во Франции",
  "سكن آخر في فرنسا"
 ],
 [
  "Hébergement hors de France",
  "Accommodation outside France",
  "Alojamiento fuera de Francia",
  "Alloggio fuori dalla Francia",
  "Alojamento fora de França",
  "Unterkunft außerhalb Frankreichs",
  "Жильё за пределами Франции",
  "سكن خارج فرنسا"
 ],
 [
  "Paiement sur place ou par carte bancaire",
  "Pay on arrival or by card",
  "Pago en el alojamiento o con tarjeta",
  "Pagamento in loco o con carta",
  "Pagamento no local ou por cartão",
  "Vor Ort oder per Karte zahlen",
  "Оплата на месте или картой",
  "الدفع عند الوصول أو بالبطاقة"
 ],
 [
  "Tarifs en euros. Payez l’hôte à l’arrivée ou, si son compte Stripe Connect le permet, par carte dans « Mes voyages » après confirmation et avant le jour d’arrivée.",
  "Prices in euros. Pay your host on arrival or, if their Stripe Connect account allows it, by card in My trips after confirmation and before arrival day.",
  "Precios en euros. Paga al llegar o, si Stripe Connect lo permite, con tarjeta en Mis viajes tras la confirmación y antes del día de llegada.",
  "Prezzi in euro. Paga all’arrivo o, se Stripe Connect lo consente, con carta in I miei viaggi dopo la conferma e prima del giorno di arrivo.",
  "Preços em euros. Pague à chegada ou, se o Stripe Connect permitir, por cartão em As minhas viagens após a confirmação e antes do dia da chegada.",
  "Preise in Euro. Zahle bei Ankunft oder, wenn Stripe Connect es erlaubt, nach Bestätigung vor dem Anreisetag per Karte unter Meine Reisen.",
  "Цены в евро. Оплата при заезде или, если доступен Stripe Connect, картой в разделе «Мои поездки» после подтверждения до дня заезда.",
  "الأسعار باليورو. ادفع عند الوصول أو بالبطاقة عبر «رحلاتي» بعد التأكيد وقبل يوم الوصول إذا أتاح حساب المضيف في Stripe Connect ذلك."
 ]
];
function applyLocale(){
 const locale=localStorage.getItem('echappeebelle_locale')||'fr';
 document.documentElement.lang=locale;
 document.documentElement.dir=locale==='ar'?'rtl':'ltr';
 const [table,col]=['pt','de'].includes(locale)?[added,locale==='pt'?1:2]:['ru','ar'].includes(locale)?[extraRows,locale==='ru'?1:2]:[localeRows,['fr','en','es','it'].indexOf(locale)];
 const map=new Map(table.map(r=>[r[0],r[col]]));
 const index=['fr','en','es','it','pt','de','ru','ar'].indexOf(locale);
 for(const row of destinations)map.set(row[0],row[index]);
 function change(n,key){
   const old=originals.get(n);
   const src=old && old.last===n[key]?old.src:n[key];
   const clean=src.replaceAll(' ',' ').trim().replace(/^[⌁☼❋⌂] /,'').replace(/ +[↗→]$/,'');
   const dest=map.get(clean);
   const last=dest?src.replaceAll(' ',' ').replace(clean,dest):src;
   originals.set(n,{src,last});
   if(n[key]!==last)n[key]=last;
 }
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){
  const n=walker.currentNode;
  if(!n.parentElement.closest('script,style,#langChoice,.bubble')){
   if(n.parentElement.tagName==='OPTION'&&!n.parentElement.hasAttribute('value'))n.parentElement.value=n.parentElement.textContent;
   change(n,'nodeValue');
  }
 }
 document.querySelectorAll('input[placeholder],textarea[placeholder]').forEach(n=>change(n,'placeholder'));
 document.getElementById('langChoice').value=locale;
}
new MutationObserver(applyLocale).observe(document.body,{childList:true,subtree:true});
applyLocale();
