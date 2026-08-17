import "dotenv/config";
import { Composio } from "@composio/core";
import { mkdir, writeFile } from "node:fs/promises";
import { apps } from "./apps.js";

const composio = new Composio({
  apiKey: process.env.COMPOSIO_API_KEY,
});

const TOOL_VERSION = "20260618_00";

async function searchApp(app: (typeof apps)[number]) {
  console.log(`\nResearching ${app.id}/100: ${app.name}`);

  // Three targeted searches for the required assignment fields
  const queries = [
    `"${app.name}" official developer API documentation authentication OAuth API key REST GraphQL`,
    `"${app.name}" official developer credentials API access pricing free trial approval partner`,
    `"${app.name}" official MCP server Model Context Protocol agent tools`,
  ];

  const searches = [];

  // Run each targeted search
  for (const query of queries) {
    console.log(`Searching: ${query}`);

    const result = await composio.tools.execute(
      "COMPOSIO_SEARCH_WEB",
      {
        userId: "research-agent",
        version: TOOL_VERSION,
        arguments: {
          query,
        },
      }
    );

    searches.push({
      query,
      result,
    });
  }

  // Collect unique evidence URLs from all searches
  const urls = [
    ...new Set(
      searches.flatMap(
        (search) =>
          search.result.data?.citations
            ?.map((citation: any) => citation.url)
            .filter(
              (url: string | undefined): url is string =>
                Boolean(url)
            ) ?? []
      )
    ),
  ].slice(0, 12);

  console.log(`Found ${urls.length} evidence URLs`);

  // Fetch actual page contents
  let fetchedEvidence = null;

  if (urls.length > 0) {
    fetchedEvidence = await composio.tools.execute(
      "COMPOSIO_SEARCH_FETCH_URL_CONTENT",
      {
        userId: "research-agent",
        version: TOOL_VERSION,
        arguments: {
          urls,
          text: true,
          summary: false,
          max_characters: 10000,
        },
      }
    );
  }

  // Store raw research and evidence
  const rawResearch = {
    id: app.id,
    app: app.name,
    category: app.category,
    hint: app.hint,
    researched_at: new Date().toISOString(),

    searches,

    evidence_urls: urls,

    fetched_evidence: fetchedEvidence,
  };

  await mkdir("data/raw", { recursive: true });

  const filename = app.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const outputPath = `data/raw/${app.id}-${filename}.json`;

  await writeFile(
    outputPath,
    JSON.stringify(rawResearch, null, 2)
  );

  console.log(`Saved: ${outputPath}`);
}

async function main() {
  const researchApps = apps;

  for (const app of researchApps) {
    try {
      await searchApp(app);
    } catch (error) {
      console.error(`Failed: ${app.name}`);
      console.error(error);
    }
  }

  console.log("\nResearch complete.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});