const FIREBASE_URL = 'https://studentcreditvet-default-rtdb.firebaseio.com';
const STUDENTS_URL = FIREBASE_URL + '/students.json';

async function fbGetAll() {
  const res = await fetch(FIREBASE_URL + '/students.json');
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  return data ? Object.values(data) : [];
}

async function fbPush(record) {
  const res = await fetch(STUDENTS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(record)
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function fbQuery(field, value) {
  const allData = await fbGetAll();
  return allData.filter(r => String(r[field] || '').trim() === String(value).trim());
}

async function fbDelete(path) {
  const res = await fetch(FIREBASE_URL + path + '.json', { method: 'DELETE' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function fbTestConnection() {
  const steps = [];
  try {
    steps.push('📡 Firebase URL: ' + FIREBASE_URL);

    const res = await fetch(FIREBASE_URL + '/.json?shallow=true');
    if (res.ok) {
      steps.push('✅ الخادم متصل - قاعدة البيانات موجودة');
      const pushRes = await fetch(STUDENTS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ _test: true, _time: Date.now() })
      });
      if (pushRes.ok) {
        const data = await pushRes.json();
        steps.push('✅ الكتابة مسموحة - تم كتابة سجل اختبار');
        if (data && data.name) {
          const delRes = await fetch(FIREBASE_URL + '/students/' + data.name + '.json', { method: 'DELETE' });
          steps.push(delRes.ok ? '✅ الحذف مسموح - تم حذف سجل الاختبار' : '⚠️ فشل حذف سجل الاختبار');
        }
        steps.push('🎉 Firebase يعمل بكفاءة');
        return { connected: true, error: null, steps };
      } else {
        const body = await pushRes.text().catch(() => '');
        steps.push('❌ فشل الكتابة: HTTP ' + pushRes.status + ' - ' + body.slice(0, 80));
        if (pushRes.status === 403) {
          steps.push('⚠️ الحل: Firebase Console → Realtime Database → Rules');
          steps.push('⚠️ والصق القواعد: { "rules": { ".read": true, ".write": true } }');
        }
        return { connected: true, error: 'write_error', steps };
      }
    } else {
      const body = await res.text().catch(() => '');
      steps.push('❌ فشل الاتصال: HTTP ' + res.status + ' - ' + body.slice(0, 80));
      if (res.status === 404) {
        steps.push('⚠️ قاعدة البيانات غير موجودة');
        steps.push('⚠️ الحل: Firebase Console ← Realtime Database ← Create Database');
      } else if (res.status === 403) {
        steps.push('⚠️ صلاحية القراءة مرفوضة - اضبط Rules');
      }
      return { connected: false, error: 'HTTP ' + res.status, steps };
    }
  } catch (err) {
    steps.push('❌ خطأ في الشبكة: ' + err.message);
    steps.push('⚠️ هذا يعني أن المتصفح لا يستطيع الوصول إلى Firebase');
    steps.push('⚠️ جرب: افتح ' + FIREBASE_URL + '/.json مباشرة في المتصفح');
    return { connected: false, error: err.message, steps };
  }
}

// Debug helper - user can paste this in Console (F12)
window.fbDebug = async function() {
  const r = await fbTestConnection();
  console.table(r.steps);
  console.log('Result:', r.connected ? '✅ Connected' : '❌ Failed', r.error || '');
  return r;
};

console.log('🔥 Firebase REST API loaded');
