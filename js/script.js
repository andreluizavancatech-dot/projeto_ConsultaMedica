// Mapeamento do DOM
const form = document.getElementById('appointment-form');
const container = document.getElementById('appointments-container');
const searchInput = document.getElementById('search-input');
const toast = document.getElementById('toast');

const totalCountEl = document.getElementById('total-appointments');
const completedCountEl = document.getElementById('completed-appointments');
const topSpecialtyEl = document.getElementById('top-specialty');

const cpfInput = document.getElementById('patient-cpf');
const phoneInput = document.getElementById('patient-phone');
const dateInput = document.getElementById('appointment-date');

const themeBtn = document.getElementById('toggle-theme');
const voiceBtn = document.getElementById('toggle-voice');
const voiceGenderSelect = document.getElementById('voice-gender');
const printGeneralBtn = document.getElementById('print-general-report');
const exportCsvBtn = document.getElementById('export-csv');

let appointments = JSON.parse(localStorage.getItem('appointments')) || [];
let isSpeaking = false;

new window.VLibras.Widget('https://vlibras.gov.br/app');

// ==========================================
// 1. BLOQUEIO DE DATAS PASSADAS NO CALENDÁRIO
// ==========================================
const setMinDateRestriction = () => {
    const now = new Date();
    // Formata a data atual para o formato exigido pelo datetime-local (YYYY-MM-THH:mm)
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    
    dateInput.min = `${year}-${month}-${day}T${hours}:${minutes}`;
};
setMinDateRestriction();

// ==========================================
// 2. MÁSCARAS E VALIDAÇÃO REAL DE CPF
// ==========================================

// Máscara dinâmica para CPF
cpfInput.addEventListener('input', (e) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 11) value = value.slice(0, 11);
    value = value.replace(/(\d{3})(\d)/, '$1.$2');
    value = value.replace(/(\d{3})(\d)/, '$1.$2');
    value = value.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    e.target.value = value;
});

// Máscara dinâmica para Telefone
phoneInput.addEventListener('input', (e) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 11) value = value.slice(0, 11);
    value = value.replace(/^(\d{2})(\d)/g, '($1) $2');
    value = value.replace(/(\d{5})(\d)/, '$1-$2');
    e.target.value = value;
});

// Algoritmo Oficial de Validação de Dígitos do CPF
const isValidCPF = (cpf) => {
    cpf = cpf.replace(/[^\d]+/g, '');
    if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;

    let sum = 0, remainder;
    for (let i = 1; i <= 9; i++) sum += parseInt(cpf.substring(i - 1, i)) * (11 - i);
    remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(cpf.substring(9, 10))) return false;

    sum = 0;
    for (let i = 1; i <= 10; i++) sum += parseInt(cpf.substring(i - 1, i)) * (12 - i);
    remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(cpf.substring(10, 11))) return false;

    return true;
};

// ==========================================
// 3. RECURSOS DE ACESSIBILIDADE E TEMAS
// ==========================================

themeBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    themeBtn.innerText = document.body.classList.contains('dark-mode') ? '☀️ Modo Claro' : '🌓 Modo Escuro';
});

const speakPage = () => {
    if (isSpeaking) {
        window.speechSynthesis.cancel();
        isSpeaking = false;
        voiceBtn.innerText = '🔊 Ouvir Página';
        return;
    }
    const textToRead = `${document.getElementById('main-title').innerText}. Você possui ${appointments.length} consultas agendadas.`;
    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = 'pt-BR';
    const voices = window.speechSynthesis.getVoices();
    const selectedGender = voiceGenderSelect.value;
    const selectedVoice = voices.find(voice => {
        const isPt = voice.lang.includes('pt');
        return selectedGender === 'female' 
            ? isPt && (voice.name.toLowerCase().includes('maria') || voice.name.toLowerCase().includes('google') || voice.name.toLowerCase().includes('zira'))
            : isPt && (voice.name.toLowerCase().includes('daniel') || voice.name.toLowerCase().includes('francisco') || voice.name.toLowerCase().includes('helio'));
    });
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.onend = () => { isSpeaking = false; voiceBtn.innerText = '🔊 Ouvir Página'; };
    isSpeaking = true; voiceBtn.innerText = '🛑 Desligar Voz';
    window.speechSynthesis.speak(utterance);
};
voiceBtn.addEventListener('click', speakPage);

// ==========================================
// 4. MÉTODOS DE DADOS E RELATÓRIOS
// ==========================================

const saveToStorage = () => { localStorage.setItem('appointments', JSON.stringify(appointments)); };

const showNotification = (message, type) => {
    toast.innerText = message; toast.className = 'toast'; toast.classList.add(type);
    setTimeout(() => { toast.classList.add('hidden'); }, 3000);
};

const calculateGeneralReport = () => {
    totalCountEl.innerText = appointments.length;
    
    // Filtra consultas concluídas
    const completed = appointments.filter(a => a.status === 'Concluída').length;
    completedCountEl.innerText = completed;

    if (appointments.length === 0) { topSpecialtyEl.innerText = 'Nenhuma'; return; }
    
    const counts = {};
    appointments.forEach(app => { counts[app.specialty] = (counts[app.specialty] || 0) + 1; });
    const top = Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
    topSpecialtyEl.innerText = `${top} (${counts[top]})`;
};

// EXPORTAÇÃO PARA EXCEL (CSV)
const exportToCSV = () => {
    if (appointments.length === 0) {
        showNotification('Erro: Sem agendamentos para exportar!', 'error');
        return;
    }
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Paciente;CPF;Telefone;Email;Medico;Especialidade;DataHora;Status\n";

    appointments.forEach(app => {
        const formattedDate = new Date(app.date).toLocaleString('pt-BR');
        csvContent += `${app.patient};${app.cpf};${app.phone};${app.email};${app.doctor};${app.specialty};${formattedDate};${app.status}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "relatorio_consultas.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification('Relatório CSV baixado com sucesso!', 'success');
};
exportCsvBtn.addEventListener('click', exportToCSV);

// IMPRESSÃO DE RELATÓRIO GERAL
const generateGeneralReportPrint = () => {
    if (appointments.length === 0) {
        showNotification('Erro: Não existem consultas registradas para exportar!', 'error');
        return;
    }

    const printSection = document.createElement('div');
    printSection.id = 'print-section';

    let tableRows = '';
    appointments.forEach(app => {
        tableRows += `
            <tr>
                <td>${app.patient}</td>
                <td>${app.cpf}</td>
                <td>${app.phone}</td>
                <td>${app.doctor}</td>
                <td>${app.specialty}</td>
                <td>${new Date(app.date).toLocaleString('pt-BR')}</td>
                <td>${app.status}</td>
            </tr>
        `;
    });

    printSection.innerHTML = `
        <h1 style="border-bottom: 2px solid #28a745; padding-bottom: 10px; color:#28a745;">MEDAGENDA - RELATÓRIO GERAL DE CONSULTAS</h1>
        <div style="margin-top: 15px; background: #eee; padding: 10px; border-radius: 4px;">
            <p><strong>Total de Consultas:</strong> ${appointments.length}</p>
            <p><strong>Especialidade Lider:</strong> ${topSpecialtyEl.innerText}</p>
        </div>
        <table>
            <thead>
                <tr>
                    <th>Paciente</th>
                    <th>CPF</th>
                    <th>Telefone</th>
                    <th>Médico</th>
                    <th>Especialidade</th>
                    <th>Data/Hora</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>${tableRows}</tbody>
        </table>
    `;

    document.body.appendChild(printSection);
    window.print();
    printSection.remove();
};
printGeneralBtn.addEventListener('click', generateGeneralReportPrint);

// IMPRESSÃO INDIVIDUAL
const generateIndividualReport = (index) => {
    const app = appointments[index];
    const printSection = document.createElement('div');
    printSection.id = 'print-section';
    printSection.innerHTML = `
        <h1 style="border-bottom: 2px solid #007bff; padding-bottom: 10px; color:#007bff;">RELATÓRIO DE AGENDAMENTO MÉDICO</h1>
        <p style="margin-top: 20px;"><strong>Paciente:</strong> ${app.patient}</p>
        <p><strong>CPF:</strong> ${app.cpf}</p>
        <p><strong>Telefone:</strong> ${app.phone}</p>
        <p><strong>E-mail:</strong> ${app.email}</p>
        <p><strong>Médico Responsável:</strong> ${app.doctor}</p>
        <p><strong>Especialidade Clínica:</strong> ${app.specialty}</p>
        <p><strong>Data e Horário:</strong> ${new Date(app.date).toLocaleString('pt-BR')}</p>
        <p><strong>Status do Atendimento:</strong> ${app.status}</p>
    `;
    document.body.appendChild(printSection);
    window.print();
    printSection.remove();
};

// ALTERAR STATUS PARA CONCLUÍDA
const toggleStatus = (index) => {
    appointments[index].status = appointments[index].status === 'Pendente' ? 'Concluída' : 'Pendente';
    saveToStorage();
    renderAppointments();
    showNotification('Status atualizado!', 'success');
};

const deleteAppointment = (index) => {
    appointments.splice(index, 1);
    saveToStorage();
    renderAppointments();
    showNotification('Consulta cancelada com sucesso!', 'success');
};

// ==========================================
// 5. RENDERIZAÇÃO E REGRA DE CHOQUE
// ==========================================

const renderAppointments = (searchTerm = '') => {
    container.innerHTML = '';
    const filteredAppointments = appointments.filter(app => 
        app.patient.toLowerCase().includes(searchTerm.toLowerCase()) ||
        app.cpf.includes(searchTerm)
    );

    if (filteredAppointments.length === 0) {
        container.innerHTML = '<p style="text-align:center; color:#777;">Nenhuma consulta localizada.</p>';
        calculateGeneralReport();
        return;
    }

    filteredAppointments.forEach((appointment, index) => {
        const card = document.createElement('div');
        card.classList.add('appointment-card');
        if (appointment.status === 'Concluída') card.classList.add('completed');

        const isCompleted = appointment.status === 'Concluída';
        const badgeClass = isCompleted ? 'badge completed' : 'badge pending';

        card.innerHTML = `
            <div class="card-info">
                <span class="${badgeClass}">${appointment.status}</span>
                <p><strong>Paciente:</strong> ${appointment.patient} (CPF: ${appointment.cpf})</p>
                <p><strong>Contato:</strong> ${appointment.phone} | ${appointment.email}</p>
                <p><strong>Médico:</strong> ${appointment.doctor} (${appointment.specialty})</p>
                <p><strong>Data/Hora:</strong> ${new Date(appointment.date).toLocaleString('pt-BR')}</p>
            </div>
            <div class="actions-group">
                <button class="complete-btn" onclick="toggleStatus(${index})">${isCompleted ? 'Reabrir' : 'Concluir'}</button>
                <button class="report-btn" onclick="generateIndividualReport(${index})">Relatório</button>
                <button class="delete-btn" onclick="deleteAppointment(${index})">Cancelar</button>
            </div>
        `;
        container.appendChild(card);
    });
    calculateGeneralReport();
};

// VALIDAÇÃO E ENVIO DO FORMULÁRIO
form.addEventListener('submit', (event) => {
    event.preventDefault();
    
    const patient = document.getElementById('patient-name').value;
    const cpf = cpfInput.value;
    const phone = phoneInput.value;
    const email = document.getElementById('patient-email').value;
    const doctor = document.getElementById('doctor-name').value;
    const specialty = document.getElementById('specialty').value;
    const date = dateInput.value;

    // 1. Validação Real do CPF
    if (!isValidCPF(cpf)) {
        showNotification('Erro: O CPF informado é inválido!', 'error');
        return;
    }

    // 2. Validação de Data Passada no Servidor/JS
    if (new Date(date).getTime() < Date.now()) {
        showNotification('Erro: Não é permitido agendar em datas passadas!', 'error');
        return;
    }

    // 3. REGRA DE CHOQUE DE HORÁRIOS PARA O MESMO MÉDICO
    const hasConflict = appointments.some(app => 
        app.doctor.toLowerCase() === doctor.toLowerCase() && app.date === date
    );

    if (hasConflict) {
        showNotification(`Erro: O Dr(a). ${doctor} já possui consulta neste exato horário!`, 'error');
        return;
    }

    // Adiciona com o status inicial "Pendente"
    appointments.push({ patient, cpf, phone, email, doctor, specialty, date, status: 'Pendente' });
    saveToStorage();
    renderAppointments();
    form.reset();
    setMinDateRestriction(); // Re-atualiza a trava de data mínima
    showNotification('Consulta agendada com sucesso!', 'success');
});

searchInput.addEventListener('input', (event) => { renderAppointments(event.target.value); });

renderAppointments();