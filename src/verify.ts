import {
  mkdir,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";

type RawResearch = {
  id: number;
  app: string;
  category: string;
  hint: string;
  searches?: any[];
  evidence_urls?: string[];
  fetched_evidence?: any;
};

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

/* =========================================================
   SEARCH HELPERS
========================================================= */

function getSearchText(
  raw: RawResearch,
  index: number
): string {
  const search = raw.searches?.[index];

  if (!search) {
    return "";
  }

  const answer =
    search?.result?.data?.answer ?? "";

  const citations =
    search?.result?.data?.citations ?? [];

  const citationText = citations
    .map(
      (citation: any) =>
        `${citation?.title ?? ""} ${citation?.url ?? ""}`
    )
    .join("\n");

  return `${answer}\n${citationText}`.toLowerCase();
}

function getSearchAnswer(
  raw: RawResearch,
  index: number
): string {
  return String(
    raw.searches?.[index]?.result?.data?.answer ??
      ""
  ).toLowerCase();
}

function getSearchCitations(
  raw: RawResearch,
  index: number
): any[] {
  return (
    raw.searches?.[index]?.result?.data
      ?.citations ?? []
  );
}

/* =========================================================
   AUTHENTICATION
========================================================= */

function extractAuth(
  raw: RawResearch
): string[] {
  const text = getSearchText(raw, 0);

  const methods = new Set<string>();

  if (
    text.includes("oauth 2.0") ||
    text.includes("oauth2") ||
    text.includes("oauth")
  ) {
    methods.add("OAuth2");
  }

  if (
    text.includes("api key") ||
    text.includes("api keys") ||
    text.includes("apikey")
  ) {
    methods.add("API key");
  }

  if (
    text.includes("basic authentication") ||
    text.includes("basic auth")
  ) {
    methods.add("Basic");
  }

  if (
    text.includes("bearer token") ||
    text.includes("access token") ||
    text.includes("authentication token")
  ) {
    methods.add("Token");
  }

  if (
    text.includes("jwt") ||
    text.includes("json web token")
  ) {
    methods.add("JWT");
  }

  return [...methods];
}

/* =========================================================
   ACCESS / GATING
========================================================= */

function extractAccess(
  raw: RawResearch
): VerifiedResearch["access"] {
  const text = getSearchText(raw, 1);

  const selfServeSignals = [
    "free developer",
    "free developer edition",
    "free trial",
    "free plan",
    "free tier",
    "sign up",
    "signup",
    "self-serve",
    "self serve",
    "register",
    "create an account",
    "developer account",
    "get started",
    "start free",
    "no credit card",
  ];

  const gatedSignals = [
    "contact sales",
    "contact your account executive",
    "contact us",
    "contact our sales",
    "partner program",
    "partnership",
    "approval required",
    "admin approval",
    "administrator approval",
    "security review",
    "paid plan",
    "paid add-on",
    "enterprise plan",
    "enterprise only",
    "enterprise customers",
    "requires a paid",
    "requires payment",
    "request access",
    "request approval",
  ];

  const hasSelfServe =
    selfServeSignals.some((signal) =>
      text.includes(signal)
    );

  const hasGated =
    gatedSignals.some((signal) =>
      text.includes(signal)
    );

  if (hasSelfServe && hasGated) {
    return "mixed";
  }

  if (hasSelfServe) {
    return "self-serve";
  }

  if (hasGated) {
    return "gated";
  }

  return "unknown";
}

/* =========================================================
   API SURFACE
========================================================= */

function extractApiSurface(
  raw: RawResearch
): string {
  const text = getSearchText(raw, 0);

  const surfaces: string[] = [];

  if (
    text.includes("rest api") ||
    text.includes("restful api") ||
    text.includes("restful")
  ) {
    surfaces.push("REST");
  }

  if (text.includes("graphql")) {
    surfaces.push("GraphQL");
  }

  if (
    text.includes("soap api") ||
    text.includes("soap")
  ) {
    surfaces.push("SOAP");
  }

  if (text.includes("webhook")) {
    surfaces.push("Webhooks");
  }

  if (text.includes("bulk api")) {
    surfaces.push("Bulk API");
  }

  if (
    text.includes("sdk") ||
    text.includes("software development kit")
  ) {
    surfaces.push("SDK");
  }

  if (surfaces.length === 0) {
    return "Documented API surface not clearly identified";
  }

  return surfaces.join(", ");
}

/* =========================================================
   MCP VERIFICATION
========================================================= */

function extractMcp(
  raw: RawResearch
): VerifiedResearch["mcp"] {
  const answer = getSearchAnswer(raw, 2);

  const citations =
    getSearchCitations(raw, 2);

  if (!answer && citations.length === 0) {
    return "unclear";
  }

  const appName =
    raw.app.toLowerCase();

  const appNameCompact =
    appName.replace(/[^a-z0-9]/g, "");

  /*
   * -------------------------------------------------------
   * 1. EXPLICIT OFFICIAL MCP CLAIMS
   *
   * These are stronger than generic third-party mentions.
   * -------------------------------------------------------
   */

  const officialPositiveSignals = [
    "official mcp",
    "officially provides mcp",
    "officially supports mcp",
    "native mcp",
    "official mcp server",
    "provides an official mcp",
    "official hosted mcp",
    "hosted mcp server",
    "remote mcp server",
  ];

  const hasOfficialPositive =
    officialPositiveSignals.some(
      (signal) =>
        answer.includes(signal)
    );

  /*
   * The app must also be connected to that claim.
   */

  const appConnected =
    answer.includes(appName) ||
    answer.includes(
      appNameCompact
    );

  if (
    hasOfficialPositive &&
    appConnected
  ) {
    return "yes";
  }

  /*
   * -------------------------------------------------------
   * 2. NATIVE / PROVIDES / SUPPORTS MCP
   *
   * These phrases are useful when the answer doesn't use
   * the word "official".
   * -------------------------------------------------------
   */

 const nativeSignals = [
  "native model context protocol",
  "native mcp server",
  "provides two distinct model context protocol",
  "provides four pre-built mcp servers",
  "provides an mcp server",
  "provides an official hosted",
  "provides an official mcp",
  "provides an official",
  "provides mcp servers",
  "supports mcp",
  "supports the model context protocol",
  "has an mcp server",
  "offers an mcp server",
  "official hosted mcp",
  "official hosted model context protocol",
  "hosted model context protocol",
  "remote mcp server",
];

  const hasNativeSignal =
    nativeSignals.some(
      (signal) =>
        answer.includes(signal)
    );

  if (
    hasNativeSignal &&
    appConnected
  ) {
    return "yes";
  }

  /*
   * -------------------------------------------------------
   * 3. EXPLICIT NO OFFICIAL MCP
   *
   * This must happen BEFORE generic third-party detection.
   * -------------------------------------------------------
   */

  const explicitNoSignals = [
    "there is no official",
    "there's no official",
    "no official mcp server",
    "no official mcp",
    "not an official mcp",
    "not an official",
    "does not have an official mcp",
    "doesn't have an official mcp",
    "does not provide an official mcp",
    "doesn't provide an official mcp",
    "no native mcp",
  ];

  const explicitNo =
    explicitNoSignals.some(
      (signal) =>
        answer.includes(signal)
    );

  if (explicitNo) {
    return "no";
  }

  /*
   * -------------------------------------------------------
   * 4. THIRD-PARTY / COMMUNITY ONLY
   *
   * If the answer says MCP exists but only identifies
   * outside providers, this is NOT official MCP.
   *
   * Example: Podio -> ShareFile.
   * Example: Copper -> community servers.
   * -------------------------------------------------------
   */

  const thirdPartySignals = [
    "third-party",
    "third party",
    "community-developed",
    "community developed",
    "community-maintained",
    "community maintained",
    "unofficial",
    "other providers",
    "multiple organizations provide",
    "several third-party",
    "available implementations include",
  ];

  const hasThirdParty =
    thirdPartySignals.some(
      (signal) =>
        answer.includes(signal)
    );

  /*
   * If third-party language exists and we didn't establish
   * an official provider above, don't call it "yes".
   */

  if (hasThirdParty) {
    return "unclear";
  }

  /*
   * -------------------------------------------------------
   * 5. OFFICIAL-DOMAIN CITATION CHECK
   *
   * A citation can confirm official MCP when:
   *
   * - its URL is on the app's domain
   * - AND its title is explicitly MCP-related
   *
   * This correctly handles:
   * Pipedrive -> support.pipedrive.com
   * Attio -> docs.attio.com
   * Close -> help.close.com
   * -------------------------------------------------------
   */

  let hintDomain = "";

  try {
    const hint =
      String(raw.hint ?? "").trim();

    if (hint) {
      const normalizedHint =
        hint.startsWith("http")
          ? hint
          : `https://${hint}`;

      hintDomain =
        new URL(normalizedHint)
          .hostname
          .replace(/^www\./, "")
          .toLowerCase();
    }
  } catch {
    hintDomain = "";
  }

  for (const citation of citations) {
    const title =
      String(
        citation?.title ?? ""
      ).toLowerCase();

    const url =
      String(
        citation?.url ?? ""
      ).toLowerCase();

    const author =
      String(
        citation?.author ?? ""
      ).toLowerCase();

    const titleHasMcp =
      title.includes("mcp") ||
      title.includes(
        "model context protocol"
      );

    if (!titleHasMcp) {
      continue;
    }

    const normalizedUrl =
      url
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "");

    /*
     * Check whether the citation belongs to the app.
     */

    const officialDomain =
      hintDomain.length > 0 &&
      normalizedUrl.includes(
        hintDomain
      );

    const appInDomain =
      appNameCompact.length >= 5 &&
      normalizedUrl.includes(
        appNameCompact
      );

    const titleHasApp =
      title.includes(appName);

    const authorMatchesApp =
      author.length > 0 &&
      (
        author.includes(appName) ||
        appName.includes(author)
      );

    /*
     * Official app domain + MCP-specific page.
     */

    if (
      officialDomain ||
      appInDomain ||
      authorMatchesApp
    ) {
      return "yes";
    }

    /*
     * Do NOT accept a generic third-party page simply
     * because the title contains the app name + MCP.
     *
     * This is important for Podio.
     */
  }

  /*
   * -------------------------------------------------------
   * 6. APP + MCP EXPLICITLY MENTIONED
   *
   * Only use this when the answer itself clearly says
   * that the app provides/supports MCP.
   * -------------------------------------------------------
   */

  const explicitAppMcpSignals = [
    `${appName} provides mcp`,
    `${appName} supports mcp`,
    `${appName} has an mcp`,
    `${appName} offers an mcp`,
    `${appName} mcp server`,
    `${appName} native mcp`,
    `${appName} official mcp`,
  ];

  if (
    explicitAppMcpSignals.some(
      (signal) =>
        answer.includes(signal)
    )
  ) {
    return "yes";
  }

  /*
   * -------------------------------------------------------
   * 7. MCP MENTIONED BUT NOT PROVEN
   * -------------------------------------------------------
   */

  if (answer.includes("mcp")) {
    return "unclear";
  }

  return "unclear";
}

/* =========================================================
   BUILDABILITY
========================================================= */

function extractBuildability(
  access: VerifiedResearch["access"],
  mcp: VerifiedResearch["mcp"],
  apiSurface: string
): VerifiedResearch["buildability"] {
  const hasApi =
    !apiSurface.includes(
      "not clearly identified"
    );

  if (
    hasApi &&
    access === "self-serve"
  ) {
    return "buildable";
  }

  if (
    mcp === "yes" &&
    access === "self-serve"
  ) {
    return "buildable";
  }

  if (
    hasApi &&
    access === "mixed"
  ) {
    return "partially-buildable";
  }

  if (
    hasApi &&
    access === "gated"
  ) {
    return "partially-buildable";
  }

  if (mcp === "yes") {
    return "buildable";
  }

  if (
    !hasApi &&
    mcp !== "yes"
  ) {
    return "blocked";
  }

  return "unclear";
}

/* =========================================================
   MAIN BLOCKER
========================================================= */

function extractBlocker(
  access: VerifiedResearch["access"],
  mcp: VerifiedResearch["mcp"],
  apiSurface: string
): string {
  if (access === "gated") {
    return "Credential or API access requires a paid plan, approval, partnership, or sales process.";
  }

  if (access === "mixed") {
    return "Some API access is self-serve, while other capabilities require paid access, approval, or account-level permissions.";
  }

  if (
    apiSurface.includes(
      "not clearly identified"
    )
  ) {
    return "Public API surface was not clearly established from the collected evidence.";
  }

  if (mcp === "unclear") {
    return "No confirmed official MCP evidence was established from the MCP-specific search.";
  }

  if (mcp === "no") {
    return "No official MCP support was established from the collected evidence.";
  }

  return "No major blocker identified from the collected evidence.";
}

/* =========================================================
   DESCRIPTION
========================================================= */

function extractDescription(
  app: string,
  category: string
): string {
  return `${app} is a ${category.toLowerCase()} application.`;
}

/* =========================================================
   VERIFY FILE
========================================================= */

async function verifyFile(
  filePath: string
): Promise<VerifiedResearch> {
  const raw = JSON.parse(
    await readFile(
      filePath,
      "utf8"
    )
  ) as RawResearch;

  const authMethods =
    extractAuth(raw);

  const access =
    extractAccess(raw);

  const apiSurface =
    extractApiSurface(raw);

  const mcp =
    extractMcp(raw);

  const buildability =
    extractBuildability(
      access,
      mcp,
      apiSurface
    );

  const mainBlocker =
    extractBlocker(
      access,
      mcp,
      apiSurface
    );

  return {
    id: raw.id,
    app: raw.app,
    category: raw.category,

    description:
      extractDescription(
        raw.app,
        raw.category
      ),

    auth_methods:
      authMethods.length > 0
        ? authMethods
        : ["Unknown"],

    access,

    api_surface:
      apiSurface,

    mcp,

    buildability,

    main_blocker:
      mainBlocker,

    evidence_urls:
      raw.evidence_urls ?? [],
  };
}

/* =========================================================
   MAIN
========================================================= */

async function main() {
  console.log(
    "Starting verification...\n"
  );

  const files = (
    await readdir("data/raw")
  )
    .filter(
      (file) =>
        file.endsWith(".json")
    )
    .sort((a, b) => {
      const aId = parseInt(
        a.split("-")[0]
      );

      const bId = parseInt(
        b.split("-")[0]
      );

      return aId - bId;
    });

  console.log(
    `Found ${files.length} raw research files.\n`
  );

  await mkdir(
    "data/verified",
    {
      recursive: true,
    }
  );

  const verifiedResults: VerifiedResearch[] =
    [];

  for (const file of files) {
    try {
      const filePath =
        `data/raw/${file}`;

      console.log(
        `Verifying: ${file}`
      );

      const result =
        await verifyFile(
          filePath
        );

      verifiedResults.push(
        result
      );

      const outputPath =
        `data/verified/${file}`;

      await writeFile(
        outputPath,
        JSON.stringify(
          result,
          null,
          2
        )
      );

      console.log(
        `Saved: ${outputPath}\n`
      );
    } catch (error) {
      console.error(
        `Failed to verify: ${file}`
      );

      console.error(error);
    }
  }

  await writeFile(
    "data/verified/all.json",
    JSON.stringify(
      verifiedResults,
      null,
      2
    )
  );

  console.log(
    `\nVerification complete: ${verifiedResults.length} apps`
  );

  console.log(
    "Saved: data/verified/all.json"
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});