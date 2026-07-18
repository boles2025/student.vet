const ADMIN_PASSWORD = 'admin123';

const loginSection = document.getElementById('loginSection');
const adminPanel = document.getElementById('adminPanel');
const loginBtn = document.getElementById('loginBtn');
const passwordInput = document.getElementById('adminPassword');
const loginError = document.getElementById('loginError');

const fileInput = document.getElementById('fileInput');
const fileUploadArea = document.getElementById('fileUploadArea');
const fileInfo = document.getElementById('fileInfo');
const fileName = document.getElementById('fileName');
const fileSize = document.getElementById('fileSize');
const dataPreview = document.getElementById('dataPreview');
const uploadBtn = document.getElementById('uploadBtn');
const uploadProgress = document.getElementById('uploadProgress');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const uploadStats = document.getElementById('uploadStats');
const totalRecords = document.getElementById('totalRecords');
const totalStoredBadge = document.getElementById('totalStoredBadge');
const storedCount = document.getElementById('storedCount');
const storedDataCard = document.getElementById('storedDataCard');
const storedDataContainer = document.getElementById('storedDataContainer');
const viewDataBtn = document.getElementById('viewDataBtn');
const downloadTemplateBtn = document.getElementById('downloadTemplateBtn');
const logoutBtn = document.getElementById('logoutBtn');
const adminFbStatus = document.getElementById('adminFbStatus');
const testFirebaseBtn = document.getElementById('testFirebaseBtn');
const firebaseTestResult = document.getElementById('firebaseTestResult');

let parsedData = [];
let storedDataVisible = false;

(async function checkConnection() {
  const { connected, error, steps } = await fbTestConnection();
  if (connected) {
    adminFbStatus.textContent = '✓ متصل بقاعدة البيانات';
    adminFbStatus.className = 'fb-status connected';
  } else {
    adminFbStatus.textContent = '✗ غير متصل: ' + (error === 'write_denied' ? 'صلاحية الكتابة مرفوضة' : error === 'database_not_found' ? 'القاعدة غير موجودة' : error || 'خطأ');
    adminFbStatus.className = 'fb-status disconnected';
  }
  // Log details
  if (steps) steps.forEach(s => console.log('🔥', s));
})();

function showToast(message, type = 'info') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 500);
  }, 3500);
}

loginBtn.addEventListener('click', function() {
  const password = passwordInput.value.trim();
  if (password === ADMIN_PASSWORD) {
    loginSection.style.display = 'none';
    adminPanel.classList.add('show');
    showToast('تم تسجيل الدخول بنجاح', 'success');
    loadTotalCount();
  } else {
    loginError.classList.add('show');
    passwordInput.classList.add('error');
    passwordInput.value = '';
    passwordInput.focus();
    setTimeout(() => {
      loginError.classList.remove('show');
      passwordInput.classList.remove('error');
    }, 3000);
  }
});

passwordInput.addEventListener('keypress', function(e) {
  if (e.key === 'Enter') loginBtn.click();
});

passwordInput.addEventListener('input', function() {
  this.classList.remove('error');
  loginError.classList.remove('show');
});

const togglePassword = document.getElementById('togglePassword');
togglePassword.addEventListener('click', function() {
  const type = passwordInput.type === 'password' ? 'text' : 'password';
  passwordInput.type = type;
  this.classList.toggle('fa-eye');
  this.classList.toggle('fa-eye-slash');
});

fileUploadArea.addEventListener('click', () => fileInput.click());

fileUploadArea.addEventListener('dragover', function(e) {
  e.preventDefault();
  this.classList.add('dragover');
});

fileUploadArea.addEventListener('dragleave', function() {
  this.classList.remove('dragover');
});

fileUploadArea.addEventListener('drop', function(e) {
  e.preventDefault();
  this.classList.remove('dragover');
  if (e.dataTransfer.files.length > 0) {
    fileInput.files = e.dataTransfer.files;
    handleFile(e.dataTransfer.files[0]);
  }
});

fileInput.addEventListener('change', function() {
  if (this.files.length > 0) handleFile(this.files[0]);
});

function handleFile(file) {
  const ext = file.name.match(/\.(xlsx|xls|csv)$/i);
  if (!ext) {
    showToast('يرجى رفع ملف Excel بصيغة .xlsx أو .xls أو .csv', 'error');
    return;
  }

  fileInfo.classList.add('show');
  fileName.textContent = file.name;
  fileSize.textContent = formatFileSize(file.size);

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

      if (jsonData.length === 0) {
        showToast('الملف فارغ أو لا يحتوي على بيانات', 'error');
        return;
      }

      parsedData = parseExcelData(jsonData);

      if (parsedData.length === 0) {
        showToast('لم يتم العثور على أعمدة صالحة', 'error');
        return;
      }

      displayPreview(parsedData);
      updateStats(parsedData.length);
      uploadBtn.disabled = false;
      showToast(`تم قراءة ${parsedData.length} سجل بنجاح`, 'success');
    } catch (err) {
      console.error('Parse error:', err);
      showToast('حدث خطأ أثناء قراءة الملف', 'error');
    }
  };
  reader.readAsArrayBuffer(file);
}

const COLUMN_MAP = {
  'الرقم القومي': 'nationalId',
  'كود الطالب': 'studentCode',
  'اسم الطالب': 'name',
  'حالة الطلب': 'requestStatus',
  'مقترح التسجيل': 'registrationProposal'
};

function parseExcelData(jsonData) {
  const rows = [];
  for (const row of jsonData) {
    const mapped = {};
    let valid = false;

    for (const [arabic, english] of Object.entries(COLUMN_MAP)) {
      let value = '';
      if (row[arabic] !== undefined && row[arabic] !== null && row[arabic] !== '') {
        value = String(row[arabic]).trim();
      }
      if (english === 'nationalId' && value) {
        value = value.replace(/\D/g, '');
        if (value.length > 0) value = value.padStart(14, '0').slice(-14);
      }
      mapped[english] = value;
      if (english === 'nationalId' && value.length === 14) valid = true;
    }

    if (valid) rows.push(mapped);
  }
  return rows;
}

function displayPreview(data) {
  dataPreview.style.display = 'block';
  dataPreview.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'admin-table-wrapper';
  const table = document.createElement('table');
  table.className = 'admin-table';
  table.innerHTML = `
    <thead><tr>
      <th>#</th><th>الرقم القومي</th><th>كود الطالب</th>
      <th>اسم الطالب</th><th>حالة الطلب</th><th>مقترح التسجيل</th>
    </tr></thead>
    <tbody>
      ${data.slice(0, 50).map((row, i) => `
        <tr>
          <td class="row-num">${i + 1}</td>
          <td>${row.nationalId}</td>
          <td>${row.studentCode}</td>
          <td>${row.name || '---'}</td>
          <td>${row.requestStatus || '---'}</td>
          <td>${row.registrationProposal || '---'}</td>
        </tr>
      `).join('')}
    </tbody>`;
  container.appendChild(table);
  if (data.length > 50) {
    const note = document.createElement('p');
    note.style.cssText = 'color:#888;text-align:center;margin-top:10px;font-size:0.9em;';
    note.textContent = `عرض أول 50 سجل من أصل ${data.length} سجل`;
    container.appendChild(note);
  }
  dataPreview.appendChild(container);
}

function updateStats(count) {
  uploadStats.style.display = 'flex';
  totalRecords.textContent = count;
}

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' بايت';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' كيلوبايت';
  return (bytes / 1048576).toFixed(1) + ' ميجابايت';
}

uploadBtn.addEventListener('click', async function() {
  if (parsedData.length === 0) {
    showToast('لا توجد بيانات للرفع', 'error');
    return;
  }

  this.classList.add('loading');
  this.disabled = true;
  uploadProgress.classList.add('show');
  progressFill.style.width = '0%';
  progressText.textContent = 'بدء رفع البيانات...';

  try {
    const total = parsedData.length;
    let uploaded = 0;

    for (const row of parsedData) {
      await fbPush(row);
      uploaded++;
      const pct = Math.round((uploaded / total) * 100);
      progressFill.style.width = pct + '%';
      progressText.textContent = `جاري الرفع... ${uploaded} من ${total} (${pct}%)`;
    }

    progressFill.style.width = '100%';
    progressText.textContent = `✅ تم رفع ${total} سجل بنجاح`;
    showToast(`تم رفع ${total} سجل إلى Firebase بنجاح`, 'success');
    loadTotalCount();

    const verify = await fbGetAll();
    if (verify.length === 0) {
      progressFill.style.width = '50%';
      progressText.textContent = '⚠️ الرفع تم ولكن قاعدة البيانات فارغة - تحقق من الصلاحيات';
      showToast('البيانات غير موجودة في Firebase، تحقق من Rules', 'error');
    } else {
      progressText.textContent = `✅ تم رفع ${total} سجل - إجمالي المخزن: ${verify.length}`;
    }
  } catch (err) {
    console.error('❌ Upload error:', err);
    progressFill.style.width = '0%';
    if (err.message.includes('403')) {
      progressText.textContent = '⚠️ صلاحية الرفع مرفوضة - اضبط قواعد Firebase';
      showToast('اذهب إلى Firebase Console > Realtime Database > Rules واجعل read + write = true', 'error');
    } else {
      progressText.textContent = '❌ فشل الرفع: ' + (err.message || 'خطأ');
      showToast('حدث خطأ أثناء رفع البيانات', 'error');
    }
  } finally {
    this.classList.remove('loading');
    this.disabled = false;
  }
});

logoutBtn.addEventListener('click', function() {
  adminPanel.classList.remove('show');
  loginSection.style.display = 'block';
  passwordInput.value = '';
  passwordInput.classList.remove('error');
  loginError.classList.remove('show');
  dataPreview.style.display = 'none';
  dataPreview.innerHTML = '';
  uploadProgress.classList.remove('show');
  uploadStats.style.display = 'none';
  fileInfo.classList.remove('show');
  uploadBtn.disabled = true;
  parsedData = [];
  storedDataCard.style.display = 'none';
  storedDataVisible = false;
  showToast('تم تسجيل الخروج بنجاح', 'info');
});

downloadTemplateBtn.addEventListener('click', function() {
  const wb = XLSX.utils.book_new();
  const template = [
    { 'الرقم القومي': '29801011234567', 'كود الطالب': 'CS2024001', 'اسم الطالب': 'أحمد محمد علي', 'حالة الطلب': 'مقبول', 'مقترح التسجيل': 'الهندسة' },
    { 'الرقم القومي': '29801021234568', 'كود الطالب': 'CS2024002', 'اسم الطالب': 'محمد أحمد حسن', 'حالة الطلب': 'مقبول', 'مقترح التسجيل': 'الطب' },
    { 'الرقم القومي': '29801031234569', 'كود الطالب': 'CS2024003', 'اسم الطالب': 'علي حسن محمود', 'حالة الطلب': 'معلق', 'مقترح التسجيل': 'الصيدلة' }
  ];
  const ws = XLSX.utils.json_to_sheet(template);
  ws['!cols'] = [{ wch: 20 }, { wch: 18 }, { wch: 22 }, { wch: 15 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, ws, 'نموذج البيانات');
  XLSX.writeFile(wb, 'نموذج_بيانات_الطلاب.xlsx');
  showToast('تم تحميل النموذج بنجاح', 'success');
});

viewDataBtn.addEventListener('click', function() {
  storedDataVisible = !storedDataVisible;
  if (storedDataVisible) {
    storedDataCard.style.display = 'block';
    loadStoredData();
    viewDataBtn.innerHTML = '<i class="fas fa-eye-slash"></i> إخفاء البيانات';
  } else {
    storedDataCard.style.display = 'none';
    viewDataBtn.innerHTML = '<i class="fas fa-database"></i> عرض البيانات المخزنة';
  }
});

async function loadStoredData() {
  storedDataContainer.innerHTML = '<div class="loading-state" style="padding:20px;"><div class="spinner-lg"></div><p style="color:#aaa;">جاري تحميل البيانات...</p></div>';
  try {
    const dataList = await fbGetAll();
    if (dataList.length === 0) {
      storedDataContainer.innerHTML = '<div style="text-align:center;padding:30px;"><i class="fas fa-inbox" style="font-size:3em;color:#555;margin-bottom:15px;"></i><p style="color:#888;">لا توجد بيانات مخزنة حالياً</p></div>';
      storedCount.textContent = '0';
      totalStoredBadge.style.display = 'none';
      return;
    }
    storedCount.textContent = dataList.length;
    totalStoredBadge.style.display = 'inline-flex';

    const rows = dataList.slice(0, 100).map((row, i) => `
      <tr>
        <td class="row-num">${i + 1}</td>
        <td>${row.nationalId || '---'}</td>
        <td>${row.studentCode || '---'}</td>
        <td>${row.name || '---'}</td>
        <td>${row.requestStatus || '---'}</td>
        <td>${row.registrationProposal || '---'}</td>
      </tr>
    `).join('');

    let html = `<div class="admin-table-wrapper"><table class="admin-table">
      <thead><tr><th>#</th><th>الرقم القومي</th><th>كود الطالب</th><th>اسم الطالب</th><th>حالة الطلب</th><th>مقترح التسجيل</th></tr></thead>
      <tbody>${rows}</tbody></table>`;
    if (dataList.length > 100) {
      html += `<p style="color:#888;text-align:center;margin-top:10px;font-size:0.9em;">عرض أول 100 سجل من أصل ${dataList.length} سجل</p>`;
    }
    html += `</div>`;
    storedDataContainer.innerHTML = html;
  } catch (err) {
    console.error('Load error:', err);
    storedDataContainer.innerHTML = '<div style="text-align:center;padding:30px;"><i class="fas fa-exclamation-triangle" style="font-size:2.5em;color:#e74c3c;margin-bottom:15px;"></i><p style="color:#e74c3c;">خطأ في تحميل البيانات</p></div>';
  }
}

async function loadTotalCount() {
  try {
    const dataList = await fbGetAll();
    storedCount.textContent = dataList.length;
    totalStoredBadge.style.display = dataList.length > 0 ? 'inline-flex' : 'none';
  } catch (err) {
    console.error('Count error:', err);
  }
}

testFirebaseBtn.addEventListener('click', async function() {
  firebaseTestResult.style.display = 'block';
  firebaseTestResult.innerHTML = '<div style="text-align:center;padding:20px;"><div class="spinner" style="width:32px;height:32px;margin:0 auto 12px;border-width:3px;border-color:rgba(255,255,255,0.12);border-top-color:var(--gold);"></div><p style="color:#aaa;">جاري الاختبار...</p></div>';

  const { steps } = await fbTestConnection();

  firebaseTestResult.innerHTML = '<div style="background:rgba(255,255,255,0.05);border-radius:10px;padding:15px;text-align:right;direction:rtl;">' +
    steps.map(s => {
      const color = s.includes('✅') ? '#2ecc71' : s.includes('❌') ? '#e74c3c' : s.includes('⚠️') ? '#f39c12' : '#aaa';
      return '<div style="padding:5px 0;font-size:0.88em;color:' + color + ';border-bottom:1px solid rgba(255,255,255,0.03);">' + s + '</div>';
    }).join('') + '</div>';
});
