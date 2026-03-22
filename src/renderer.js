// ============================================================
// Terminal Bureau — Renderer Process
// Handles sidebar navigation and section switching
// ============================================================

/**
 * Navigate to a section by ID.
 * Called from sidebar buttons and feature card clicks.
 */
function navigate(sectionId) {
  // Update active nav item
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.section === sectionId);
  });

  // Show the matching section, hide others
  document.querySelectorAll('.section').forEach((section) => {
    section.classList.toggle('active', section.id === sectionId);
  });
}

// Wire up sidebar nav buttons
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    navigate(btn.dataset.section);
  });
});

// ============================================================
// Custom Commands
// Requires Node.js APIs (nodeIntegration: true)
// ============================================================

const fs   = require('fs');
const os   = require('os');
const path = require('path');

const COMMANDS_FILE  = path.join(os.homedir(), '.terminal_bureau_commands.json');
const ALIASES_FILE   = path.join(os.homedir(), '.terminal_bureau_aliases');
const BASHRC_FILE    = path.join(os.homedir(), '.bashrc');
const BASHRC_SOURCE  = '[ -f ~/.terminal_bureau_aliases ] && source ~/.terminal_bureau_aliases';

// ── In-memory state ──────────────────────────────────────────

let commands = []; // Array<{ shortcut: string, command: string }>

// ── Persistence ──────────────────────────────────────────────

function loadCommands() {
  try {
    if (fs.existsSync(COMMANDS_FILE)) {
      commands = JSON.parse(fs.readFileSync(COMMANDS_FILE, 'utf8'));
    }
  } catch (err) {
    console.error('[Terminal Bureau] Failed to load commands:', err);
    commands = [];
  }
}

function saveCommands() {
  try {
    fs.writeFileSync(COMMANDS_FILE, JSON.stringify(commands, null, 2), 'utf8');
  } catch (err) {
    console.error('[Terminal Bureau] Failed to save commands:', err);
  }
}

// ── Alias file management ────────────────────────────────────

function rebuildAliasFile() {
  try {
    const lines = [
      '# Terminal Bureau — auto-generated aliases. Do not edit manually.',
      ...commands.map(({ shortcut, command }) => {
        // Escape single quotes inside the command so the alias is valid shell syntax
        const escaped = command.replace(/'/g, "'\\''");
        return `alias ${shortcut}='${escaped}'`;
      }),
    ];
    fs.writeFileSync(ALIASES_FILE, lines.join('\n') + '\n', 'utf8');
  } catch (err) {
    console.error('[Terminal Bureau] Failed to write aliases file:', err);
  }
}

function ensureBashrcSources() {
  try {
    const bashrc = fs.existsSync(BASHRC_FILE)
      ? fs.readFileSync(BASHRC_FILE, 'utf8')
      : '';
    if (!bashrc.includes(BASHRC_SOURCE)) {
      fs.appendFileSync(
        BASHRC_FILE,
        '\n# Terminal Bureau custom command aliases\n' + BASHRC_SOURCE + '\n',
        'utf8',
      );
    }
  } catch (err) {
    console.error('[Terminal Bureau] Failed to update .bashrc:', err);
  }
}

// ── DOM refs ─────────────────────────────────────────────────

const tbody         = document.getElementById('commands-tbody');
const tableEl       = document.getElementById('commands-table');
const emptyEl       = document.getElementById('commands-empty');
const modalOverlay  = document.getElementById('modal-overlay');
const modalError    = document.getElementById('modal-error');
const inputShortcut = document.getElementById('input-shortcut');
const inputCommand  = document.getElementById('input-command');

// ── Render ───────────────────────────────────────────────────

function renderCommands() {
  tbody.innerHTML = '';

  if (commands.length === 0) {
    tableEl.classList.add('hidden');
    emptyEl.classList.remove('hidden');
    return;
  }

  emptyEl.classList.add('hidden');
  tableEl.classList.remove('hidden');

  commands.forEach(({ shortcut, command }, index) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><code class="shortcut-code">${escapeHtml(shortcut)}</code></td>
      <td class="command-cell" title="${escapeHtml(command)}">${escapeHtml(command)}</td>
      <td>
        <button class="btn btn-danger btn-sm" data-index="${index}">Remove</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll('.btn-danger').forEach((btn) => {
    btn.addEventListener('click', () => removeCommand(Number(btn.dataset.index)));
  });
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Modal ─────────────────────────────────────────────────────

function openModal() {
  inputShortcut.value    = '';
  inputCommand.value     = '';
  modalError.textContent = '';
  modalError.classList.add('hidden');
  modalOverlay.classList.remove('hidden');
  inputShortcut.focus();
}

function closeModal() {
  modalOverlay.classList.add('hidden');
}

function showModalError(msg) {
  modalError.textContent = msg;
  modalError.classList.remove('hidden');
}

// ── Add / Remove ──────────────────────────────────────────────

function addCommand() {
  const shortcut = inputShortcut.value.trim();
  const command  = inputCommand.value.trim();

  if (!shortcut) {
    showModalError('Shortcut is required.');
    inputShortcut.focus();
    return;
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(shortcut)) {
    showModalError('Shortcut may only contain letters, numbers, hyphens, and underscores.');
    inputShortcut.focus();
    return;
  }
  if (!command) {
    showModalError('Full command is required.');
    inputCommand.focus();
    return;
  }
  if (commands.some((c) => c.shortcut === shortcut)) {
    showModalError(`Shortcut "${shortcut}" already exists.`);
    inputShortcut.focus();
    return;
  }

  commands.push({ shortcut, command });
  saveCommands();
  rebuildAliasFile();
  renderCommands();
  closeModal();
}

function removeCommand(index) {
  commands.splice(index, 1);
  saveCommands();
  rebuildAliasFile();
  renderCommands();
}

// ── Event wiring ──────────────────────────────────────────────

document.getElementById('open-add-modal').addEventListener('click', openModal);
document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('modal-cancel').addEventListener('click', closeModal);
document.getElementById('modal-save').addEventListener('click', addCommand);

// Close when clicking the backdrop
modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeModal();
});

// Keyboard shortcuts inside modal
modalOverlay.addEventListener('keydown', (e) => {
  if (e.key === 'Enter')  addCommand();
  if (e.key === 'Escape') closeModal();
});

// ── Init ──────────────────────────────────────────────────────

loadCommands();
ensureBashrcSources();
renderCommands();
