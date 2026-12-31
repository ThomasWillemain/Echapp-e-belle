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
const mandarin = {
  "Outils gratuits":"免费工具",
  "Comparer les frais":"比较费用",
  "Guide des séjours":"住宿指南",
  "Guide des hôtes":"房东指南",
  "Connexion": "登录",
  "Déconnexion": "退出登录",
  "Mon espace": "个人中心",
  "Tableau de bord": "控制面板",
  "Publier mon logement": "发布房源",
  "Les séjours": "住宿",
  "Devenir hôte": "成为房东",
  "Les avis": "评价",
  "Votre parenthèse paradisiaque vous attend": "开启您的梦幻假期",
  "L’île idéale,": "理想的海岛，",
  "votre chez-vous.": "温馨的家。",
  "Un hôtel au bord du lagon, une plage de sable blanc, le temps de souffler… Votre prochaine escapade commence ici.": "泻湖边的酒店、洁白的沙滩，给自己一点放松的时间……下一次旅行从这里开始。",
  "Explorer les séjours": "探索住宿",
  "Je propose un logement": "我要出租房源",
  "Où souhaitez-vous aller ?": "您想去哪里？",
  "Arrivée": "入住",
  "Voyageurs": "房客",
  "Combien ?": "几位？",
  "La sélection Échappée belle": "Échappée belle 精选",
  "Un endroit à part.": "独一无二的去处。",
  "Des hôtels et des refuges choisis pour vous évader.": "精选酒店和度假小屋，带您远离喧嚣。",
  "Tous les séjours": "全部住宿",
  "Montagne": "山区",
  "Bord de mer": "海滨",
  "Campagne": "乡村",
  "Île": "海岛",
  "Îles": "海岛",
  "Votre logement a une histoire": "您的房源有自己的故事",
  "10 €": "10 欧元",
  "/ mois, sans frais cachés": "/月，无隐藏费用",
  "Créer mon annonce": "创建房源",
  "Trouver un séjour": "查找住宿",
  "Règlement d’utilisation": "使用规则",
  "Messages": "消息",
  "Mes voyages": "我的行程",
  "Mes logements": "我的房源",
  "Abonnement": "订阅",
  "Annuler cette réservation": "取消此预订",
  "Annuler": "取消",
  "Réserver maintenant": "立即预订",
  "Souscrire à 10 € / mois": "订阅（每月 10 欧元）",
  "Gérer mon abonnement existant": "管理现有订阅",
  "Vous avez déjà un abonnement ?": "已有订阅？",
  "Écrire à l’hôte": "联系房东",
  "Découvrir & réserver": "查看并预订",
  "Tout voir": "查看全部",
  "Créer un compte": "注册",
  "Votre prénom": "您的名字",
  "Adresse e-mail": "电子邮箱",
  "Code de connexion": "登录密码",
  "Au moins 4 caractères": "至少 4 个字符",
  "Créer mon compte": "创建账户",
  "Nom du logement": "房源名称",
  "Ville ou région": "城市或地区",
  "Prix par nuit (€)": "每晚价格（欧元）",
  "Photos du logement": "房源照片",
  "Décrivez votre logement": "介绍您的房源",
  "Réservation immédiate": "即时预订",
  "Règles et remboursements": "规则与退款",
  "Annulation par le voyageur": "房客取消",
  "Annulation par le propriétaire": "房东取消",
  "Choisissez des dates valides.": "请选择有效日期。",
  "Ces dates ne sont plus disponibles.": "所选日期已不可订。",
  "Nous contacter": "联系我们",
  "Langue": "语言",
  "LE GOÛT": "感受",
  "DES ÎLES": "海岛",
  "ENSOLEILLÉES ☼": "阳光 ☼",
  "De beaux souvenirs": "美好的回忆",
  "Partout, tout simplement.": "轻松畅游各地。",
  "Montagne, mer, campagne…": "山间、海边、乡村……",
  "Et si vous la": "何不与大家",
  "partagiez ?": "分享？",
  "Leurs mots, leurs souvenirs": "他们的故事和回忆",
  "On se sent bien, ici.": "在这里，宾至如归。",
  "Des séjours inoubliables, sous le soleil.": "阳光下难忘的假期。",
  "Aucun logement publié pour le moment. Revenez bientôt découvrir de nouvelles adresses.": "暂无房源，欢迎稍后再来查看。",
  "/ nuit": "/晚",
  "Bienvenue chez Échappée belle": "欢迎来到 Échappée belle",
  "Votre prochaine parenthèse.": "下一次度假。",
  "Un compte sécurisé pour retrouver vos séjours et échanger avec vos hôtes.": "使用安全账户管理行程并与房东交流。",
  "Choisissez au moins 12 caractères. Votre code est chiffré avant son enregistrement.": "请设置至少 12 个字符的密码。密码经过保护后才会保存。",
  "Départ": "退房",
  "Voir les conditions": "查看条款",
  "Chargement…": "加载中…",
  "Noter": "评分",
  "Aucun séjour réservé pour le moment.": "您还没有预订住宿。",
  "Un abonnement actif est nécessaire pour publier et maintenir vos annonces visibles.": "发布房源并保持展示需要有效订阅。",
  "Vos annonces": "您的房源",
  "En ligne": "已上线",
  "Aucun logement publié.": "暂无已发布的房源。",
  "Réservations reçues": "收到的预订",
  "Aucune réservation reçue.": "暂无预订。",
  "Vos avis": "您的评价",
  "Aucun avis pour le moment.": "暂无评价。",
  "Ajouter un logement": "添加房源",
  "Abonnement propriétaire": "房东订阅",
  "10 € par mois. La publication nécessite un abonnement actif.": "每月 10 欧元。发布房源需要有效订阅。",
  "Votre abonnement est actif. Vos annonces sont éligibles à la publication.": "您的订阅已生效，房源符合发布条件。",
  "Résilier mon abonnement": "取消订阅",
  "Bienvenue parmi les hôtes": "欢迎成为房东",
  "Faites découvrir votre lieu.": "让更多人发现您的房源。",
  "Le tarif propriétaire est de 10 € par mois. Vérifiez le renouvellement indiqué sur Stripe avant le paiement.": "房东订阅费为每月 10 欧元。付款前请在 Stripe 核实续订条款。",
  "Votre compte vendeur PayPal est connecté.": "已关联 PayPal 商家账户。",
  "Connectez votre compte vendeur PayPal pour recevoir automatiquement le montant de vos réservations.": "关联 PayPal 商家账户以自动收取房款。",
  "Connecter mon compte vendeur PayPal": "关联 PayPal 商家账户",
  "Type de séjour": "住宿类型",
  "Choisissez jusqu’à 3 photos.": "最多选择 3 张照片。",
  "J’accepte le": "我接受",
  "règlement d’utilisation": "使用规则",
  "Publier mon annonce": "发布房源",
  "Votre espace": "个人中心",
  "Messagerie": "站内消息",
  "Échangez au sujet de vos séjours avec vos hôtes et voyageurs.": "与房东和房客交流行程安排。",
  "Aucune conversation. Contactez un hôte depuis une annonce.": "暂无对话。您可以从房源页面联系房东。",
  "Envoyer": "发送",
  "Comment était votre séjour ?": "这次入住体验如何？",
  "Votre avis sera lié à une réservation confirmée.": "您的评价将关联到已确认的预订。",
  "Votre note": "您的评分",
  "Votre commentaire": "您的评论",
  "Publier mon avis": "发布评价",
  "Conditions de séjour": "入住条款",
  "Versement du remboursement": "退款到账",
  "10 € par mois. Le renouvellement et la résiliation suivent les conditions confirmées lors du paiement Stripe.": "每月 10 欧元。续订和取消以 Stripe 付款时确认的条款为准。",
  "Fonctionnement du service": "服务说明",
  "Respect et sécurité": "尊重与安全",
  "Avis et messagerie": "评价与消息",
  "1 voyageur": "1 位房客",
  "2 voyageurs": "2 位房客",
  "3 voyageurs": "3 位房客",
  "4 voyageurs": "4 位房客",
  "5 voyageurs et +": "5 位及以上",
  "Statut": "状态",
  "Inactif": "未生效",
  "Actif": "已生效",
  "Stripe confirme le premier paiement avant activation.": "Stripe 确认首次付款后订阅才会生效。",
  "Au moins 12 caractères": "至少 12 个字符",
  "Votre code": "您的密码",
  "Votre message…": "输入消息…",
  "Parlez de l’espace, du quartier, des petits plus…": "介绍空间、周边环境和特色…",
  "Racontez ce qui vous a plu…": "分享您喜欢的地方…",
  "« Le lagon au réveil, le petit-déjeuner sur la terrasse… une parenthèse dont on rêvait. »": "“醒来就能看见泻湖，在露台上吃早餐……这就是我们梦寐以求的假期。”",
  "« L’hôtel était superbe et la plage à deux pas. Nous reviendrons, c’est certain. »": "“酒店很棒，走几步就到海滩。我们一定会再来。”",
  "Camille · séjour à Bora Bora": "Camille · 波拉波拉岛之旅",
  "Thomas · séjour à Zanzibar": "Thomas · 桑给巴尔之旅",
  "Échappée belle": "Échappée belle",
  "Tarif prévu : 10 € par mois. Vérifiez la périodicité indiquée par PayPal avant de valider le paiement.": "预计每月 10 欧元。付款前请核实 PayPal 显示的扣款周期。",
  "Le tarif propriétaire est de 10 € par mois. Vérifiez le renouvellement indiqué sur PayPal avant le paiement.": "房东每月支付 10 欧元。请在付款前查看 PayPal 续订条款。",
  "Le bouton Abonnement ouvre PayPal. Le renouvellement automatique dépend des réglages du lien PayPal. Cette maquette ne bloque pas la publication après paiement.": "订阅按钮将打开 PayPal。自动续订取决于 PayPal 链接设置。演示版付款后不限制发布。",
  "Les comptes et contenus de cette démo restent enregistrés sur cet appareil. Le bouton Abonnement ouvre PayPal. Le renouvellement automatique dépend des réglages du lien PayPal. Les paiements de réservation et les remboursements ne sont pas intégrés.": "演示版的账户和内容保存在本设备上。订阅按钮将打开 PayPal，自动续订取决于链接设置。尚未接入预订付款和退款功能。",
  "Payer avec PayPal · 10 € / mois": "使用 PayPal 支付 · 每月 10 欧元",
  "Annulation au moins 7 jours avant l’arrivée : remboursement intégral. Entre 2 et 7 jours avant l’arrivée : remboursement de 50 %. Moins de 48 heures avant l’arrivée ou en cas d’absence : aucun remboursement. Le délai se calcule selon l’heure locale du logement.": "入住前至少 7 天取消可全额退款。提前 2 至 7 天取消可退 50%。不足 48 小时或未入住不退款。时间以房源所在地时间为准。",
  "Le remboursement est renvoyé vers le moyen de paiement initial, généralement sous 5 à 10 jours ouvrés après validation. Le délai dépend de la banque et du prestataire.": "退款将原路退回，通常在批准后 5 至 10 个工作日内到账，具体取决于银行和支付服务商。",
  "Aucun paiement ni remboursement réel n’est traité tant que le prestataire de paiement n’est pas connecté.": "未连接支付服务商时不会处理真实付款或退款。",
  "Pays d’établissement du propriétaire": "房东经营所在国家或地区",
  "Indiquez le pays de votre activité, même si le logement est ailleurs. Stripe vérifie votre éligibilité. Le paiement sur place reste possible.": "即使房源位于其他国家，也请填写经营所在地。Stripe 将审核收款资格。仍可选择到店付款。",
  "En France ou à l’étranger, cherchez par ville ou pays et échangez directement avec les propriétaires.": "在法国或其他国家，按城市或国家搜索，直接与房东沟通。",
  "Ville, pays ou région…": "城市、国家或地区…",
  "Pays du logement": "房源所在国家或地区",
  "Catégorie du logement": "房源类别",
  "Meublé en France": "法国境内带家具的出租房",
  "Autre hébergement en France": "法国境内其他住宿",
  "Hébergement hors de France": "法国境外住宿",
  "Paiement sur place ou par carte bancaire": "到店付款或银行卡支付",
  "Tarifs en euros. Payez l’hôte à l’arrivée ou, si son compte Stripe Connect le permet, par carte dans « Mes voyages » après confirmation et avant le jour d’arrivée.": "价格以欧元计。您可在抵达时直接向房东付款。如果房东的 Stripe Connect 账户支持收款，您也可以在预订确认后、入住日之前前往“我的行程”使用银行卡付款。",
  "Aucun logement ne correspond à ces critères. Essayez une autre recherche.": "未找到符合条件的房源，请尝试其他搜索条件。",
  "Aucune annonce publiée pour le moment.": "暂无已发布的房源。",
  "Préparer mon séjour": "规划行程",
  "ou": "或",
  "proposer mon logement": "出租我的房源",
  "Choisissez au moins 12 caractères. Seule une empreinte de votre code est conservée. Prenium Studio utilise Turso pour gérer votre compte et Gmail pour les confirmations. Consultez les informations sur les garanties et vos droits avant de vous inscrire.": "请设置至少 12 个字符的密码。系统仅保存密码的哈希值。Prenium Studio 使用 Turso 管理账户，并通过 Gmail 发送确认邮件。注册前请了解数据保护措施及您的权利。",
  "Données personnelles": "个人数据",
  "J’accepte les": "我接受",
  "CGU": "使用条款",
  "Paiement sur place à l’arrivée ou par carte ou PayPal après confirmation si le bouton est disponible dans Mes voyages. Demande gratuite sans engagement et contrat écrit avant confirmation. Ne payez aucune avance.": "可在抵达时现场付款，或在预订确认后通过“我的行程”中可用的银行卡或 PayPal 按钮付款。申请免费且无约束力。确认前须签订书面合同。请勿预付。",
  "Choisir": "选择",
  "Recevoir les paiements par carte avec Stripe": "通过 Stripe 接受银行卡付款",
  "Paiement en cours. Ne réglez pas sur place avant vérification.": "付款处理中，核实之前请勿现场付款。",
  "Fermer le paiement par carte": "关闭银行卡支付",
  "Remboursement demandé": "已申请退款",
  "Payé en ligne · aucun second règlement": "已在线付款，请勿重复支付",
  "Paiement en vérification. Ne payez pas à nouveau. Contactez l’équipe.": "正在核实付款。请勿再次付款，请联系平台。",
  "Au choix, sur place à l’arrivée ou en ligne": "可选择抵达时付款或在线支付",
  "Règlement sur place prévu": "计划现场付款",
  "Mes données": "我的数据",
  "Votre export JSON contient votre profil, vos annonces et photos, séjours, messages envoyés, avis, abonnements et historique récent des confirmations. Gardez ce fichier en lieu sûr.": "JSON 文件包含您的个人资料、房源及照片、行程、已发送的消息、评价、订阅和近期确认记录。请妥善保管。",
  "Votre démarche": "申请类型",
  "Télécharger mes données": "下载我的数据",
  "Accès": "查阅",
  "Rectification": "更正",
  "Effacement": "删除",
  "Limitation": "限制处理",
  "Opposition": "反对处理",
  "Portabilité": "数据可携带权",
  "Précisions pour une demande (facultatif)": "补充说明（选填）",
  "Confirmez votre mot de passe": "确认您的密码",
  "Les demandes sont examinées par l’équipe. Une demande d’effacement ne résilie pas votre abonnement.": "平台将审核申请。申请删除数据不会取消订阅。",
  "Vos droits": "您的权利",
  "Valider ma démarche": "提交申请",
  "Compte vendeur PayPal connecté": "已连接 PayPal 商家账户",
  "Activer PayPal en complément du paiement sur place": "除现场付款外，启用 PayPal",
  "Paiement sur place disponible. Pour proposer la carte bancaire, activez votre abonnement puis reliez votre compte Stripe Connect.": "支持现场付款。如需接受银行卡付款，请先激活订阅，再关联 Stripe Connect 账户。",
  "Paiement par carte activé avec Stripe": "已启用 Stripe 银行卡支付",
  "Actualiser les nuitées": "更新住宿晚数",
  "Écrire au voyageur": "联系房客",
  "Confirmer le séjour": "确认住宿",
  "10 € par mois. Renouvellement mensuel automatique. Résiliation en fin de période depuis cet espace. Toute annonce est soumise à validation.": "每月 10 欧元，每月自动续订。可在此取消，当前周期结束后生效。所有房源均须审核。",
  "Conditions et rétractation": "条款与撤回权",
  "Confidentialité": "隐私政策",
  "Abonnement propriétaire · 10 € par mois · Stripe": "房东订阅 · 每月 10 欧元 · Stripe",
  "Le renouvellement s’arrête à la fin de la période payée. Vos annonces seront masquées à cette date. Vos engagements envers les voyageurs restent applicables.": "付费周期结束后将停止续订，届时房源将隐藏。您对房客的承诺仍然有效。",
  "Notifier la résiliation": "提交通知并取消订阅",
  "Retour": "返回",
  "Résiliation": "取消订阅",
  "Fermer": "关闭",
  "Plafond annuel vérifié auprès de la mairie (90 à 120 jours)": "已向市政府核实的年度上限（90 至 120 天）",
  "Comptez les nuits louées ou réservées ailleurs, y compris en direct. Saisissez 0 si aucune. Actualisez ces chiffres après chaque changement.": "请计入其他渠道和直接出租的已租或已订晚数。没有请填 0，每次变动后请更新。",
  "Je certifie ces données sur l’honneur. Un nouveau plafond, une nouvelle année ou une baisse des nuits déclarées impose une nouvelle validation de l’annonce.": "本人郑重声明以上数据属实。年度上限变动、进入新年度或申报晚数减少均须重新审核房源。",
  "Enregistrer": "保存",
  "Préparez gratuitement votre texte avant de souscrire. Pour transmettre votre annonce à l’équipe, un abonnement actif de 10 € par mois est nécessaire.": "订阅前可免费撰写房源介绍。提交审核需有效订阅，每月 10 欧元。",
  "Renouvellement automatique, résiliation en ligne en fin de période payée. La validation de votre annonce reste nécessaire.": "自动续订，可在线取消，付费周期结束后生效。房源仍须审核。",
  "Voir l’abonnement à 10 € / mois": "查看每月 10 欧元的订阅",
  "Rédiger mon texte gratuitement": "免费撰写房源介绍",
  "Vos voyageurs peuvent payer sur place ou, après confirmation, par carte bancaire si vous avez activé Stripe Connect. Convenez des conditions par contrat écrit avant de confirmer.": "房客可现场付款。若已开通 Stripe Connect，也可在确认后使用银行卡付款。确认前请以书面合同约定条款。",
  "Statut du loueur": "出租人身份",
  "Particulier": "个人",
  "Professionnel": "专业经营者",
  "Capacité maximale": "最多入住人数",
  "Informations professionnelles publiques": "公开的经营者信息",
  "Meublé de tourisme en France": "法国境内带家具的旅游出租房",
  "Votre résidence principale ?": "这是您的主要住所吗？",
  "Oui": "是",
  "Non": "否",
  "Numéro de déclaration public, obligatoire pour les meublés en France": "公开登记号，法国境内带家具的出租房必填",
  "Je déclare sur l’honneur avoir effectué les déclarations et obtenu les autorisations préalables requises, notamment pour le changement d’usage. Je confirme l’exactitude des informations fournies et accepte les": "本人郑重声明已完成必要申报并取得事先许可，包括用途变更许可。本人确认所填信息准确，并接受",
  "Données publiques et privées": "公开和非公开数据",
  "Bord de mer · Îles · Campagne · Montagne": "海滨 · 海岛 · 乡村 · 山区",
  "Locations de": "度假",
  "vacances": "房源",
  "Les logements proposés": "可选房源",
  "Comparer le coût de deux locations": "比较两处房源的费用",
  "Comprendre le classement": "了解排序规则",
  "Appel aux premiers propriétaires": "招募首批房东",
  "Proposez votre": "发布您的",
  "logement": "房源",
  "Faites découvrir votre petit coin de paradis à des voyageurs qui en prendront soin. Vous gardez la main sur votre calendrier et vos tarifs.": "将您的度假小屋分享给爱护它的房客。您可以自主设置可订日期和价格。",
  "Le voyageur peut vous payer sur place à son arrivée ou par carte bancaire si vous activez Stripe Connect. Votre abonnement de publication est réglé séparément via Stripe.": "房客可在抵达时直接向您付款。如果您启用了 Stripe Connect，也可使用银行卡收款。房源发布订阅费通过 Stripe 单独支付。",
  "Préparer gratuitement le texte de mon annonce": "免费撰写房源介绍",
  "Avis des voyageurs": "房客评价",
  "Après votre séjour": "退房后",
  "Une fois le séjour terminé, ouvrez vos réservations pour noter votre logement. Chaque réservation confirmée donne droit à un avis. La note moyenne apparaît sur l’annonce.": "行程结束后，打开预订记录即可为住宿评分。每笔已确认的预订可评价一次。平均评分将显示在房源页面上。",
  "Classement": "排序规则",
  "Mentions légales": "法律声明",
  "Se rétracter du contrat": "撤回合同",
  "Soumettre mon annonce": "提交房源",
  "Choisir la langue": "选择语言",
  "Rechercher": "搜索",
  "Rechercher un séjour": "搜索住宿",
  "Votre mot de passe": "您的密码",
  "Mot de passe": "密码",
  "Se connecter": "登录",
  "S’inscrire": "注册",
  "Paiement sur place": "现场付款",
  "Payer sur place": "现场付款",
  "Aucun avis": "暂无评价",
  "Publier un logement": "发布房源",
  "En attente": "待处理",
  "Confirmée": "已确认",
  "Annulée": "已取消"
};
const languageMenu=document.getElementById('langChoice');
languageMenu.add(new Option('中文（简体）','zh-Hans'));
function setLocale(locale){
 if(!['fr','en','es','it','ru','ar','de','pt','zh-Hans'].includes(locale))return;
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
const zhAttributes = new Map([
 ['Hôtel tropical avec piscine au bord de la mer','海滨热带酒店和泳池'],
 ['Plage paradisiaque bordée de palmiers','棕榈树环绕的沙滩'],
 ['Rechercher','搜索']
]);
const originalLabels=new WeakMap();
function applyLocale(){
 const locale=localStorage.getItem('echappeebelle_locale')||'fr';
 document.documentElement.lang=locale;
 document.documentElement.dir=locale==='ar'?'rtl':'ltr';
 const [table,col]=['pt','de'].includes(locale)?[added,locale==='pt'?1:2]:['ru','ar'].includes(locale)?[extraRows,locale==='ru'?1:2]:[localeRows,['fr','en','es','it'].indexOf(locale)];
 const map=new Map(table.map(r=>[r[0],r[col]]));
 const index=['fr','en','es','it','pt','de','ru','ar'].indexOf(locale);
 for(const row of destinations)map.set(row[0],row[index]);
 if(locale==='zh-Hans'){
   map.clear();
   for(const [key,value] of Object.entries(mandarin))map.set(key,value);
 }
 for(const el of document.querySelectorAll('img[alt],button[aria-label]')){
   const attr=el.tagName==='IMG'?'alt':'aria-label';
   const source=originalLabels.get(el)||el.getAttribute(attr);
   if(!zhAttributes.has(source))continue;
   originalLabels.set(el,source);
   el.setAttribute(attr,locale==='zh-Hans'?zhAttributes.get(source):source);
 }
 languageMenu.setAttribute('aria-label',locale==='zh-Hans'?'选择语言':'Choisir la langue');
 function change(n,key){
   const old=originals.get(n);
   const src=old && old.last===n[key]?old.src:n[key];
   const clean=src.replaceAll(' ',' ').trim().replace(/^[⌁☼❋⌂] /,'').replace(/ +[↗→]$/,'');
   const dest=map.get(clean) || (locale==='zh-Hans' && /^Payer [0-9.,]+ € par carte$/.test(clean)
     ? '使用银行卡支付 '+clean.slice(6,-10) : null);
   const last=dest?src.replaceAll(' ',' ').replace(clean,dest):src;
   originals.set(n,{src,last});
   if(n[key]!==last)n[key]=last;
 }
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){
  const n=walker.currentNode;
  if(!n.parentElement.closest('script,style,#langChoice,.bubble,[data-local-translation],.stay-title strong,#modal > img + .eyebrow + h2,#modal > img + .eyebrow + h2 + p + p + p')){
   if(n.parentElement.tagName==='OPTION'&&!n.parentElement.hasAttribute('value'))n.parentElement.value=n.parentElement.textContent;
   change(n,'nodeValue');
  }
 }
 document.querySelectorAll('input[placeholder],textarea[placeholder]').forEach(n=>change(n,'placeholder'));
 document.getElementById('langChoice').value=locale;
}
new MutationObserver(applyLocale).observe(document.body,{childList:true,subtree:true});
applyLocale();

// Private translations stay in this document and its local WASM worker.
(()=>{
const languages=['fr','en','es','it','pt','de','ru','ar','zh-Hans'];
const labels=['Français','English','Español','Italiano','Português','Deutsch','Русский','العربية','简体中文'];
const captions=[
 'Traduire|Langue du texte|Traduction automatique sur cet appareil|Charger les modèles sur cet appareil (environ 40 à 90 Mo). Aucun texte envoyé au traducteur externe.|Afficher uniquement l’original|Traduction indisponible. Réessayer|Télécharger et traduire',
 'Translate|Source language|Automatic translation on this device|Load local models (≈ 40–90 MB). No text is sent.|Show original only|Translation unavailable. Retry|Download and translate',
 'Traducir|Idioma original|Traducción automática en este dispositivo|Cargar modelos locales (≈ 40–90 MB). No se envía texto.|Mostrar solo el original|Traducción no disponible. Reintentar|Descargar y traducir',
 'Traduci|Lingua originale|Traduzione automatica su questo dispositivo|Scarica i modelli locali (≈ 40–90 MB). Nessun testo inviato.|Mostra solo originale|Traduzione non disponibile. Riprova|Scarica e traduci',
 'Traduzir|Idioma original|Tradução automática neste dispositivo|Carregar modelos locais (≈ 40–90 MB). Nenhum texto enviado.|Mostrar só o original|Tradução indisponível. Tente novamente|Transferir e traduzir',
 'Übersetzen|Ausgangssprache|Automatische Übersetzung auf diesem Gerät|Lokale Modelle laden (≈ 40–90 MB). Kein Text wird gesendet.|Nur Original anzeigen|Übersetzung nicht verfügbar. Erneut versuchen|Herunterladen und übersetzen',
 'Перевести|Язык оригинала|Машинный перевод на этом устройстве|Загрузить локальные модели (≈ 40–90 МБ). Текст не отправляется.|Только оригинал|Перевод недоступен. Повторить|Скачать и перевести',
 'ترجمة|اللغة الأصلية|ترجمة آلية على هذا الجهاز|تنزيل النماذج المحلية (حوالي ٤٠–٩٠ ميغابايت). لن يُرسل النص.|عرض الأصل فقط|الترجمة غير متاحة. إعادة المحاولة|تنزيل وترجمة',
 '翻译|原文语言|本机自动翻译|下载本地模型（约 40–90 MB）。不会发送原文。|仅显示原文|无法翻译，请重试|下载并翻译'
].map(x=>x.split('|'));
const code=l=>l==='zh-Hans'?'zh':l;
const installed=new WeakMap();
let current, busy=false;
async function local(from,to,strings){
 const key=from+'-'+to;
 if(current?.key!==key){
  current?.dispose();current=null;
  const {BatchTranslator,TranslatorBacking}=await import('/local-mt/translator.js');
  const loader=new Worker('/local-mt/pack.js');
  const pending=new Map();
  const catalog=new Promise((resolve,reject)=>{
    loader.onerror=reject;
    loader.onmessage=({data})=>{
      if(Array.isArray(data))return resolve(data);
      const task=pending.get(data.id);
      if(task){pending.delete(data.id);data.bytes?task.resolve(data.bytes):task.reject(Error())}
    };
  });
  class LocalModels extends TranslatorBacking{
   loadModelRegistery(){return catalog}
   fetch(url,id){return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});loader.postMessage(id)})}
  }
  const engine=new BatchTranslator({workers:1},new LocalModels({pivotLanguage:'en'}));
  current={key,engine,dispose(){loader.terminate();engine.delete()}};
 }
 const results=[];
 for(const text of strings){
  const parts=text.match(/[^.!?。！？\n]{1,420}[.!?。！？]*|[.!?。！？]+|\n+/gu)||[text];
  const out=[];
  for(const part of parts){
   if(!part.trim()||!/[\p{L}]/u.test(part)){out.push(part);continue}
   const r=await current.engine.translate({from,to,text:part.trim()});
   if(!r.target.text.trim())throw Error();
   out.push(r.target.text.trim());
  }
  results.push(out.join(' '));
 }
 return results;
}
function make(tag,text){
 const el=document.createElement(tag);if(text)el.textContent=text;return el;
}
function guess(text,target){
 if(/\p{Script=Han}/u.test(text))return 'zh-Hans';
 if(/\p{Script=Arabic}/u.test(text))return 'ar';
 if(/\p{Script=Cyrillic}/u.test(text))return 'ru';
 const words=text.toLowerCase().split(/[^\p{L}]+/u);
 const cues={fr:'bonjour merci pour une avec vous maison arrivée est les dans plage près de votre disponible',en:'hello thanks thank the house for is you and near with beach available',es:'hola gracias una casa con los las para playa cerca está llegada',it:'ciao grazie una casa con per gli spiaggia vicino della alla',pt:'olá obrigado obrigada uma casa com para praia perto chegada',de:'hallo danke das die der haus für am mit und ist strand'};
 let best=0,result=target==='fr'?'en':'fr';
 for(const [lang,terms] of Object.entries(cues)){
  const score=words.filter(w=>w&&terms.split(' ').includes(w)).length;
  if(score>best){best=score;result=lang}
 }
 return result;
}
function attach(node,nodes,locale){
 if(!node||!nodes.length)return;
 const prev=installed.get(node);
 if(prev?.locale===locale&&prev.box.isConnected)return;
 prev?.box.remove();
 const strings=nodes.map(n=>n.textContent);
 const i=languages.indexOf(locale),c=captions[i];
 const box=make('div'),action=make('button',c[0]),panel=make('div'),source=make('select'),run=make('button',c[0]),status=make('div'),output=make('div');
 box.dataset.localTranslation='';box.style.cssText='font:13px/1.5 system-ui;margin:6px 0;overflow-wrap:anywhere;white-space:normal';
 for(const b of [action,run]){
   b.type='button';b.style.cssText='font:inherit;text-decoration:underline;background:none;border:0;padding:4px 0;color:inherit;cursor:pointer';
 }
 source.setAttribute('aria-label',c[1]);source.style.cssText='max-width:100%;font:inherit;padding:5px;color:#163c46;background:white;border-radius:6px';
 languages.forEach((v,j)=>source.add(new Option(labels[j],v)));
 source.value=guess(strings.join(' '),locale);
 panel.hidden=true;panel.style.cssText='padding:10px;border-radius:10px;background:#eff7f3;color:#123e40;text-align:start';
 status.setAttribute('role','status');output.dir=locale==='ar'?'rtl':'ltr';output.lang=locale;output.style.whiteSpace='pre-wrap';
 const label=make('label',c[1]+' ');label.append(source);
 panel.append(label,make('span',' → '+labels[i]),make('br'),run,status,output);
 box.append(action,panel);node.after(box);installed.set(node,{box,locale});
 let consent=false;
 function reset(){consent=false;status.textContent='';output.textContent='';run.textContent=c[0];run.disabled=false}
 source.onchange=reset;
 action.onclick=()=>{panel.hidden=!panel.hidden;action.textContent=panel.hidden?c[0]:c[4];if(panel.hidden)reset();else if(source.value!==locale)run.click()};
 run.onclick=async()=>{
  if(busy){status.textContent=c[5];return}
  const from=code(source.value),to=code(locale);
  if(from===to){status.textContent=labels[i]+' = '+labels[i];output.textContent=strings.join('\n');return}
  busy=true;run.disabled=source.disabled=true;status.textContent='…';output.textContent='';
  try{
   let result;
   if(!consent&&globalThis.Translator){
    try{
     const pair={sourceLanguage:from,targetLanguage:to};
     if(await Translator.availability(pair)==='available'){
      const model=await Translator.create(pair);
      try{result=[];for(const s of strings)result.push(await model.translate(s))}
      finally{model.destroy()}
     }
    }catch{result=null}
   }
   if(!result){
    if(!consent&&current?.key!==from+'-'+to){
     status.textContent=c[3];run.textContent=c[6];consent=true;return;
    }
    let timer;
    try{result=await Promise.race([local(from,to,strings),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error()),210000)})])}
    finally{clearTimeout(timer)}
   }
   status.textContent=c[2];output.textContent=result.join('\n\n');run.textContent=c[0];
  }catch{current?.dispose();current=null;status.textContent=c[5];run.textContent=c[0]}
  finally{run.disabled=source.disabled=busy=false}
 };
}
function sync(){
 const locale=document.documentElement.lang;
 if(!languages.includes(locale))return;
 for(const a of document.querySelectorAll('a[href]')){
   const p=a.pathname;
   if(a.origin===location.origin&&/^\/(mentions-legales|cgu|confidentialite|retractation|fonctionnement|contact)$/.test(p)&&a.search!=='?lang='+locale)a.setAttribute('href',p+'?lang='+locale+a.hash);
 }
 for(const title of document.querySelectorAll('.stay-title strong'))attach(title.parentElement,[title],locale);
 const description=document.querySelector('#modal > img + .eyebrow + h2 + p + p + p');
 if(description)attach(description,[document.querySelector('#modal > img + .eyebrow + h2'),description],locale);
 for(const bubble of document.querySelectorAll('#msgThread > .bubble'))attach(bubble,[bubble],locale);
}
new MutationObserver(sync).observe(document.body,{childList:true,subtree:true});
new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
sync();
})();
