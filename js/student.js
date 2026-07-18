const step1 = document.getElementById('step1');
const step2 = document.getElementById('step2');
const nationalIdInput = document.getElementById('nationalId');
const studentCodeInput = document.getElementById('studentCode');
const verifyBtn = document.getElementById('verifyBtn');
const confirmBtn = document.getElementById('confirmBtn');
const resultSection = document.getElementById('resultSection');
const resultContent = document.getElementById('resultContent');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingText = document.getElementById('loadingText');
const step1Error = document.getElementById('step1Error');
const step2Error = document.getElementById('step2Error');
const nationalIdDisplay = document.getElementById('nationalIdDisplay');
const studentNameDisplay = document.getElementById('studentNameDisplay');
let foundRecords = [];
let currentNationalId = '';

function showToast(msg, type = 'info') {
  const old = document.querySelector('.toast');
  if (old) old.remove();
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 500); }, 3500);
}

function setLoading(show, text) {
  if (text) loadingText.textContent = text;
  loadingOverlay.style.display = show ? 'flex' : 'none';
}

nationalIdInput.addEventListener('input', function () {
  this.value = this.value.replace(/[^\d]/g, '').slice(0, 14);
  this.classList.remove('error');
  step1Error.textContent = '';
});

studentCodeInput.addEventListener('input', function () {
  this.value = this.value.replace(/[^a-zA-Z0-9]/g, '');
  this.classList.remove('error');
  step2Error.textContent = '';
});

// ===== STEP 1 =====
verifyBtn.addEventListener('click', async () => {
  const val = nationalIdInput.value.trim();
  if (!/^\d{14}$/.test(val)) {
    nationalIdInput.classList.add('error');
    step1Error.textContent = 'يجب إدخال 14 رقم باللغة الإنجليزية';
    return;
  }
  setLoading(true, 'جاري التحقق من الرقم القومي...');
  try {
    const results = await fbQuery('nationalId', val);
    setLoading(false);
    if (results.length === 0) {
      nationalIdInput.classList.add('error');
      step1Error.textContent = 'الرقم القومي غير موجود في قاعدة البيانات';
      return;
    }
    foundRecords = results;
    currentNationalId = val;
    nationalIdDisplay.textContent = val;
    studentNameDisplay.textContent = results[0].name || '---';
    step1.style.display = 'none';
    step2.style.display = 'block';
    studentCodeInput.focus();
    showToast('تم التحقق بنجاح', 'success');
  } catch (err) {
    setLoading(false);
    nationalIdInput.classList.add('error');
    step1Error.textContent = 'خطأ في الاتصال: ' + (err.message || '').slice(0, 50);
  }
});

// ===== STEP 2 =====
confirmBtn.addEventListener('click', async () => {
  const code = studentCodeInput.value.trim();
  if (!code || !/^[a-zA-Z0-9]+$/.test(code)) {
    studentCodeInput.classList.add('error');
    step2Error.textContent = 'أدخل كود الطالب باللغة الإنجليزية';
    return;
  }
  setLoading(true, 'جاري التحقق من كود الطالب...');
  try {
    const results = await fbQuery('nationalId', currentNationalId);
    setLoading(false);
    let match = null;
    for (const r of results) {
      if (r.studentCode && r.studentCode.trim().toLowerCase() === code.trim().toLowerCase()) {
        match = r;
        break;
      }
    }
    if (!match) {
      studentCodeInput.classList.add('error');
      step2Error.textContent = 'كود الطالب غير صحيح';
      return;
    }
    studentCodeInput.classList.remove('error');
    step2.style.display = 'none';
    showResult(match);
  } catch (err) {
    setLoading(false);
    studentCodeInput.classList.add('error');
    step2Error.textContent = 'خطأ: ' + (err.message || '').slice(0, 50);
  }
});

// ===== RESULT =====
function showResult(data) {
  resultContent.innerHTML = '';
  const fields = [
    { label: 'الرقم القومي', value: data.nationalId, icon: 'fa-id-card', color: '#3498db' },
    { label: 'اسم الطالب', value: data.name, icon: 'fa-user', color: '#2ecc71' },
    { label: 'حالة الطلب', value: data.requestStatus, icon: 'fa-check-circle', color: '#e67e22' },
    { label: 'مقترح التسجيل', value: data.registrationProposal, icon: 'fa-pen-fancy', color: '#e74c3c' }
  ];
  fields.forEach((f, i) => {
    const card = document.createElement('div');
    card.className = 'field-card';
    card.style.animationDelay = (i * 0.08) + 's';
    card.innerHTML = `
      <div class="field-card-icon" style="background:${f.color}">
        <i class="fas ${f.icon}"></i>
      </div>
      <div class="field-card-body">
        <span class="field-card-label">${f.label}</span>
        <span class="field-card-value">${f.value || '---'}</span>
      </div>`;
    resultContent.appendChild(card);
  });

  const now = new Date();
  document.getElementById('printDate').textContent = now.toLocaleDateString('ar-EG', {
    year: 'numeric', month: 'long', day: 'numeric'
  });

  resultSection.style.display = 'block';
  resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  fireConfetti();
}

function fireConfetti() {
  const colors = ['#0a6b3c', '#d4a017', '#3498db', '#2ecc71', '#9b59b6', '#e67e22', '#e74c3c', '#f1c40f'];
  const shapes = ['■', '●', '▲', '★'];
  for (let i = 0; i < 60; i++) {
    const el = document.createElement('div');
    el.textContent = shapes[Math.floor(Math.random() * shapes.length)];
    el.style.cssText = `position:fixed;z-index:9999;font-size:${Math.random()*14+8}px;color:${colors[Math.floor(Math.random()*colors.length)]};left:${Math.random()*100}vw;top:-20px;pointer-events:none;opacity:${Math.random()*0.5+0.5};animation:confettiFall ${Math.random()*2+2}s ease-out forwards;animation-delay:${Math.random()*0.5}s;`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }
}

function resetSearch() {
  step2.style.display = 'none';
  resultSection.style.display = 'none';
  resultContent.innerHTML = '';
  step1.style.display = 'block';
  nationalIdInput.value = '';
  studentCodeInput.value = '';
  nationalIdInput.classList.remove('error');
  studentCodeInput.classList.remove('error');
  step1Error.textContent = '';
  step2Error.textContent = '';
  foundRecords = [];
  currentNationalId = '';
  nationalIdInput.focus();
}

window.resetSearch = resetSearch;
