// Site settings for the public deployment. Edit when publishing; nothing else needs to change.
export const SITE = {
  version: '3.8.0',
  dataDate: '2026-12',
  // GitHub repository URL, e.g. 'https://github.com/you/drone-builder'. When set, the app links
  // gallery submissions and "report a wrong spec" to prefilled issues (templates in .github/ISSUE_TEMPLATE).
  repo: 'https://github.com/kaiesalmahmud/drone-builder',
};
// prefilled GitHub issue for an issue-form template; null when no repo is configured
export function issueURL(template, fields = {}) {
  if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(SITE.repo)) return null;
  const q = new URLSearchParams({ template, ...fields });
  return `${SITE.repo.replace(/\/$/, '')}/issues/new?${q}`;
}
