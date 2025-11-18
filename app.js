// --- Données mock --- //
const doctors = [
  {
    id: 1,
    name: "Dr Mamadou Ba",
    initials: "MB",
    specialty: "Médecin généraliste",
    city: "Dakar Plateau",
    address: "Immeuble Médical, Avenue Cheikh Anta Diop, Dakar",
    rating: 4.9,
    votes: 128,
    nextSlot: "Aujourd’hui · 15:30",
    acceptsNewPatients: true,
    video: true
  },
  {
    id: 2,
    name: "Dr Aïssatou Ndiaye",
    initials: "AN",
    specialty: "Gynécologue obstétricien",
    city: "Dakar Point E",
    address: "Clinique du Point E, Rue 3, Dakar",
    rating: 4.8,
    votes: 96,
    nextSlot: "Demain · 10:00",
    acceptsNewPatients: true,
    video: false
  },
  {
    id: 3,
    name: "Dr Cheikh Diop",
    initials: "CD",
    specialty: "Dentiste",
    city: "Dakar Médina",
    address: "Cabinet Dentaire Médina, Rue 22, Dakar",
    rating: 4.7,
    votes: 73,
    nextSlot: "Lun. · 17:15",
    acceptsNewPatients: false,
    video: true
  }
];
let doctorSchedule = {
  days: ["Aujourd’hui", "Demain", "Lun.", "Mar.", "Mer."],
  slots: [
    ["09:30", "10:00", "11:15", "14:00", "15:30"],
    ["08:45", "10:30", "16:00"],
    ["09:00", "11:00", "17:15"],
    ["10:15", "14:30"],
    ["09:45", "15:00", "18:00"]
  ]
};

let appointmentPendingPayment = null;


// Rôle courant : "patient" ou "doctor"
let currentRole = null;

// Rendez-vous & messagerie
let currentDoctor = null;
let selectedSlot = null;
let selectedConsultationType = "presentiel";

const patientAppointments = [];
const doctorAppointments = [];
// Paiement
const paymentSummaryText = document.getElementById("payment-summary-text");
const paymentTypeEl = document.getElementById("payment-type");
const paymentDatetimeEl = document.getElementById("payment-datetime");
const paymentAmountEl = document.getElementById("payment-amount");
const paymentForm = document.getElementById("payment-form");
const payLaterBtn = document.getElementById("pay-later-btn");


// Profils mock
const patientProfile = {
  firstName: "Exemple",
  lastName: "Patient",
  email: "patient@example.com",
  phone: "+221 77 000 00 00",
  birthDate: "1999-01-01",
  address: "Dakar, Sénégal",
  insurance: "Mutuelle Exemple"
};

const doctorAccount = {
  name: "Dr Mamadou Ba",
  specialty: "Médecin généraliste",
  practice: "Cabinet Médical Allo Docteur",
  address: "Dakar Plateau",
  city: "Dakar",
  hours: "Lun–Ven · 08:30 – 18:30"
};

// Messagerie mock
const patientMessages = [
  { from: "doctor", text: "Bonjour, votre ordonnance est prête sur votre espace.", time: "10:05" },
  { from: "patient", text: "Merci docteur, je la téléchargerai ce soir.", time: "10:07" },
  { from: "doctor", text: "N’hésitez pas si vous avez des questions.", time: "10:08" }
];

const doctorMessages = [
  { from: "patient", text: "Bonjour docteur, j’ai encore des douleurs au dos.", time: "09:42" },
  { from: "doctor", text: "Bonjour, depuis quand exactement ?", time: "09:45" },
  { from: "patient", text: "Depuis environ 3 jours.", time: "09:47" }
];

// --- Gestion des vues --- //
const views = document.querySelectorAll(".view");

function showView(name) {
  // Si pas encore de rôle, on force login (sauf login/signup)
  if (!currentRole && !["login", "signup"].includes(name)) {
    name = "login";
  }

  // Garde-fous : empêcher un patient d’aller sur les vues médecin et inversement
  const doctorOnly = new Set(["doctor-dashboard", "doctor-messages", "doctor-profile-settings"]);
  const patientOnly = new Set([
    "home",
    "results",
    "doctor-profile",
    "booking-confirmation",
    "patient-dashboard",
    "patient-messages",
    "patient-profile"
  ]);

  if (currentRole === "patient" && doctorOnly.has(name)) {
    name = "patient-dashboard";
  }
  if (currentRole === "doctor" && patientOnly.has(name)) {
    name = "doctor-dashboard";
  }

  views.forEach(v =>
    v.classList.toggle("view-active", v.dataset.view === name)
  );

  // Rendu des vues dynamiques
  if (name === "patient-dashboard") renderPatientDashboard();
  if (name === "doctor-dashboard") renderDoctorDashboard();
  if (name === "patient-messages") renderPatientMessages();
  if (name === "doctor-messages") renderDoctorMessages();
  if (name === "patient-profile") renderPatientProfile();
  if (name === "doctor-profile-settings") renderDoctorProfileSettings();
   // if (name === "doctor-dashboard") renderDoctorDashboard();
  if (name === "doctor-profile-settings") renderDoctorProfileSettings();
  if (name === "doctor-agenda-settings") renderDoctorAgendaSettings();


  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Navigation
document.querySelectorAll("[data-view-target]").forEach(el => {
  el.addEventListener("click", e => {
    e.preventDefault();
    const target = el.dataset.viewTarget;
    showView(target);
  });
});

// Rôle → adaptation de la nav
function updateUIForRole() {
  document.querySelectorAll("[data-role]").forEach(el => {
    const role = el.dataset.role;
    if (!currentRole) {
      el.style.display = "none";
    } else {
      el.style.display = role === currentRole ? "" : "none";
    }
  });
}

// --- Segmented buttons (type de consultation) --- //
document.querySelectorAll(".segmented").forEach(container => {
  container.addEventListener("click", e => {
    const btn = e.target.closest(".segmented-btn");
    if (!btn) return;
    container.querySelectorAll(".segmented-btn").forEach(b =>
      b.classList.remove("segmented-btn-active")
    );
    btn.classList.add("segmented-btn-active");

    if (btn.dataset.consultation) {
      document.getElementById("search-type").value = btn.dataset.consultation;
    }
    if (btn.dataset.bookType) {
      selectedConsultationType = btn.dataset.bookType;
    }
  });
});

// --- Tabs (login / signup / profil médecin) --- //
document.querySelectorAll(".tabs").forEach(tabs => {
  tabs.addEventListener("click", e => {
    const tabBtn = e.target.closest(".tab");
    if (!tabBtn) return;
    const group = tabs.dataset.tabsGroup;
    const tabName = tabBtn.dataset.tab;

    tabs.querySelectorAll(".tab").forEach(t => t.classList.remove("tab-active"));
    tabBtn.classList.add("tab-active");

    if (group === "signup") {
      const doctorFields = document.querySelector(".signup-only-doctor");
      if (tabName === "doctor") {
        doctorFields.style.display = "flex";
      } else {
        doctorFields.style.display = "none";
      }
    }

    if (group === "doctor-profile") {
      document.querySelectorAll("[data-tab-panel]").forEach(panel => {
        panel.classList.toggle(
          "tab-panel-active",
          panel.dataset.tabPanel === tabName
        );
      });
    }
  });
});

// --- Chips sur la home --- //
document.querySelectorAll(".chip").forEach(chip => {
  chip.addEventListener("click", () => {
    const whatInput = document.getElementById("search-what");
    whatInput.value = chip.dataset.chip;
    whatInput.focus();
  });
});

// --- Recherche --- //
const searchForm = document.getElementById("search-form");
const resultsList = document.getElementById("results-list");
const resultsSummary = document.getElementById("results-summary");

if (searchForm) {
  searchForm.addEventListener("submit", e => {
    e.preventDefault();
    const what = searchForm.elements["what"].value.trim();
    const where = searchForm.elements["where"].value.trim();
    const type = searchForm.elements["type"].value;

    const filtered = doctors.filter(d =>
      (d.specialty.toLowerCase().includes(what.toLowerCase()) ||
        d.name.toLowerCase().includes(what.toLowerCase())) &&
      d.city.toLowerCase().includes(where.toLowerCase().split(" ")[0] || "")
    );

    renderDoctorResults(filtered.length ? filtered : doctors, { what, where, type });
    showView("results");
  });
}

function renderDoctorResults(list, query) {
  resultsList.innerHTML = "";
  const count = list.length;
  resultsSummary.textContent =
    count === 0
      ? "Aucun résultat, affichage des médecins populaires."
      : `${count} professionnel(s) de santé correspondant à votre recherche`;

  list.forEach(doc => {
    const card = document.createElement("article");
    card.className = "doctor-card";
    card.innerHTML = `
      <div class="avatar avatar-md" data-color="indigo">${doc.initials}</div>
      <div class="doctor-main-info">
        <div class="doctor-name">${doc.name}</div>
        <div class="doctor-spec">${doc.specialty}</div>
        <div class="doctor-location">📍 ${doc.city}</div>
      </div>
      <div class="doctor-meta">
        <div class="rating">
          <span>★</span><strong>${doc.rating.toFixed(1)}</strong>
          <span>(${doc.votes})</span>
        </div>
        <div class="next-slot">Prochain créneau : ${doc.nextSlot}</div>
        <button class="btn primary small">Voir les disponibilités</button>
      </div>
    `;
    card.addEventListener("click", () => openDoctorProfile(doc));
    resultsList.appendChild(card);
  });
}

// --- Profil médecin & disponibilités --- //
const doctorProfileHeader = document.getElementById("doctor-profile-header");
const doctorAddressEl = document.getElementById("doctor-address");
const doctorDescription = document.getElementById("doctor-description");
const availabilitiesContainer = document.getElementById("availabilities-container");
const bookingSlotSummary = document.getElementById("booking-slot-summary");
const bookingConfirmBtn = document.getElementById("booking-confirm-btn");
const confirmationText = document.getElementById("confirmation-text");

function openDoctorProfile(doc) {
  currentDoctor = doc;
  selectedSlot = null;
  bookingSlotSummary.textContent = "Aucun créneau sélectionné.";
  bookingConfirmBtn.disabled = true;

  doctorProfileHeader.innerHTML = `
    <div class="avatar" data-color="indigo" style="width:60px;height:60px;font-size:1rem;">
      ${doc.initials}
    </div>
    <div>
      <div class="doctor-name">${doc.name}</div>
      <div class="doctor-spec">${doc.specialty}</div>
      <div class="doctor-location">📍 ${doc.city}</div>
      <div class="rating" style="margin-top:4px;">
        <span>★</span><strong>${doc.rating.toFixed(1)}</strong>
        <span>(${doc.votes} avis)</span>
      </div>
    </div>
  `;

  doctorAddressEl.textContent = doc.address;
  doctorDescription.textContent =
    `Le ${doc.name} reçoit en cabinet à ${doc.city}. Il/Elle propose des consultations de suivi, des bilans complets et ` +
    (doc.video ? "des consultations vidéo sécurisées via Allo Docteur." : "des consultations en cabinet uniquement.");

  renderAvailabilities();
  showView("doctor-profile");
}

function renderAvailabilities() {
  availabilitiesContainer.innerHTML = "";

  doctorSchedule.days.forEach((day, i) => {
    const row = document.createElement("div");
    row.className = "day-row";
    row.innerHTML = `<span class="day-label">${day}</span>`;

    (doctorSchedule.slots[i] || []).forEach(h => {
      const btn = document.createElement("button");
      btn.className = "slot";
      btn.textContent = h;
      btn.addEventListener("click", () => {
        selectSlot(day, h, btn);
      });
      row.appendChild(btn);
    });

    availabilitiesContainer.appendChild(row);
  });
}


  


function selectSlot(day, hour, buttonEl) {
  availabilitiesContainer
    .querySelectorAll(".slot")
    .forEach(s => s.classList.remove("slot-selected"));

  buttonEl.classList.add("slot-selected");
  selectedSlot = { day, hour };
  bookingSlotSummary.textContent = `${day} à ${hour}`;
  bookingConfirmBtn.disabled = false;
}

// --- Confirmation de rendez-vous --- //
if (bookingConfirmBtn) {
  bookingConfirmBtn.addEventListener("click", () => {
    if (!currentDoctor || !selectedSlot) return;

    const reason = document.getElementById("reason").value;

    // Montant fictif selon le type de consultation
    const amount =
      selectedConsultationType === "video" ? "25 000 FCFA" : "20 000 FCFA";

    const appointment = {
      doctor: currentDoctor,
      slot: selectedSlot,
      reason,
      type: selectedConsultationType === "video" ? "Vidéo" : "En cabinet",
      amount,
      patientName: `${patientProfile.firstName} ${patientProfile.lastName}`
    };

    // On stocke le rendez-vous en attente de paiement
    appointmentPendingPayment = appointment;

    // Remplir l'écran de paiement
    if (paymentSummaryText) {
      paymentSummaryText.textContent =
        `Consultation avec ${appointment.doctor.name}`;
    }
    if (paymentTypeEl) {
      paymentTypeEl.textContent = appointment.type;
    }
    if (paymentDatetimeEl) {
      paymentDatetimeEl.textContent = `${appointment.slot.day} · ${appointment.slot.hour}`;
    }
    if (paymentAmountEl) {
      paymentAmountEl.textContent = appointment.amount;
    }

    // Aller à la vue de paiement
    showView("payment");
  });
}

function finalizeAppointmentPayment(mode) {
  if (!appointmentPendingPayment) {
    showView(currentRole === "doctor" ? "doctor-dashboard" : "patient-dashboard");
    return;
  }

  const appt = appointmentPendingPayment;

  // On enregistre finalement le rendez-vous
  patientAppointments.push(appt);
  doctorAppointments.push(appt);
  renderPatientDashboard();
  renderDoctorDashboard();

  if (confirmationText) {
    const paymentMention =
      mode === "online"
        ? "Le paiement a été enregistré en ligne."
        : "Le paiement sera effectué au cabinet.";
    confirmationText.textContent =
      `Votre rendez-vous avec ${appt.doctor.name} est confirmé pour ` +
      `${appt.slot.day} à ${appt.slot.hour} (${appt.type}). ${paymentMention}`;
  }

  appointmentPendingPayment = null;
  showView("booking-confirmation");
}

if (paymentForm) {
  paymentForm.addEventListener("submit", e => {
    e.preventDefault();
    // Ici on ne fait pas de vraie vérification carte (maquette)
    finalizeAppointmentPayment("online");
  });
}

if (payLaterBtn) {
  payLaterBtn.addEventListener("click", () => {
    finalizeAppointmentPayment("later");
  });
}


// --- Tableau de bord patient --- //
const patientUpcoming = document.getElementById("patient-upcoming");
const patientHistory = document.getElementById("patient-history");

function renderPatientDashboard() {
  if (!patientUpcoming || !patientHistory) return;

  patientUpcoming.innerHTML = "";
  patientHistory.innerHTML = "";

  if (patientAppointments.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Aucun rendez-vous à venir.";
    li.className = "appointment-item";
    patientUpcoming.appendChild(li);
  } else {
    patientAppointments.forEach((appt, index) => {
      const li = document.createElement("li");
      li.className = "appointment-item";
      li.innerHTML = `
        <div class="appointment-item-header">
          <span><strong>${appt.slot.day}</strong> · ${appt.slot.hour}</span>
          <span class="tag">${appt.type}</span>
        </div>
        <div class="appointment-item-body">
          Avec <strong>${appt.doctor.name}</strong> (${appt.doctor.specialty})<br/>
          Motif : ${appt.reason}
        </div>
      `;
      if (index < patientAppointments.length - 1) {
        patientHistory.appendChild(li.cloneNode(true));
      } else {
        patientUpcoming.appendChild(li);
      }
    });
  }

  // Mise à jour du résumé profil dans dashboard
  const nameSpan = document.getElementById("patient-summary-name");
  const emailSpan = document.getElementById("patient-summary-email");
  const phoneSpan = document.getElementById("patient-summary-phone");
  if (nameSpan) nameSpan.textContent = `${patientProfile.firstName} ${patientProfile.lastName}`;
  if (emailSpan) emailSpan.textContent = patientProfile.email;
  if (phoneSpan) phoneSpan.textContent = patientProfile.phone;
}

// --- Tableau de bord médecin --- //
const doctorTodayTbody = document.querySelector("#doctor-today tbody");
const doctorUpcomingTbody = document.querySelector("#doctor-upcoming tbody");

function renderDoctorDashboard() {
  if (!doctorTodayTbody || !doctorUpcomingTbody) return;

  doctorTodayTbody.innerHTML = "";
  doctorUpcomingTbody.innerHTML = "";

  // Si aucun rendez-vous réel n’a encore été pris,
  // on affiche quelques rendez-vous d’exemple pour la maquette.
  if (doctorAppointments.length === 0) {
    const sample = [
      {
        slot: { day: "Aujourd’hui", hour: "09:00" },
        patientName: "Aïcha Ndiaye",
        reason: "Consultation de suivi",
        type: "En cabinet"
      },
      {
        slot: { day: "Aujourd’hui", hour: "11:30" },
        patientName: "Moussa Diop",
        reason: "Première consultation",
        type: "Vidéo"
      },
      {
        slot: { day: "Demain", hour: "15:00" },
        patientName: "Fatou Sarr",
        reason: "Résultats d’examens",
        type: "En cabinet"
      }
    ];

    sample.forEach(appt => {
      const trToday = document.createElement("tr");
      if (appt.slot.day === "Aujourd’hui") {
        trToday.innerHTML = `
          <td>${appt.slot.hour}</td>
          <td>${appt.patientName}</td>
          <td>${appt.reason}</td>
          <td>${appt.type}</td>
        `;
        doctorTodayTbody.appendChild(trToday);
      }

      const trUpcoming = document.createElement("tr");
      trUpcoming.innerHTML = `
        <td>${appt.slot.day}</td>
        <td>${appt.slot.hour}</td>
        <td>${appt.patientName}</td>
        <td>${appt.reason}</td>
      `;
      doctorUpcomingTbody.appendChild(trUpcoming);
    });
  } else {
    doctorAppointments.forEach(appt => {
      const trToday = document.createElement("tr");
      trToday.innerHTML = `
        <td>${appt.slot.hour}</td>
        <td>${appt.patientName}</td>
        <td>${appt.reason}</td>
        <td>${appt.type}</td>
      `;
      doctorTodayTbody.appendChild(trToday);

      const trUpcoming = document.createElement("tr");
      trUpcoming.innerHTML = `
        <td>${appt.slot.day}</td>
        <td>${appt.slot.hour}</td>
        <td>${appt.patientName}</td>
        <td>${appt.reason}</td>
      `;
      doctorUpcomingTbody.appendChild(trUpcoming);
    });
  }

  // Résumé cabinet
  const practiceSpan = document.getElementById("doctor-summary-practice");
  const addressSpan = document.getElementById("doctor-summary-address");
  const specialtySpan = document.getElementById("doctor-summary-specialty");
  if (practiceSpan) practiceSpan.textContent = doctorAccount.practice;
  if (addressSpan) addressSpan.textContent = doctorAccount.address;
  if (specialtySpan) specialtySpan.textContent = doctorAccount.specialty;
}


// --- Profils --- //
function renderPatientProfile() {
  const f = document.getElementById("patient-profile-form");
  if (!f) return;
  f.querySelector("#patient-firstname").value = patientProfile.firstName;
  f.querySelector("#patient-lastname").value = patientProfile.lastName;
  f.querySelector("#patient-birthdate").value = patientProfile.birthDate;
  f.querySelector("#patient-phone").value = patientProfile.phone;
  f.querySelector("#patient-email").value = patientProfile.email;
  f.querySelector("#patient-address").value = patientProfile.address;
  f.querySelector("#patient-insurance").value = patientProfile.insurance;
}

const patientProfileForm = document.getElementById("patient-profile-form");
if (patientProfileForm) {
  patientProfileForm.addEventListener("submit", e => {
    e.preventDefault();
    patientProfile.firstName = patientProfileForm.querySelector("#patient-firstname").value;
    patientProfile.lastName = patientProfileForm.querySelector("#patient-lastname").value;
    patientProfile.birthDate = patientProfileForm.querySelector("#patient-birthdate").value;
    patientProfile.phone = patientProfileForm.querySelector("#patient-phone").value;
    patientProfile.email = patientProfileForm.querySelector("#patient-email").value;
    patientProfile.address = patientProfileForm.querySelector("#patient-address").value;
    patientProfile.insurance = patientProfileForm.querySelector("#patient-insurance").value;

    renderPatientDashboard();
    alert("Profil patient mis à jour.");
  });
}

function renderDoctorAgendaSettings() {
  const form = document.getElementById("doctor-agenda-form");
  if (!form) return;

  // Pré-remplir les inputs avec les valeurs actuelles
  (doctorSchedule.slots || []).forEach((slotArray, index) => {
    const input = document.getElementById(`schedule-day-${index}`);
    if (input) {
      input.value = slotArray.join(", ");
    }
  });
}


function renderDoctorProfileSettings() {
  const f = document.getElementById("doctor-profile-form");
  if (!f) return;
  f.querySelector("#doctor-name").value = doctorAccount.name;
  f.querySelector("#doctor-specialty").value = doctorAccount.specialty;
  f.querySelector("#doctor-practice").value = doctorAccount.practice;
  f.querySelector("#doctor-address-settings").value = doctorAccount.address;
  f.querySelector("#doctor-city").value = doctorAccount.city;
  const hoursInput = document.getElementById("doctor-hours");
  if (hoursInput) hoursInput.value = doctorAccount.hours;
}

const doctorProfileForm = document.getElementById("doctor-profile-form");
if (doctorProfileForm) {
  doctorProfileForm.addEventListener("submit", e => {
    e.preventDefault();
    doctorAccount.name = doctorProfileForm.querySelector("#doctor-name").value;
    doctorAccount.specialty = doctorProfileForm.querySelector("#doctor-specialty").value;
    doctorAccount.practice = doctorProfileForm.querySelector("#doctor-practice").value;
    doctorAccount.address = doctorProfileForm.querySelector("#doctor-address-settings").value;
    doctorAccount.city = doctorProfileForm.querySelector("#doctor-city").value;
    const hoursInput = document.getElementById("doctor-hours");
    if (hoursInput) doctorAccount.hours = hoursInput.value;

    renderDoctorDashboard();
    alert("Profil cabinet mis à jour.");
  });
}
const doctorAgendaForm = document.getElementById("doctor-agenda-form");
if (doctorAgendaForm) {
  doctorAgendaForm.addEventListener("submit", e => {
    e.preventDefault();

    const newSlots = [];
    for (let i = 0; i < doctorSchedule.days.length; i++) {
      const input = document.getElementById(`schedule-day-${i}`);
      if (!input) continue;
      const value = input.value.trim();
      if (value === "") {
        newSlots[i] = [];
      } else {
        newSlots[i] = value.split(",").map(h => h.trim()).filter(Boolean);
      }
    }

    doctorSchedule.slots = newSlots;
    alert("Agenda mis à jour. Vos nouvelles disponibilités sont maintenant visibles côté patient.");
    showView("doctor-dashboard");
  });
}


// --- Messagerie PATIENT --- //
const patientConversationsList = document.getElementById("patient-conversations");
const patientChatMessages = document.getElementById("patient-chat-messages");

function renderPatientMessages() {
  if (!patientConversationsList || !patientChatMessages) return;

  // Une seule conversation mock pour la maquette
  patientConversationsList.innerHTML = `
    <li class="conversation-item conversation-item-active">
      <strong>Dr Mamadou Ba</strong>
      <span>Médecin généraliste · Dakar</span>
    </li>
  `;

  patientChatMessages.innerHTML = "";
  patientMessages.forEach(msg => {
    const wrap = document.createElement("div");
    wrap.className = `chat-bubble ${msg.from === "patient" ? "patient" : "doctor"}`;
    wrap.innerHTML = `
      <div>${msg.text}</div>
      <div class="chat-bubble-meta">${msg.time}</div>
    `;
    patientChatMessages.appendChild(wrap);
  });

  patientChatMessages.scrollTop = patientChatMessages.scrollHeight;
}

const patientMessageForm = document.getElementById("patient-message-form");
if (patientMessageForm) {
  patientMessageForm.addEventListener("submit", e => {
    e.preventDefault();
    const input = document.getElementById("patient-message-input");
    const text = input.value.trim();
    if (!text) return;
    patientMessages.push({ from: "patient", text, time: "Maintenant" });
    renderPatientMessages();
    input.value = "";
  });
}

// --- Messagerie MEDECIN --- //
const doctorConversationsList = document.getElementById("doctor-conversations");
const doctorChatMessages = document.getElementById("doctor-chat-messages");

function renderDoctorMessages() {
  if (!doctorConversationsList || !doctorChatMessages) return;

  doctorConversationsList.innerHTML = `
    <li class="conversation-item conversation-item-active">
      <strong>${patientProfile.firstName} ${patientProfile.lastName}</strong>
      <span>Patient Allo Docteur</span>
    </li>
  `;

  doctorChatMessages.innerHTML = "";
  doctorMessages.forEach(msg => {
    const cls = msg.from === "doctor" ? "doctor" : "patient";
    const wrap = document.createElement("div");
    wrap.className = `chat-bubble ${cls}`;
    wrap.innerHTML = `
      <div>${msg.text}</div>
      <div class="chat-bubble-meta">${msg.time}</div>
    `;
    doctorChatMessages.appendChild(wrap);
  });

  doctorChatMessages.scrollTop = doctorChatMessages.scrollHeight;
}

const doctorMessageForm = document.getElementById("doctor-message-form");
if (doctorMessageForm) {
  doctorMessageForm.addEventListener("submit", e => {
    e.preventDefault();
    const input = document.getElementById("doctor-message-input");
    const text = input.value.trim();
    if (!text) return;
    doctorMessages.push({ from: "doctor", text, time: "Maintenant" });
    renderDoctorMessages();
    input.value = "";
  });
}

// --- Connexion / Inscription --- //
const loginForm = document.getElementById("login-form");
if (loginForm) {
  loginForm.addEventListener("submit", e => {
    e.preventDefault();
    const activeTab = document.querySelector('.tabs[data-tabs-group="login"] .tab.tab-active');
    const role = activeTab ? activeTab.dataset.tab : "patient";
    currentRole = role === "doctor" ? "doctor" : "patient";
    updateUIForRole();

    if (currentRole === "patient") {
      renderPatientDashboard();
      showView("patient-dashboard");
    } else {
      renderDoctorDashboard();
      showView("doctor-dashboard");
    }
  });
}

const signupForm = document.getElementById("signup-form");
if (signupForm) {
  signupForm.addEventListener("submit", e => {
    e.preventDefault();

    const activeTab = document.querySelector('.tabs[data-tabs-group="signup"] .tab.tab-active');
    const role = activeTab ? activeTab.dataset.tab : "patient";

    const firstName = document.getElementById("signup-firstname").value.trim();
    const lastName = document.getElementById("signup-lastname").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const specialty = document.getElementById("signup-specialty").value.trim();

    if (role === "patient") {
      // On remplit le profil patient avec les vraies infos saisies
      patientProfile.firstName = firstName || patientProfile.firstName;
      patientProfile.lastName = lastName || patientProfile.lastName;
      patientProfile.email = email || patientProfile.email;
      // On peut aussi reset un téléphone par défaut
      patientProfile.phone = patientProfile.phone || "+221 77 000 00 00";

      currentRole = "patient";
      updateUIForRole();
      renderPatientDashboard();
      showView("patient-dashboard");
    } else {
      // Profil médecin créé à partir des infos
      doctorAccount.name = `Dr ${firstName} ${lastName}`.trim();
      doctorAccount.specialty = specialty || doctorAccount.specialty;
      doctorAccount.practice = doctorAccount.practice || "Cabinet Médical Allo Docteur";
      // On peut stocker son email si tu veux le réutiliser plus tard
      doctorAccount.email = email;

      currentRole = "doctor";
      updateUIForRole();
      renderDoctorDashboard();
      showView("doctor-dashboard");
    }
  });
}


// Initialisation
updateUIForRole();
renderPatientDashboard();
renderDoctorDashboard();
