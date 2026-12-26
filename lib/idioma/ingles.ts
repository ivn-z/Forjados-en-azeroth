/* Forjados en Azeroth en inglés: qué dice cada texto de la app. Los ítems se traducen aparte, con los nombres del juego. */
type Regla = [RegExp, string | ((todo: string, ...partes: string[]) => string)];

const dias: Record<string, string> = { lunes: "Monday", martes: "Tuesday", miércoles: "Wednesday", jueves: "Thursday", viernes: "Friday", sábado: "Saturday", domingo: "Sunday" };
const clases: Record<string, string> = { Guerrero: "Warrior", Paladín: "Paladin", Cazador: "Hunter", Pícaro: "Rogue", Sacerdote: "Priest", Chamán: "Shaman", Mago: "Mage", Brujo: "Warlock", Druida: "Druid" };
const cDia = "(lunes|martes|miércoles|jueves|viernes|sábado|domingo)";
const cClase = `(${Object.keys(clases).join("|")})`;
const cHora = "(?:(?: a las |, )(\\d+:\\d+)( hora del servidor)?)?";

const traducirDia = (texto: string) => dias[texto.toLowerCase()];
const traducirHora = (hora?: string, servidor?: string) => (hora ? ` at ${hora}${servidor ? " server time" : ""}` : "");
const traducirClases = (texto: string) => texto.replace(new RegExp(cClase, "g"), (clase) => clases[clase]);
const traducirLugar = (texto: string) => texto.replace(/\bgrupo\b/g, "group");

/** El texto en inglés. Lo que no está en la lista queda como vino: son nombres o lo que escribió la gente. */
export function decir(texto: string): string {
  const limpio = texto.trim();
  if (!limpio) {
    return texto;
  }
  const igual = frases[limpio];
  if (igual) {
    return texto.replace(limpio, () => igual);
  }
  const regla = reglas.find(([forma]) => forma.test(limpio));
  return regla ? texto.replace(limpio, () => limpio.replace(regla[0], regla[1] as string)) : texto;
}

export const frases: Record<string, string> = {
  /* Menús */
  "ES": "EN", "Raid": "Raid", "Banco": "Bank", "Miembros": "Members", "Historial": "History", "Guías": "Guides", "Mi cuenta": "My account", "Salir": "Sign out", "Cerrar": "Close", "Idioma": "Language",
  "Qué hay": "In stock", "pedí lo que necesites": "request what you need", "Mis pedidos": "My requests", "en qué quedaron": "where they stand", "Movimientos": "Log", "quién dejó y quién sacó": "who gave, who took",
  "Por resolver": "To resolve", "pedidos de la guild": "guild requests", "Actualizar": "Update", "contar lo que hay": "count what's there", "La guild": "The guild", "quién es quién": "who's who",
  "Altas y bajas": "Joining and leaving", "quién entra y quién sale": "who's in, who's out", "Cuentas y permisos": "Accounts and permissions", "quién puede qué": "who can do what",
  "Sin permiso": "No access",
  "Página en español": "Page in Spanish", "Página en inglés": "Page in English", "Ítems en español": "Items in Spanish", "Ítems en inglés": "Items in English",
  /* Inicio */
  "Inicio": "Home", "Tablón de Novedades": "News Board", "No te queda nada pendiente.": "You're all caught up.", "Te queda 1 cosa pendiente.": "You have 1 thing left to do.",
  "No hay raids abiertas": "There are no open raids", "Cuando un officer abra una, la vas a ver acá.": "When an officer opens one, you'll see it here.", "Todavía no se anotó nadie.": "No one has signed up yet.",
  "Es el segundo nombre de tu personaje en el juego. Ahora es obligatorio.": "It's your character's second name in the game. It's now required.", "Es el segundo nombre de tu personaje en el juego. Hasta que lo pongas, queda Forever.": "It's your character's second name in the game. Until you enter it, it stays as Forever.", "Completar": "Fill in", "Apellido guardado.": "Last name saved.", "Apellidos guardados.": "Last names saved.",
  "Nombre del personaje": "Character's first name", "Apellido del personaje": "Character's last name", "Falta el apellido del personaje.": "The character's last name is missing.", "Falta el apellido": "Last name missing", "Si lo dejás vacío, queda Forever.": "If you leave it empty, it will be Forever.",
  "Tus SR de": "Your SRs for", "Ya los hice": "Already done", "Primero anotate a esa raid.": "Sign up for that raid first.", "Listo, tus SR quedan como hechos.": "Done, your SRs are marked as made.",
  "1 pedido por resolver": "1 request to resolve", "Resolver": "Resolve", "Grupos de": "Groups for", "Está todo publicado y falta enviarlo.": "Everything is published but not sent yet.", "Queda 1 persona sin ubicar.": "1 person still has no group.",
  "Asistencia de": "Attendance for", "Tomar asistencia": "Take attendance", "Cargá quiénes fueron y qué ganaron, y cerrá la raid.": "Record who went and what they won, then close the raid.", "1 persona quiere entrar": "1 person wants to join", "Ver los pedidos": "See the requests",
  "Solicitudes al Banco": "Bank Requests", "No tenés nada esperando.": "You have nothing waiting.", "Pedir algo al banco": "Request something from the bank", "Ver todos mis pedidos": "See all my requests", "Entregado": "Delivered", "Volver al inicio": "Back to home",
  /* Botones comunes */
  "Volver": "Go back", "Cancelar": "Cancel", "Aceptar": "Accept", "Guardar": "Save", "Confirmar": "Confirm", "Listo": "Done", "Descartar": "Discard", "Volver al ingreso": "Back to sign in", "Editar": "Edit", "Quitar": "Remove", "Abrir": "Open", "Opcional": "Optional", "Todos": "All", "Buscar": "Search",
  /* Raid */
  "Raids abiertas": "Open raids", "No hay raids abiertas. Cuando un officer abra una, la vas a ver acá.": "There are no open raids. When an officer opens one, you'll see it here.", "No hay raids abiertas.": "There are no open raids.",
  "Armar grupos": "Build groups", "Asistencia y loot": "Attendance and loot", "Nueva raid": "New raid", "Avisos": "Notices", "Entendido": "Got it", "Tu lugar": "Your spot", "Responder": "Answer", "Cambiar mi respuesta": "Change my answer",
  "Los grupos": "The groups", "Quiénes van": "Who's going", "vas": "you're going", "llegás tarde": "you'll be late", "no sabés": "you're not sure", "no vas": "you're not going", "sin responder": "no answer yet",
  "No sabés si vas": "You're not sure yet", "Esta vez no vas": "You're sitting this one out", "Todavía no respondiste": "You haven't answered yet", "Los officers arman los grupos con quienes se anotan.": "Officers build the groups from whoever signs up.",
  "Si cambian tus planes, avisá desde acá.": "If your plans change, let us know here.", "Los grupos todavía no se publicaron.": "The groups aren't published yet.", "No tenés lugar en los grupos publicados.": "You don't have a spot in the published groups.",
  "Los grupos ya se enviaron": "The groups have been sent", "Publicaste cambios y falta enviarlos": "You published changes that haven't been sent", "Los grupos están publicados, falta enviarlos": "The groups are published but not sent yet", "Los grupos todavía no se publicaron": "The groups aren't published yet",
  "Tanques": "Tanks", "Healers": "Healers", "Tanque": "Tank", "Healer": "Healer", "tanque": "tank", "healer": "healer", "Llega tarde": "Running late", "es hoy": "it's today", "es mañana": "it's tomorrow",
  "Se canceló la raid.": "The raid was cancelled.", "Por ahora quedaste en banca.": "You're on the bench for now.",
  "Tu respuesta": "Your answer", "¿Vas a": "Are you going to", ". Se guarda recién cuando confirmás.": ". Nothing is saved until you confirm.", "Voy": "I'm going", "Llego tarde": "I'll be late", "No sé todavía": "Not sure yet", "No voy": "I'm not going",
  "¿Con qué personaje?": "Which character?", "Comentario para los officers": "Note for the officers", "Listo, tu respuesta quedó guardada.": "Done, your answer is saved.",
  /* Grupos */
  "Ver la raid": "See the raid", "Enviar": "Send", "Publicar": "Publish", "Sumar a alguien de afuera": "Add someone from outside", "Deshacer el vaciado": "Undo clearing", "Vaciar": "Clear", "¿Sacar a todos de los grupos? Se puede deshacer.": "Remove everyone from the groups? You can undo it.",
  "Cambios sin publicar": "Unpublished changes", "Lo que ves arriba es lo mismo que ve la guild.": "What you see above is what the guild sees.", "Volver a lo publicado": "Back to the published version", "¿Volver a los grupos publicados? Se pierden los cambios que hiciste después.": "Go back to the published groups? You'll lose the changes you made since.",
  "No confirmaron": "Not confirmed", "Respondieron todos.": "Everyone answered.", "No sabe": "Not sure", "No viene": "Not coming", "No respondió": "No answer", "Anotar": "Sign up", "Cancelar esta raid": "Cancel this raid",
  "¿Cancelar esta raid? Les llega un aviso a todos los anotados y no se puede deshacer.": "Cancel this raid? Everyone who signed up gets a notice, and it can't be undone.",
  "Publicado: la guild ya ve estos grupos. Falta enviarlos para que les llegue el aviso.": "Published: the guild can see these groups. Send them so everyone gets the notice.", "Los grupos volvieron a como los ve la guild.": "The groups are back to what the guild sees.", "Grupos vacíos.": "Groups cleared.",
  "Los grupos volvieron a como estaban.": "The groups are back to how they were.", "Raid cancelada.": "Raid cancelled.", "Abrir la anotación": "Open sign-ups", "Raid abierta: la guild ya se puede anotar.": "Raid open: the guild can sign up now.", "Elegí una": "Pick one", "Día y hora": "Day and time",
  "Cuántos cores salen": "How many cores", "Si la guild va en más de un core a la vez, cada uno tiene sus grupos.": "If the guild runs more than one core at once, each has its own groups.",
  "Sumar": "Add", "Sumado: ya está para ubicar en un grupo.": "Added: ready to place in a group.", "Personaje": "Character", "Clase": "Class", "Rol": "Role", "Enviar los grupos": "Send the groups",
  "A cada uno le llega un aviso en la app con su grupo. Este mensaje es para que lo pegues en el canal, o para mandarlo solo si Discord está conectado.": "Everyone gets a notice in the app with their group. This message is for you to paste in the channel, or to send automatically if Discord is connected.",
  "Mensaje para el canal": "Message for the channel", "Mandarlo también a Discord": "Send it to Discord too", "Sin grupo": "No group", "Ya están todos ubicados.": "Everyone is placed.", "Libre": "Free", "Tarde": "Late", "Cambió de personaje": "Switched character", "Anotado. Ya está en la lista para ubicar.": "Signed up. Ready to place in a group.",
  /* SoftReserve */
  "Te faltan tus SR": "You haven't made your SRs", "Ya hiciste tus SR": "You've made your SRs", "La lista está abierta": "The list is open", "Todavía no hay lista": "No list yet", "Todavía no hay lista.": "No list yet.",
  "Reservá los ítems que querés: si caen, los tiran solo quienes los reservaron.": "Reserve the items you want: if they drop, only whoever reserved them rolls.", "Para verlos o cambiarlos, abrí la lista.": "Open the list to see or change them.", "Abrir la lista": "Open the list",
  "Cuando un officer ponga el link, la vas a ver acá.": "When an officer adds the link, you'll see it here.", "Poné el link y la guild reserva desde acá.": "Add the link and the guild can reserve from here.",
  "Elegí los ítems que querés y poné el nombre y apellido de tu personaje: al volver se marca solo.": "Pick the items you want and enter your character's first and last name: it's marked automatically when you come back.",
  "Estás en la lista. Para ver o cambiar tus ítems, abrila.": "You're on the list. Open it to see or change your items.", "Vimos tus SR en la lista.": "We found your SRs on the list.",
  "Avisaste que ya los hiciste": "You said you've made them", "Esa lista no existe": "That list doesn't exist", "softres.it no la encuentra. Revisá el link.": "softres.it can't find it. Check the link.",
  "softres.it no la encuentra. Avisale a un officer.": "softres.it can't find it. Let an officer know.", "softres.it no encuentra esta lista.": "softres.it can't find this list.",
  "Están en la lista sin anotarse a la raid:": "On the list without signing up for the raid:", "Ya reservó": "Reserved", "Sin SR": "No SR",
  "Hacer mis SR": "Make my SRs", "Copiar link": "Copy link", "Cambiar el link": "Change the link", "Poner el link": "Add the link", "Link copiado.": "Link copied.",
  "Link de SoftReserve": "SoftReserve link", "Link de la raid en softres.it": "Raid link on softres.it", "Creá la lista en": "Create the list on", ", con la edición Forever, y pegá acá su link. Si lo dejás vacío, se quita.": ", with the Forever edition, and paste its link here. Leave it empty to remove it.",
  "Link guardado: la guild ya puede reservar.": "Link saved: the guild can reserve now.", "Link quitado.": "Link removed.", "El navegador no dejó copiar el link. Abrí la lista y copialo de ahí.": "The browser didn't allow copying the link. Open the list and copy it from there.",
  "Tiene que ser el link de una raid de softres.it, como https://softres.it/raid/Pe9rJE4a.": "It has to be the link of a softres.it raid, like https://softres.it/raid/Pe9rJE4a.",
  /* Asistencia */
  "Cerrar la raid": "Close the raid", "¿Cerrar la raid? Pasa al historial de todos y ya no se pueden cambiar los grupos. La asistencia y el loot los podés corregir después.": "Close the raid? It goes to everyone's history and the groups can't be changed anymore. You can still fix attendance and loot later.",
  "Todavía no hay raids.": "There are no raids yet.", "cerrada": "closed", "abierta": "open", "Asistencia": "Attendance", "Se anotó, sin grupo": "Signed up, no group", "No se anotó": "Didn't sign up", "Vino": "Came", "Banca": "Bench", "Faltó": "Missed", "Pegar los nombres": "Paste the names", "Completar los que faltan": "Fill in the rest",
  "Todavía no cargaste loot de esta raid.": "No loot recorded for this raid yet.", "Cargar loot": "Record loot", "Jefes y log": "Bosses and log", "Sin cargar": "Not recorded", "Ver el log": "See the log", "Cargar": "Record", "Resultado": "Result",
  "Raid cerrada. Ya está en el historial de cada uno.": "Raid closed. It's in everyone's history now.", "Listo: los que faltaban quedaron ausentes o en banca.": "Done: the rest were marked absent or benched.", "Quiénes estuvieron": "Who was there",
  "Uno por renglón o separados por comas, como los copia un addon. Los demás quedan ausentes o en banca.": "One per line or separated by commas, the way an addon copies them. The rest are marked absent or benched.", "Loot cargado.": "Loot recorded.", "Loot quitado.": "Loot removed.", "Ítem": "Item", "Nombre, número o link de Wowhead": "Name, number or Wowhead link",
  "Quién lo ganó": "Who won it", "Elegí a alguien": "Pick someone", "Jefe": "Boss", "Resultado guardado.": "Result saved.", "Jefes muertos": "Bosses killed", "Link del log": "Log link", "De warcraftlogs.com. Lo ven todos los que fueron.": "From warcraftlogs.com. Everyone who went can see it.",
  /* Banco */
  "Lo que guarda la guild. Si necesitás algo, pedilo.": "What the guild keeps. If you need something, request it.", "Nombre del ítem": "Item name", "Nombres de los ítems": "Item names", "En español": "In Spanish", "En inglés": "In English", "Cancelar el pedido": "Cancel the request", "Tipo": "Type", "Consumibles": "Consumables", "Materiales": "Materials", "Equipo": "Gear", "Otros": "Other", "No hay nada de ese tipo en el banco.": "There's nothing of that type in the bank.", "Pedir": "Request",
  "Pedir al banco": "Request from the bank", "Cuántos necesitás": "How many do you need", "Pedido hecho. Un officer del banco lo va a ver.": "Request sent. A bank officer will see it.", "Todavía no pediste nada. En «Qué hay» elegí un ítem y tocá «Pedir».": "You haven't requested anything yet. Pick an item under “In stock” and press “Request”.",
  "Esperando respuesta": "Waiting for an answer", "Rechazado": "Declined", "Cancelado": "Cancelled", "Pedido cancelado.": "Request cancelled.", "Una persona o un ítem": "A person or an item", "No hay movimientos con eso.": "Nothing in the log matches.", "Pedidos por resolver": "Requests to resolve", "No hay pedidos esperando.": "No requests waiting.",
  "Otra opción": "Other options", "Entregar": "Hand over", "Rechazar": "Decline", "Entregado. Quedó en el registro del banco.": "Handed over. It's in the bank log.", "Resolver el pedido": "Resolve the request", "Qué hacés": "What do you do", "Cuántos entregás": "How many do you hand over", "Motivo": "Reason", "Lo ve quien hizo el pedido.": "Whoever made the request sees it.", "Pedido resuelto.": "Request resolved.",
  "Actualizar el banco": "Update the bank", "Pegar una lista": "Paste a list", "Buscar un ítem": "Find an item", "Quién lo dejó o lo sacó": "Who gave or took it", "Nadie, es un recuento": "No one, it's a recount", "Lista": "List",
  "Un ítem por renglón, con su nombre o su número y la cantidad. Sirve lo que copian los addons de banco.": "One item per line, with its name or number and the amount. What bank addons copy works too.", "La lista tiene todo lo que hay": "The list has everything in the bank", "Si está prendido, lo que no figure en la lista queda en cero.": "If this is on, anything missing from the list goes to zero.",
  "Pasar a la planilla": "Put it in the sheet", "Banco actualizado.": "Bank updated.", "El banco está vacío. Buscá un ítem arriba para sumarlo.": "The bank is empty. Find an item above to add it.", "1 cambio sin guardar": "1 unsaved change", "Uno menos": "One less", "Uno más": "One more", "Cantidad": "Amount",
  "No encontré ningún ítem. Probá con otra palabra o pegá su link de Wowhead.": "No items found. Try another word or paste its Wowhead link.", "No reconocí ningún ítem. Va uno por renglón, con el nombre o el número y la cantidad.": "I didn't recognize any items. Use one per line, with the name or number and the amount.",
  /* Miembros */
  "Nombre, clase o alt": "Name, class or alt", "No hay nadie con ese rol.": "There's no one with that role.", "A prueba": "Trial", "Social": "Social", "asistencia": "attendance", "Notas": "Notes", "Notas de officers": "Officer notes", "Nota nueva": "New note", "La ven solo los officers con permiso para notas.": "Only officers with the notes permission see it.", "Guardar la nota": "Save the note", "Nota guardada.": "Note saved.", "Todavía no hay notas.": "No notes yet.",
  "Quién entra a la guild y quién se va.": "Who joins the guild and who leaves.", "Pedidos de ingreso": "Requests to join", "Nadie está esperando respuesta.": "No one is waiting for an answer.", "Pedido rechazado.": "Request declined.", "Activos": "Active", "Dar de baja": "Remove from the guild", "Bajas": "Left", "No hay bajas.": "No one has left.", "Reincorporar": "Bring back", "De vuelta en la guild.": "Back in the guild.", "Apellido": "Last name", "Con qué rango entra": "Starting rank", "Quién": "Who", "Lo ven solo los officers con permiso de altas y bajas.": "Only officers who handle joining and leaving see it.",
  "Baja registrada. Su historial queda guardado y ya no puede entrar a la app.": "Done. Their history is kept and they can't sign in anymore.", "Aceptar el ingreso": "Accept the request", "Ya es parte de la guild y puede entrar con su usuario.": "They're in the guild now and can sign in with their username.",
  /* Historial */
  "Raids, logs y loot de cada uno.": "Everyone's raids, logs and loot.", "De quién": "Whose", "Loot ganado": "Loot won", "Todavía no ganó loot.": "No loot won yet.", "Todavía no hay raids cerradas.": "No closed raids yet.", "Fue con": "Went as", "Llegó tarde con": "Late as", "Quedó en banca con": "Benched as",
  /* Guías */
  "Cómo es cada jefe, en video y con el mapa de la raid. Son de wowfguides.com.": "How each boss works, on video and with the raid map. From wowfguides.com.", "Todavía no hay guías.": "No guides yet.", "dónde está cada jefe": "where each boss is", "Mapa de la raid": "Raid map", "Misiones": "Quests", "Anterior": "Previous", "Siguiente": "Next", "Todas las guías": "All guides", "Guía": "Guide",
  "Esta guía es de": "This guide is from", "y se ve desde su sitio. Si no carga, abrila desde ese link.": "and plays from their site. If it doesn't load, open it from that link.",
  /* Invitaciones */
  "Invitar": "Invite", "Invitar a alguien": "Invite someone", "Todavía no entró a la app.": "Hasn't signed in yet.", "Cargá todos sus personajes. Al entrar con el código, elige cuál es su main.": "Add all their characters. When they sign in with the code, they choose their main.",
  "Si juega con alguno más, agregalo acá. Al entrar con el código, elige cuál es su main.": "If they play any others, add them here. When they sign in with the code, they choose their main.", "Agregar otro personaje": "Add another character", "Crear la invitación": "Create the invite", "La invitación está lista": "The invite is ready",
  "Mandalo solo a esa persona: quien tenga el link entra con su cuenta.": "Send it only to them: whoever has the link gets into their account.", "Compartir": "Share", "Copiar el mensaje": "Copy the message", "Mensaje copiado.": "Message copied.", "El navegador no dejó copiar. Seleccioná el mensaje y copialo a mano.": "The browser wouldn't copy it. Select the message and copy it by hand.",
  "Si el link no le abre, toca «Tengo un código» en la pantalla de ingreso y escribe solo esto:": "If the link doesn't open, they press “I have a code” on the sign-in screen and type just this:",
  "Invitar gente, aceptar ingresos, dar de baja y ver los motivos": "Invite people, accept new members, remove members and see why", "Cargá al menos un personaje.": "Add at least one character.", "Otro officer la invitó recién. Actualizá la página.": "Another officer has just invited them. Reload the page.",
  "Esa persona ya entró a la app. Si olvidó la contraseña, generale un código desde Cuentas.": "They've already signed in. If they forgot the password, generate a code for them from Accounts.", "Su cuenta está bloqueada. Primero desbloqueala desde Cuentas.": "Their account is blocked. Unblock it from Accounts first.",
  "Escribí el código que te pasó un officer. No hace falta nada más.": "Type the code an officer gave you. That's all you need.", "Seguir": "Continue", "¿Cuál es tu main?": "Which one is your main?", "Va a ser tu personaje principal, el que ve la guild. Después lo podés cambiar en Mi cuenta.": "The guild will see you as this character. You can change it later in My account.",
  "Elegí tu main y tu contraseña, y ya estás adentro.": "Choose your main and your password, and you're in.", "Elegí tu contraseña y ya estás adentro.": "Choose your password and you're in.", "Tu usuario": "Your username", "Con este entrás las próximas veces. Si preferís otro, cambialo.": "You'll sign in with this one from now on. Change it if you prefer another.",
  "Elegí cuál es tu main.": "Choose which one is your main.", "Ese usuario ya es de otra persona. Probá con otro.": "That username is taken. Try another one.",
  /* Mi cuenta */
  "Entrás con el usuario": "You sign in as", "Mi historial": "My history", "Cambiar la contraseña": "Change password", "Mis personajes": "My characters", "Principal": "Main", "Alt": "Alt", "Sin raids todavía": "No raids yet", "Jugó 1 raid": "Played 1 raid", "Usar como principal": "Make it my main", "Agregar un personaje": "Add a character", "Listo: ahora es tu personaje principal.": "Done: it's your main now.", "Personaje quitado.": "Character removed.",
  "Contraseña actual": "Current password", "Contraseña nueva": "New password", "Diez caracteres o más.": "Ten characters or more.", "Repetila": "Repeat it", "Las dos contraseñas no son iguales.": "The two passwords don't match.", "Cambiar": "Change", "Contraseña cambiada.": "Password changed.", "Contraseña cambiada. En tus otros dispositivos hay que volver a entrar.": "Password changed. You'll have to sign in again on your other devices.", "Nombre": "Name", "Personaje guardado.": "Character saved.",
  /* Cuentas */
  "Quién entra y qué puede hacer.": "Who can sign in and what they can do.", "Cuenta bloqueada": "Account blocked", "Puede todo": "Can do everything", "Ver como": "View as", "Cuenta": "Account", "Todavía no tiene cuenta": "No account yet", "Usuario": "Username",
  "Código de acceso": "Access code", "Código": "Code",
  "Ingreso": "Sign in", "Si olvidó la contraseña, un código nuevo le deja elegir otra.": "If they forgot their password, a new code lets them choose another.", "Si perdió la invitación, un código nuevo reemplaza al anterior.": "If they lost the invite, a new code replaces the old one.", "No puede entrar hasta que la desbloquees.": "They can't sign in until you unblock it.", "Todavía no entró. Su invitación venció": "Hasn't signed in yet. The invite expired", "Generar un código": "Generate a code", "Bloquear la cuenta": "Block the account", "¿Bloquear esta cuenta? No va a poder entrar hasta que la desbloquees.": "Block this account? They won't be able to sign in until you unblock it.", "Desbloquear la cuenta": "Unblock the account", "Cuenta bloqueada.": "Account blocked.", "Cuenta desbloqueada.": "Account unblocked.",
  "Rango": "Rank", "Cambiar el rango": "Change the rank", "Rango cambiado.": "Rank changed.", "Qué puede hacer": "What they can do", "Raids y grupos": "Raids and groups", "Abrir la anotación, armar los grupos, publicarlos y enviarlos": "Open sign-ups, build the groups, publish and send them", "Cargar qué hay y resolver las solicitudes": "Update what's in stock and resolve requests",
  "Tomar asistencia, cargar loot y logs, y ver la asistencia de todos": "Take attendance, record loot and logs, and see everyone's attendance", "Notas privadas": "Private notes", "Leer y escribir notas sobre los miembros": "Read and write notes about members", "Cuentas": "Accounts", "Generar códigos de acceso y bloquear cuentas de raiders": "Generate access codes and block raider accounts",
  "Beta abierta": "Open beta", "Abrir la beta": "Open the beta", "Terminar la beta": "End the beta", "La beta está abierta.": "The beta is open.", "La beta terminó. Cada uno volvió al rango que tenía.": "The beta is over. Everyone is back to the rank they had.", "Officer por la beta": "Officer for the beta", "Puede todo mientras dure la beta": "Can do everything during the beta",
  "Quien se registra entra en el momento, como officer y con todos los permisos. Cuando la termines, cada uno vuelve al rango que tenía, los pedidos de ingreso esperan respuesta otra vez y el apellido es obligatorio.": "Whoever signs up gets in right away, as an officer with every permission. When you end it, everyone goes back to the rank they had, requests to join wait for an answer again, and the last name is required.",
  "¿Terminar la beta? Los que son officers por la beta vuelven al rango que tenían, y quien se registre va a esperar a que lo acepten.": "End the beta? Officers who got the rank from the beta go back to the one they had, and whoever signs up will wait to be accepted.",
  "¿Abrir la beta? Todos los que tienen cuenta pasan a ser officers, y quien se registre entra en el momento.": "Open the beta? Everyone with an account becomes an officer, and whoever signs up gets in right away.",
  "Falta indicar si la beta se abre o se termina.": "Say whether to open the beta or end it.",
  "Discord conectado.": "Discord connected.", "Estado": "Status", "Sin conectar": "Not connected", "URL del webhook": "Webhook URL", "Probar": "Test", "Mensaje enviado. Fijate en el canal.": "Message sent. Check the channel.",
  "En Discord: Editar canal, Integraciones, Webhooks, Nuevo webhook, Copiar URL. Con esa URL se puede escribir en el canal, así que no la compartas. Acá no se vuelve a mostrar.": "In Discord: Edit channel, Integrations, Webhooks, New webhook, Copy URL. Anyone with that URL can post in the channel, so don't share it. It won't be shown here again.",
  "Volver a mi vista": "Back to my view", ". No se puede modificar nada.": ". Nothing can be changed.",
  /* Ingreso */
  "Las raids, el banco y el loot de la guild.": "The guild's raids, bank and loot.", "Contraseña": "Password", "Recordarme en este dispositivo": "Remember me on this device", "Solo si es tuyo. Se borra al salir.": "Only if it's yours. Cleared when you sign out.", "Entrar": "Sign in", "Pedir ingreso a la guild": "Ask to join the guild", "Tengo un código": "I have a code", "Pedir ingreso": "Ask to join", "Un officer lo ve y te responde. Cuando te acepte, entrás con el usuario que elijas acá.": "An officer will answer. Once you're accepted, you sign in with the username you choose here.",
  "Usuario para entrar": "Username", "De 3 a 30 letras, números, puntos o guiones, sin espacios.": "3 to 30 letters, numbers, dots or dashes, no spaces.", "Tu usuario de Discord": "Your Discord username", "Al menos 10 caracteres. Se guarda cifrada: nadie la puede leer.": "At least 10 characters. It's stored encrypted: no one can read it.", "Mensaje para los officers": "Message for the officers", "Enviar el pedido": "Send the request",
  "Estamos en beta: entrás en el momento y como officer, para probar todo.": "We're in beta: you get in right away, as an officer, so you can try everything.", "Crear la cuenta y entrar": "Create the account and sign in", "Ya sos parte de la guild. Probá todo lo que quieras.": "You're part of the guild now. Try anything you like.", "Hoy ya se sumó demasiada gente. Probá mañana, o escribile a un officer por Discord.": "Too many people joined today. Try tomorrow, or message an officer on Discord.",
  "Pedido enviado. Cuando un officer te acepte, entrá con ese usuario y contraseña.": "Request sent. Once an officer accepts you, sign in with that username and password.",
  "Crear mi cuenta de GM": "Create my GM account", "Primer GM": "First GM", "Tu cuenta de GM": "Your GM account",
  "Se crea una sola vez. Desde ahí sumás officers y raiders.": "You create it once. From there you add officers and raiders.", "Crear mi cuenta": "Create my account",
  /* Preguntas y errores */
  "¿Rechazar este pedido de ingreso? La persona va a poder pedirlo de nuevo.": "Decline this request to join? They'll be able to ask again.", "¿Quitar este loot? Deja de aparecer en el historial.": "Remove this loot? It disappears from the history.", "¿Cancelar este pedido al banco?": "Cancel this bank request?", "¿Quitar este personaje de tu cuenta? Lo que ya jugó sigue en el historial.": "Remove this character from your account? What it played stays in the history.",
  "No se pudo completar. Revisá tu conexión y probá de nuevo.": "That didn't work. Check your connection and try again.", "No tenés permiso para ver esta página.": "You don't have permission to see this page.",
  "Tu sesión no está activa.": "Your session isn't active.", "No tenés permiso para hacer esto.": "You don't have permission to do this.", "Ese personaje ya está cargado.": "That character is already there.", "Tiene que quedar al menos un GM.": "There has to be at least one GM.", "Ese pedido ya se resolvió.": "That request was already resolved.", "Esa solicitud ya se resolvió.": "That request was already resolved.", "En el banco no hay esa cantidad.": "The bank doesn't have that many.",
  "Todavía no publicaste estos grupos.": "You haven't published these groups yet.", "Todavía no hay nadie en los grupos.": "There's no one in the groups yet.", "Tiene que ser un link de warcraftlogs.com.": "It has to be a warcraftlogs.com link.", "Sobre un officer o el GM decide solo el GM.": "Only the GM decides about officers or the GM.", "Primero se tiene que anotar.": "They have to sign up first.", "Primero publicá los grupos.": "Publish the groups first.", "Poné un día y una hora que no hayan pasado.": "Pick a day and time that haven't passed.",
  "No podés bloquear tu propia cuenta.": "You can't block your own account.", "No hay nada para deshacer.": "There's nothing to undo.", "Los rangos de officer y GM los da solo el GM.": "Only the GM gives the officer and GM ranks.", "Los permisos se dan solo a officers.": "Only officers get permissions.", "Los grupos ya están vacíos.": "The groups are already empty.", "Los cores van de 1 a 4.": "Cores go from 1 to 4.", "La nota está vacía.": "The note is empty.", "La guild ya tiene GM.": "The guild already has a GM.", "Las cuentas se crean y se cambian desde la app.": "Accounts are created and changed from the app.",
  "La vista previa es solo del GM, y para miembros activos con usuario.": "Only the GM can preview, and only active members with a username.", "La contraseña no puede incluir tu usuario.": "The password can't include your username.", "La contraseña actual no es correcta.": "The current password isn't right.", "Hay demasiados pedidos sin responder. Escribile a un officer por Discord.": "There are too many unanswered requests. Message an officer on Discord.", "Falta el nombre del ítem.": "The item name is missing.", "Falta el nombre del personaje.": "The character name is missing.",
  "Está anotado en una raid abierta. Respondé con otro personaje y después quitalo.": "It's signed up for an open raid. Answer with another character, then remove it.", "Esto lo puede hacer solo el GM.": "Only the GM can do this.", "Falta indicar la cuenta.": "The account is missing.", "Ese usuario o ese personaje ya está registrado.": "That username or character is already registered.", "Ese personaje ya es de alguien de la guild.": "That character already belongs to someone in the guild.",
  "Ese personaje no está en tu cuenta.": "That character isn't on your account.", "Ese permiso no existe.": "That permission doesn't exist.", "Ese lugar no existe en esta raid.": "That spot doesn't exist in this raid.", "Ese loot ya no está cargado.": "That loot is no longer recorded.", "Esa solicitud no es tuya o ya se resolvió.": "That request isn't yours or was already resolved.", "Esa raid ya no está abierta.": "That raid isn't open anymore.", "Esa raid ya empezó.": "That raid already started.", "Esa raid se canceló.": "That raid was cancelled.",
  "Esa raid no existe.": "That raid doesn't exist.", "Esa raid no tiene ese core.": "That raid doesn't have that core.", "Esa persona no existe.": "That person doesn't exist.", "Esa persona no está de baja.": "That person hasn't left.", "Esa persona no está activa.": "That person isn't active.", "Elegí un rol de la lista.": "Pick a role from the list.", "Elegí una clase de la lista.": "Pick a class from the list.", "Elegí un personaje de la lista.": "Pick a character from the list.", "El usuario o la contraseña no coinciden.": "Wrong username or password.", "Esperá": "Wait", "Esperá unos segundos y probá de nuevo.": "Wait a few seconds and try again.",
  "Elegí una raid de la lista.": "Choose a raid from the list.", "Elegí una respuesta de la lista.": "Choose an answer from the list.", "Elegí con cuál de tus personajes vas.": "Choose which of your characters is going.", "Esa cuenta no existe.": "That account doesn't exist.", "El usuario lleva de 3 a 30 letras, números, puntos o guiones, sin espacios.": "Usernames take 3 to 30 letters, numbers, dots or dashes, with no spaces.", "En la vista previa no se puede modificar nada.": "Nothing can be changed in the preview.", "Falta indicar si se bloquea o se habilita.": "Say whether to block it or unblock it.", "Elegí un rango de la lista.": "Choose a rank from the list.", "Elegí un ítem de la lista.": "Choose an item from the list.", "Elegí a alguien de la lista.": "Choose someone from the list.", "Es tu personaje principal. Elegí otro como principal y después quitalo.": "It's your main character. Make another one your main, then remove it.", "Falta sobre quién es la nota.": "Say who the note is about.", "Elegí un estado de la lista.": "Choose a status from the list.", "Esa no es la URL de un webhook de Discord.": "That isn't a Discord webhook URL.", "Ítems": "Items",
  "Discord todavía no está conectado.": "Discord isn't connected yet.", "No se pudo llegar a Discord. Los avisos de la app salieron igual.": "Discord couldn't be reached. The app notices went out anyway.", "Movimientos del banco": "Bank log", "Se guarda recién cuando confirmás.": "It's only saved when you confirm.",
  /* Lo que se sumó en esta versión */
  "Volver a las raids": "Back to raids",
  "Algo de lo que escribiste es demasiado largo.": "Something you wrote is too long.",
  "Ocultar la contraseña": "Hide the password", "Mostrar la contraseña": "Show the password", "Secciones": "Sections",
  "Es hora del servidor: ahora marca": "It's server time: the clock there now reads", "Ahora en el servidor": "Right now on the server", "Todos los horarios están en hora del servidor.": "All times are in server time.", "en el servidor": "on the server", "Página": "Page", "Código de instalación": "Installation code",
  "Lo da la base una sola vez, y vence a los 7 días. Está explicado en docs/DEPLOYMENT.md.": "The database gives it only once, and it expires in 7 days. It's explained in docs/DEPLOYMENT.md.",
  "No hay nadie con eso.": "No one matches that.", "No hay nada con ese nombre en el banco.": "There's nothing with that name in the bank.", "El banco está vacío.": "The bank is empty.",
  "Todavía no hay movimientos.": "Nothing in the log yet.", "Ver más": "See more", "1 persona en la guild": "1 person in the guild",
  "Esta página no existe": "This page doesn't exist", "Puede que el link esté mal escrito o que ya no esté.": "The link may be misspelled, or the page may be gone.",
  "No se pudo abrir": "It couldn't be opened", "Puede ser algo de un momento. Probá de nuevo.": "It may be a passing problem. Try again.", "Probar de nuevo": "Try again", "Acá no podés pasar": "You can't go in here",
  "Esa solicitud no existe.": "That request doesn't exist.", "El código no es válido o ya venció.": "The code isn't valid or has expired.",
  /* El banco del juego, con el addon */
  "Traer el banco del juego": "Bring in the in-game bank", "Pegar la captura": "Paste the capture", "Sin leer": "Not read", "Leída": "Read", "Queda como estaba": "Stays as it was", "Cómo se usa el addon": "How to use the addon", "Bajar el addon": "Download the addon",
  "Con el addon ForjadosSync no hace falta contar: abrís el banco en el juego, copiás el texto y lo pegás acá.": "With the ForjadosSync addon there's no need to count: open the bank in the game, copy the text and paste it here.",
  "Bajá el addon y descomprimilo en esta carpeta del juego:": "Download the addon and unzip it into this game folder:", "Entrá al juego, abrí el banco de la guild y esperá el aviso en el chat. Solo mira: no mueve nada.": "Log in, open the guild bank and wait for the message in chat. It only looks: it doesn't move anything.",
  "Tocá «Copiar para la web» en la ventana del banco, o escribí /forjados. Apretá Ctrl+C.": "Press the addon's button in the bank window, or type /forjados. Then press Ctrl+C.", "Volvé acá, tocá «Pegar la captura» y revisá qué cambia antes de importar.": "Come back here, press “Paste the capture” and check what changes before importing.",
  "Lo que copiaste del addon": "What you copied from the addon", "También sirve el archivo ForjadosSync.lua que el juego guarda al salir, en WTF, Account, tu cuenta, SavedVariables.": "The ForjadosSync.lua file the game saves when you leave works too: it's in WTF, Account, your account, SavedVariables.", "Elegir el archivo": "Choose the file", "Revisar": "Check it", "Revisando…": "Checking…",
  "El texto está cortado. Copialo entero: en la ventana del addon ya viene todo marcado.": "The text is cut off. Copy all of it: the addon window opens with everything selected.", "Eso no es lo que copia el addon. Empieza con «ForjadosSync:».": "That isn't what the addon copies. It starts with “ForjadosSync:”.",
  "Esta captura no trae nada más nuevo que lo que ya está. Abrí el banco en el juego y copiala de nuevo.": "This capture has nothing newer than what's already here. Open the bank in the game and copy it again.", "Es nuestra guild: en el juego se llama así": "It's our guild: that's its name in the game",
  "Falta leer una pestaña. Lo que no está en las otras queda como estaba.": "One tab hasn't been read. Whatever isn't in the others stays as it was.", "El banco de la web ya está igual al del juego.": "The bank here already matches the game.", "Bajan": "Going down", "Suben": "Going up", "Sacale la tilde a lo que quieras dejar como está.": "Untick anything you want to leave as it is.",
  "Puede haber más en lo que falta leer.": "There may be more in what hasn't been read.", "Anotar la lectura": "Record the reading", "Importar 1 cambio": "Import 1 change", "Listo: el banco ya estaba igual al del juego.": "Done: the bank already matched the game.", "Listo: cambió 1 ítem.": "Done: 1 item changed.",
  "Pestaña en el juego": "Tab in the game", "Todas": "All", "Esa pestaña está vacía.": "That tab is empty.", "Falta leer:": "Not read yet:",
  "Eso no es una captura de ForjadosSync.": "That isn't a ForjadosSync capture.", "La captura es de otra versión del addon. Bajá la última y volvé a leer el banco.": "The capture is from another version of the addon. Download the latest one and read the bank again.", "La captura está incompleta o dañada. Volvé a leer el banco y copiala entera.": "The capture is incomplete or damaged. Read the bank again and copy all of it.",
  "Esa captura es de otra guild.": "That capture is from another guild.", "Esa captura no trae nada más nuevo que lo que ya está.": "That capture has nothing newer than what's already here.", "Mientras la revisabas cambió el banco. Volvé a revisarla.": "The bank changed while you were checking it. Check it again.",
  ...clases,
};

const reglas: Regla[] = [
  [/^La contraseña es demasiado larga: usá hasta (\d+) caracteres\.$/, "The password is too long: use up to $1 characters."],
  [/^En la lista no está (.+)\. Fijate con qué nombre reservaste\.$/, "$1 isn't on the list. Check which name you reserved with."],
  [/^Ya reservaron (\d+) de (\d+)\.$/, "$1 of $2 have reserved."],
  [/^Entre todos los cores no pueden ser más de (\d+) lugares\.$/, "All the cores together can't have more than $1 spots."],
  [new RegExp("^" + cDia + " (\\d+/\\d+)(?:/(\\d{4}))?" + cHora + "(.*)$", "i"), (todo: string, dia: string, fecha: string, anio: string, hora: string, servidor: string, resto: string) => {
    return traducirDia(dia) + " " + fecha + (anio ? "/" + anio : "") + traducirHora(hora, servidor) + resto.replace(/^([,.] ?)(.+)$/, (igual: string, signo: string, texto: string) => {
      return signo + decir(texto);
    });
  }],
  [new RegExp("^(.+), " + cDia + " (\\d+/\\d+)" + cHora + "(.*)$", "i"), (todo: string, raid: string, dia: string, fecha: string, hora: string, servidor: string, resto: string) => {
    return raid + ", " + traducirDia(dia) + " " + fecha + traducirHora(hora, servidor) + resto.replace(/^\. (.+)$/, (igual: string, texto: string) => {
      return ". " + decir(texto);
    });
  }],
  [new RegExp("^" + cClase + ", (tanque|healer|DPS)(?:(\\.|,) (.+))?$"), (todo: string, clase: string, rol: string, signo: string, resto: string) => {
    return clases[clase] + ", " + (rol === "tanque" ? "tank" : rol) + (resto ? signo + " " + decir(resto) : "");
  }],
  [new RegExp("^(.+), " + cClase + ", (tanque|healer|DPS)$"), (todo: string, nombre: string, clase: string, rol: string) => {
    return nombre + ", " + clases[clase] + ", " + (rol === "tanque" ? "tank" : rol);
  }],
  [new RegExp("^Leído en el juego el " + cDia + " (\\d+/\\d+)" + cHora + " con (.+)\\.$"), (todo: string, dia: string, fecha: string, hora: string, servidor: string, quien: string) => {
    return "Read in the game on " + traducirDia(dia) + " " + fecha + traducirHora(hora, servidor) + " with " + quien + ".";
  }],
  [/^(\d+\/\d+) a las (\d+:\d+) hora del servidor, con (.+)$/, "$1 at $2 server time, with $3"],
  [/^Pestaña (\d+)$/, "Tab $1"],
  [/^pestaña (.+)$/, "tab $1"],
  [/^pestañas (.+)$/, "tabs $1"],
  [/^Esta captura es de «(.+)», no de Forjados en Azeroth\.$/, "This capture is from “$1”, not from Forjados en Azeroth."],
  [/^Faltan leer (\d+) pestañas\. Lo que no está en las otras queda como estaba\.$/, "$1 tabs haven't been read. Whatever isn't in the others stays as it was."],
  [/^Después de esa lectura se anotó 1 entrega o depósito en la web\. Si ya los moviste en el juego, leé el banco de nuevo\.$/, "After that reading, 1 handover or deposit was recorded here. If you've already moved it in the game, read the bank again."],
  [/^Después de esa lectura se anotaron (\d+) entregas o depósitos en la web\. Si ya los moviste en el juego, leé el banco de nuevo\.$/, "After that reading, $1 handovers or deposits were recorded here. If you've already moved them in the game, read the bank again."],
  [/^Nuevo: (\d+)$/, "New: $1"],
  [/^Había (\d+), no queda ninguno$/, "There were $1, none left"],
  [/^Había (\d+), hay (\d+)$/, "There were $1, there are $2"],
  [/^Importar (\d+) cambios$/, "Import $1 changes"],
  [/^Listo: cambiaron (\d+) ítems\.$/, "Done: $1 items changed."],
  [/^faltan (\d+) días$/, "$1 days to go"],
  [/^(\d+) de (\d+)$/, "$1 of $2"],
  [/^(\d+) de 1 jefe$/, "$1 of 1 boss"],
  [/^(\d+) de (\d+) jefes$/, "$1 of $2 bosses"],
  [/^(\d+) de (\d+) raids?: (\d+)% de asistencia$/, "$1 of $2 raids: $3% attendance"],
  [/^(\d+) personas en la guild$/, "$1 people in the guild"],
  [/^Te quedan (\d+) cosas pendientes\.$/, "You have $1 things left to do."],
  [/^Van (\d+) de (\d+)\.$/, "$1 of $2 signed up."],
  [/^(\d+) pedidos por resolver$/, "$1 requests to resolve"],
  [/^Para (.+)$/, "For $1"],
  [/^(.+) te dio (\d+)$/, "$1 gave you $2"],
  [/^por (.+)$/, "by $1"],
  [/^Quedan (\d+) personas sin ubicar\.$/, "$1 people still have no group."],
  [/^(\d+) personas quieren entrar$/, "$1 people want to join"],
  [/^(.+) \((\d+) lugares\)$/, "$1 ($2 spots)"],
  [/^Vas con (.+)$/, "You're going as $1"],
  [/^Llegás tarde con (.+)$/, "You'll be late as $1"],
  [/^Estás en el (.+)\.$/, (todo: string, lugar: string) => {
    return "You're in " + traducirLugar(lugar) + ".";
  }],
  [/^Cambió tu lugar: pasaste del (.+) al (.+)\.$/, (todo: string, antes: string, ahora: string) => {
    return "Your spot changed: from " + traducirLugar(antes) + " to " + traducirLugar(ahora) + ".";
  }],
  [/^Ya no tenés lugar en los grupos\. Antes estabas en el (.+)\.$/, (todo: string, lugar: string) => {
    return "You no longer have a spot in the groups. You were in " + traducirLugar(lugar) + ".";
  }],
  [/^entra al (.+)$/, (todo: string, ahora: string) => "joins " + traducirLugar(ahora)],
  [/^sale del (.+)$/, (todo: string, antes: string) => "leaves " + traducirLugar(antes)],
  [/^pasa del (.+) al (.+)$/, (todo: string, antes: string, ahora: string) => "moves from " + traducirLugar(antes) + " to " + traducirLugar(ahora)],
  [/^(?:(Core \w), )?grupo (\d+)$/i, (todo: string, core: string | undefined, numero: string) => (core ? core + ", group " : "Group ") + numero],
  [/^Está cerrada: lo que cambies se ve en el historial$/, "It's closed: your changes show in the history"],
  [/^Sigue abierta$/, "It's still open"],
  [/^Listo\. Avisos nuevos: (\d+)\. ?(.*)$/, (todo: string, cuantos: string, discord: string) => {
    return "Done. New notices: " + cuantos + "." + (discord ? " " + decir(discord) : "");
  }],
  [/^Discord no aceptó el mensaje \(código (\d+)\)\. Los avisos de la app salieron igual\.$/, "Discord didn't accept the message (code $1). The app notices went out anyway."],
  [/^Presentes: (\d+)\.$/, "Present: $1."],
  [/^Presentes: (\d+)\. No reconocí a: (.+)\.$/, "Present: $1. I didn't recognize: $2."],
  [/^Entregado: (\d+)\. Te lo dio (.+)$/, "Handed over: $1. $2 gave it to you"],
  [/^(.+) dejó (\d+)$/, "$1 gave $2"],
  [/^(.+) retiró (\d+)$/, "$1 took $2"],
  [/^Recuento: (\d+) más$/, "Recount: $1 more"],
  [/^Recuento: (\d+) menos$/, "Recount: $1 fewer"],
  [/^quedan (\d+)$/, "$1 left"],
  [/^(.+) pide (\d+)$/, "$1 asks for $2"],
  [/^Hay (\d+) en el banco$/, "$1 in the bank"],
  [/^Hay (\d+) en el banco\. Lo pidió el (.+)$/, "$1 in the bank. Requested on $2"],
  [/^hay (\d+)$/, "$1 in stock"],
  [/^nº (\d+)$/, "no. $1"],
  [/^de Forever, nº (\d+)$/, "from Forever, no. $1"],
  [/^(\d+) cambios sin guardar$/, "$1 unsaved changes"],
  [/^había (\d+), sumás (\d+)$/, "there were $1, you add $2"],
  [/^había (\d+), restás (\d+)$/, "there were $1, you take $2"],
  [/^No encontré estos ítems: (.+)\. Agregalos desde el buscador\.$/, "I couldn't find these items: $1. Add them from the search box."],
  [/^También juega con (.+)$/, (todo: string, otros: string) => {
    return "Also plays " + traducirClases(otros);
  }],
  [/^(GM|Officer|Raider|A prueba|Social), desde el (.+)$/, (todo: string, rango: string, fecha: string) => {
    return decir(rango) + ", since " + fecha;
  }],
  [/^Es officer por la beta: cuando termine vuelve a ser (.+)\. Para que siga de officer, dejá Officer y tocá «Cambiar el rango»\.$/, (todo: string, rango: string) => {
    return "Officer because of the beta: when it ends they go back to " + decir(rango) + ". To keep them as an officer, leave Officer and press “Change the rank”.";
  }],
  [/^Se fue el (.+)$/, "Left on $1"],
  [/^Jugó (\d+) raids$/, "Played $1 raids"],
  [/^Entra como (.+)$/, "Signs in as $1"],
  [/^Todavía no entró\. Su invitación vence el (.+)$/, "Hasn't signed in yet. The invite expires on $1"],
  [/^Hola, (.+)$/, "Hi, $1"],
  [/^Elegí otra contraseña\. Tu usuario es (.+)\.$/, "Choose a new password. Your username is $1."],
  [/^(.+), con este link entrás a la app de Forjados en Azeroth\. La primera vez elegís tu contraseña:$/, "$1, this link gets you into the Forjados en Azeroth app. The first time, you choose your password:"],
  [/^(.+), con este link elegís otra contraseña para la app de Forjados en Azeroth:$/, "$1, this link lets you choose a new password for the Forjados en Azeroth app:"],
  [/^Sirve una sola vez, hasta el (.+) a las (.+) hora del servidor\.$/, "It works only once, until $1 at $2 server time."],
  [/^Falta el apellido de (.+)$/, "$1 needs a last name"],
  [/^Faltan (\d+) apellidos$/, "$1 last names missing"],
  [/^Apellido de (.+)$/, "$1's last name"],
  [/^(.+) ya está cargado\.$/, "$1 is already here."],
  [/^(.+) ya está cargado\. Si es otro que se llama igual, agregale el apellido\.$/, "$1 is already here. If it's someone else with the same name, add the last name."],
  [/^Cada persona puede tener hasta (\d+) personajes\.$/, "Each person can have up to $1 characters."],
  [/^Puede: (.+)$/, (todo: string, cuales: string) => {
    return "Can: " + (cuales === "nada todavía" ? "nothing yet" : cuales.split(", ").map((uno) => decir(uno)).join(", "));
  }],
  [/^Conectado desde el (.+)$/, "Connected since $1"],
  [/^Vista previa: así ve la app (.+)$/, "Preview: this is how $1 sees the app"],
  [/^Falta completar: (.+?)\.?$/, (todo: string, campo: string) => {
    return "Fill in: " + decir(campo) + ".";
  }],
  [/^Se han? producido (\d+) error(?:es)?$/, "Errors: $1"],
  [/^Ya tenés (\d+) personajes, que es el máximo\.$/, "You already have $1 characters, which is the maximum."],
  [/^Pidió (\d+): no se puede entregar más\.$/, "They asked for $1: you can't hand over more."],
  [/^Mientras editabas cambió (.+): ahora hay (\d+)\. Actualizá la página y revisalo\.$/, "While you were editing, $1 changed: there are $2 now. Reload the page and check it."],
  [/^La contraseña tiene que tener al menos (\d+) caracteres\.$/, "The password needs at least $1 characters."],
  [/^La contraseña puede tener hasta (\d+) caracteres\.$/, "The password can have up to $1 characters."],
  [/^La cantidad tiene que ser un número entero, de (\d+) a (\d+)\.$/, "The amount has to be a whole number, from $1 to $2."],
  [/^Esa raid tiene un solo jefe: poné 0 o 1\.$/, "That raid has a single boss: use 0 or 1."],
  [/^Esa raid tiene (\d+) jefes: poné un número entero, de 0 a \d+\.$/, "That raid has $1 bosses: use a whole number, from 0 to $1."],
  [/^No se .*El error quedó registrado\.$/, "That didn't work. The error was logged."]
];
