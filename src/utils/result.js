const EXIT_CODES = {
  completed: 0,
  invalid_arguments: 2,
  missing_argument: 2,
  missing_skills_flag: 2,
  invalid_command: 2,
  invalid_url: 2,
  playwright_missing: 3,
  cdp_unavailable: 3,
  codex_home_missing: 3,
  auth_required: 4,
  multiple_matches: 4,
  no_match: 4,
  extract_failed: 5,
  output_invalid: 6,
  install_failed: 1,
  verify_failed: 1,
  unknown_error: 1
};

function okResult(fields = {}) {
  return { ok: true, status: "completed", warnings: [], ...fields };
}

function failResult(status, message, fields = {}) {
  return { ok: false, status, message, warnings: [], ...fields };
}

function exitCodeForStatus(status) {
  return EXIT_CODES[status] ?? 1;
}

module.exports = {
  EXIT_CODES,
  exitCodeForStatus,
  failResult,
  okResult
};
