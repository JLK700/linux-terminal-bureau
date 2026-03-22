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
