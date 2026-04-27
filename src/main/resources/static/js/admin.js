// admin.js - Handles Admin Dashboard logic matching the new UI designs (Images 16-25)

const API_BASE = '/api';
let courses = [];
let pendingSections = [{id: 1}];
let pendingQuestions = [{id: 1}];
let currentViewingCourseId = null;
let currentAdminId = localStorage.getItem('userId');

let studentProgress = [];
let editingCourseId = null;

// Tab Navigation
async function showTab(tabId, title) {
    document.querySelectorAll('.tab-content').forEach(el => el.style.display = 'none');
    document.getElementById('homeView').style.display = 'none';
    
    document.getElementById('mainTopbar').style.display = 'none';
    document.getElementById('subViewTopbar').style.display = 'flex';
    document.getElementById('subViewTitle').textContent = title;
    document.getElementById('subViewActions').style.display = 'none';

    if (tabId === 'course-list') {
        document.getElementById('courseListTableContainer').innerHTML = 'Loading...';
        await loadCourses();
        renderCourseList(courses);
    } else if (tabId === 'student-progress') {
        document.getElementById('studentTableBody').innerHTML = 'Loading...';
        document.getElementById('emptyStudentState').style.display = 'none';
        await loadStudentProgress();
        renderStudentProgress();
    } else if (tabId === 'add-course') {
        if (title !== 'Edit Course') {
            editingCourseId = null;
            pendingSections = [{id: 1}];
            pendingQuestions = [{id: 1}];
            document.getElementById('courseName').value = '';
            document.getElementById('courseDesc').value = '';
        }
        renderSectionsForm();
        renderQuestionsForm();
    }

    document.getElementById(tabId).style.display = 'block';
}

function showHome() {
    document.querySelectorAll('.tab-content').forEach(el => el.style.display = 'none');
    document.getElementById('subViewTopbar').style.display = 'none';
    
    document.getElementById('mainTopbar').style.display = 'flex';
    document.getElementById('homeView').style.display = 'block';
}

function goBackAdmin() {
    if (document.getElementById('course-details-view').style.display === 'block') {
        showTab('course-list', 'Course List');
    } else if (document.getElementById('student-details-view').style.display === 'block') {
        showTab('student-progress', 'Student Progress');
    } else if (document.getElementById('add-course').style.display === 'block') {
        showHome();
    } else {
        showHome();
    }
}

function showNotification(message, type = 'success') {
    const notif = document.getElementById('notification');
    notif.textContent = message;
    notif.className = `notification show ${type}`;
    setTimeout(() => {
        notif.classList.remove('show');
    }, 3000);
}

/* === API Logic === */
async function loadCourses() {
    try {
        const res = await fetch(`${API_BASE}/courses`);
        courses = await res.json();
    } catch (err) {
        console.error("Error loading courses", err);
    }
}

async function loadStudentProgress() {
    studentProgress = [];
    try {
        const [usersRes, enrollmentsRes] = await Promise.all([
            fetch(`${API_BASE}/users/students`),
            fetch(`${API_BASE}/enrollments/all`)
        ]);

        if (!usersRes.ok || !enrollmentsRes.ok) {
            console.error('Student progress API failed', usersRes.status, enrollmentsRes.status);
            return;
        }
       
        const students = await usersRes.json();
        const enrollments = await enrollmentsRes.json();
        
        let studentMap = {};
        students.forEach(s => {
            studentMap[s.id] = {
                student: s,
                enrollments: []
            };
        });
        
        enrollments.forEach(en => {
            if(!en.student) return;
            let sId = en.student.id;
            if(studentMap[sId]) {
                studentMap[sId].enrollments.push(en);
            }
        });
        
        studentProgress = Object.values(studentMap).map(sData => {
            let sName = sData.student.firstName + ' ' + (sData.student.lastName||'');
            return {
                id: sData.student.id,
                name: sName,
                email: sData.student.email || 'N/A',
                enrollments: sData.enrollments,
                totalCourses: sData.enrollments.length
            };
        });
    } catch (err) {
        console.error("Error loading enrollments", err);
    }
}

/* === Add Course Logic (Images 21 & 23) === */
function scrapeSectionsState() {
    let parsedSections = [];
    document.querySelectorAll('.secBoxWrapper').forEach((el, index) => {
        let sName = el.querySelector('.secNameUI').value || '';
        let fileInput = el.querySelector('.secPPTUI');
        let sFileUrl = fileInput ? fileInput.getAttribute('data-existing-url') : '';
        let sFileLabel = el.querySelector('.fileText').innerText;
        let sFile = sFileUrl || ((sFileLabel === 'Choose PDF file' || sFileLabel === '') ? '' : sFileLabel);
        const durationInput = el.querySelector('.secDurationUI');
        let sDuration = durationInput ? parseInt(durationInput.value, 10) : NaN;
        if (!sDuration || sDuration <= 0) {
            sDuration = pendingSections[index]?.durationMins || 5;
        }
        parsedSections.push({ id: pendingSections[index]?.id || index+1, name: sName, fileName: sFile, durationMins: sDuration });
    });
    pendingSections = parsedSections;
}

function removeSectionUi(idx) {
    scrapeSectionsState();
    pendingSections.splice(idx, 1);
    renderSectionsForm();
}

function renderSectionsForm() {
    const cont = document.getElementById('sectionsContainer');
    cont.innerHTML = '';
    pendingSections.forEach((sec, idx) => {
        let div = document.createElement('div');
        div.className = 'grouped-box secBoxWrapper';
        div.innerHTML = `
            ${idx > 0 ? `<button class="btn-remove" onclick="removeSectionUi(${idx})">&times;</button>` : ''}
            <label class="form-label">Section ${idx+1} <span style="color: red;">*</span></label>
            <input type="text" class="form-input secNameUI" placeholder="Section title" value="${sec.name || ''}" required>
            <label class="form-label" style="margin-top:15px;">Section Duration (minutes) <span style="color: red;">*</span></label>
            <input type="number" class="form-input secDurationUI" placeholder="e.g. 5" min="1" value="${sec.durationMins || 5}" required>
            <label class="form-label" style="margin-top:15px;">Upload PDF <span style="color: red;">*</span></label>
            <label class="custom-file-upload">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
                <span class="fileText">${sec.fileName ? sec.fileName.substring(sec.fileName.lastIndexOf('/') + 1) : 'Choose PDF file'}</span>
                <input type="file" class="secPPTUI" accept=".pdf" onchange="uploadFileOnChange(this, ${idx})" data-existing-url="${sec.fileName || ''}" required>
            </label>
        `;
        cont.appendChild(div);
    });
}

async function uploadFileOnChange(inputElement, index) {
    if (inputElement.files.length === 0) return;
    
    let file = inputElement.files[0];
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        alert("Only PDF files are allowed.");
        inputElement.value = "";
        return;
    }
    if (file.size > 50 * 1024 * 1024) {
        alert("Max file size allowed is 50MB.");
        inputElement.value = "";
        return;
    }
    
    let fileText = inputElement.previousElementSibling;
    fileText.innerText = "Uploading...";
    fileText.style.color = '#A0AEC0';
    
    let formData = new FormData();
    formData.append('file', file);
    
    try {
        let uploadRes = await fetch(`${API_BASE}/files/upload`, {
            method: 'POST',
            body: formData
        });
        if (uploadRes.ok) {
            let data = await uploadRes.json();
            let fileUrl = data.url;
            
            fileText.innerText = `${file.name} (Uploaded)`;
            fileText.style.color = '#48BB78';
            inputElement.parentElement.style.borderColor = '#48BB78';
            inputElement.parentElement.style.color = '#48BB78';
            inputElement.setAttribute('data-existing-url', fileUrl);
            
            pendingSections[index].fileName = fileUrl;
        } else {
            alert(`PDF upload failed (${uploadRes.status}).`);
            fileText.innerText = "Upload Failed";
            fileText.style.color = '#E53E3E';
            inputElement.value = "";
        }
    } catch (err) {
        console.error("File upload network error:", err);
        alert("PDF upload failed due to a network error.");
        fileText.innerText = "Network Error";
        fileText.style.color = '#E53E3E';
        inputElement.value = "";
    }
}

function addSectionUi() {
    scrapeSectionsState();
    pendingSections.push({id: pendingSections.length ? Math.max(...pendingSections.map(s => s.id)) + 1 : 1});
    renderSectionsForm();
}

function scrapeQuestionsState() {
    let parsedQuestions = [];
    document.querySelectorAll('.qBoxWrapper').forEach((el, index) => {
        let qTitle = el.querySelector('.qTitleUI').value || '';
        let qGrp = el.querySelectorAll('input[type="radio"]');
        let correctGrp = 'A';
        qGrp.forEach(r => { if(r.checked) correctGrp = r.value; });

        let a = el.querySelector('.qOptA').value || '';
        let b = el.querySelector('.qOptB').value || '';
        let c = el.querySelector('.qOptC').value || '';
        let d = el.querySelector('.qOptD').value || '';

        parsedQuestions.push({ 
            id: pendingQuestions[index]?.id || index+1, 
            text: qTitle, a, b, c, d, correct: correctGrp 
        });
    });
    pendingQuestions = parsedQuestions;
}

function removeQuestionUi(idx) {
    scrapeQuestionsState();
    pendingQuestions.splice(idx, 1);
    renderQuestionsForm();
}

function renderQuestionsForm() {
    const cont = document.getElementById('questionsContainer');
    cont.innerHTML = '';
    pendingQuestions.forEach((q, idx) => {
        let div = document.createElement('div');
        div.className = 'grouped-box qBoxWrapper';
        div.innerHTML = `
            ${idx > 0 ? `<button class="btn-remove" onclick="removeQuestionUi(${idx})">&times;</button>` : ''}
            <label class="form-label">Question ${idx+1}</label>
            <input type="text" class="form-input qTitleUI" placeholder="Enter question ${idx+1}" value="${q.text || ''}">
            
            <div class="question-grid">
                <div class="option-wrap">
                    <input type="radio" name="q${q.id}ans" value="A" ${q.correct === 'A' ? 'checked' : (!q.correct && idx === 0 ? 'checked' : '')}>
                    <input type="text" class="form-input qOptA" placeholder="Option 1" style="margin:0;" value="${q.a || ''}">
                </div>
                <div class="option-wrap">
                    <input type="radio" name="q${q.id}ans" value="B" ${q.correct === 'B' ? 'checked' : ''}>
                    <input type="text" class="form-input qOptB" placeholder="Option 2" style="margin:0;" value="${q.b || ''}">
                </div>
                <div class="option-wrap">
                    <input type="radio" name="q${q.id}ans" value="C" ${q.correct === 'C' ? 'checked' : ''}>
                    <input type="text" class="form-input qOptC" placeholder="Option 3" style="margin:0;" value="${q.c || ''}">
                </div>
                <div class="option-wrap">
                    <input type="radio" name="q${q.id}ans" value="D" ${q.correct === 'D' ? 'checked' : ''}>
                    <input type="text" class="form-input qOptD" placeholder="Option 4" style="margin:0;" value="${q.d || ''}">
                </div>
            </div>
            <span class="form-hint" style="margin-top:10px;">Select the radio button next to the correct answer</span>
        `;
        cont.appendChild(div);
    });
}

function addQuestionUi() {
    scrapeQuestionsState();
    if (pendingQuestions.length >= 10) {
        alert('You can add a maximum of 10 questions.');
        return;
    }
    pendingQuestions.push({id: pendingQuestions.length ? Math.max(...pendingQuestions.map(q => q.id)) + 1 : 1});
    renderQuestionsForm();
}

async function saveCourseUi() {
    const name = document.getElementById('courseName').value.trim();
    const desc = document.getElementById('courseDesc').value.trim();

    if (!name) {
        const errorDiv = document.getElementById('courseError');
        errorDiv.textContent = "Course Title is required.";
        errorDiv.style.display = 'block';
        document.getElementById('courseName').focus();
        return;
    }

    if (!desc) {
        const errorDiv = document.getElementById('courseError');
        errorDiv.textContent = "Course Description is required.";
        errorDiv.style.display = 'block';
        document.getElementById('courseDesc').focus();
        return;
    }

    let parsedSections = [];
    const secBoxWrappers = document.querySelectorAll('.secBoxWrapper');
    // Course duration is calculated as sum of all section durations
    for (let el of secBoxWrappers) {
        let sName = el.querySelector('.secNameUI').value.trim() || 'Untitled Section';
        let fileInput = el.querySelector('.secPPTUI');
        let fileUrl = fileInput.getAttribute('data-existing-url') || null;

        if (!sName) {
            const errorDiv = document.getElementById('courseError');
            errorDiv.textContent = "Section name is required for all sections.";
            errorDiv.style.display = 'block';
            el.querySelector('.secNameUI').focus();
            return;
        }

        const sectionDurationInput = el.querySelector('.secDurationUI');
        const sectionDuration = sectionDurationInput ? parseInt(sectionDurationInput.value, 10) : null;
        if (!sectionDuration || sectionDuration < 1) {
            const errorDiv = document.getElementById('courseError');
            errorDiv.textContent = "Duration must be at least 1.";
            errorDiv.style.display = 'block';
            sectionDurationInput.focus();
            return;
        }

        if (!fileUrl) {
            const errorDiv = document.getElementById('courseError');
            errorDiv.textContent = "PDF file is required for all sections. Please wait for upload to complete.";
            errorDiv.style.display = 'block';
            fileInput.focus();
            return;
        }

        parsedSections.push({ name: sName, fileName: fileUrl, durationMins: sectionDuration });
    }

    let parsedQuestions = [];
    document.querySelectorAll('.qBoxWrapper').forEach(el => {
        let qTitle = el.querySelector('.qTitleUI').value || 'Untitled Question';
        let qGrp = el.querySelectorAll('input[type="radio"]');
        let correctGrp = 'A';
        qGrp.forEach(r => { if (r.checked) correctGrp = r.value; });

        let a = el.querySelector('.qOptA').value || 'Option 1';
        let b = el.querySelector('.qOptB').value || 'Option 2';
        let c = el.querySelector('.qOptC').value || 'Option 3';
        let d = el.querySelector('.qOptD').value || 'Option 4';

        parsedQuestions.push({ text: qTitle, a, b, c, d, correct: correctGrp });
    });

    if (parsedQuestions.length !== 10) {
        const errorDiv = document.getElementById('courseError');
        errorDiv.textContent = "Course must contain exactly 10 assessment questions.";
        errorDiv.style.display = 'block';
        return;
    }

    const newCourse = {
        name,
        desc,
        createdBy: currentAdminId,
        sections: parsedSections,
        questions: parsedQuestions
    };
    
    try {
        let method = editingCourseId ? 'PUT' : 'POST';
        let url = editingCourseId ? `${API_BASE}/courses/${editingCourseId}` : `${API_BASE}/courses`;
        
        const res = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newCourse)
        });

        if (res.ok) {
            showNotification(editingCourseId ? "Course updated successfully" : "Course saved successfully");
            editingCourseId = null;
            showTab('course-list', 'Course List');
        } else {
            let errorText = "Error saving course";
            try {
                const errJson = await res.json();
                if (errJson.message) errorText = errJson.message;
            } catch (e) {}
            const errorDiv = document.getElementById('courseError');
            errorDiv.textContent = errorText;
            errorDiv.style.display = 'block';
            window.scrollTo(0, document.body.scrollHeight);
        }
    } catch (e) {
        console.error(e);
        const errorDiv = document.getElementById('courseError');
        errorDiv.textContent = "Network error occurred.";
        errorDiv.style.display = 'block';
    }
}

/* === Course List View (Image 24) === */
function renderCourseList(listData) {
    const container = document.getElementById('courseListTableContainer');
    const emptyState = document.getElementById('emptyCourseState');
    container.innerHTML = '';

    if (listData.length === 0) {
        emptyState.style.display = 'block';
    } else {
        emptyState.style.display = 'none';
        
        listData.forEach(c => {
            const div = document.createElement('div');
            div.className = 'course-item';
            div.style.cursor = 'pointer';
            div.onclick = () => viewCourseDetails(c.id);
            
            div.innerHTML = `
                <div class="course-header" style="display:flex; justify-content:space-between; align-items:center;">
                    <div class="icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="14" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/><path d="M8 7v4"/><path d="M12 7v4"/><path d="M16 7v4"/></svg>
                    </div>
                </div>
                <h3 style="font-size:18px; margin-bottom:10px;">${c.name}</h3>
                <p style="color:var(--text-muted); font-size:15px; margin-bottom:15px; line-height:1.4;">${c.description || ''}</p>
                <div class="course-details-row">
                    <span style="display:flex; align-items:center; gap:5px;">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                        ${c.durationMins || 0} mins
                    </span>
                    <span>${c.sections ? c.sections.length : 0} sections</span>
                </div>
            `;
            container.appendChild(div);
        });
    }
}

function searchAdminCourses(e) {
    const val = e.target.value.toLowerCase();
    const filtered = courses.filter(c => c.name.toLowerCase().includes(val) || (c.description ? c.description.toLowerCase().includes(val) : false));
    renderCourseList(filtered);
}

function triggerSearchBar(inputId, searchFnName) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const fn = window[searchFnName];
    if (typeof fn === 'function') {
        fn({ target: input });
    }
}

/* === Course Details View (Image 22) === */
function viewCourseDetails(id) {
    const c = courses.find(cc => cc.id === id);
    if (!c) return;
    currentViewingCourseId = id;

    document.querySelectorAll('.tab-content').forEach(el => el.style.display = 'none');
    document.getElementById('course-details-view').style.display = 'block';

    document.getElementById('subViewTitle').textContent = c.name;
    document.getElementById('subViewActions').style.display = 'flex';
    document.getElementById('subViewActions').innerHTML = `
        <button class="btn-outline" style="width: 100px; justify-content: center; background:#2B6CB0; border:none; border-radius: 8px; padding: 6px 15px; font-size: 15px !important; font-weight:600; display:flex; align-items:center; gap:5px; color: white; cursor: pointer;" onclick="editCourse()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            Edit
        </button>
        <button class="btn-primary" style="width: 100px; justify-content: center; background:red !important; border:none; border-radius: 8px; padding: 6px 15px; font-size: 15px !important; font-weight:600; display:flex; align-items:center; gap:5px; color: white; cursor: pointer;" onclick="confirmDelete()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            Delete
        </button>
    `;

    document.getElementById('cdTitle').textContent = c.name;
    document.getElementById('cdDesc').textContent = c.description || '';
    document.getElementById('cdTime').innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-3px; margin-right:5px;"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> ${c.durationMins || 0} mins`;
    document.getElementById('cdSecs').textContent = `${c.sections ? c.sections.length : 0} sections`;
    document.getElementById('cdAsses').textContent = `${c.questions ? c.questions.length : 0} assessments questions`;

    const secList = document.getElementById('cdSectionsList');
    secList.innerHTML = '';
    if (c.sections) {
        c.sections.forEach((sec, idx) => {
            const fileName = sec.pptUrl ? sec.pptUrl.substring(sec.pptUrl.lastIndexOf('/') + 1) : 'PPT';
            const d = document.createElement('div');
            d.style = "background:white; border:1px solid #CBD5E0; border-radius:12px; padding:12px 20px; margin-bottom:10px; display:flex; justify-content:space-between; font-weight:500; font-size:15px;";
            d.innerHTML = `<span>${idx+1}. ${sec.name}</span><span style="color:#718096; font-weight:400;">${fileName}</span>`;
            secList.appendChild(d);
        });
    }

    const assesList = document.getElementById('cdAssessmentsList');
    assesList.innerHTML = '';
    
    // Bubble UI matching exact Image 22
    if (c.questions) {
        c.questions.forEach((q, idx) => {
            const d = document.createElement('div');
            d.className = 'grouped-box';
            
            let buildOptions = '';
            ['A','B','C','D'].forEach(k => {
                let label = q['option' + k] || '';
                let dotColor = (q.correctOption === k) ? '#48BB78' : '#CBD5E0';
                buildOptions += `
                    <div style="display:flex; align-items:center; gap:10px;">
                        <div style="width:12px; height:12px; border-radius:50%; background:${dotColor};"></div>
                        <div style="border:1px solid #CBD5E0; border-radius:8px; padding:10px 15px; width:100%; color:#4A5568;">${label}</div>
                    </div>
                `;
            });

            d.innerHTML = `
                <div style="color:#4A5568; font-size:14px; margin-bottom:5px;">Question ${idx+1}</div>
                <div style="border:1px solid #718096; border-radius:8px; padding:15px 20px; font-weight:500; font-size:16px; margin-bottom:20px;">
                    ${q.questionText}
                </div>
                <div class="question-grid">
                    ${buildOptions}
                </div>
            `;
            assesList.appendChild(d);
        });
    }
}

function editCourse() {
    editCourseAction(currentViewingCourseId);
}

function editCourseAction(id) {
    const c = courses.find(cc => cc.id === id);
    if (!c) return;
    editingCourseId = id;
    
    document.getElementById('courseName').value = c.name || '';
    document.getElementById('courseDesc').value = c.description || '';
    
    pendingSections = c.sections && c.sections.length > 0 ? c.sections.map((s, idx) => ({
        id: idx + 1,
        name: s.name,
        fileName: s.pptUrl || 'Choose PDF file',
        durationMins: s.durationMins
    })) : [{id: 1}];
    
    pendingQuestions = c.questions && c.questions.length > 0 ? c.questions.map((q, idx) => ({
        id: idx + 1,
        text: q.questionText,
        a: q.optionA,
        b: q.optionB,
        c: q.optionC,
        d: q.optionD,
        correct: q.correctOption
    })) : [{id: 1}];
    
    showTab('add-course', 'Edit Course');
}

let courseToDeleteId = null;
function confirmDelete() {
    const c = courses.find(cc => cc.id === currentViewingCourseId);
    courseToDeleteId = currentViewingCourseId;
    document.getElementById('customModalBody').innerHTML = `Are you sure you want to delete<br>"${c.name}"?`;
    document.getElementById('customModal').style.display = 'flex';
}

function closeModal() {
    document.getElementById('customModal').style.display = 'none';
    courseToDeleteId = null;
}

document.getElementById('customModalConfirmBtn').addEventListener('click', async () => {
    if (courseToDeleteId) {
        try {
            await fetch(`${API_BASE}/courses/${courseToDeleteId}`, {
                method: 'DELETE'
            });
            closeModal();
            showNotification("Course deleted successfully");
            showTab('course-list', 'Course List');
        } catch(e) {
            alert("Error deleting course");
        }
    }
});

/* === Student Progress Table (Image 25) === */
function renderStudentProgress() {
    const tbody = document.getElementById('studentTableBody');
    tbody.innerHTML = '';
    document.getElementById('emptyStudentState').style.display = 'none';

    if (!studentProgress || studentProgress.length === 0) {
        document.getElementById('emptyStudentState').textContent = 'No student progress data available.';
        document.getElementById('emptyStudentState').style.display = 'block';
        return;
    }

    studentProgress.forEach((s, idx) => {
        const tr = document.createElement('tr');
        tr.style.cursor = 'pointer';
        tr.onclick = () => viewStudentProgress(s, idx);
        tr.innerHTML = `
            <td><strong>${s.name}</strong></td>
            <td>${s.totalCourses}</td>
            <td>${s.email}</td>
            <td style="text-align:right;">
                <span class="chev-right">&gt;</span>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function viewStudentProgress(s, idx) {
    document.querySelectorAll('.tab-content').forEach(el => el.style.display = 'none');
    
    document.getElementById('subViewTitle').textContent = s.name + "'s Progress";
    document.getElementById('subViewActions').style.display = 'none';
    document.getElementById('student-details-view').style.display = 'block';

    const container = document.getElementById('studentCoursesContainer');
    if (!container) return; // safety
    container.innerHTML = '';

    if (!s.enrollments || s.enrollments.length === 0) {
        container.innerHTML = '<p class="empty-state">No courses enrolled.</p>';
        return;
    }

    s.enrollments.forEach((en, cIdx) => {
        let comp = en.status === 'COMPLETED' ? 100 : (en.status === 'IN_PROGRESS' ? 50 : 0);
        let sDate = en.enrolledAt ? new Date(en.enrolledAt).toLocaleDateString() : 'N/A';
        let eDate = en.completedAt ? new Date(en.completedAt).toLocaleDateString() : 'Present';
        let statusStr = en.status === 'IN_PROGRESS' ? 'In Progress' : (en.status === 'COMPLETED' ? 'Completed' : (en.status === 'FAILED' ? 'Failed' : 'Enrolled'));

        let courseDiv = document.createElement('div');
        courseDiv.style.border = '1px solid var(--border-color)';
        courseDiv.style.borderRadius = '8px';
        courseDiv.style.background = 'white';
        courseDiv.style.padding = '20px 0';
        courseDiv.style.boxShadow = 'var(--shadow-sm)';
        courseDiv.style.marginBottom = '20px';

        courseDiv.innerHTML = `
            <div style="padding: 0 20px;">
                <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                    <h3 style="font-size: 18px;">${en.course.name}</h3>
                    <span style="color: #2B6CB0; font-weight:500;">${comp}% Completed - ${statusStr}</span>
                </div>
                <div style="font-size:14px; color:#718096; margin-bottom:15px;">Start Date: ${sDate} | End Date: ${eDate}</div>
                <div class="progress-track" style="margin-bottom: 20px;">
                     <div class="progress-fill" style="width: ${comp}%;"></div>
                </div>
            </div>
            
            <div style="border-top: 1px solid var(--border-color); padding: 15px 20px; display:flex; align-items:center; gap:10px;">
                 <svg width="24" height="24" viewBox="0 0 24 24" fill="black" stroke="none"><circle cx="12" cy="12" r="10"/><path stroke="white" stroke-width="2" fill="none" d="M8 12.5l3 3 5-6"/></svg>
                 <span style="font-size:16px;">${en.course.name}</span>
            </div>
            <div style="border-top: 1px solid var(--border-color); padding: 15px 20px;">
                 <div style="display:flex; align-items:center; gap:10px; cursor: pointer;" onclick="toggleAssessmentDetails(${idx}, ${cIdx})">
                     <svg width="24" height="24" viewBox="0 0 24 24" fill="black" stroke="none"><circle cx="12" cy="12" r="10"/><path stroke="white" stroke-width="2" fill="none" d="M8 12.5l3 3 5-6"/></svg>
                     <span style="font-size:16px;">Assessment - <span id="pgAssesStatus-${idx}-${cIdx}" style="color:black;">Loading...</span></span>
                 </div>
                 <div id="pgAssessmentDetails-${idx}-${cIdx}" style="display: none; padding-top: 20px;">
                    Loading assessment details...
                 </div>
            </div>
        `;
        container.appendChild(courseDiv);

        fetch(`${API_BASE}/assessments/attempts/${en.id}`)
            .then(res => res.json())
            .then(attempts => {
                const statusSpan = document.getElementById(`pgAssesStatus-${idx}-${cIdx}`);
                const detailsContainer = document.getElementById(`pgAssessmentDetails-${idx}-${cIdx}`);
                
                if (attempts && attempts.length > 0) {
                    const latest = attempts[attempts.length - 1];
                    let sts = latest.passed ? 'Passed' : 'Failed';
                    statusSpan.textContent = `${sts}(${latest.scorePercentage}%)`;
                    
                    let correctCount = 0;
                    let wrongCount = 0;
                    let html = `<p style="margin-bottom:15px;"><strong>Attempt #${latest.attemptNumber}</strong> - Score: ${latest.scorePercentage}% - ${sts}</p>`;
                    
                    if (en.course && en.course.questions && latest.answers) {
                        html += `<div style="display:flex; flex-direction:column; gap:10px;">`;
                        en.course.questions.forEach((q, i) => {
                            let studentAns = latest.answers[q.id] || "No Answer";
                            let isCorrect = studentAns === q.correctOption;
                            if (isCorrect) correctCount++; else wrongCount++;
                            
                            let optionsHtml = '';
                            ['A','B','C','D'].forEach(opt => {
                                let optText = q['option' + opt] || '';
                                let isSelected = (studentAns === opt);
                                
                                let optBgColor = 'white';
                                let optIcon = '';
                                
                                if (isSelected) {
                                    if (isCorrect) {
                                        optBgColor = '#C6F6D5';
                                        optIcon = '<span style="color:#2F855A; font-weight:bold; margin-left:10px;">&#10003;</span>';
                                    } else {
                                        optBgColor = '#FED7D7';
                                        optIcon = '<span style="color:#C53030; font-weight:bold; margin-left:10px;">&#10007;</span>';
                                    }
                                }
                                
                                optionsHtml += `
                                <div style="background:${optBgColor}; padding:8px 12px; margin-top:5px; border-radius:4px; border:1px solid #CBD5E0; display:flex; justify-content:space-between;">
                                    <span>${opt}: ${optText}</span>
                                    ${optIcon}
                                </div>`;
                            });

                            html += `
                            <div style="background:white; padding:15px; border-radius:6px; font-size:14px; border:1px solid #CBD5E0; margin-bottom:10px;">
                                <div style="margin-bottom:10px; color:#1A202C;">
                                    <strong>Q${i+1}: ${q.questionText}</strong>
                                </div>
                                <div>
                                    ${optionsHtml}
                                </div>
                                ${!isCorrect ? `<div style="color:#2F855A; margin-top:10px; font-weight:bold;">Correct Answer: Option ${q.correctOption}</div>` : ''}
                            </div>
                            `;
                        });
                        html += `</div>`;
                        html = `<p style="margin-bottom:15px;"><strong>Summary:</strong> ${correctCount} Correct, ${wrongCount} Wrong</p>` + html;
                    }
                    detailsContainer.innerHTML = html;
                } else {
                    statusSpan.textContent = `Pending`;
                    detailsContainer.innerHTML = '<p>No attempts documented yet.</p>';
                }
            })
            .catch(err => {
                document.getElementById(`pgAssesStatus-${idx}-${cIdx}`).textContent = "Error";
                document.getElementById(`pgAssessmentDetails-${idx}-${cIdx}`).innerHTML = '<p>Error loading details.</p>';
            });
    });
}

function toggleAssessmentDetails(idx, cIdx) {
    const el = document.getElementById(`pgAssessmentDetails-${idx}-${cIdx}`);
    if (el) {
        el.style.display = (el.style.display === 'none') ? 'block' : 'none';
    }
}
    


// Initial setup
document.addEventListener('DOMContentLoaded', () => {
});
