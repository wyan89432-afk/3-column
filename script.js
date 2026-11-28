let currentUser = null;
let tableData = [];
let analysisResults = {};

const colorPalette = [
  '#e74c3c', '#3498db', '#9b59b6', '#f39c12',
  '#27ae60', '#1abc9c', '#e67e22', '#95a5a6'
];

document.addEventListener('DOMContentLoaded', function () {
  setupEventListeners();
  loadUserSession();
});

function setupEventListeners() {
  document.getElementById('loginForm').addEventListener('submit', handleLogin);
  document.getElementById('registerForm').addEventListener('submit', handleRegister);

  const uploadArea = document.getElementById('uploadArea');
  uploadArea.addEventListener('click', () => document.getElementById('imageInput').click());
  uploadArea.addEventListener('dragover', (e) => e.preventDefault());
  uploadArea.addEventListener('drop', handleImageDrop);

  document.getElementById('imageInput').addEventListener('change', handleImageUpload);
}

function switchTab(tab, e) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.auth-form').forEach(form => form.classList.remove('active'));

  e.target.classList.add('active');
  document.getElementById(tab + 'Form').classList.add('active');
}

function handleLogin(e) {
  e.preventDefault();
  const email = e.target.querySelector('input[type="email"]').value;

  currentUser = {
    name: 'User',
    email: email,
    memberDate: new Date().toLocaleDateString()
  };

  localStorage.setItem('user', JSON.stringify(currentUser));
  showMainContent();
  e.target.reset();
}

function handleRegister(e) {
  e.preventDefault();
  const name = e.target.querySelector('input[type="text"]').value;
  const email = e.target.querySelectorAll('input[type="email"]')[0].value;
  const password = e.target.querySelectorAll('input[type="password"]')[0].value;
  const confirmPassword = e.target.querySelectorAll('input[type="password"]')[1].value;

  if (password !== confirmPassword) {
    alert('Passwords do not match!');
    return;
  }

  currentUser = {
    name: name,
    email: email,
    memberDate: new Date().toLocaleDateString()
  };

  localStorage.setItem('user', JSON.stringify(currentUser));
  showMainContent();
  e.target.reset();
}

function googleLogin() {
  currentUser = {
    name: 'Google User',
    email: 'user@gmail.com',
    memberDate: new Date().toLocaleDateString()
  };

  localStorage.setItem('user', JSON.stringify(currentUser));
  showMainContent();
}

function logout() {
  currentUser = null;
  localStorage.removeItem('user');
  document.getElementById('authSection').style.display = 'flex';
  document.getElementById('mainContent').style.display = 'none';
  document.getElementById('loginForm').reset();
  document.getElementById('registerForm').reset();
}

function deleteAccount() {
  if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
    localStorage.removeItem('user');
    logout();
    alert('Account deleted successfully.');
  }
}

function loadUserSession() {
  const user = localStorage.getItem('user');
  if (user) {
    currentUser = JSON.parse(user);
    showMainContent();
  }
}

function showMainContent() {
  document.getElementById('authSection').style.display = 'none';
  document.getElementById('mainContent').style.display = 'block';
  updateProfileDisplay();
  showSection('home');
}

function updateProfileDisplay() {
  if (currentUser) {
    document.getElementById('userName').textContent = currentUser.name;
    document.getElementById('userEmail').textContent = currentUser.email;
    document.getElementById('memberDate').textContent = currentUser.memberDate;
  }
}

function showSection(sectionId) {
  document.querySelectorAll('.section').forEach(section => section.classList.remove('active'));
  document.getElementById(sectionId).classList.add('active');
}

function switchResultTab(tab, e) {
  document.querySelectorAll('.result-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.result-content').forEach(c => c.classList.remove('active'));

  e.target.classList.add('active');
  document.getElementById(tab + 'Result').classList.add('active');
}

function handleImageDrop(e) {
  e.preventDefault();
  const files = e.dataTransfer.files;
  if (files.length > 0) {
    handleImageUpload({ target: { files: files } });
  }
}

async function handleImageUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const uploadArea = document.getElementById('uploadArea');
  const originalText = uploadArea.innerHTML;
  uploadArea.innerHTML = '<p>Processing image... Please wait ⏳</p>';

  try {
    const worker = await Tesseract.createWorker('eng');
    const ret = await worker.recognize(file);
    const text = ret.data.text;
    await worker.terminate();

    const cleaned = text.replace(/\D/g, '');
    const numbers = cleaned.match(/.{6}/g);

    if (numbers && numbers.length >= 2) {
      let formattedData = '';
      for (let i = 0; i < numbers.length; i += 2) {
        if (numbers[i + 1]) {
          formattedData += `${numbers[i]} ${numbers[i + 1]}\n`;
        }
      }
      document.getElementById('tableData').value = formattedData.trim();
      alert('Success! Extracted ' + numbers.length + ' numbers from the image.');
    } else {
      alert('No 6-digit numbers found in the image. Please try a clearer image or enter manually.');
    }
  } catch (error) {
    console.error('OCR Error:', error);
    alert('Error processing image. Please try again or enter manually.');
  } finally {
    uploadArea.innerHTML = originalText;
  }
}


function parseTableData() {
  const lines = document.getElementById('tableData').value
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
  const parsedRows = [];

  if (lines.length === 0) {
    alert('Please enter at least one row of data.');
    return false;
  }

  for (let i = 0; i < lines.length; i++) {
    const values = lines[i].split(/[\s,;]+/).filter(Boolean);

    if (values.length !== 2 || !values.every(value => /^\d{1,6}$/.test(value))) {
      alert('Invalid data at row ' + (i + 1) + '. Each row must contain exactly two numbers (1-6 digits).');
      return false;
    }

    parsedRows.push({
      row: i + 1,
      col1: values[0].padStart(6, '0'),
      col2: values[1].padStart(6, '0')
    });
  }

  tableData = parsedRows;
  return true;
}

function analyzePattern() {
  if (!parseTableData()) return;

  const row1 = Number(document.getElementById('row1').value);
  const row2 = Number(document.getElementById('row2').value);
  const rowCount = tableData.length;

  if (!Number.isInteger(row1) || !Number.isInteger(row2) ||
      row1 < 1 || row2 < 1 || row1 > rowCount || row2 > rowCount) {
    alert('Please enter valid start rows between 1 and ' + rowCount + '.');
    return;
  }

  analysisResults = {
    top: analyzeTop(row1, row2),
    middle: analyzeMiddle(row1, row2),
    last: analyzeLast(row1, row2)
  };

  displayResults();
  document.getElementById('resultsSection').style.display = 'block';
}

function analyzeTop(startRow1, startRow2) {
  return analyzeByDigitPosition(startRow1, startRow2, 'TOP');
}

function analyzeMiddle(startRow1, startRow2) {
  return analyzeByDigitPosition(startRow1, startRow2, 'MIDDLE');
}

function analyzeLast(startRow1, startRow2) {
  return analyzeByDigitPosition(startRow1, startRow2, 'LAST');
}

function analyzeByDigitPosition(startRow1, startRow2, mode) {
  const digitIndexes = {
    TOP: 3,
    MIDDLE: 4,
    LAST: 5
  };
  const digitIndex = digitIndexes[mode];
  const pairCount = Math.min(
    tableData.length - startRow1 + 1,
    tableData.length - startRow2 + 1
  );
  const comparisons = [];

  for (let offset = 0; offset < pairCount; offset++) {
    const col1RowIndex = startRow1 - 1 + offset;
    const col2RowIndex = startRow2 - 1 + offset;
    const number1 = tableData[col1RowIndex].col1;
    const number2 = tableData[col2RowIndex].col2;
    const digit1 = number1[digitIndex];
    const digit2 = number2[digitIndex];

    comparisons.push({
      row1: col1RowIndex + 1,
      row2: col2RowIndex + 1,
      digit1: digit1,
      digit2: digit2,
      match: digit1 === digit2,
      color: colorPalette[offset % colorPalette.length]
    });
  }

  return {
    mode: mode,
    digitIndex: digitIndex,
    comparisons: comparisons,
    rows: tableData.map(row => ({
      row: row.row,
      col1: row.col1,
      col2: row.col2
    }))
  };
}

function displayResultTable(type, result) {
  const tableContainer = document.getElementById(type + 'Table');
  const col1Markers = new Map();
  const col2Markers = new Map();
  const comparisonByRow = new Map();
  const comparisons = result.comparisons;

  comparisons.forEach(comparison => {
    col1Markers.set(comparison.row1, comparison);
    col2Markers.set(comparison.row2, comparison);
    comparisonByRow.set(comparison.row1, comparison);
  });

  function renderNumber(number, comparison) {
    if (!comparison) return number;

    const index = result.digitIndex;
    const before = number.slice(0, index);
    const digit = number[index];
    const after = number.slice(index + 1);

    return before +
      '<span class="selected-digit" style="background-color:' + comparison.color +
      ';color:#fff;">' + digit + '</span>' + after;
  }

  let html = '';
  const matchCount = comparisons.filter(comparison => comparison.match).length;

  html += '<p class="comparison-summary">Compared ' + comparisons.length +
    ' row pairs · ' + matchCount + ' digit matches · ' +
    (comparisons.length - matchCount) + ' different</p>';
  html += '<table><thead><tr><th>Row</th><th>Column 1</th><th>Column 2</th><th>Comparison</th></tr></thead><tbody>';

  result.rows.forEach(row => {
    const col1Comparison = col1Markers.get(row.row);
    const col2Comparison = col2Markers.get(row.row);
    const comparison = comparisonByRow.get(row.row);

    let comparisonText = '';
    if (comparison) {
      comparisonText = 'C1 row ' + comparison.row1 + ' ↔ C2 row ' + comparison.row2 +
        ': ' + comparison.digit1 + ' ' + (comparison.match ? '=' : '≠') +
        ' ' + comparison.digit2 + (comparison.match ? ' ✓' : ' ✕');
    }

    html += '<tr>';
    html += '<td>' + row.row + '</td>';
    html += '<td>' + renderNumber(row.col1, col1Comparison) + '</td>';
    html += '<td>' + renderNumber(row.col2, col2Comparison) + '</td>';
    html += '<td class="comparison-cell">' + comparisonText + '</td>';
    html += '</tr>';
  });

  html += '</tbody></table>';
  tableContainer.innerHTML = html;
}

function displayResults() {
  displayResultTable('top', analysisResults.top);
  displayResultTable('middle', analysisResults.middle);
  displayResultTable('last', analysisResults.last);
}


// ============ PASTE FUNCTIONALITY ============
let selectedPasteCol = 0; // 0 = none, 1 = column 1, 2 = column 2
let pasteCol1Data = [];
let pasteCol2Data = [];

function selectPasteColumn(col) {
  selectedPasteCol = col;
  const btn1 = document.getElementById('selectCol1Btn');
  const btn2 = document.getElementById('selectCol2Btn');
  const status = document.getElementById('pasteStatus');

  btn1.classList.remove('active');
  btn2.classList.remove('active');

  if (col === 1) {
    btn1.classList.add('active');
    status.textContent = '✅ Column 1 selected! Numbers paste ချပြီး Import နှိပ်ပါ';
  } else {
    btn2.classList.add('active');
    status.textContent = '✅ Column 2 selected! Numbers paste ချပြီး Import နှိပ်ပါ';
  }
}

function doPasteImport() {
  const text = document.getElementById('pasteInput').value.trim();

  if (!text) {
    alert('Please paste numbers first.');
    return;
  }
  if (selectedPasteCol === 0) {
    alert('Please select Column 1 or Column 2 first.');
    return;
  }

  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.every(part => /^\d{1,6}$/.test(part))) {
    alert('Only numbers containing 1 to 6 digits are accepted.');
    return;
  }

  const numbers = parts.map(part => part.padStart(6, '0'));

  if (selectedPasteCol === 1) {
    pasteCol1Data = numbers;
  } else {
    pasteCol2Data = numbers;
  }

  updateTableDataFromPaste();

  const status = document.getElementById('pasteStatus');
  status.textContent = '✅ Imported ' + numbers.length +
    ' numbers into Column ' + selectedPasteCol +
    '. Select the other column to paste its numbers.';
  document.getElementById('pasteInput').value = '';
  selectedPasteCol = 0;
  document.getElementById('selectCol1Btn').classList.remove('active');
  document.getElementById('selectCol2Btn').classList.remove('active');
}

function updateTableDataFromPaste() {
  const rowCount = Math.max(pasteCol1Data.length, pasteCol2Data.length);
  const lines = [];

  for (let i = 0; i < rowCount; i++) {
    const col1 = pasteCol1Data[i] || '';
    const col2 = pasteCol2Data[i] || '';
    lines.push(col1 + '\t' + col2);
  }

  document.getElementById('tableData').value = lines.join('\n');
}
