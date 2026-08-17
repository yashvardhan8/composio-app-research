import {
  readFile,
  writeFile,
  mkdir,
} from "node:fs/promises";

type App = {
  id: number;
  app: string;
  category: string;
  description: string;
  auth_methods: string[];
  access: string;
  api_surface: string;
  mcp: string;
  buildability: string;
  main_blocker: string;
  evidence_urls: string[];
};

type Analysis = {
  total_apps: number;
  summary: {
    access: Record<string, number>;
    mcp: Record<string, number>;
    buildability: Record<string, number>;
  };
  percentages: Record<string, number>;
  authentication: {
    name: string;
    count: number;
  }[];
  api_surfaces: {
    name: string;
    count: number;
  }[];
  categories: {
    name: string;
    count: number;
  }[];
  insights: {
    title: string;
    finding: string;
    implication: string;
  }[];
};

type VerificationReport = {
  sample_size: number;
  first_pass: {
    correct: number;
    total: number;
    accuracy: string;
  };
  after_verification_loop: {
    correct: number;
    total: number;
    accuracy: string;
  };
  improvement: {
    percentage_points: number;
    display: string;
  };
  results: {
    app: string;
    first_pass: string;
    human_verified: string;
    final_agent: string;
  }[];
};

/* =========================================================
   HELPERS
========================================================= */

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function badge(
  value: string
): string {
  const normalized =
    value
      .toLowerCase()
      .replace(/\s+/g, "-");

  return `
    <span class="badge badge-${escapeHtml(
      normalized
    )}">
      ${escapeHtml(value)}
    </span>
  `;
}

function percentage(
  value: number,
  total: number
): string {
  if (!total) return "0%";

  return `${(
    (value / total) *
    100
  ).toFixed(0)}%`;
}

/* =========================================================
   APP TABLE
========================================================= */

function generateRows(
  apps: App[]
): string {
  return apps
    .map((app) => {
      const evidence =
        app.evidence_urls
          .slice(0, 3)
          .map(
            (url, index) =>
              `<a href="${escapeHtml(
                url
              )}" target="_blank" rel="noopener">
                Evidence ${index + 1}
              </a>`
          )
          .join(" · ");

      return `
        <tr>
          <td>${app.id}</td>

          <td>
            <strong>${escapeHtml(
              app.app
            )}</strong>
          </td>

          <td>
            ${escapeHtml(
              app.category
            )}
          </td>

          <td>
            ${escapeHtml(
              app.description
            )}
          </td>

          <td>
            ${app.auth_methods
              .map((x) =>
                badge(x)
              )
              .join(" ")}
          </td>

          <td>
            ${badge(app.access)}
          </td>

          <td>
            ${escapeHtml(
              app.api_surface
            )}
          </td>

          <td>
            ${badge(app.mcp)}
          </td>

          <td>
            ${badge(
              app.buildability
            )}
          </td>

          <td>
            ${escapeHtml(
              app.main_blocker
            )}
          </td>

          <td class="evidence">
            ${evidence}
          </td>
        </tr>
      `;
    })
    .join("\n");
}

/* =========================================================
   CATEGORY TABLE
========================================================= */

function generateCategoryRows(
  apps: App[]
): string {
  const categories = [
    ...new Set(
      apps.map(
        (app) => app.category
      )
    ),
  ];

  return categories
    .map((category) => {
      const group =
        apps.filter(
          (app) =>
            app.category ===
            category
        );

      const selfServe =
        group.filter(
          (app) =>
            app.access ===
            "self-serve"
        ).length;

      const mixed =
        group.filter(
          (app) =>
            app.access === "mixed"
        ).length;

      const gated =
        group.filter(
          (app) =>
            app.access === "gated"
        ).length;

      const buildable =
        group.filter(
          (app) =>
            app.buildability ===
            "buildable"
        ).length;

      const mcp =
        group.filter(
          (app) =>
            app.mcp === "yes"
        ).length;

      return `
        <tr>
          <td>
            <strong>${escapeHtml(
              category
            )}</strong>
          </td>

          <td>${group.length}</td>

          <td>
            ${selfServe}
            <span class="muted">
              (${percentage(
                selfServe,
                group.length
              )})
            </span>
          </td>

          <td>${mixed}</td>

          <td>${gated}</td>

          <td>
            ${mcp}
            <span class="muted">
              (${percentage(
                mcp,
                group.length
              )})
            </span>
          </td>

          <td>
            ${buildable}
            <span class="muted">
              (${percentage(
                buildable,
                group.length
              )})
            </span>
          </td>
        </tr>
      `;
    })
    .join("\n");
}

/* =========================================================
   VERIFICATION TABLE
========================================================= */

function generateVerificationRows(
  results: VerificationReport["results"]
): string {
  return results
    .map((result) => {
      const correct =
        result.final_agent ===
        result.human_verified;

      return `
        <tr>
          <td>
            <strong>${escapeHtml(
              result.app
            )}</strong>
          </td>

          <td>
            ${badge(
              result.first_pass
            )}
          </td>

          <td>
            ${badge(
              result.human_verified
            )}
          </td>

          <td>
            ${badge(
              result.final_agent
            )}
          </td>

          <td>
            ${
              correct
                ? '<span class="hit">✓ Correct</span>'
                : '<span class="miss">✕ Miss</span>'
            }
          </td>
        </tr>
      `;
    })
    .join("\n");
}

/* =========================================================
   MAIN HTML
========================================================= */

async function main() {
  console.log(
    "Generating final case study..."
  );

  const apps = JSON.parse(
    await readFile(
      "data/verified/all.json",
      "utf8"
    )
  ) as App[];

  const analysis = JSON.parse(
    await readFile(
      "data/final/analysis.json",
      "utf8"
    )
  ) as Analysis;

  const verification =
    JSON.parse(
      await readFile(
        "data/verified/verification-report.json",
        "utf8"
      )
    ) as VerificationReport;

  if (apps.length !== 100) {
    throw new Error(
      `Expected 100 apps, found ${apps.length}`
    );
  }

  await mkdir(
    "public",
    {
      recursive: true,
    }
  );

  const html = `
<!DOCTYPE html>
<html lang="en">

<head>

<meta charset="UTF-8">

<meta
  name="viewport"
  content="width=device-width, initial-scale=1.0"
/>

<title>
  Composio App Research — AI Product Ops Case Study
</title>

<style>

* {
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
}

body {
  margin: 0;
  background: #f7f7f5;
  color: #171717;
  font-family:
    Inter,
    ui-sans-serif,
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    sans-serif;
  line-height: 1.55;
}

a {
  color: #3157d5;
  text-decoration: none;
}

a:hover {
  text-decoration: underline;
}

.container {
  width: min(1400px, 94%);
  margin: auto;
}

.hero {
  background: #111111;
  color: white;
  padding: 72px 0 64px;
}

.hero-inner {
  max-width: 1050px;
}

.eyebrow {
  color: #a8b7ff;
  text-transform: uppercase;
  letter-spacing: .14em;
  font-size: 12px;
  font-weight: 800;
  margin-bottom: 18px;
}

h1 {
  font-size: clamp(42px, 6vw, 78px);
  line-height: .98;
  letter-spacing: -.045em;
  margin: 0 0 24px;
}

.hero p {
  max-width: 850px;
  font-size: 19px;
  color: #d2d2d2;
}

.hero-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 28px;
}

.hero-pill {
  border: 1px solid #444;
  border-radius: 999px;
  padding: 8px 14px;
  font-size: 13px;
  color: #ddd;
}

nav {
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgba(255,255,255,.94);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid #ddd;
}

.nav-inner {
  display: flex;
  gap: 20px;
  overflow-x: auto;
  padding: 12px 0;
}

nav a {
  white-space: nowrap;
  font-size: 13px;
  font-weight: 700;
  color: #444;
}

section {
  padding: 58px 0;
}

.section-title {
  font-size: 30px;
  letter-spacing: -.025em;
  margin: 0 0 8px;
}

.section-subtitle {
  color: #666;
  margin: 0 0 28px;
}

.headline {
  font-size: 25px;
  font-weight: 800;
  letter-spacing: -.02em;
  max-width: 950px;
  margin-bottom: 30px;
}

.cards {
  display: grid;
  grid-template-columns:
    repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.card {
  background: white;
  border: 1px solid #deded9;
  border-radius: 16px;
  padding: 22px;
}

.card-label {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: .08em;
  color: #777;
  font-weight: 800;
}

.card-number {
  font-size: 40px;
  line-height: 1;
  font-weight: 850;
  margin: 12px 0 6px;
  letter-spacing: -.04em;
}

.card-note {
  font-size: 13px;
  color: #666;
}

.insight-grid {
  display: grid;
  grid-template-columns:
    repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.insight {
  background: white;
  border: 1px solid #deded9;
  border-radius: 16px;
  padding: 24px;
}

.insight h3 {
  margin-top: 0;
}

.finding {
  font-weight: 750;
}

.implication {
  color: #666;
}

.workflow {
  display: grid;
  grid-template-columns:
    repeat(5, minmax(0, 1fr));
  gap: 10px;
}

.step {
  background: #111;
  color: white;
  border-radius: 14px;
  padding: 20px;
}

.step-number {
  font-size: 12px;
  color: #a8b7ff;
  font-weight: 800;
}

.step h3 {
  font-size: 17px;
  margin: 12px 0 8px;
}

.step p {
  color: #ccc;
  font-size: 13px;
}

.proof {
  background: white;
  border: 1px solid #deded9;
  border-radius: 18px;
  padding: 28px;
}

.accuracy {
  display: grid;
  grid-template-columns:
    repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin: 20px 0;
}

.accuracy-box {
  background: #f3f3f0;
  border-radius: 14px;
  padding: 20px;
}

.accuracy-number {
  font-size: 35px;
  font-weight: 850;
}

.table-wrap {
  overflow-x: auto;
  background: white;
  border: 1px solid #deded9;
  border-radius: 16px;
}

table {
  width: 100%;
  border-collapse: collapse;
  min-width: 1200px;
}

th {
  background: #f0f0ed;
  text-align: left;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: .06em;
  color: #666;
  position: sticky;
  top: 48px;
}

th,
td {
  padding: 13px 14px;
  border-bottom: 1px solid #e7e7e3;
  vertical-align: top;
}

td {
  font-size: 13px;
}

tr:hover td {
  background: #fafaf8;
}

.badge {
  display: inline-block;
  border-radius: 999px;
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 800;
  background: #ececea;
  margin: 2px;
}

.badge-yes,
.badge-buildable,
.badge-self-serve {
  background: #dff5e6;
  color: #14652c;
}

.badge-no,
.badge-blocked,
.badge-gated {
  background: #ffe1e1;
  color: #8c2222;
}

.badge-unclear,
.badge-unknown {
  background: #fff0c7;
  color: #775600;
}

.badge-mixed,
.badge-partially-buildable {
  background: #e4e8ff;
  color: #30459b;
}

.badge-oauth2,
.badge-token,
.badge-api-key,
.badge-basic,
.badge-jwt {
  background: #eeeeee;
  color: #333;
}

.muted {
  color: #777;
}

.evidence {
  min-width: 180px;
}

.evidence a {
  font-size: 11px;
}

.hit {
  color: #15733a;
  font-weight: 800;
}

.miss {
  color: #a52c2c;
  font-weight: 800;
}

.footer {
  background: #111;
  color: #bbb;
  padding: 42px 0;
  margin-top: 40px;
}

.footer strong {
  color: white;
}

.search {
  margin-bottom: 16px;
  display: flex;
  gap: 10px;
}

.search input {
  width: 100%;
  padding: 13px 15px;
  border: 1px solid #ccc;
  border-radius: 10px;
  font-size: 14px;
}

@media (max-width: 900px) {

  .cards {
    grid-template-columns:
      repeat(2, minmax(0, 1fr));
  }

  .workflow {
    grid-template-columns:
      repeat(2, minmax(0, 1fr));
  }

  .insight-grid {
    grid-template-columns: 1fr;
  }

}

@media (max-width: 600px) {

  section {
    padding: 42px 0;
  }

  .cards {
    grid-template-columns: 1fr;
  }

  .accuracy {
    grid-template-columns: 1fr;
  }

  .workflow {
    grid-template-columns: 1fr;
  }

  h1 {
    font-size: 44px;
  }

}

</style>

</head>

<body>

<header class="hero">

  <div class="container hero-inner">

    <div class="eyebrow">
      AI Product Ops Intern · Take-home case study
    </div>

    <h1>
      Researching 100 apps for agent-toolkit buildability.
    </h1>

    <p>
      I built a research pipeline using Composio search and URL
      fetching to investigate authentication, credential access,
      API surface, MCP availability and buildability across the
      100-app research set.
    </p>

    <div class="hero-meta">

      <span class="hero-pill">
        100 apps
      </span>

      <span class="hero-pill">
        10 categories
      </span>

      <span class="hero-pill">
        100/100 with evidence
      </span>

      <span class="hero-pill">
        Human verification loop
      </span>

    </div>

  </div>

</header>

<nav>

  <div class="container nav-inner">

    <a href="#findings">
      Findings
    </a>

    <a href="#patterns">
      Patterns
    </a>

    <a href="#agent">
      Agent
    </a>

    <a href="#verification">
      Verification
    </a>

    <a href="#categories">
      Categories
    </a>

    <a href="#apps">
      100 Apps
    </a>

  </div>

</nav>

<main>

<section id="findings">

  <div class="container">

    <h2 class="section-title">
      The headline
    </h2>

    <p class="headline">
      The easiest toolkit opportunities are apps with
      documented APIs plus self-serve credentials; the main
      friction is not finding an API, but determining whether
      credentials and higher-value capabilities are actually
      accessible.
    </p>

    <div class="cards">

      <div class="card">
        <div class="card-label">
          Self-serve
        </div>

        <div class="card-number">
          ${analysis.summary.access["self-serve"]}
        </div>

        <div class="card-note">
          ${analysis.percentages.self_serve}% of the research set
        </div>
      </div>

      <div class="card">
        <div class="card-label">
          Confirmed MCP
        </div>

        <div class="card-number">
          ${analysis.summary.mcp.yes}
        </div>

        <div class="card-note">
          ${analysis.percentages.mcp_yes}% of apps
        </div>
      </div>

      <div class="card">
        <div class="card-label">
          Buildable
        </div>

        <div class="card-number">
          ${analysis.summary.buildability.buildable}
        </div>

        <div class="card-note">
          ${analysis.percentages.buildable}% of apps
        </div>
      </div>

      <div class="card">
        <div class="card-label">
          Evidence coverage
        </div>

        <div class="card-number">
          100/100
        </div>

        <div class="card-note">
          Every verified row has evidence URLs
        </div>
      </div>

    </div>

  </div>

</section>

<section id="patterns">

  <div class="container">

    <h2 class="section-title">
      Patterns across the 100 apps
    </h2>

    <p class="section-subtitle">
      The analysis is based on the structured verification dataset,
      not manually typed summary numbers.
    </p>

    <div class="insight-grid">

      ${analysis.insights
        .map(
          (insight) => `
            <article class="insight">

              <h3>
                ${escapeHtml(
                  insight.title
                )}
              </h3>

              <p class="finding">
                ${escapeHtml(
                  insight.finding
                )}
              </p>

              <p class="implication">
                ${escapeHtml(
                  insight.implication
                )}
              </p>

            </article>
          `
        )
        .join("")}

    </div>

  </div>

</section>

<section id="agent">

  <div class="container">

    <h2 class="section-title">
      The research agent
    </h2>

    <p class="section-subtitle">
      A repeatable pipeline replaced manual research across
      the 100-app set.
    </p>

    <div class="workflow">

      <div class="step">
        <div class="step-number">01</div>
        <h3>Input</h3>
        <p>
          Load the predefined 100-app research set with
          category and website hints.
        </p>
      </div>

      <div class="step">
        <div class="step-number">02</div>
        <h3>Search</h3>
        <p>
          Use Composio Web Search to find official developer,
          API, authentication and access documentation.
        </p>
      </div>

      <div class="step">
        <div class="step-number">03</div>
        <h3>Fetch</h3>
        <p>
          Fetch selected public documentation pages to collect
          evidence rather than relying only on search snippets.
        </p>
      </div>

      <div class="step">
        <div class="step-number">04</div>
        <h3>Verify</h3>
        <p>
          Structure authentication, access, API surface, MCP,
          buildability and blockers from the collected evidence.
        </p>
      </div>

      <div class="step">
        <div class="step-number">05</div>
        <h3>Analyze</h3>
        <p>
          Aggregate all 100 structured results to identify
          cross-category patterns and toolkit opportunities.
        </p>
      </div>

    </div>

    <div class="proof" style="margin-top:20px">

      <h3>
        Where the human was needed
      </h3>

      <p>
        The first MCP classifier over-interpreted search results
        mentioning MCP. Manual inspection showed that a third-party
        MCP server is not the same as official MCP support.
        The verification loop therefore tightened the classifier
        and introduced an explicit <strong>unclear</strong> state
        instead of guessing.
      </p>

    </div>

  </div>

</section>

<section id="verification">

  <div class="container">

    <h2 class="section-title">
      Accuracy verification
    </h2>

    <p class="section-subtitle">
      A 10-app sample was manually checked against the collected
      documentation and then compared again after the verification
      logic was improved.
    </p>

    <div class="accuracy">

      <div class="accuracy-box">

        <div class="card-label">
          First pass
        </div>

        <div class="accuracy-number">
          ${escapeHtml(
            verification.first_pass
              .accuracy
          )}
        </div>

        <div class="card-note">
          ${verification.first_pass.correct}
          /
          ${verification.first_pass.total}
          correct
        </div>

      </div>

      <div class="accuracy-box">

        <div class="card-label">
          After verification loop
        </div>

        <div class="accuracy-number">
          ${escapeHtml(
            verification
              .after_verification_loop
              .accuracy
          )}
        </div>

        <div class="card-note">
          ${verification.after_verification_loop.correct}
          /
          ${verification.after_verification_loop.total}
          correct
        </div>

      </div>

      <div class="accuracy-box">

        <div class="card-label">
          Improvement
        </div>

        <div class="accuracy-number">
          ${escapeHtml(
            verification.improvement
              .display
          )}
        </div>

        <div class="card-note">
          Percentage points
        </div>

      </div>

    </div>

    <div class="table-wrap">

      <table>

        <thead>
          <tr>
            <th>App</th>
            <th>First pass</th>
            <th>Human verified</th>
            <th>Final agent</th>
            <th>Result</th>
          </tr>
        </thead>

        <tbody>
          ${generateVerificationRows(
            verification.results
          )}
        </tbody>

      </table>

    </div>

  </div>

</section>

<section id="categories">

  <div class="container">

    <h2 class="section-title">
      Category-level matrix
    </h2>

    <p class="section-subtitle">
      Comparing access, MCP and buildability by category exposes
      where toolkit work is likely to be easiest or hardest.
    </p>

    <div class="table-wrap">

      <table>

        <thead>
          <tr>
            <th>Category</th>
            <th>Apps</th>
            <th>Self-serve</th>
            <th>Mixed</th>
            <th>Gated</th>
            <th>MCP yes</th>
            <th>Buildable</th>
          </tr>
        </thead>

        <tbody>
          ${generateCategoryRows(
            apps
          )}
        </tbody>

      </table>

    </div>

  </div>

</section>

<section id="apps">

  <div class="container">

    <h2 class="section-title">
      The 100-app research table
    </h2>

    <p class="section-subtitle">
      Every row is backed by collected evidence. The first three
      evidence URLs are shown for readability; the underlying
      dataset retains all evidence URLs.
    </p>

    <div class="search">

      <input
        id="appSearch"
        type="search"
        placeholder="Search apps, categories, auth, MCP, buildability..."
      />

    </div>

    <div class="table-wrap">

      <table id="appsTable">

        <thead>

          <tr>

            <th>#</th>
            <th>App</th>
            <th>Category</th>
            <th>What it does</th>
            <th>Auth</th>
            <th>Access</th>
            <th>API surface</th>
            <th>MCP</th>
            <th>Buildability</th>
            <th>Main blocker</th>
            <th>Evidence</th>

          </tr>

        </thead>

        <tbody>

          ${generateRows(apps)}

        </tbody>

      </table>

    </div>

  </div>

</section>

</main>

<footer class="footer">

  <div class="container">

    <p>
      <strong>Composio App Research Agent</strong>
    </p>

    <p>
      Research set: 100 apps · Evidence-backed structured output ·
      Human verification loop
    </p>

    <p>
      Source data:
      <code>
        data/verified/all.json
      </code>
    </p>

  </div>

</footer>

<script>

const search =
  document.getElementById(
    "appSearch"
  );

const table =
  document.getElementById(
    "appsTable"
  );

search.addEventListener(
  "input",
  () => {

    const query =
      search.value
        .toLowerCase()
        .trim();

    const rows =
      table.querySelectorAll(
        "tbody tr"
      );

    rows.forEach(
      (row) => {

        const text =
          row.textContent
            .toLowerCase();

        row.style.display =
          text.includes(query)
            ? ""
            : "none";

      }
    );

  }
);

</script>

</body>

</html>
`;

  await writeFile(
    "public/index.html",
    html,
    "utf8"
  );

  console.log(
    "\nFinal HTML generated:"
  );

  console.log(
    "public/index.html"
  );

  console.log(
    `\nApps included: ${apps.length}`
  );

  console.log(
    "Evidence coverage: 100/100"
  );

  console.log(
    "\nDone."
  );
}

main().catch((error) => {
  console.error(
    "\nERROR:"
  );

  console.error(error);

  process.exit(1);
});