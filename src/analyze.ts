import { readFile, writeFile, mkdir } from "node:fs/promises";

type VerifiedResearch = {
  id: number;
  app: string;
  category: string;
  description: string;
  auth_methods: string[];
  access: "self-serve" | "gated" | "mixed" | "unknown";
  api_surface: string;
  mcp: "yes" | "no" | "unclear";
  buildability:
    | "buildable"
    | "partially-buildable"
    | "blocked"
    | "unclear";
  main_blocker: string;
  evidence_urls: string[];
};

function countBy(
  data: VerifiedResearch[],
  getter: (item: VerifiedResearch) => string
) {
  const counts: Record<string, number> = {};

  for (const item of data) {
    const key = getter(item);
    counts[key] = (counts[key] ?? 0) + 1;
  }

  return counts;
}

function countAuth(
  data: VerifiedResearch[]
) {
  const counts: Record<string, number> = {};

  for (const app of data) {
    for (const method of app.auth_methods) {
      counts[method] =
        (counts[method] ?? 0) + 1;
    }
  }

  return counts;
}

function countApiSurfaces(
  data: VerifiedResearch[]
) {
  const counts: Record<string, number> = {};

  for (const app of data) {
    const surfaces =
      app.api_surface
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);

    for (const surface of surfaces) {
      counts[surface] =
        (counts[surface] ?? 0) + 1;
    }
  }

  return counts;
}

function percentage(
  value: number,
  total: number
) {
  if (total === 0) return 0;

  return Number(
    ((value / total) * 100).toFixed(1)
  );
}

function sortDescending(
  counts: Record<string, number>
) {
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({
      name,
      count,
    }));
}

function buildCategoryAnalysis(
  data: VerifiedResearch[]
) {
  const categories = [
    ...new Set(
      data.map((app) => app.category)
    ),
  ];

  return categories.map((category) => {
    const apps =
      data.filter(
        (app) =>
          app.category === category
      );

    const selfServe =
      apps.filter(
        (app) =>
          app.access ===
          "self-serve"
      ).length;

    const gated =
      apps.filter(
        (app) =>
          app.access === "gated"
      ).length;

    const mixed =
      apps.filter(
        (app) =>
          app.access === "mixed"
      ).length;

    const unknown =
      apps.filter(
        (app) =>
          app.access === "unknown"
      ).length;

    const mcpYes =
      apps.filter(
        (app) =>
          app.mcp === "yes"
      ).length;

    const mcpNo =
      apps.filter(
        (app) =>
          app.mcp === "no"
      ).length;

    const mcpUnclear =
      apps.filter(
        (app) =>
          app.mcp === "unclear"
      ).length;

    const buildable =
      apps.filter(
        (app) =>
          app.buildability ===
          "buildable"
      ).length;

    const partiallyBuildable =
      apps.filter(
        (app) =>
          app.buildability ===
          "partially-buildable"
      ).length;

    const blocked =
      apps.filter(
        (app) =>
          app.buildability ===
          "blocked"
      ).length;

    const unclear =
      apps.filter(
        (app) =>
          app.buildability ===
          "unclear"
      ).length;

    return {
      category,
      total: apps.length,

      access: {
        self_serve: selfServe,
        gated,
        mixed,
        unknown,
      },

      mcp: {
        yes: mcpYes,
        no: mcpNo,
        unclear: mcpUnclear,
      },

      buildability: {
        buildable,
        partially_buildable:
          partiallyBuildable,
        blocked,
        unclear,
      },

      self_serve_percentage:
        percentage(
          selfServe,
          apps.length
        ),

      mcp_yes_percentage:
        percentage(
          mcpYes,
          apps.length
        ),

      buildable_percentage:
        percentage(
          buildable,
          apps.length
        ),
    };
  });
}

function generateInsights(
  data: VerifiedResearch[]
) {
  const total = data.length;

  const selfServe =
    data.filter(
      (a) =>
        a.access ===
        "self-serve"
    ).length;

  const gated =
    data.filter(
      (a) =>
        a.access === "gated"
    ).length;

  const mixed =
    data.filter(
      (a) =>
        a.access === "mixed"
    ).length;

  const unknown =
    data.filter(
      (a) =>
        a.access === "unknown"
    ).length;

  const mcpYes =
    data.filter(
      (a) =>
        a.mcp === "yes"
    ).length;

  const mcpNo =
    data.filter(
      (a) =>
        a.mcp === "no"
    ).length;

  const mcpUnclear =
    data.filter(
      (a) =>
        a.mcp === "unclear"
    ).length;

  const buildable =
    data.filter(
      (a) =>
        a.buildability ===
        "buildable"
    ).length;

  const partiallyBuildable =
    data.filter(
      (a) =>
        a.buildability ===
        "partially-buildable"
    ).length;

  const blocked =
    data.filter(
      (a) =>
        a.buildability ===
        "blocked"
    ).length;

  const authCounts =
    countAuth(data);

  const apiCounts =
    countApiSurfaces(data);

  const categoryAnalysis =
    buildCategoryAnalysis(data);

  const easiestCategories =
    [...categoryAnalysis]
      .sort(
        (a, b) =>
          b.buildable_percentage -
          a.buildable_percentage
      )
      .slice(0, 3);

  const hardestCategories =
    [...categoryAnalysis]
      .sort(
        (a, b) =>
          a.buildable_percentage -
          b.buildable_percentage
      )
      .slice(0, 3);

  const insights = [
    {
      title:
        "Self-serve vs gated access",
      finding:
        `${selfServe} of ${total} apps are classified as self-serve, ${mixed} are mixed, ${gated} are gated, and ${unknown} are unknown.`,
      implication:
        "Credential acquisition is a major determinant of toolkit buildability. Mixed-access apps may be technically buildable but require additional account or plan constraints.",
    },

    {
      title:
        "MCP availability",
      finding:
        `${mcpYes} apps have confirmed MCP evidence, ${mcpNo} have evidence against official MCP support, and ${mcpUnclear} remain unclear.`,
      implication:
        "MCP can reduce the amount of API-specific integration work, but MCP mentions must be distinguished from third-party implementations.",
    },

    {
      title:
        "Buildability",
      finding:
        `${buildable} apps are buildable, ${partiallyBuildable} are partially buildable, and ${blocked} are blocked based on the collected evidence.`,
      implication:
        "The easiest toolkit candidates combine a documented API with self-serve credentials or confirmed MCP support.",
    },

    {
      title:
        "Authentication",
      finding:
        `The most frequently detected authentication methods are ${sortDescending(authCounts)
          .slice(0, 3)
          .map(
            (x) =>
              `${x.name} (${x.count})`
          )
          .join(", ")}.`,
      implication:
        "OAuth2 and token-based authentication patterns are important because they determine the credential and connection flow an agent toolkit must implement.",
    },

    {
      title:
        "API surface",
      finding:
        `The most frequently detected API surfaces are ${sortDescending(apiCounts)
          .slice(0, 5)
          .map(
            (x) =>
              `${x.name} (${x.count})`
          )
          .join(", ")}.`,
      implication:
        "REST and related documented interfaces provide the clearest starting point for building agent-callable toolkits.",
    },

    {
      title:
        "Category differences",
      finding:
        `The strongest buildability categories are ${easiestCategories
          .map(
            (x) =>
              `${x.category} (${x.buildable_percentage}%)`
          )
          .join(", ")}.`,
      implication:
        "Category-level differences help prioritize which app families should be tackled first.",
    },

    {
      title:
        "Harder categories",
      finding:
        `The lowest buildability categories are ${hardestCategories
          .map(
            (x) =>
              `${x.category} (${x.buildable_percentage}%)`
          )
          .join(", ")}.`,
      implication:
        "Lower-buildability categories should be reviewed for access restrictions, unclear API documentation, and account-level requirements before engineering investment.",
    },
  ];

  return insights;
}

async function main() {
  console.log(
    "Loading verified research...\n"
  );

  const raw = await readFile(
    "data/verified/all.json",
    "utf8"
  );

  const data =
    JSON.parse(
      raw
    ) as VerifiedResearch[];

  console.log(
    `Loaded ${data.length} apps.\n`
  );

  if (data.length !== 100) {
    console.warn(
      `WARNING: Expected 100 apps but found ${data.length}.`
    );
  }

  const access =
    countBy(
      data,
      (a) => a.access
    );

  const mcp =
    countBy(
      data,
      (a) => a.mcp
    );

  const buildability =
    countBy(
      data,
      (a) => a.buildability
    );

  const auth =
    countAuth(data);

  const apiSurface =
    countApiSurfaces(data);

  const categories =
    countBy(
      data,
      (a) => a.category
    );

  const categoryAnalysis =
    buildCategoryAnalysis(data);

  const insights =
    generateInsights(data);

  const buildableApps =
    data.filter(
      (a) =>
        a.buildability ===
        "buildable"
    );

  const partiallyBuildableApps =
    data.filter(
      (a) =>
        a.buildability ===
        "partially-buildable"
    );

  const blockedApps =
    data.filter(
      (a) =>
        a.buildability ===
        "blocked"
    );

  const analysis = {
    generated_at:
      new Date().toISOString(),

    total_apps:
      data.length,

    summary: {
      access,
      mcp,
      buildability,
    },

    percentages: {
      self_serve:
        percentage(
          access["self-serve"] ?? 0,
          data.length
        ),

      gated:
        percentage(
          access.gated ?? 0,
          data.length
        ),

      mixed:
        percentage(
          access.mixed ?? 0,
          data.length
        ),

      unknown_access:
        percentage(
          access.unknown ?? 0,
          data.length
        ),

      mcp_yes:
        percentage(
          mcp.yes ?? 0,
          data.length
        ),

      mcp_no:
        percentage(
          mcp.no ?? 0,
          data.length
        ),

      mcp_unclear:
        percentage(
          mcp.unclear ?? 0,
          data.length
        ),

      buildable:
        percentage(
          buildability.buildable ??
            0,
          data.length
        ),

      partially_buildable:
        percentage(
          buildability[
            "partially-buildable"
          ] ?? 0,
          data.length
        ),

      blocked:
        percentage(
          buildability.blocked ??
            0,
          data.length
        ),

      unclear_buildability:
        percentage(
          buildability.unclear ??
            0,
          data.length
        ),
    },

    authentication:
      sortDescending(auth),

    api_surfaces:
      sortDescending(apiSurface),

    categories:
      sortDescending(categories),

    category_analysis:
      categoryAnalysis,

    insights,

    buildable_apps:
      buildableApps.map(
        (a) => ({
          app: a.app,
          category: a.category,
          access: a.access,
          mcp: a.mcp,
          api_surface:
            a.api_surface,
        })
      ),

    partially_buildable_apps:
      partiallyBuildableApps.map(
        (a) => ({
          app: a.app,
          category: a.category,
          access: a.access,
          mcp: a.mcp,
          main_blocker:
            a.main_blocker,
        })
      ),

    blocked_apps:
      blockedApps.map(
        (a) => ({
          app: a.app,
          category: a.category,
          main_blocker:
            a.main_blocker,
        })
      ),
  };

  await mkdir(
    "data/final",
    {
      recursive: true,
    }
  );

  await writeFile(
    "data/final/analysis.json",
    JSON.stringify(
      analysis,
      null,
      2
    )
  );

  console.log(
    "Analysis complete."
  );

  console.log(
    "\n=== ACCESS ==="
  );

  console.log(access);

  console.log(
    "\n=== MCP ==="
  );

  console.log(mcp);

  console.log(
    "\n=== BUILDABILITY ==="
  );

  console.log(buildability);

  console.log(
    "\n=== AUTHENTICATION ==="
  );

  console.log(
    sortDescending(auth)
  );

  console.log(
    "\n=== API SURFACE ==="
  );

  console.log(
    sortDescending(apiSurface)
  );

  console.log(
    "\nSaved:"
  );

  console.log(
    "data/final/analysis.json"
  );
}

main().catch((error) => {
  console.error(
    "\nERROR:"
  );

  console.error(error);

  process.exit(1);
});