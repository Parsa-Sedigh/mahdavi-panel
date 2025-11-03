;(function () {
    const qs = new URLSearchParams(location.search);
    function detectSurveyId() {
        const fromQuery = qs.get('surveyId');
        const qNum = fromQuery ? parseInt(fromQuery, 10) : NaN;
        if (Number.isFinite(qNum) && qNum > 0) return qNum;
        const parts = location.pathname.split('/').filter(Boolean);
        const idx = parts.findIndex(p => p.toLowerCase() === 'surveys');
        const idPart = idx >= 0 ? parts[idx + 1] : parts.find(p => /^\d+$/.test(p));
        const pNum = idPart ? parseInt(idPart, 10) : NaN;
        if (Number.isFinite(pNum) && pNum > 0) return pNum;
        const hashMatch = location.hash.match(/(\d+)/);
        const hNum = hashMatch ? parseInt(hashMatch[1], 10) : NaN;
        if (Number.isFinite(hNum) && hNum > 0) return hNum;
        return NaN;
    }
    const surveyId = detectSurveyId();

    const API_BASE = 'http://localhost:3000';

    const participantForm = document.getElementById('participant-form');
    const participantSection = document.getElementById('participant-section');
    const surveySection = document.getElementById('survey-section');
    const questionsList = document.getElementById('questions-list');
    const surveyForm = document.getElementById('survey-form');
    const successSection = document.getElementById('success-section');
    const errorSection = document.getElementById('error-section');
    const errorBox = document.getElementById('error-box');

    const storageKey = (sid) => `survey_submitted_${sid}`;
    console.log('hello')
    function setError(err) {
        errorSection.classList.remove('hidden');
        errorBox.textContent = typeof err === 'string' ? err : (err?.message || JSON.stringify(err, null, 2));
    }

    function clearError() {
        errorSection.classList.add('hidden');
        errorBox.textContent = '';
    }

    function disableAll() {
        participantForm.querySelectorAll('input,button').forEach(el => el.disabled = true);
        surveyForm.querySelectorAll('textarea,input,select,button').forEach(el => el.disabled = true);
    }

    async function fetchQuestions(sid) {
        console.log('[survey] fetching questions for survey', sid);
        const res = await fetch(`${API_BASE}/v1/surveys/${sid}/questions`, { method: 'GET', headers: { 'Accept': 'application/json' } });
        if (!res.ok) {
            const text = await res.text();
            throw new Error(`Failed to load questions (${res.status}): ${text}`);
        }
        return res.json();
    }

    function renderQuestions(questions) {
        questionsList.innerHTML = '';
        if (!Array.isArray(questions) || questions.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'hint';
            empty.textContent = 'سوالی موجود نیست.';
            questionsList.appendChild(empty);
            return;
        }

        questions.forEach((q, idx) => {
            const wrap = document.createElement('div');
            wrap.className = 'question';

            const title = document.createElement('h3');
            title.className = 'question-title';
            title.textContent = q?.title || `سؤال ${idx + 1}`;
            wrap.appendChild(title);

            const name = `question_${q.id}`;
            const type = String(q?.answer_type || q?.question_type || '').toLowerCase();

            if (type === 'quantity') {
                const options = ['1','2','3','4','5'];
                const row = document.createElement('div');
                row.className = 'inline';
                options.forEach(val => {
                    const label = document.createElement('label');
                    label.className = 'inline';
                    const input = document.createElement('input');
                    input.type = 'radio';
                    input.name = name;
                    input.value = val;
                    input.required = true;
                    const span = document.createElement('span');
                    span.textContent = val;
                    label.appendChild(input);
                    label.appendChild(span);
                    row.appendChild(label);
                });
                wrap.appendChild(row);
            } else if (type === 'quality') {
                const options = ['عالی', 'خیلی خوب', 'خوب', 'متوسط'];
                const col = document.createElement('div');
                col.className = 'stack';
                options.forEach(val => {
                    const label = document.createElement('label');
                    const input = document.createElement('input');
                    input.type = 'radio';
                    input.name = name;
                    input.value = val;
                    input.required = true;
                    const span = document.createElement('span');
                    span.textContent = val;
                    label.appendChild(input);
                    label.appendChild(span);
                    col.appendChild(label);
                });
                wrap.appendChild(col);
            } else {
                const input = document.createElement('textarea');
                input.name = name;
                input.placeholder = 'پاسخ شما...';
                wrap.appendChild(input);
            }

            questionsList.appendChild(wrap);
        });
    }

    // Start button flow: render questions on submit
    participantForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearError();

        if (!Number.isFinite(surveyId) || surveyId < 1) {
            setError('شناسه نظرسنجی در آدرس موجود نیست. پارامتر ?surveyId=1 را اضافه کنید.');
            return;
        }

        try {
            // Ensure success message is hidden when starting the survey
            successSection.classList.add('hidden');
            const questions = window.__cachedQuestions || await fetchQuestions(surveyId);
            if (!window.__cachedQuestions) window.__cachedQuestions = questions;
            renderQuestions(questions);
            surveySection.classList.remove('hidden');
            participantForm.querySelectorAll('input').forEach(el => el.readOnly = true);
            participantForm.querySelectorAll('button').forEach(el => el.disabled = true);
        } catch (err) {
            setError(err);
        }
    });

    // no cancel button

    surveyForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearError();

        const formData = new FormData(participantForm);
        const participant = {
            first_name: formData.get('first_name')?.toString().trim() || '',
            last_name: formData.get('last_name')?.toString().trim() || '',
            national_code: formData.get('national_code')?.toString().trim() || '',
            phone_number: formData.get('phone_number')?.toString().trim() || '',
        };

        const answers = [];
        const radioGroups = new Set();
        questionsList.querySelectorAll('input[type="radio"]').forEach((input) => {
            radioGroups.add(input.name);
        });
        radioGroups.forEach((groupName) => {
            const checked = questionsList.querySelector(`input[name="${groupName}"]:checked`);
            const match = groupName.match(/^question_(\d+)$/);
            const qid = match ? parseInt(match[1], 10) : null;
            if (checked && qid != null) {
                answers.push({ question_id: qid, option_val: checked.value });
            }
        });
        questionsList.querySelectorAll('textarea').forEach((ta) => {
            const match = ta.name.match(/^question_(\d+)$/);
            const qid = match ? parseInt(match[1], 10) : null;
            const val = ta.value.trim();
            if (qid != null && val) {
                answers.push({ question_id: qid, option_val: val });
            }
        });

        // Fire-and-forget POST; show success immediately
        fetch(`${API_BASE}/v1/surveys/${surveyId}/results`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ participant, answers }),
            keepalive: true,
        })
            .then(async (res) => {
                if (!res.ok) {
                    const text = await res.text().catch(() => '');
                    console.warn('Submit failed:', res.status, text);
                }
            })
            .catch((err) => console.warn('Submit error:', err));

        localStorage.setItem(storageKey(surveyId), '1');
        disableAll();
        surveySection.classList.add('hidden');
        if (participantSection) participantSection.classList.add('hidden');
        successSection.classList.remove('hidden');
        document.body.classList.add('submitted');
    });

    // Do not auto-show success on page load; only show after a successful submit

    // Trigger questions fetch on page load so an AJAX request always occurs
    if (Number.isFinite(surveyId) && surveyId > 0) {
        fetchQuestions(surveyId)
            .then((qs) => {
                window.__cachedQuestions = qs;
                console.log('[survey] questions cached:', Array.isArray(qs) ? qs.length : qs);
            })
            .catch((err) => {
                console.warn('[survey] prefetch questions failed:', err);
                // don't surface error yet; user may still submit later
            });
    } else {
        console.warn('[survey] invalid or missing surveyId in URL');
    }
})();