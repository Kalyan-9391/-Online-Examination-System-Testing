// Simulated State & Data
const state = {
  currentUser: null,
  registeredUsers: [
    { email: "student@university.edu", password: "password123", name: "Jane Doe" }
  ],
  exams: [
    {
      id: "exam-networks",
      title: "Computer Networks Assessment",
      duration: 2, // minutes
      questions: [
        {
          text: "What does 'IP' stand for in networking terminology?",
          options: ["Internet Protocol", "Intranet Processor", "Interconnect Pathway", "Interface Point"],
          correctIndex: 0
        },
        {
          text: "Which port does HTTP run on by default?",
          options: ["443", "21", "80", "8080"],
          correctIndex: 2
        },
        {
          text: "What is the main purpose of DNS?",
          options: ["Map domain names to IP addresses", "Secure internet connections", "Increase internet bandwidth speeds", "Route packets between remote LANs"],
          correctIndex: 0
        },
        {
          text: "Which protocol is connection-oriented?",
          options: ["UDP (User Datagram Protocol)", "TCP (Transmission Control Protocol)", "ICMP (Internet Control Message Protocol)", "IP (Internet Protocol)"],
          correctIndex: 1
        },
        {
          text: "Which layer of the OSI model does a router operate on?",
          options: ["Physical Layer", "Data Link Layer", "Network Layer", "Transport Layer"],
          correctIndex: 2
        }
      ]
    },
    {
      id: "exam-js",
      title: "Core JavaScript Fundamentals",
      duration: 5, // minutes
      questions: [
        {
          text: "Which keyword is used to declare a block-scoped variable in modern JS?",
          options: ["var", "let", "const", "Both let and const"],
          correctIndex: 3
        },
        {
          text: "What is the value of 'typeof null' in JavaScript?",
          options: ["'null'", "'undefined'", "'object'", "'boolean'"],
          correctIndex: 2
        },
        {
          text: "Which method is used to parse a JSON string into an object?",
          options: ["JSON.stringify()", "JSON.parse()", "JSON.toObject()", "JSON.convert()"],
          correctIndex: 1
        }
      ]
    }
  ],
  activeExam: null,
  activeExamState: {
    currentQuestionIndex: 0,
    answers: {}, // questionIndex -> optionIndex
    flagged: {}, // questionIndex -> boolean
    timerInterval: null,
    timeLeft: 0 // seconds
  },
  bugs: {
    loginEmpty: false,
    timerNoSub: false,
    scoreCalc: false,
    mobileSubmit: false
  },
  testCases: [],
  jiraIssues: [
    {
      key: "EXAM-104",
      summary: "Database connection pools timeout on concurrent exams",
      priority: "CRITICAL",
      module: "Active Exam",
      desc: "Under load testing of 100+ simulated users, connections timeout causing exam crash.",
      status: "OPEN"
    },
    {
      key: "EXAM-112",
      summary: "User session remains valid for 48 hours after manual logout",
      priority: "MEDIUM",
      module: "Logout",
      desc: "Manual logout clears localStorage but does not revoke token at the API gateway layer.",
      status: "OPEN"
    }
  ]
};

// UI Elements References
const views = {
  login: document.getElementById("login-view"),
  register: document.getElementById("register-view"),
  dashboard: document.getElementById("dashboard-view"),
  createExam: document.getElementById("create-exam-view"),
  activeExam: document.getElementById("active-exam-view"),
  results: document.getElementById("results-view")
};

const header = document.getElementById("portal-header");
const userInitials = document.getElementById("user-initials");
const dbStudentName = document.getElementById("dashboard-student-name");
const loginErrorBanner = document.getElementById("login-error-banner");
const loginErrorText = document.getElementById("login-error-text");
const registerErrorBanner = document.getElementById("register-error-banner");
const registerErrorText = document.getElementById("register-error-text");
const examListContainer = document.getElementById("exam-list-container");

// --- UTILITY ROUTER ---
function switchView(viewId) {
  Object.keys(views).forEach(key => {
    if (views[key].id === viewId) {
      views[key].classList.add("active");
    } else {
      views[key].classList.remove("active");
    }
  });

  // Display header only if logged in and not inside the active exam view
  if (state.currentUser && viewId !== "active-exam-view") {
    header.style.display = "flex";
  } else {
    header.style.display = "none";
  }
}

// --- AUTHENTICATION MODULE ---
document.getElementById("go-to-register").addEventListener("click", () => {
  registerErrorBanner.style.display = "none";
  switchView("register-view");
});

document.getElementById("go-to-login").addEventListener("click", () => {
  loginErrorBanner.style.display = "none";
  switchView("login-view");
});

document.getElementById("login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const emailInput = document.getElementById("login-email").value.trim();
  const passwordInput = document.getElementById("login-password").value.trim();

  // BUG TOGGLE: Empty Fields Allowed
  if (state.bugs.loginEmpty) {
    // If empty login bug is enabled, we bypass validations and mock login success!
    let matchingUser = state.registeredUsers.find(u => u.email === emailInput);
    if (!matchingUser) {
      matchingUser = { email: emailInput || "guest@qa.com", password: "", name: emailInput ? emailInput.split('@')[0] : "Bypass Tester" };
      state.registeredUsers.push(matchingUser);
    }
    performLoginSuccess(matchingUser);
    return;
  }

  // Normal login checks
  if (emailInput === "" || passwordInput === "") {
    loginErrorText.textContent = "Email and Password fields cannot be empty.";
    loginErrorBanner.style.display = "flex";
    return;
  }

  const user = state.registeredUsers.find(u => u.email === emailInput && u.password === passwordInput);
  if (user) {
    performLoginSuccess(user);
  } else {
    loginErrorText.textContent = "Invalid email or password.";
    loginErrorBanner.style.display = "flex";
  }
});

function performLoginSuccess(user) {
  state.currentUser = user;
  loginErrorBanner.style.display = "none";
  
  // Set avatar & name
  const nameParts = user.name.split(" ");
  userInitials.textContent = nameParts.map(p => p[0]).join("").toUpperCase();
  dbStudentName.textContent = user.name;
  
  renderExamList();
  switchView("dashboard-view");
}

document.getElementById("register-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("reg-name").value.trim();
  const email = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-password").value;
  const confirmPassword = document.getElementById("reg-confirm-password").value;

  if (!name || !email || !password || !confirmPassword) {
    registerErrorText.textContent = "All fields are required.";
    registerErrorBanner.style.display = "flex";
    return;
  }

  if (password !== confirmPassword) {
    registerErrorText.textContent = "Passwords do not match.";
    registerErrorBanner.style.display = "flex";
    return;
  }

  if (state.registeredUsers.some(u => u.email === email)) {
    registerErrorText.textContent = "Email is already registered.";
    registerErrorBanner.style.display = "flex";
    return;
  }

  // Create new user
  state.registeredUsers.push({ email, password, name });
  registerErrorBanner.style.display = "none";
  alert("Registration Successful! Please sign in.");
  switchView("login-view");
});

document.getElementById("logout-btn").addEventListener("click", () => {
  state.currentUser = null;
  // Clean inputs
  document.getElementById("login-email").value = "";
  document.getElementById("login-password").value = "";
  switchView("login-view");
});

// --- DASHBOARD & EXAMS LIST ---
function renderExamList() {
  examListContainer.innerHTML = "";
  state.exams.forEach(exam => {
    const card = document.createElement("div");
    card.className = "exam-card";
    card.innerHTML = `
      <h3 style="font-size: 1.1rem; font-weight:600;">${exam.title}</h3>
      <div style="font-size: 0.85rem; color: var(--text-secondary);">
        Questions: <strong style="color: var(--text-primary);">${exam.questions.length}</strong>
      </div>
      <div class="exam-meta">
        <span><i class="fa-regular fa-clock"></i> ${exam.duration} Minutes</span>
        <button class="btn btn-primary btn-sm start-exam-btn" data-exam-id="${exam.id}" style="padding: 0.4rem 0.9rem; font-size: 0.8rem; border-radius: var(--radius-sm);">
          Start Exam
        </button>
      </div>
    `;
    examListContainer.appendChild(card);
  });

  // Attach button events
  document.querySelectorAll(".start-exam-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const examId = btn.getAttribute("data-exam-id");
      startExam(examId);
    });
  });
}

// --- CREATOR MODULE ---
document.getElementById("nav-create-exam-btn").addEventListener("click", () => {
  switchView("create-exam-view");
  // Set default question
  document.getElementById("creator-questions-list").innerHTML = "";
  addQuestionToBuilder();
});

document.getElementById("creator-cancel-btn").addEventListener("click", () => {
  switchView("dashboard-view");
});

document.getElementById("creator-add-question-btn").addEventListener("click", () => {
  addQuestionToBuilder();
});

function addQuestionToBuilder() {
  const list = document.getElementById("creator-questions-list");
  const qNum = list.children.length + 1;
  const qDiv = document.createElement("div");
  qDiv.className = "question-builder-item glass-card";
  qDiv.style.padding = "1.25rem";
  qDiv.innerHTML = `
    <h4 style="font-size: 0.95rem; margin-bottom: 0.75rem;">Question ${qNum}</h4>
    <div class="form-group">
      <input type="text" class="form-control q-builder-text" placeholder="Enter question description" required>
    </div>
    <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.75rem;">
      <div class="form-group">
        <label>Option A</label>
        <input type="text" class="form-control q-builder-opt" placeholder="Option A" required>
      </div>
      <div class="form-group">
        <label>Option B</label>
        <input type="text" class="form-control q-builder-opt" placeholder="Option B" required>
      </div>
      <div class="form-group">
        <label>Option C</label>
        <input type="text" class="form-control q-builder-opt" placeholder="Option C" required>
      </div>
      <div class="form-group">
        <label>Option D</label>
        <input type="text" class="form-control q-builder-opt" placeholder="Option D" required>
      </div>
    </div>
    <div class="form-group" style="margin-top: 0.5rem;">
      <label>Correct Answer Index</label>
      <select class="form-control q-builder-correct" style="background-color: var(--bg-primary);">
        <option value="0">Option A</option>
        <option value="1">Option B</option>
        <option value="2">Option C</option>
        <option value="3">Option D</option>
      </select>
    </div>
  `;
  list.appendChild(qDiv);
}

document.getElementById("create-exam-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("new-exam-title").value.trim();
  const duration = parseInt(document.getElementById("new-exam-duration").value);
  
  const qItems = document.querySelectorAll(".question-builder-item");
  if (qItems.length === 0) {
    alert("Please add at least one question.");
    return;
  }

  const questions = [];
  let valid = true;

  qItems.forEach(item => {
    const text = item.querySelector(".q-builder-text").value.trim();
    const opts = Array.from(item.querySelectorAll(".q-builder-opt")).map(i => i.value.trim());
    const correctIndex = parseInt(item.querySelector(".q-builder-correct").value);

    if (!text || opts.some(o => !o)) {
      valid = false;
    }
    questions.push({ text, options: opts, correctIndex });
  });

  if (!valid) {
    alert("Please fill in all question fields and options.");
    return;
  }

  // Create Exam in local database
  const newExam = {
    id: "exam-" + Date.now(),
    title,
    duration,
    questions
  };

  state.exams.push(newExam);
  alert("Exam published successfully!");
  
  // Clear creator form
  document.getElementById("new-exam-title").value = "";
  document.getElementById("new-exam-duration").value = "5";
  document.getElementById("creator-questions-list").innerHTML = "";

  renderExamList();
  switchView("dashboard-view");
});


// --- ACTIVE EXAM CORE ENGINE ---
function startExam(examId) {
  const exam = state.exams.find(e => e.id === examId);
  if (!exam) return;

  state.activeExam = exam;
  state.activeExamState.currentQuestionIndex = 0;
  state.activeExamState.answers = {};
  state.activeExamState.flagged = {};
  state.activeExamState.timeLeft = exam.duration * 60;

  // Render UI details
  document.getElementById("active-exam-title").textContent = exam.title;
  document.getElementById("candidate-name").textContent = state.currentUser ? state.currentUser.name : "Guest tester";

  // Setup visual state
  updateTimerDisplay();
  renderQuestion();
  renderNavGrid();

  // Clear previous timer intervals
  if (state.activeExamState.timerInterval) {
    clearInterval(state.activeExamState.timerInterval);
  }

  // Start ticking
  const timerBox = document.getElementById("timer-box");
  timerBox.className = "exam-timer-box timer-normal";
  
  state.activeExamState.timerInterval = setInterval(() => {
    state.activeExamState.timeLeft--;
    
    // Switch to warning red colors if less than 30s
    if (state.activeExamState.timeLeft < 30) {
      timerBox.className = "exam-timer-box";
    }

    updateTimerDisplay();

    if (state.activeExamState.timeLeft <= 0) {
      clearInterval(state.activeExamState.timerInterval);
      alert("Time is up! Submitting exam.");
      submitExam();
    }
  }, 1000);

  switchView("active-exam-view");
}

function updateTimerDisplay() {
  const minutes = Math.floor(Math.abs(state.activeExamState.timeLeft) / 60);
  const seconds = Math.abs(state.activeExamState.timeLeft) % 60;
  const minStr = String(minutes).padStart(2, "0");
  const secStr = String(seconds).padStart(2, "0");
  
  // Show negative sign if ticking down past zero (only happens under Timer Bug)
  const sign = state.activeExamState.timeLeft < 0 ? "-" : "";
  document.getElementById("exam-timer-clock").textContent = `${sign}${minStr}:${secStr}`;
}

function renderQuestion() {
  const index = state.activeExamState.currentQuestionIndex;
  const question = state.activeExam.questions[index];
  
  document.getElementById("active-question-number").textContent = `Question ${index + 1} of ${state.activeExam.questions.length}`;
  document.getElementById("question-text-content").textContent = question.text;

  // Flag state
  const flagBtn = document.getElementById("flag-question-btn");
  if (state.activeExamState.flagged[index]) {
    flagBtn.innerHTML = `<i class="fa-solid fa-flag" style="color: var(--warning)"></i> Flagged`;
  } else {
    flagBtn.innerHTML = `<i class="fa-regular fa-flag"></i> Flag`;
  }

  // Options
  const container = document.getElementById("options-container");
  container.innerHTML = "";
  
  question.options.forEach((opt, oIdx) => {
    const isSelected = state.activeExamState.answers[index] === oIdx;
    const item = document.createElement("div");
    item.className = `option-item ${isSelected ? "selected" : ""}`;
    item.innerHTML = `
      <div class="option-radio"></div>
      <div class="option-text">${opt}</div>
    `;
    item.addEventListener("click", () => {
      state.activeExamState.answers[index] = oIdx;
      
      // Update styling
      document.querySelectorAll(".option-item").forEach(el => el.classList.remove("selected"));
      item.classList.add("selected");
      
      // Update nav grid
      renderNavGrid();
    });
    container.appendChild(item);
  });
}

function renderNavGrid() {
  const grid = document.getElementById("question-nav-grid");
  grid.innerHTML = "";
  
  state.activeExam.questions.forEach((q, index) => {
    const btn = document.createElement("button");
    btn.className = "q-btn";
    btn.textContent = index + 1;

    // Check states
    if (index === state.activeExamState.currentQuestionIndex) {
      btn.classList.add("active");
    }
    if (state.activeExamState.answers[index] !== undefined) {
      btn.classList.add("answered");
    }
    if (state.activeExamState.flagged[index]) {
      btn.classList.add("flagged");
    }

    btn.addEventListener("click", () => {
      state.activeExamState.currentQuestionIndex = index;
      renderQuestion();
      renderNavGrid();
    });

    grid.appendChild(btn);
  });
}

// Navigation Events
document.getElementById("prev-question-btn").addEventListener("click", () => {
  if (state.activeExamState.currentQuestionIndex > 0) {
    state.activeExamState.currentQuestionIndex--;
    renderQuestion();
    renderNavGrid();
  }
});

document.getElementById("next-question-btn").addEventListener("click", () => {
  if (state.activeExamState.currentQuestionIndex < state.activeExam.questions.length - 1) {
    state.activeExamState.currentQuestionIndex++;
    renderQuestion();
    renderNavGrid();
  }
});

document.getElementById("flag-question-btn").addEventListener("click", () => {
  const index = state.activeExamState.currentQuestionIndex;
  state.activeExamState.flagged[index] = !state.activeExamState.flagged[index];
  renderQuestion();
  renderNavGrid();
});

// SUBMIT EXAM CALL
document.getElementById("submit-exam-btn").addEventListener("click", () => {
  // BUG TOGGLE: Mobile Submission Button Unclickable
  // Check if viewport is mobile sized, and if toggle is active.
  if (state.bugs.mobileSubmit && window.innerWidth < 900) {
    console.warn("Mobile submission bug is active. Submit event cancelled.");
    return; // Block submission!
  }

  if (confirm("Are you sure you want to submit your exam?")) {
    submitExam();
  }
});

function submitExam() {
  // Clear Interval conditionally depending on Timer Bug
  if (state.bugs.timerNoSub) {
    // BUG TOGGLE: Persistent Exam Timer
    // Do NOT clear interval! The timer continues ticking down indefinitely in the background!
    console.warn("BUG ACTIVE: Exam timer NOT cleared.");
  } else {
    // Normal operation
    if (state.activeExamState.timerInterval) {
      clearInterval(state.activeExamState.timerInterval);
    }
  }

  // Calculate results
  const total = state.activeExam.questions.length;
  let correct = 0;
  let incorrect = 0;

  state.activeExam.questions.forEach((q, index) => {
    const selected = state.activeExamState.answers[index];
    if (selected === undefined) {
      incorrect++;
    } else if (selected === q.correctIndex) {
      correct++;
    } else {
      incorrect++;
    }
  });

  let calculatedScore = correct;

  // BUG TOGGLE: Broken Marking Scheme
  if (state.bugs.scoreCalc) {
    // Miscalculate score by deducting incorrect answers from correct score (e.g. Correct - Incorrect)
    // Clamp to 0 so we don't display negative scores unless really bad
    calculatedScore = Math.max(0, correct - incorrect);
    console.warn(`BUG ACTIVE: Miscalculated score. Actual correct: ${correct}, Mock Score output: ${calculatedScore}`);
  }

  // Populate Result page
  const pct = Math.round((calculatedScore / total) * 100);
  
  document.getElementById("score-txt-val").textContent = `${calculatedScore}/${total}`;
  document.getElementById("score-txt-percentage").textContent = `${pct}% Score`;
  
  document.getElementById("stat-total-q").textContent = total;
  document.getElementById("stat-correct-q").textContent = correct;
  document.getElementById("stat-wrong-q").textContent = incorrect;

  // Render Conic Gauge gradient
  const ring = document.getElementById("score-ring");
  ring.style.background = `conic-gradient(var(--success) ${pct}%, var(--bg-tertiary) ${pct}% 100%)`;

  switchView("results-view");
}

document.getElementById("results-dashboard-btn").addEventListener("click", () => {
  switchView("dashboard-view");
});

document.getElementById("portal-logo-click").addEventListener("click", () => {
  if (state.currentUser) {
    switchView("dashboard-view");
  }
});


// --- QA CONSOLE STATE MANAGEMENT ---

// Sidebar Navigation Pane switching
document.querySelectorAll(".qa-nav-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".qa-nav-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");

    const targetPane = btn.getAttribute("data-pane");
    document.querySelectorAll(".qa-panel-pane").forEach(pane => {
      if (pane.id === targetPane) {
        pane.classList.add("active");
      } else {
        pane.classList.remove("active");
      }
    });
  });
});

// Bug toggles action
document.getElementById("toggle-bug-login-empty").addEventListener("change", (e) => {
  state.bugs.loginEmpty = e.target.checked;
  toggleBugClass("bug-login-empty", e.target.checked);
});

document.getElementById("toggle-bug-timer-nosub").addEventListener("change", (e) => {
  state.bugs.timerNoSub = e.target.checked;
  toggleBugClass("bug-timer-nosub", e.target.checked);
});

document.getElementById("toggle-bug-score-calc").addEventListener("change", (e) => {
  state.bugs.scoreCalc = e.target.checked;
  toggleBugClass("bug-score-calc", e.target.checked);
});

document.getElementById("toggle-bug-mobile-submit").addEventListener("change", (e) => {
  state.bugs.mobileSubmit = e.target.checked;
  toggleBugClass("bug-mobile-submit", e.target.checked);
  
  if (e.target.checked) {
    document.body.classList.add("mobile-bug-active");
  } else {
    document.body.classList.remove("mobile-bug-active");
  }
});

function toggleBugClass(elementId, isActive) {
  const element = document.getElementById(elementId);
  if (isActive) {
    element.classList.add("active");
  } else {
    element.classList.remove("active");
  }
}

// Mobile sidebar drawer toggler
const mobileToggleBtn = document.getElementById("qa-toggle-mobile");
const qaSidebar = document.getElementById("qa-console");
mobileToggleBtn.addEventListener("click", () => {
  qaSidebar.classList.toggle("open");
  const isOpen = qaSidebar.classList.contains("open");
  mobileToggleBtn.innerHTML = isOpen ? `<i class="fa-solid fa-xmark"></i>` : `<i class="fa-solid fa-flask"></i>`;
});


// --- EXCEL TEST MATRICES ---
async function loadTestCases() {
  try {
    const res = await fetch("test-cases.json");
    state.testCases = await res.json();
    renderExcelSheet();
  } catch (err) {
    console.error("Could not load test cases database", err);
    // Fallback in case fetch fails
    state.testCases = [
      { id: "TC-01", module: "Login", scenario: "Verify login with valid credentials", expected: "User session created", status: "untested" },
      { id: "TC-02", module: "Login", scenario: "Verify validation for invalid password", expected: "Invalid error displayed", status: "untested" },
      { id: "TC-03", module: "Login", scenario: "Verify validation for empty login fields", expected: "Empty error validation checks block log-in", status: "untested" }
    ];
    renderExcelSheet();
  }
}

function renderExcelSheet() {
  const container = document.getElementById("excel-rows-container");
  container.innerHTML = "";

  state.testCases.forEach((tc) => {
    const row = document.createElement("div");
    row.className = "excel-row";
    
    // Status color selector class
    let colorClass = "untested";
    if (tc.status === "pass") colorClass = "pass";
    if (tc.status === "fail") colorClass = "fail";

    row.innerHTML = `
      <div class="excel-cell center" style="font-weight:600; color: var(--text-secondary);">${tc.id}</div>
      <div class="excel-cell" style="line-height:1.2; padding-right:0.5rem;" title="Expected: ${tc.expected}">
        <div>
          <div style="font-weight: 500;">${tc.scenario}</div>
          <div style="font-size:0.7rem; color: var(--text-muted); margin-top:0.15rem;">Module: ${tc.module}</div>
        </div>
      </div>
      <div class="excel-cell center">
        <select class="test-status-selector ${colorClass}" data-tc-id="${tc.id}">
          <option value="untested" ${tc.status === "untested" ? "selected" : ""}>Untested</option>
          <option value="pass" ${tc.status === "pass" ? "selected" : ""}>Pass</option>
          <option value="fail" ${tc.status === "fail" ? "selected" : ""}>Fail</option>
        </select>
      </div>
    `;
    container.appendChild(row);
  });

  // Attach state handler
  document.querySelectorAll(".test-status-selector").forEach(selector => {
    selector.addEventListener("change", (e) => {
      const tcId = e.target.getAttribute("data-tc-id");
      const val = e.target.value;
      
      const tc = state.testCases.find(t => t.id === tcId);
      if (tc) tc.status = val;
      
      // Update styling class
      e.target.className = `test-status-selector ${val}`;
    });
  });
}

document.getElementById("reset-excel-btn").addEventListener("click", () => {
  state.testCases.forEach(t => t.status = "untested");
  renderExcelSheet();
});


// --- JIRA BUG LOGGER MODULE ---
function renderJiraList() {
  const container = document.getElementById("jira-list-container");
  container.innerHTML = "";

  state.jiraIssues.forEach(issue => {
    let pClass = "med-bug";
    if (issue.priority === "CRITICAL" || issue.priority === "HIGH") pClass = "high-bug";
    if (issue.priority === "LOW") pClass = "low-bug";

    const card = document.createElement("div");
    card.className = `jira-card ${pClass}`;
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span class="jira-issue-key">${issue.key}</span>
        <span class="badge ${issue.status === "RESOLVED" ? "badge-success" : "badge-error"}" style="font-size:0.6rem; padding:0.15rem 0.4rem;">
          ${issue.status}
        </span>
      </div>
      <div class="jira-issue-summary">${issue.summary}</div>
      <div style="font-size: 0.72rem; color: var(--text-secondary); white-space: pre-wrap; margin-top:0.25rem;">${issue.desc}</div>
      <div class="jira-meta">
        <span style="font-size:0.7rem; color: var(--text-muted);">Priority: <strong style="color:var(--text-secondary);">${issue.priority}</strong></span>
        <span style="font-size:0.7rem; color: var(--text-muted);">Module: <strong>${issue.module}</strong></span>
      </div>
    `;
    container.appendChild(card);
  });
}

// Modal actions
const jiraModal = document.getElementById("jira-modal");
document.getElementById("jira-create-bug-btn").addEventListener("click", () => {
  jiraModal.classList.add("active");
});
document.getElementById("jira-cancel-modal").addEventListener("click", () => {
  jiraModal.classList.remove("active");
});

document.getElementById("jira-bug-form").addEventListener("submit", (e) => {
  e.preventDefault();
  
  const title = document.getElementById("jira-title").value.trim();
  const priority = document.getElementById("jira-priority").value;
  const module = document.getElementById("jira-module").value;
  const desc = document.getElementById("jira-desc").value.trim();

  const newKey = `EXAM-${100 + state.jiraIssues.length + 13}`;
  
  state.jiraIssues.unshift({
    key: newKey,
    summary: title,
    priority,
    module,
    desc,
    status: "OPEN"
  });

  renderJiraList();
  
  // Reset form & close
  document.getElementById("jira-title").value = "";
  document.getElementById("jira-desc").value = "";
  jiraModal.classList.remove("active");
});


// --- AUTOMATED SELENIUM TESTING SIMULATOR ---
const terminal = document.getElementById("automation-terminal");
const automationBtn = document.getElementById("automation-run-btn");
const highlighter = document.getElementById("element-highlighter");

let automationRunning = false;

function printTerm(text, type = "info") {
  const line = document.createElement("div");
  line.className = `terminal-line ${type}`;
  line.textContent = text;
  terminal.appendChild(line);
  terminal.scrollTop = terminal.scrollHeight;
}

function clearTerm() {
  terminal.innerHTML = "";
}

function highlightElement(element, status = "success", duration = 800) {
  return new Promise(resolve => {
    if (!element) {
      resolve();
      return;
    }

    const rect = element.getBoundingClientRect();
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;

    highlighter.style.top = `${rect.top + scrollY - 4}px`;
    highlighter.style.left = `${rect.left + scrollX - 4}px`;
    highlighter.style.width = `${rect.width + 8}px`;
    highlighter.style.height = `${rect.height + 8}px`;
    
    if (status === "error") {
      highlighter.classList.add("error-highlight");
    } else {
      highlighter.classList.remove("error-highlight");
    }
    
    highlighter.classList.add("active");

    setTimeout(() => {
      highlighter.classList.remove("active");
      resolve();
    }, duration);
  });
}

function wait(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function runAutomation() {
  if (automationRunning) return;
  automationRunning = true;
  automationBtn.disabled = true;
  automationBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Testing in progress...`;

  clearTerm();
  printTerm(">>> Starting WebDriver Simulator (Selenium V4.x Python bindings)...", "info");
  await wait(800);
  
  printTerm("[WebDriver] Setting window viewport dimensions to desktop 1280x800", "info");
  printTerm("[WebDriver] Connecting to local server on port 5500...", "info");
  await wait(1000);

  // Navigate to login
  printTerm("driver.get('http://localhost:5500/index.html')", "cmd");
  switchView("login-view");
  await wait(500);

  // TC-01: Empty Login Validation Check (Requires Bug to be OFF to pass)
  printTerm("[Test Run] Executing Scenario: TC-03 Validation checks for empty login", "info");
  
  const submitBtn = document.getElementById("login-submit-btn");
  const loginEmail = document.getElementById("login-email");
  const loginPassword = document.getElementById("login-password");
  
  loginEmail.value = "";
  loginPassword.value = "";
  
  await highlightElement(submitBtn, "success", 600);
  submitBtn.click();
  await wait(800);

  if (state.bugs.loginEmpty) {
    // BUG ACTIVE: Login empty allowed. It successfully logged in instead of validation trigger!
    printTerm("AssertionError: Expected validation banner 'Fields cannot be empty' but redirect to Dashboard was detected.", "error");
    printTerm("[CRITICAL FAIL] TC-03 FAILED! Empty login accepted by application form validation.", "error");
    markTestCaseResult("TC-03", "fail");
    endAutomationRun(false);
    return;
  } else {
    // Normal operation: showed validation error banner
    await highlightElement(loginErrorBanner, "success", 600);
    printTerm("AssertionPassed: Validation warning displayed successfully.", "success");
    printTerm("[PASS] TC-03 validation check successful.", "success");
    markTestCaseResult("TC-03", "pass");
  }

  await wait(800);

  // TC-01: Normal credentials login
  printTerm("[Test Run] Executing Scenario: TC-01 Login with valid credentials", "info");
  loginEmail.value = "student@university.edu";
  loginPassword.value = "password123";
  
  await highlightElement(loginEmail, "success", 400);
  await highlightElement(loginPassword, "success", 400);
  await highlightElement(submitBtn, "success", 500);
  
  submitBtn.click(); // Perform login
  await wait(800);

  if (!state.currentUser) {
    printTerm("AssertionError: Login session failed to instantiate for valid credentials.", "error");
    printTerm("[FAIL] TC-01 Login Failed.", "error");
    markTestCaseResult("TC-01", "fail");
    endAutomationRun(false);
    return;
  }

  printTerm("AssertionPassed: User successfully navigated to dashboard-view.", "success");
  printTerm("[PASS] TC-01 logged in successfully.", "success");
  markTestCaseResult("TC-01", "pass");
  await wait(1000);

  // TC-05: Start Exam
  printTerm("[Test Run] Executing Scenario: TC-05 Select exam & verify initiation", "info");
  const examCards = document.querySelectorAll(".exam-card");
  let startBtn = null;
  if (examCards.length > 0) {
    // Networks assessment
    startBtn = examCards[0].querySelector(".start-exam-btn");
  }

  if (startBtn) {
    await highlightElement(startBtn, "success", 600);
    startBtn.click(); // Start Network Assessment
    await wait(1000);
  }

  if (!state.activeExam || state.activeExam.id !== "exam-networks") {
    printTerm("AssertionError: Active exam view did not launch.", "error");
    printTerm("[FAIL] TC-05 Exam initiation failed.", "error");
    markTestCaseResult("TC-05", "fail");
    endAutomationRun(false);
    return;
  }

  printTerm("AssertionPassed: Exam successfully launched. Question 1 visible.", "success");
  printTerm("[PASS] TC-05 Started networks exam.", "success");
  markTestCaseResult("TC-05", "pass");
  await wait(1000);

  // TC-06: Timer verification
  printTerm("[Test Run] Executing Scenario: TC-06 Timer countdown real-time check", "info");
  const timerClock = document.getElementById("exam-timer-clock");
  await highlightElement(timerClock, "success", 600);
  
  const val1 = timerClock.textContent;
  await wait(1200);
  const val2 = timerClock.textContent;

  if (val1 === val2) {
    printTerm("AssertionError: Timer value failed to update between intervals.", "error");
    printTerm("[FAIL] TC-06 Timer countdown check failed.", "error");
    markTestCaseResult("TC-06", "fail");
    endAutomationRun(false);
    return;
  }
  printTerm(`AssertionPassed: Timer tick verified (${val1} -> ${val2}).`, "success");
  printTerm("[PASS] TC-06 Timer actively counts down.", "success");
  markTestCaseResult("TC-06", "pass");
  await wait(1000);

  // Answer Questions (All Correct)
  printTerm("[Test Run] Executing Scenario: TC-08 Answering question suite", "info");
  
  // Q1: Answer Options[0] (Internet Protocol) - Correct
  await selectAnswerOption(0);
  await wait(800);
  
  // Go to Q2
  const nextBtn = document.getElementById("next-question-btn");
  await highlightElement(nextBtn, "success", 400);
  nextBtn.click();
  await wait(800);

  // Q2: Answer Options[2] (Port 80) - Correct
  await selectAnswerOption(2);
  await wait(800);

  // Go to Q3
  nextBtn.click();
  await wait(800);

  // Q3: Answer Options[0] (Map DNS) - Correct
  await selectAnswerOption(0);
  await wait(800);

  // Go to Q4
  nextBtn.click();
  await wait(800);

  // Q4: Answer Options[1] (TCP) - Correct
  await selectAnswerOption(1);
  await wait(800);

  // Go to Q5
  nextBtn.click();
  await wait(800);

  // Q5: Answer Options[3] (Router operates on Transport Layer) - INCORRECT (OSI Network Layer is [2])
  // We intentionally choose one wrong answer so we can check if score bug registers it incorrectly
  await selectAnswerOption(3);
  await wait(800);

  printTerm("AssertionPassed: Answers mapped to local memory successfully.", "success");
  printTerm("[PASS] TC-08 answering completed.", "success");
  markTestCaseResult("TC-08", "pass");
  await wait(1000);

  // TC-10: Click submit exam button
  printTerm("[Test Run] Executing Scenario: TC-10 Click submit exam", "info");
  const submitExamBtn = document.getElementById("submit-exam-btn");
  
  // Check if Mobile submit bug is enabled AND viewport width is mobile.
  // The automated runner runs inside standard viewport, but we can simulate the mobile submit button failure if toggled.
  if (state.bugs.mobileSubmit) {
    await highlightElement(submitExamBtn, "error", 800);
    printTerm("[ERROR] ElementClickInterceptedException: Submit Exam button is obscured, has zero width/height, or is not clickable on current view.", "error");
    printTerm("[FAIL] TC-10 Submit button click failed.", "error");
    markTestCaseResult("TC-10", "fail");
    endAutomationRun(false);
    return;
  } else {
    await highlightElement(submitExamBtn, "success", 600);
    // Mock standard confirm prompt bypass for automated simulator
    const origConfirm = window.confirm;
    window.confirm = () => true;
    submitExamBtn.click();
    window.confirm = origConfirm; // restore
    await wait(1200);
  }

  printTerm("AssertionPassed: Form submit action finalized successfully.", "success");
  printTerm("[PASS] TC-10 Exam submitted cleanly.", "success");
  markTestCaseResult("TC-10", "pass");
  await wait(1000);

  // TC-07: Timer stops on submit
  printTerm("[Test Run] Executing Scenario: TC-07 Verify timer freezes after submission", "info");
  const initialTimeLeft = state.activeExamState.timeLeft;
  await wait(1200);
  const secondaryTimeLeft = state.activeExamState.timeLeft;

  if (state.bugs.timerNoSub && initialTimeLeft !== secondaryTimeLeft) {
    // BUG ACTIVE: Timer still ticked down
    printTerm(`AssertionError: Timer thread did not terminate. Initial: ${initialTimeLeft}, Current: ${secondaryTimeLeft}`, "error");
    printTerm("[FAIL] TC-07 Timer fails to freeze upon submission.", "error");
    markTestCaseResult("TC-07", "fail");
    endAutomationRun(false);
    return;
  } else {
    printTerm("AssertionPassed: Timer thread terminated successfully.", "success");
    printTerm("[PASS] TC-07 Timer froze upon submission.", "success");
    markTestCaseResult("TC-07", "pass");
  }
  await wait(1000);

  // TC-09: Score Calculation
  printTerm("[Test Run] Executing Scenario: TC-09 Verify marking scheme score calculation", "info");
  
  // We answered 4 correct, 1 wrong. Total 5.
  // If Score Bug is OFF: Correct = 4. Total = 5.
  // If Score Bug is ON: Score = 4 - 1 = 3. Total = 5.
  const scoreBadge = document.getElementById("score-txt-val");
  await highlightElement(scoreBadge, "success", 600);
  
  const scoreResultStr = scoreBadge.textContent; // e.g. "4/5" or "3/5"
  
  if (state.bugs.scoreCalc) {
    printTerm(`AssertionError: Calculated score mismatch. Expected: 4/5, Actual display: ${scoreResultStr}`, "error");
    printTerm("[CRITICAL FAIL] TC-09 Score calculation bug detected.", "error");
    markTestCaseResult("TC-09", "fail");
    endAutomationRun(false);
    return;
  } else {
    if (scoreResultStr === "4/5") {
      printTerm("AssertionPassed: Results page matches key values (4 correct, 1 incorrect).", "success");
      printTerm("[PASS] TC-09 score calculation correct.", "success");
      markTestCaseResult("TC-09", "pass");
    } else {
      printTerm(`AssertionError: Score value is unexpected: ${scoreResultStr}`, "error");
      printTerm("[FAIL] TC-09 score check failed.", "error");
      markTestCaseResult("TC-09", "fail");
      endAutomationRun(false);
      return;
    }
  }

  await wait(1000);
  
  // Return to Dashboard and log out
  printTerm("driver.find_element(By.ID, 'results-dashboard-btn').click()", "cmd");
  const backToDashBtn = document.getElementById("results-dashboard-btn");
  await highlightElement(backToDashBtn, "success", 500);
  backToDashBtn.click();
  await wait(800);

  printTerm("[Test Run] Executing Scenario: TC-11 Logout functionality", "info");
  const logOutBtn = document.getElementById("logout-btn");
  await highlightElement(logOutBtn, "success", 500);
  logOutBtn.click();
  await wait(800);

  if (state.currentUser !== null) {
    printTerm("AssertionError: Session state not destroyed on logout.", "error");
    printTerm("[FAIL] TC-11 Logout check failed.", "error");
    markTestCaseResult("TC-11", "fail");
    endAutomationRun(false);
    return;
  }
  printTerm("AssertionPassed: Logged out successfully. Redirected to login page.", "success");
  printTerm("[PASS] TC-11 Logout verified.", "success");
  markTestCaseResult("TC-11", "pass");

  endAutomationRun(true);
}

async function selectAnswerOption(oIndex) {
  const options = document.querySelectorAll(".option-item");
  if (options.length > oIndex) {
    const targetOpt = options[oIndex];
    await highlightElement(targetOpt, "success", 400);
    targetOpt.click();
  }
}

function markTestCaseResult(tcId, result) {
  const tc = state.testCases.find(t => t.id === tcId);
  if (tc) {
    tc.status = result;
  }
  renderExcelSheet();
}

function endAutomationRun(success) {
  automationRunning = false;
  automationBtn.disabled = false;
  automationBtn.innerHTML = `<i class="fa-solid fa-play"></i> Run Automated Suite`;
  
  if (success) {
    printTerm("\n==========================================", "success");
    printTerm("  ALL AUTOMATED RUN TESTS COMPLETED: PASS", "success");
    printTerm("==========================================", "success");
  } else {
    printTerm("\n==========================================", "error");
    printTerm("  AUTOMATED RUN INTERRUPTED: ASSERT FAIL", "error");
    printTerm("==========================================", "error");
  }
}

document.getElementById("automation-run-btn").addEventListener("click", () => {
  runAutomation();
});


// --- APP INITIALIZER ---
window.addEventListener("DOMContentLoaded", () => {
  // Set default auth view
  switchView("login-view");
  
  // Pre-load Excel matrix
  loadTestCases();
  
  // Pre-load JIRA
  renderJiraList();
});
