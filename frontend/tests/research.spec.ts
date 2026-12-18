import { expect, test, type Page, type Route } from "@playwright/test";
import type { Message, ResearchRun, Workspace } from "../src/api";

const chatId = "f".repeat(32);
const firstId = "a".repeat(32);
const secondId = "b".repeat(32);
const candidate = {
  capture_id: "c".repeat(32),
  content_hash: "1".repeat(64),
  manifest_hash: "2".repeat(64),
  retrieved_at: "2026-10-17T12:00:00Z",
  stale: true,
};
const allowance = {
  model_calls: 0,
  tokens: 0,
  seconds: 30,
  estimated_model_usd: 0,
  hosted_searches: 0,
};
function recorded(
  id = firstId,
  state: ResearchRun["state"] = "partial",
): ResearchRun {
  return {
    id,
    submission_id: id,
    request: "Inspect the recorded Northstar report",
    query: "Northstar report",
    chat_id: chatId,
    state,
    created_at: "2026-10-21T12:00:00Z",
    updated_at: "2026-10-21T12:00:01Z",
    permissions: {
      source_mode: "saved_only",
      hosted_allowed: false,
      memory_recall: false,
      memory_derived: false,
      chat_id: chatId,
    },
    budget: {
      total: allowance,
      consumed: { ...allowance, seconds: 1 },
      reserved: { ...allowance, seconds: 0 },
      remaining: { ...allowance, seconds: 29 },
      deadline: "2026-10-21T12:00:30Z",
      daily_search: { used: 2, remaining: 18, limit: 20 },
    },
    result:
      state === "partial"
        ? {
            lookup_state: "ready",
            search_limited: false,
            skipped_count: 0,
            candidates: [candidate],
            summary: "One saved version was inspected.",
          }
        : null,
    events: [
      {
        sequence: 1,
        at: "2026-10-21T12:00:00Z",
        kind: "submitted",
        summary: "Request recorded.",
      },
      ...(state === "partial"
        ? [
            {
              sequence: 2,
              at: "2026-10-21T12:00:01Z",
              kind: "lookup",
              summary: "Saved-evidence lookup completed.",
            },
          ]
        : []),
    ],
  };
}
function assessed(decision: "ready" | "clarify" = "ready"): ResearchRun {
  const run = recorded(
    firstId,
    decision === "clarify" ? "clarification" : "partial",
  );
  run.workflow = "requirements";
  run.query = "";
  run.result = null;
  run.request =
    "Compare Northstar Class A revenue in FY2025, in USD millions, using annual reports only; do not search the web.";
  run.assessment = {
    version: 1,
    decision,
    subjects: [
      {
        id: "northstar-a",
        kind: "security",
        name: "Northstar Class A",
        identifiers: [
          { kind: "ticker", text: "NSTA" },
          { kind: "listing", text: "Example exchange" },
        ],
      },
    ],
    items: [
      {
        id: "revenue",
        subject_ids: ["northstar-a"],
        criterion: "Compare the requested revenue measure",
        period: "FY2025",
        unit: "millions",
        currency: "USD",
        freshness: "Annual report for FY2025",
        mandatory: true,
      },
    ],
    constraints: [
      {
        kind: "source",
        strength: "require",
        item_ids: ["revenue"],
        criterion: "Annual reports only",
      },
      {
        kind: "search",
        strength: "forbid",
        item_ids: [],
        criterion: "Do not search the web",
      },
    ],
    clarifications:
      decision === "clarify"
        ? [
            {
              kind: "period",
              item_ids: ["revenue"],
              quote: "FY2025",
              question: "Which reporting period should be used?",
            },
          ]
        : [],
    completion_criterion: run.request,
  };
  run.budget.total = {
    ...allowance,
    model_calls: 4,
    tokens: 100000,
    seconds: 120,
    estimated_model_usd: 1,
  };
  run.budget.consumed = { ...run.budget.consumed, model_calls: 1, tokens: 48 };
  run.budget.remaining = {
    ...run.budget.total,
    model_calls: 3,
    tokens: 99952,
    seconds: 119,
  };
  run.budget.deadline = "2026-10-21T12:02:00Z";
  run.events = [
    run.events![0],
    {
      sequence: 2,
      at: "2026-10-21T12:00:01Z",
      kind: "requirements_finished",
      summary: "Research requirements recorded.",
    },
  ];
  return run;
}
function evidenceReviewed(): ResearchRun {
  const run = assessed();
  run.workflow = "evidence_review";
  const base = run.assessment!;
  base.subjects.push({
    id: "boreal",
    kind: "company",
    name: "Boreal",
    identifiers: [],
  });
  base.items = [
    { ...base.items[0], id: "revenue", criterion: "Northstar revenue" },
    {
      ...base.items[0],
      id: "boreal-revenue",
      criterion: "Boreal revenue",
      subject_ids: ["boreal"],
      period: "FY2024",
      currency: "SEK",
    },
    {
      ...base.items[0],
      id: "price",
      criterion: "Current share price",
      period: null,
      unit: null,
    },
    { ...base.items[0], id: "profit", criterion: "Operating profit" },
    {
      ...base.items[0],
      id: "expenses",
      criterion: "Boreal expenses",
      subject_ids: ["boreal"],
      period: "FY2024",
      currency: "SEK",
    },
  ];
  const source = {
    ...candidate,
    id: "c1",
    title: "Saved Northstar annual report",
    url: "https://example.org/report",
    published_at: "2026-01-20T12:00:00Z",
    modified_at: null,
    completeness: { maestro_truncated: false, full_page: false as const },
  };
  const passages = [
    {
      id: "p1",
      source_id: "c1",
      start: 0,
      end: 24,
      text: "FY2025 revenue was USD 10.",
      passage_hash: "3".repeat(64),
    },
    {
      id: "p2",
      source_id: "c1",
      start: 25,
      end: 50,
      text: "Old observed share price.",
      passage_hash: "4".repeat(64),
    },
    {
      id: "p3",
      source_id: "c1",
      start: 51,
      end: 76,
      text: "Operating profit was 4.",
      passage_hash: "5".repeat(64),
    },
    {
      id: "p4",
      source_id: "c2",
      start: 0,
      end: 25,
      text: "Operating profit was 6.",
      passage_hash: "6".repeat(64),
    },
  ];
  for (const passage of passages)
    passage.end = passage.start + Array.from(passage.text).length;
  const support = (
    index: number,
    temporal: "historical" | "refresh" = "historical",
  ) => ({
    passage_id: passages[index].id,
    quote: passages[index].text,
    temporal_scope: temporal,
    period: temporal === "historical" ? "FY2025" : null,
    observation_date: null,
    source_id: passages[index].source_id,
    start: passages[index].start,
    end: passages[index].end,
    freshness_basis:
      temporal === "historical"
        ? "explicit_requested_period"
        : "fresh_origin_check_required",
    best_before: null,
  });
  run.evidence_review = {
    version: 1,
    checked_at: "2026-10-23T10:00:00Z",
    offset_unit: "unicode_codepoint",
    lookup: { state: "limited", search_limited: true, skipped_count: 3 },
    selection: { limited: true, omitted_count: 2 },
    sources: [
      source,
      {
        ...source,
        id: "c2",
        capture_id: "d".repeat(32),
        title: "Alternative profit disclosure",
        url: "https://example.org/alternative",
        content_hash: "7".repeat(64),
      },
    ],
    passages,
    items: [
      {
        item_id: "revenue",
        state: "covered",
        reason: "The historical period and requested measure match.",
        supports: [support(0)],
      },
      {
        item_id: "boreal-revenue",
        state: "missing",
        reason: "No sufficient support in the inspected candidates.",
        supports: [],
      },
      {
        item_id: "price",
        state: "stale",
        reason: "The old quote does not establish the current price.",
        suitability_reason: "No current observation is available.",
        supports: [support(1, "refresh")],
      },
      {
        item_id: "profit",
        state: "conflicting",
        reason: "The supplied disclosures disagree.",
        supports: [support(2), support(3)],
      },
      {
        item_id: "expenses",
        state: "unavailable",
        reason: "The saved source could not be verified.",
        supports: [],
      },
    ],
  };
  return run;
}
function citedDraft(): ResearchRun {
  const run = evidenceReviewed();
  run.workflow = "research_draft";
  run.state = "draft";
  const [revenue, missing] = run.assessment!.items;
  const [covered, unsupported] = run.evidence_review!.items;
  covered.supports = covered.supports.map((support) => ({
    ...support,
    suitability: "suitable",
  }));
  run.assessment!.items = [
    revenue,
    { ...revenue, id: "context", criterion: "Interpret revenue context" },
    { ...revenue, id: "growth", criterion: "Calculate revenue growth" },
    missing,
  ];
  run.evidence_review!.items = [
    covered,
    { ...covered, item_id: "context" },
    { ...covered, item_id: "growth" },
    unsupported,
  ];
  const statements = [
    ["fact", "Northstar reported FY2025 revenue of USD 10.", null],
    [
      "interpretation",
      "The quoted revenue describes the FY2025 reporting period.",
      null,
    ],
    [
      "gap",
      "A derived calculation is required and has not been computed.",
      "calculation_required",
    ],
    [
      "gap",
      "Boreal revenue is not supported by the inspected evidence.",
      "coverage_gap",
    ],
  ] as const;
  run.draft = {
    version: 2,
    state: "unreviewed",
    reason: "draft_requires_review",
    packet_hash: "8".repeat(64),
    coverage_hash: "9".repeat(64),
    items: run.assessment!.items.map((item, index) => ({
      item_id: item.id,
      coverage_state: run.evidence_review!.items[index].state,
      kind: statements[index][0],
      text: statements[index][1],
      subject_ids: item.subject_ids,
      criterion: item.criterion,
      period: item.period,
      unit: item.unit,
      currency: item.currency,
      freshness: item.freshness,
      gap_reason: statements[index][2],
      supports: index < 2 ? structuredClone(covered.supports) : [],
    })),
  };
  return run;
}
function reviewedAnswer(): ResearchRun {
  const run = citedDraft();
  run.workflow = "research_answer";
  run.state = "accepted";
  run.assessment!.items = run.assessment!.items.slice(0, 1);
  run.evidence_review!.items = run.evidence_review!.items.slice(0, 1);
  run.draft!.items = run.draft!.items.slice(0, 1);
  run.final_review = {
    version: 1,
    basis: "semantic",
    outcome: "accepted",
    reason_code: null,
    reason:
      "The answer satisfies the request using the quoted historical evidence.",
    assessment_hash: "0".repeat(64),
    packet_hash: run.draft!.packet_hash,
    coverage_hash: run.draft!.coverage_hash,
    draft_hash: "a".repeat(64),
    items: [
      {
        item_id: "revenue",
        outcome: "accepted",
        reason:
          "The statement preserves the supported FY2025 figure, period and currency.",
      },
    ],
  };
  run.events!.push({
    sequence: 3,
    at: "2026-10-21T12:00:02Z",
    kind: "review_recorded",
    summary: "Final review accepted the saved-evidence answer.",
  });
  run.budget.consumed = { ...run.budget.consumed, model_calls: 4, tokens: 220 };
  run.budget.remaining = {
    ...run.budget.remaining,
    model_calls: 0,
    tokens: 99780,
  };
  return run;
}
function deferred() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}
type Submission = {
  submission_id: string;
  request: string;
  source_mode?: "saved_only" | "research";
  query: string;
  workflow: "research_answer";
  chat_id: string | null;
};
type ReviewedSubmission = {
  submission_id: string;
  text: string;
  chat_id: string;
  model: string;
};
type MockState = {
  runs: ResearchRun[];
  posts: Submission[];
  reviewedPosts: ReviewedSubmission[];
  workspaceMessages: Message[];
  workspaceReads: number;
  listReads: number;
  detailReads: number;
  list?: (route: Route) => Promise<void>;
  create?: (route: Route, body: Submission) => Promise<void>;
  detail?: (route: Route, run: ResearchRun | undefined) => Promise<void>;
  reviewed?: (route: Route, run: ResearchRun) => Promise<void>;
  workspace?: (route: Route, workspace: Workspace) => Promise<void>;
};
async function fixture(
  page: Page,
  runs: ResearchRun[] = [],
  localChat = false,
) {
  const state: MockState = {
    runs,
    posts: [],
    reviewedPosts: [],
    workspaceMessages: [],
    workspaceReads: 0,
    listReads: 0,
    detailReads: 0,
  };
  await page.clock.install();
  await page.route("**/api/workspace**", async (route) => {
    state.workspaceReads += 1;
    const response = await route.fetch({
      url: new URL("/api/workspace", route.request().url()).href,
    });
    const workspace = await response.json();
    workspace.active_chat_id = chatId;
    workspace.chats = [
      {
        id: chatId,
        title: "Synthetic originating conversation",
        created_at: "2026-10-21T12:00:00Z",
        updated_at: "2026-10-21T12:00:00Z",
      },
    ];
    workspace.messages = state.workspaceMessages;
    workspace.work.config.enabled = false;
    if (localChat) {
      Object.assign(workspace.provider.config, {
        protocol: "ollama",
        model: "synthetic-ollama:latest",
        pricing_verified: true,
      });
      Object.assign(workspace.provider, {
        credentials_required: false,
        models: ["synthetic-ollama:latest", "synthetic-devstral:latest"],
      });
    }
    if (state.workspace) return state.workspace(route, workspace);
    await route.fulfill({ json: workspace });
  });
  await page.route("**/api/chat/reviewed", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().headers()["x-maestro-csrf"]).toBeTruthy();
    const body = route.request().postDataJSON() as ReviewedSubmission;
    state.reviewedPosts.push(body);
    const run: ResearchRun = {
      ...recorded(firstId, "queued"),
      submission_id: body.submission_id,
      request: body.text,
      query: "",
      workflow: "research_answer",
      chat_id: body.chat_id,
      chat_route: {
        decision: null,
        direct_memory_allowed: true,
        model: body.model,
      },
    };
    const total = { ...allowance, model_calls: 7, tokens: 50000, seconds: 180 };
    run.budget = {
      ...run.budget,
      total,
      consumed: { ...allowance, seconds: 0 },
      reserved: { ...allowance, seconds: 0 },
      remaining: total,
      deadline: "2026-10-21T12:03:00Z",
    };
    state.runs = [run];
    if (state.reviewed) return state.reviewed(route, run);
    await route.fulfill({ status: 202, json: { run, created: true } });
  });
  await page.route("**/api/research/runs**", async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    if (url.pathname === "/api/research/runs") {
      if (method === "GET") {
        state.listReads += 1;
        expect(url.searchParams.get("limit")).toBe("20");
        if (state.list) return state.list(route);
        return route.fulfill({
          json: {
            runs: state.runs.map(({ events: _events, ...run }) => run),
            skipped_count: 0,
          },
        });
      }
      expect(method).toBe("POST");
      expect(route.request().headers()["x-maestro-csrf"]).toBeTruthy();
      const body = route.request().postDataJSON() as Submission;
      state.posts.push(body);
      if (state.create) return state.create(route, body);
      const run = { ...recorded(firstId, "queued"), ...body };
      state.runs = [run];
      return route.fulfill({ status: 202, json: { run, created: true } });
    }
    const id = url.pathname.split("/")[4];
    const run = state.runs.find((item) => item.id === id);
    if (method === "GET") {
      state.detailReads += 1;
      if (state.detail) return state.detail(route, run);
      return route.fulfill({
        status: run ? 200 : 404,
        json: run || { detail: "This research run is unavailable." },
      });
    }
    expect(route.request().headers()["x-maestro-csrf"]).toBeTruthy();
    if (method === "DELETE") {
      state.runs = state.runs.filter((item) => item.id !== id);
      return route.fulfill({ json: { deleted: true } });
    }
    expect(method).toBe("POST");
    expect(url.pathname.endsWith("/cancel")).toBeTruthy();
    const cancelled = {
      ...run!,
      state: "cancelled" as const,
      updated_at: "2026-10-21T12:00:02Z",
      events: [
        ...(run?.events || []),
        {
          sequence: 3,
          at: "2026-10-21T12:00:02Z",
          kind: "cancelled",
          summary: "Cancellation recorded.",
        },
      ],
    };
    state.runs = state.runs.map((item) => (item.id === id ? cancelled : item));
    return route.fulfill({ json: cancelled });
  });
  return state;
}
const selected = (page: Page) =>
  page.getByRole("region", { name: "Selected research run" });
async function open(page: Page, suffix = "") {
  await page.goto("/" + suffix);
  if (!suffix)
    await page.getByRole("button", { name: "Research", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Research", exact: true }),
  ).toBeVisible();
}
const focus = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new Event("focus")));

test("Workspace review is opt-in, captures the displayed model and reuses recorded-run progress", async ({
  page,
}) => {
  const state = await fixture(page, [], true);
  await page.goto(`/?chat=${chatId}`);
  await page
    .getByRole("textbox", { name: "Message Maestro" })
    .fill("Explain BFS versus DFS in two sentences.");
  await page.getByRole("button", { name: "Choose model:" }).click();
  await page
    .getByRole("button", { name: "synthetic-devstral:latest", exact: true })
    .click();
  expect(state.reviewedPosts).toHaveLength(0);
  await page.screenshot({
    path: test.info().outputPath("review-request-desktop.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 375, height: 812 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("review-request-mobile.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Review request", exact: true })
    .click();
  await expect(selected(page).getByRole("status")).toHaveText("Queued");
  expect(state.reviewedPosts).toHaveLength(1);
  expect(state.reviewedPosts[0]).toMatchObject({
    chat_id: chatId,
    model: "synthetic-devstral:latest",
    text: "Explain BFS versus DFS in two sentences.",
  });
  expect(state.reviewedPosts[0].submission_id).toMatch(/^[a-f0-9]{32}$/);
  expect(state.posts).toHaveLength(0);
  expect(page.url()).not.toContain("BFS");
  state.runs[0] = {
    ...state.runs[0],
    state: "answered",
    chat_route: { ...state.runs[0].chat_route!, decision: "direct" },
    budget: {
      ...state.runs[0].budget,
      consumed: { ...allowance, model_calls: 2, tokens: 128, seconds: 2 },
      remaining: {
        ...state.runs[0].budget.total,
        model_calls: 5,
        tokens: 49872,
        seconds: 178,
      },
    },
  };
  await focus(page);
  await expect(selected(page).getByRole("status")).toHaveText(
    "Direct reply recorded",
  );
  await expect(selected(page)).not.toContainText("Review unavailable");
  await expect(selected(page)).not.toContainText("No assessment is available");
  await expect(
    selected(page).getByRole("link", { name: "Open originating conversation" }),
  ).toHaveAttribute("href", `/?chat=${chatId}`);
  await expect(
    page.getByRole("textbox", { name: "Research request", exact: true }),
  ).toBeEnabled();
  const permissions = selected(page).getByRole("region", {
    name: "Captured sharing permissions",
  });
  await expect(permissions).toContainText("Permitted for the local reply");
  await expect(permissions).toContainText("Not permitted");
  const budget = selected(page).getByRole("region", {
    name: "Allowance table",
    exact: true,
  });
  await budget.focus();
  await expect(budget).toBeFocused();
  expect(
    await budget.evaluate(
      (element) => element.scrollWidth > element.clientWidth,
    ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.clock.fastForward(4000);
  await expect(
    page.getByText("Request recorded. Follow it in Research.", { exact: true }),
  ).toHaveCount(0);
  await selected(page).screenshot({
    path: test.info().outputPath("direct-reply-mobile.png"),
  });
});

for (const returnViaLink of [false, true]) {
  test(`returning through ${returnViaLink ? "the originating conversation link" : "Workspace"} reads a late reply and preserves the newer draft`, async ({
    page,
  }) => {
    const state = await fixture(page, [], true);
    const gate = deferred();
    state.reviewed = async (route, run) => {
      await gate.promise;
      await route.fulfill({ status: 202, json: { run, created: true } });
    };
    await page.goto(`/?chat=${chatId}`);
    const input = page.getByRole("textbox", { name: "Message Maestro" });
    const request = "Explain breadth-first search in two sentences.";
    const newerDraft = "Keep this newer draft for the next request.";
    await input.fill(request);
    await page.getByRole("button", { name: "Choose model:" }).click();
    await page
      .getByRole("button", { name: "synthetic-devstral:latest", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Review request", exact: true })
      .click();
    await expect.poll(() => state.reviewedPosts.length).toBe(1);
    await input.fill(newerDraft);
    gate.release();
    await expect(selected(page).getByRole("status")).toHaveText("Queued");
    const admissionReads = state.workspaceReads;
    state.workspaceMessages = [
      { id: "published-user", role: "user", text: request },
      {
        id: "published-answer",
        role: "assistant",
        text: "Breadth-first search visits nodes level by level.",
        model: "synthetic-devstral:latest",
        cost: 0,
        input_tokens: 205,
        output_tokens: 17,
      },
    ];
    state.runs[0] = {
      ...state.runs[0],
      state: "answered",
      chat_route: { ...state.runs[0].chat_route!, decision: "direct" },
    };
    await focus(page);
    await expect(selected(page).getByRole("status")).toHaveText(
      "Direct reply recorded",
    );
    expect(state.workspaceReads).toBe(admissionReads);
    if (returnViaLink) {
      const link = selected(page).getByRole("link", {
        name: "Open originating conversation",
      });
      for (const modifier of ["ctrlKey", "metaKey", "shiftKey", "altKey"]) {
        const applicationPrevented = await link.evaluate((element, key) => {
          let prevented = true;
          // Observe after React handles the click, then suppress native navigation in this check.
          window.addEventListener(
            "click",
            (event) => {
              prevented = event.defaultPrevented;
              event.preventDefault();
            },
            { once: true },
          );
          element.dispatchEvent(
            new MouseEvent("click", {
              bubbles: true,
              cancelable: true,
              button: 0,
              [key]: true,
            }),
          );
          return prevented;
        }, modifier);
        expect(applicationPrevented).toBe(false);
      }
      await selected(page)
        .getByRole("link", { name: "Open originating conversation" })
        .click();
    } else
      await page
        .getByRole("button", { name: "Workspace", exact: true })
        .click();
    await expect(
      page.getByText("Breadth-first search visits nodes level by level.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText(request, { exact: true })).toBeVisible();
    await expect(input).toHaveValue(newerDraft);
    expect(new URL(page.url()).searchParams.has("research_run")).toBe(false);
    await expect(
      page.getByRole("button", {
        name: "Choose model: synthetic-devstral:latest",
        exact: true,
      }),
    ).toBeVisible();
    expect(state.reviewedPosts).toHaveLength(1);
  });
}

for (const outcome of [
  "success",
  "failure",
  "missing",
  "superseded",
  "other-page",
  "round-trip",
] as const) {
  test(`originating conversation waits for a different chat before enabling submission: ${outcome}`, async ({
    page,
  }) => {
    const run = {
      ...recorded(),
      chat_id: chatId,
      chat_route: {
        decision: "direct" as const,
        direct_memory_allowed: true,
        model: "synthetic-ollama:latest",
      },
    };
    const state = await fixture(page, [run], true);
    const gate = deferred();
    let originRead = false;
    let lastWorkspace: Workspace;
    state.workspace = async (route, workspace) => {
      const requested = new URL(route.request().url()).searchParams.get(
        "chat_id",
      );
      workspace.active_chat_id = requested === chatId ? chatId : secondId;
      workspace.chats = [
        {
          ...workspace.chats[0],
          id: chatId,
          title: "Originating conversation",
        },
        { ...workspace.chats[0], id: secondId, title: "Previous conversation" },
      ];
      if (requested === chatId) {
        originRead = true;
        await gate.promise;
        if (outcome === "failure")
          return route.fulfill({
            status: 503,
            json: { detail: "Origin read failed." },
          });
        if (outcome === "missing") workspace.active_chat_id = secondId;
      }
      lastWorkspace = workspace;
      await route.fulfill({ json: workspace });
    };
    await page.goto(`/?chat=${secondId}`);
    const input = page.getByRole("textbox", { name: "Message Maestro" });
    const draft = "Keep this draft while opening its originating conversation.";
    await input.fill(draft);
    await page.getByRole("button", { name: "Choose model:" }).click();
    await page
      .getByRole("button", { name: "synthetic-devstral:latest", exact: true })
      .click();
    await page.getByRole("button", { name: "Research", exact: true }).click();
    await selected(page)
      .getByRole("link", { name: "Open originating conversation" })
      .click();
    await expect.poll(() => originRead).toBe(true);
    await expect(page).toHaveURL(new RegExp(`chat=${secondId}`));
    if (outcome === "superseded") {
      // A newer page navigation supersedes the pending originating-chat read.
      await page
        .getByRole("button", { name: "Workspace", exact: true })
        .click();
      await expect(input).toHaveValue(draft);
      await expect(
        page.getByRole("button", { name: "Send message", exact: true }),
      ).toBeDisabled();
      await expect(
        page.getByRole("button", { name: "Review request", exact: true }),
      ).toBeDisabled();
    } else {
      await expect(input).toHaveCount(0);
      if (outcome === "other-page" || outcome === "round-trip")
        await page
          .getByRole("button", { name: "Tasks 0", exact: true })
          .click();
      if (outcome === "round-trip")
        await page
          .getByRole("button", { name: "Research", exact: true })
          .click();
    }
    gate.release();
    if (outcome === "other-page") {
      await expect(
        page.getByRole("button", { name: "New chat", exact: true }),
      ).toBeEnabled();
      await expect(
        page.getByRole("heading", { name: "Tasks", exact: true }),
      ).toBeVisible();
    }
    if (outcome === "round-trip") {
      await expect(
        page.getByRole("button", { name: "New chat", exact: true }),
      ).toBeEnabled();
      await expect(
        page.getByRole("heading", { name: "Research", exact: true }),
      ).toBeVisible();
    }
    if (outcome === "success") {
      await expect(
        page.getByRole("button", {
          name: "Open chat: Originating conversation",
          exact: true,
        }),
      ).toHaveAttribute("aria-pressed", "true");
      await expect(page).toHaveURL(new RegExp(`chat=${chatId}`));
      await expect(
        page.getByRole("button", { name: "Send message", exact: true }),
      ).toBeEnabled();
    } else {
      if (outcome === "failure" || outcome === "missing") {
        await expect(page.getByRole("alert")).toContainText(
          outcome === "failure"
            ? "Origin read failed."
            : "This conversation is unavailable.",
        );
        await page
          .getByRole("button", { name: "Workspace", exact: true })
          .click();
      }
      if (outcome === "other-page" || outcome === "round-trip")
        await page
          .getByRole("button", { name: "Workspace", exact: true })
          .click();
      await expect(page).toHaveURL(new RegExp(`chat=${secondId}`));
      await expect(
        page.getByRole("button", {
          name: "Open chat: Previous conversation",
          exact: true,
        }),
      ).toHaveAttribute("aria-pressed", "true");
    }
    await expect(input).toHaveValue(draft);
    await expect(
      page.getByRole("button", {
        name: "Choose model: synthetic-devstral:latest",
        exact: true,
      }),
    ).toBeVisible();
    expect(state.reviewedPosts).toHaveLength(0);
    // Capture the actual ordinary-send target without mutating the preview backend.
    let submittedChat = "";
    await page.route("**/api/chat", async (route) => {
      submittedChat = route.request().postDataJSON().chat_id;
      await route.fulfill({ json: lastWorkspace });
    });
    await page
      .getByRole("button", { name: "Send message", exact: true })
      .click();
    await expect
      .poll(() => submittedChat)
      .toBe(outcome === "success" ? chatId : secondId);
    await expect(input).toHaveValue("");
  });
}

for (const staleError of [false, true]) {
  for (const returnToA of [false, true]) {
    for (const staleFirst of [true, false]) {
      test(`Research selection owns originating navigation: ${returnToA ? "A-B-A" : "A-B"}, stale ${staleError ? "error" : "success"}, ${staleFirst ? "stale" : "current"} first`, async ({
        page,
      }) => {
        const previousChat = "e".repeat(32);
        const runs = [firstId, secondId].map((id, index) => ({
          ...recorded(id),
          request: `Recorded request ${index ? "B" : "A"}`,
          chat_id: index ? secondId : chatId,
          chat_route: {
            decision: "direct" as const,
            direct_memory_allowed: true,
            model: "synthetic-ollama:latest",
          },
        }));
        const state = await fixture(page, runs, true);
        const gates = [deferred(), deferred()];
        const reads: string[] = [];
        let confirmedChat = previousChat;
        let base: Workspace;
        state.workspace = async (route, workspace) => {
          base = workspace;
          const target = new URL(route.request().url()).searchParams.get(
            "chat_id",
          );
          if (target && target !== previousChat) {
            const index = reads.length;
            reads.push(target);
            if (index < gates.length) {
              await gates[index].promise;
              if (!index && staleError)
                return route.fulfill({
                  status: 503,
                  json: { detail: "Stale origin read failed." },
                });
            }
          }
          await route.fulfill({ json: snapshot(target || confirmedChat) });
        };
        function snapshot(id: string): Workspace {
          return {
            ...base,
            active_chat_id: id,
            chats: [previousChat, chatId, secondId].map((id) => ({
              ...base.chats[0],
              id,
              title: `Conversation ${id[0]}`,
            })),
          };
        }
        const draft =
          "Keep this newer unsent draft and send it to the selected conversation.";
        const input = page.getByRole("textbox", { name: "Message Maestro" });
        const heading = page.getByRole("heading", {
          name: "Research",
          exact: true,
        });
        const origin = () =>
          selected(page).getByRole("link", {
            name: "Open originating conversation",
          });
        const expectedChat = returnToA ? chatId : secondId;
        const expectedRun = returnToA ? firstId : secondId;
        try {
          await page.goto(`/?chat=${previousChat}`);
          await input.fill(draft);
          await page.getByRole("button", { name: "Choose model:" }).click();
          await page
            .getByRole("button", {
              name: "synthetic-devstral:latest",
              exact: true,
            })
            .click();
          await page
            .getByRole("button", { name: "Research", exact: true })
            .click();
          await origin().click();
          await expect.poll(() => reads.length).toBe(1);
          await page
            .getByRole("button", { name: "Recorded request B" })
            .click();
          if (returnToA)
            await page
              .getByRole("button", { name: "Recorded request A" })
              .click();
          await expect(origin()).toHaveAttribute(
            "href",
            `/?chat=${expectedChat}`,
          );
          await origin().focus();
          await origin().press("Enter");
          await expect.poll(() => reads.length).toBe(2);
          expect(reads).toEqual([chatId, expectedChat]);

          async function settleStale() {
            const response = page.waitForResponse(
              (response) =>
                new URL(response.url()).pathname === "/api/workspace" &&
                new URL(response.url()).searchParams.get("chat_id") === chatId,
            );
            gates[0].release();
            await (await response).finished();
            await page.clock.runFor(100);
          }
          if (staleFirst) {
            await settleStale();
            await expect(heading).toBeVisible();
            await expect(page).toHaveURL(
              new RegExp(`research_run=${expectedRun}`),
            );
            await expect(page.getByRole("alert")).toHaveCount(0);
            // Stale finally must not release the newer operation's busy state.
            await expect(
              page.getByRole("button", { name: "New chat", exact: true }),
            ).toBeDisabled();
            const pendingLink = selected(page).getByRole("link", {
              name: "Opening conversation…",
            });
            await expect(pendingLink).toHaveAttribute("aria-disabled", "true");
            await expect(pendingLink).toHaveAttribute(
              "href",
              `/?chat=${expectedChat}`,
            );
            await selected(page).screenshot({
              path: test.info().outputPath("pending-origin.png"),
            });
          }
          confirmedChat = expectedChat;
          gates[1].release();
          await expect(heading).toHaveCount(0);
          await expect(input).toHaveValue(draft);
          if (!staleFirst) await settleStale();
          await expect(page.getByRole("alert")).toHaveCount(0);
          await expect(page).toHaveURL(new RegExp(`chat=${expectedChat}$`));
          await expect(
            page.getByRole("button", {
              name: "Choose model: synthetic-devstral:latest",
              exact: true,
            }),
          ).toBeVisible();
          const sends: { text: string; chat_id: string; model: string }[] = [];
          await page.route("**/api/chat", async (route) => {
            const body = route.request().postDataJSON();
            sends.push(body);
            await route.fulfill({ json: snapshot(body.chat_id) });
          });
          await page
            .getByRole("button", { name: "Send message", exact: true })
            .click();
          await expect.poll(() => sends.length).toBe(1);
          expect(sends[0]).toMatchObject({
            text: draft,
            chat_id: expectedChat,
            model: "synthetic-devstral:latest",
          });
          await expect(input).toHaveValue("");
          expect(state.reviewedPosts).toHaveLength(0);
        } finally {
          gates.forEach((gate) => gate.release());
        }
      });
    }
  }

  test(`returning to run A does not revive its invalidated origin ${staleError ? "error" : "success"}`, async ({
    page,
  }) => {
    const runs = [firstId, secondId].map((id, index) => ({
      ...recorded(id),
      request: `Recorded request ${index ? "B" : "A"}`,
      chat_route: {
        decision: "direct" as const,
        direct_memory_allowed: true,
        model: "synthetic-ollama:latest",
      },
    }));
    const state = await fixture(page, runs, true);
    const gate = deferred();
    let held = false;
    state.workspace = async (route, workspace) => {
      if (new URL(route.request().url()).searchParams.has("chat_id")) {
        held = true;
        await gate.promise;
        if (staleError)
          return route.fulfill({
            status: 503,
            json: { detail: "Invalidated origin failed." },
          });
      }
      await route.fulfill({ json: workspace });
    };
    try {
      await open(page);
      await selected(page)
        .getByRole("link", { name: "Open originating conversation" })
        .click();
      await expect.poll(() => held).toBe(true);
      await page.getByRole("button", { name: "Recorded request B" }).click();
      await page.getByRole("button", { name: "Recorded request A" }).click();
      const response = page.waitForResponse(
        (response) => new URL(response.url()).pathname === "/api/workspace",
      );
      gate.release();
      await (await response).finished();
      await page.clock.runFor(100);
      await expect(
        page.getByRole("heading", { name: "Research", exact: true }),
      ).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`research_run=${firstId}`));
      await expect(page.getByRole("alert")).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "New chat", exact: true }),
      ).toBeEnabled();
    } finally {
      gate.release();
    }
  });
}

for (const creationSucceeds of [true, false]) {
  test(`reviewed submission remembers identity before chat creation: ${creationSucceeds ? "success" : "failure"}`, async ({
    page,
  }) => {
    const older = recorded(secondId, "partial");
    const state = await fixture(page, [older], true);
    const gate = deferred();
    let creationStarted = false;
    let created = false;
    let emptyWorkspace: Workspace;
    state.workspace = async (route, workspace) => {
      workspace.active_chat_id = created ? chatId : null;
      if (!created) workspace.chats = [];
      emptyWorkspace = workspace;
      await route.fulfill({ json: workspace });
    };
    await page.route("**/api/chats", async (route) => {
      creationStarted = true;
      await gate.promise;
      if (!creationSucceeds)
        return route.fulfill({
          status: 503,
          json: { detail: "Chat creation failed." },
        });
      created = true;
      await route.fulfill({
        json: {
          ...emptyWorkspace,
          active_chat_id: chatId,
          chats: [
            {
              id: chatId,
              title: "Created conversation",
              created_at: "2026-10-21",
              updated_at: "2026-10-21",
            },
          ],
        },
      });
    });
    await page.goto("/");
    const input = page.getByRole("textbox", { name: "Message Maestro" });
    const draft =
      "Keep the first reviewed request attached to its pending identity.";
    await input.fill(draft);
    await page
      .getByRole("button", { name: "Review request", exact: true })
      .click();
    await expect.poll(() => creationStarted).toBe(true);
    await expect
      .poll(() =>
        page.evaluate(() => sessionStorage.getItem("maestro.research.pending")),
      )
      .toMatch(/^[a-f0-9]{32}$/);
    await page.getByRole("button", { name: "Research", exact: true }).click();
    await expect(
      selected(page).getByText(secondId, { exact: true }),
    ).toBeVisible();
    gate.release();
    if (creationSucceeds) {
      await expect.poll(() => state.reviewedPosts.length).toBe(1);
      await expect(
        page.getByText("Request recorded. Follow it in Research.", {
          exact: true,
        }),
      ).toBeVisible();
      await focus(page);
      await expect(
        selected(page).getByText(firstId, { exact: true }),
      ).toBeVisible();
      expect(state.reviewedPosts[0].chat_id).toBe(chatId);
    } else {
      await expect(page.getByRole("alert")).toContainText(
        "Chat creation failed.",
      );
      expect(state.reviewedPosts).toHaveLength(0);
      await expect(
        selected(page).getByText(secondId, { exact: true }),
      ).toBeVisible();
    }
    await expect
      .poll(() =>
        page.evaluate(() => sessionStorage.getItem("maestro.research.pending")),
      )
      .toBeNull();
    await page.getByRole("button", { name: "Workspace", exact: true }).click();
    await expect(input).toHaveValue(creationSucceeds ? "" : draft);
    expect(state.posts).toHaveLength(0);
  });
}

test("successful reviewed admission selects the submitted run after Research first opens older history", async ({
  page,
}) => {
  const older = recorded(secondId, "partial");
  const state = await fixture(page, [older], true);
  const gate = deferred();
  state.reviewed = async (route, run) => {
    state.runs = [older];
    await gate.promise;
    state.runs = [run, older];
    await route.fulfill({ status: 202, json: { run, created: true } });
  };
  await page.goto(`/?chat=${chatId}`);
  await page
    .getByRole("textbox", { name: "Message Maestro" })
    .fill("Open this newly admitted request's progress.");
  await page
    .getByRole("button", { name: "Review request", exact: true })
    .click();
  await expect.poll(() => state.reviewedPosts.length).toBe(1);
  await page.getByRole("button", { name: "Research", exact: true }).click();
  await expect(
    selected(page).getByText(secondId, { exact: true }),
  ).toBeVisible();
  const admission = page.waitForResponse("**/api/chat/reviewed");
  gate.release();
  await admission;
  await expect(
    page.getByText("Request recorded. Follow it in Research.", { exact: true }),
  ).toBeVisible();
  await focus(page);
  await expect(
    selected(page).getByText(firstId, { exact: true }),
  ).toBeVisible();
  await expect(selected(page).getByRole("status")).toHaveText("Queued");
  expect(state.reviewedPosts).toHaveLength(1);
  expect(state.posts).toHaveLength(0);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("maestro.research.pending"),
    ),
  ).toBeNull();
});

test("late reviewed-chat admission preserves a newer identical Workspace draft", async ({
  page,
}) => {
  const state = await fixture(page, [], true);
  const gate = deferred();
  state.reviewed = async (route, run) => {
    await gate.promise;
    await route.fulfill({ status: 202, json: { run, created: true } });
  };
  await page.goto(`/?chat=${chatId}`);
  const input = page.getByRole("textbox", { name: "Message Maestro" });
  const text =
    "This identical newer Workspace draft belongs to my next request.";
  await input.fill(text);
  await page
    .getByRole("button", { name: "Review request", exact: true })
    .click();
  await expect.poll(() => state.reviewedPosts.length).toBe(1);
  await input.fill("A different unsent draft in between.");
  await input.fill(text);
  gate.release();
  await expect(selected(page).getByRole("status")).toHaveText("Queued");
  await page.getByRole("button", { name: "Workspace", exact: true }).click();
  await expect(input).toHaveValue(text);
  expect(state.reviewedPosts).toHaveLength(1);
  expect(state.posts).toHaveLength(0);
});

for (const usageStatus of ["pending", "unknown"] as const) {
  test(`reviewed message usage is explicit when ${usageStatus} and refreshes to settled totals`, async ({
    page,
  }) => {
    const state = await fixture(page, [], true);
    const reply = "This recorded run stopped before a final answer.";
    state.workspaceMessages = [
      { id: "usage-user", role: "user", text: "A synthetic reviewed request." },
      {
        id: "usage-answer",
        role: "assistant",
        text: reply,
        cost: 0,
        input_tokens: null,
        output_tokens: null,
        usage_status: usageStatus,
      },
    ];
    await page.goto(`/?chat=${chatId}`);
    const usage = page.locator(".message-usage");
    await expect(usage).toContainText(`Token usage ${usageStatus}`);
    await expect(usage).not.toContainText("0 input");
    await expect(usage).not.toContainText("0 output");
    if (usageStatus === "unknown") {
      await page.setViewportSize({ width: 375, height: 812 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.screenshot({
      path: test.info().outputPath(`reviewed-usage-${usageStatus}.png`),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.getByRole("button", { name: "Research", exact: true }).click();
    state.workspaceMessages[1] = {
      ...state.workspaceMessages[1],
      usage_status: "known",
      input_tokens: 205,
      output_tokens: 17,
    };
    await page.getByRole("button", { name: "Workspace", exact: true }).click();
    await expect(usage).toContainText("205 input · 17 output tokens");
    await expect(usage).not.toContainText(`Token usage ${usageStatus}`);
    await expect(page.getByText(reply, { exact: true })).toHaveCount(1);
    await expect(
      page.getByText("A synthetic reviewed request.", { exact: true }),
    ).toHaveCount(1);
  });
}

test("a lost reviewed-chat receipt reconciles its opaque identity without another submission", async ({
  page,
}) => {
  const state = await fixture(page, [], true);
  state.reviewed = (route) => route.abort("failed");
  await page.goto(`/?chat=${chatId}`);
  const text = "Private synthetic request that must not enter browser storage.";
  await page.getByRole("textbox", { name: "Message Maestro" }).fill(text);
  await page
    .getByRole("button", { name: "Review request", exact: true })
    .click();
  await expect(selected(page).getByRole("status")).toHaveText("Queued");
  await page.reload();
  await expect(selected(page).getByRole("status")).toHaveText("Queued");
  expect(state.reviewedPosts).toHaveLength(1);
  expect(state.posts).toHaveLength(0);
  expect(
    await page.evaluate(() =>
      JSON.stringify({ ...localStorage, ...sessionStorage }),
    ),
  ).not.toContain(text);
});

for (const storageFailure of ["access denied", "writes denied"] as const) {
  test(`reviewed pending identity survives when sessionStorage has ${storageFailure}`, async ({
    page,
  }) => {
    const state = await fixture(page, [], true);
    await page.addInitScript((failure) => {
      const storage = window.sessionStorage;
      Object.assign(window, {
        researchStorageSnapshot: () =>
          JSON.stringify({
            session: { ...storage },
            local: { ...localStorage },
          }),
      });
      if (failure === "access denied") {
        Object.defineProperty(window, "sessionStorage", {
          get() {
            throw new DOMException("Synthetic storage denial", "SecurityError");
          },
        });
      } else {
        const setItem = Storage.prototype.setItem;
        const removeItem = Storage.prototype.removeItem;
        Storage.prototype.setItem = function (key, value) {
          if (this === storage && key === "maestro.research.pending")
            throw new DOMException(
              "Synthetic storage quota",
              "QuotaExceededError",
            );
          return setItem.call(this, key, value);
        };
        Storage.prototype.removeItem = function (key) {
          if (this === storage && key === "maestro.research.pending")
            throw new DOMException("Synthetic storage denial", "SecurityError");
          return removeItem.call(this, key);
        };
      }
    }, storageFailure);
    const gate = deferred();
    state.reviewed = async (route, run) => {
      state.runs = [];
      await gate.promise;
      state.runs = [run];
      await route.abort("failed");
    };
    await page.goto(`/?chat=${chatId}`);
    const text =
      "Private pending Workspace request stays out of browser storage.";
    await page.getByRole("textbox", { name: "Message Maestro" }).fill(text);
    await page
      .getByRole("button", { name: "Review request", exact: true })
      .click();
    await expect.poll(() => state.reviewedPosts.length).toBe(1);
    await page.getByRole("button", { name: "Research", exact: true }).click();
    await expect(
      page.getByText("No recorded runs are available.", { exact: true }),
    ).toBeVisible();
    const input = page.getByRole("textbox", {
      name: "Research request",
      exact: true,
    });
    await expect(input).toBeDisabled();
    await expect(
      page.getByText("An earlier submission may already have been recorded.", {
        exact: false,
      }),
    ).toBeVisible();
    gate.release();
    await expect(
      page.getByRole("button", { name: "New chat", exact: true }),
    ).toBeEnabled();
    await focus(page);
    await expect(selected(page).getByRole("status")).toHaveText("Queued");
    state.runs[0] = {
      ...state.runs[0],
      state: "answered",
      chat_route: { ...state.runs[0].chat_route!, decision: "direct" },
    };
    await focus(page);
    await expect(input).toBeEnabled();
    expect(state.reviewedPosts).toHaveLength(1);
    expect(state.posts).toHaveLength(0);
    expect(
      await page.evaluate(() =>
        (
          window as unknown as { researchStorageSnapshot: () => string }
        ).researchStorageSnapshot(),
      ),
    ).not.toContain(text);
  });
}

test("a rejected reviewed-chat admission preserves the draft and clears pending identity", async ({
  page,
}) => {
  const state = await fixture(page, [], true);
  state.reviewed = async (route) => {
    state.runs = [];
    await route.fulfill({
      status: 422,
      json: { detail: "Synthetic admission rejected." },
    });
  };
  await page.goto(`/?chat=${chatId}`);
  const input = page.getByRole("textbox", { name: "Message Maestro" });
  await input.fill("Keep this synthetic draft.");
  const refresh = page.waitForResponse("**/api/workspace**");
  await page
    .getByRole("button", { name: "Review request", exact: true })
    .click();
  await refresh;
  await expect(page.getByRole("alert")).toContainText(
    "Synthetic admission rejected.",
  );
  await expect(input).toHaveValue("Keep this synthetic draft.");
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("maestro.research.pending"),
    ),
  ).toBeNull();
});

test("late reviewed-chat admission preserves newer drafts and navigation", async ({
  page,
}) => {
  const state = await fixture(page, [], true);
  const gate = deferred();
  state.reviewed = async (route, run) => {
    await gate.promise;
    await route.fulfill({ status: 202, json: { run, created: true } });
  };
  await page.goto(`/?chat=${chatId}`);
  const input = page.getByRole("textbox", { name: "Message Maestro" });
  await input.fill("Original synthetic request.");
  await page
    .getByRole("button", { name: "Review request", exact: true })
    .click();
  await expect.poll(() => state.reviewedPosts.length).toBe(1);
  await expect(
    page.getByRole("button", { name: "Send message", exact: true }),
  ).toBeDisabled();
  await input.fill("A newer unsent draft.");
  await page.getByRole("button", { name: /^Tasks/ }).click();
  gate.release();
  await expect(
    page.getByRole("button", { name: "New chat", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("heading", { name: "Tasks", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Workspace", exact: true }).click();
  await expect(input).toHaveValue("A newer unsent draft.");
  expect(state.reviewedPosts).toHaveLength(1);
});

test("a mounted Research viewer unlocks when reviewed-chat admission is definitively rejected", async ({
  page,
}) => {
  const state = await fixture(page, [], true);
  const gate = deferred();
  state.reviewed = async (route) => {
    state.runs = [];
    await gate.promise;
    await route.fulfill({
      status: 422,
      json: { detail: "Synthetic late rejection." },
    });
  };
  await page.goto(`/?chat=${chatId}`);
  await page
    .getByRole("textbox", { name: "Message Maestro" })
    .fill("Original pending request.");
  await page
    .getByRole("button", { name: "Review request", exact: true })
    .click();
  await expect.poll(() => state.reviewedPosts.length).toBe(1);
  await page.getByRole("button", { name: "Research", exact: true }).click();
  const input = page.getByRole("textbox", {
    name: "Research request",
    exact: true,
  });
  await expect(input).toBeDisabled();
  await expect(
    page.getByText("An earlier submission may already have been recorded.", {
      exact: false,
    }),
  ).toBeVisible();
  const refresh = page.waitForResponse("**/api/workspace**");
  gate.release();
  await refresh;
  await expect(page.getByRole("alert")).toContainText(
    "Synthetic late rejection.",
  );
  await expect(input).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Start a new submission", exact: true }),
  ).toHaveCount(0);
});

test("a late reviewed-chat rejection cannot clear a newer Research submission identity", async ({
  page,
}) => {
  const state = await fixture(page, [], true);
  const gate = deferred();
  state.reviewed = async (route) => {
    state.runs = [];
    await gate.promise;
    await route.fulfill({
      status: 422,
      json: { detail: "Synthetic older rejection." },
    });
  };
  state.create = async (route) => {
    state.runs = [];
    await route.abort("failed");
  };
  await page.goto(`/?chat=${chatId}`);
  await page
    .getByRole("textbox", { name: "Message Maestro" })
    .fill("Older reviewed-chat request.");
  await page
    .getByRole("button", { name: "Review request", exact: true })
    .click();
  await expect.poll(() => state.reviewedPosts.length).toBe(1);
  await page.getByRole("button", { name: "Research", exact: true }).click();
  await page
    .getByRole("button", { name: "Start a new submission", exact: true })
    .click();
  const input = page.getByRole("textbox", {
    name: "Research request",
    exact: true,
  });
  await input.fill("Newer explicit Research request.");
  await page
    .getByRole("button", { name: "Review saved-evidence answer", exact: true })
    .click();
  await expect.poll(() => state.posts.length).toBe(1);
  const pendingId = state.posts[0].submission_id;
  await expect(
    page.getByRole("button", { name: "Retry same submission", exact: true }),
  ).toBeVisible();
  const refresh = page.waitForResponse("**/api/workspace**");
  gate.release();
  await refresh;
  await expect(
    page.getByRole("alert").filter({ hasText: "Synthetic older rejection." }),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("maestro.research.pending"),
    ),
  ).toBe(pendingId);
  await expect(input).toBeDisabled();
});

test("Research web-search choice is explicit, locks with submission and shows captured restrictions", async ({
  page,
}) => {
  const state = await fixture(page);
  state.create = async (route, body) => {
    const run = {
      ...recorded(firstId, "queued"),
      ...body,
      permissions: {
        ...recorded().permissions,
        source_mode: "research" as const,
        hosted_allowed: false,
        memory_derived: true,
      },
    };
    state.runs = [run];
    await route.fulfill({ status: 202, json: { run, created: true } });
  };
  await open(page);
  const choice = page.getByRole("checkbox", {
    name: "Allow one web search for missing evidence",
  });
  await expect(choice).not.toBeChecked();
  await page
    .getByRole("textbox", { name: "Research request", exact: true })
    .fill("Investigate the fictional Northstar report for FY2025.");
  await choice.check();
  await page
    .getByRole("button", { name: "Review research answer", exact: true })
    .click();
  await expect(selected(page).getByRole("status")).toHaveText("Queued");
  expect(state.posts[0].source_mode).toBe("research");
  await expect(choice).toBeDisabled();
  const permissions = selected(page).getByRole("region", {
    name: "Captured sharing permissions",
  });
  await expect(permissions).toContainText(
    "Saved evidence, with up to one web search for a gap",
  );
  await expect(permissions).toContainText("Not permitted");
  await expect(permissions).toContainText(
    "Memory-derived conversation restrictions retained",
  );
  await page.screenshot({
    path: test.info().outputPath("research-search-desktop.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(choice).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("research-search-mobile.png"),
    fullPage: true,
  });
});

test("an unconfirmed search-enabled submission retries its original mode and identity", async ({
  page,
}) => {
  const state = await fixture(page);
  state.create = async (route, body) => {
    if (state.posts.length === 1)
      return route.fulfill({
        status: 503,
        json: { detail: "Synthetic uncertain response" },
      });
    const run = {
      ...recorded(),
      ...body,
      permissions: {
        ...recorded().permissions,
        source_mode: "research" as const,
        hosted_allowed: true,
      },
    };
    state.runs = [run];
    await route.fulfill({ json: { run, created: false } });
  };
  await open(page);
  const choice = page.getByRole("checkbox", {
    name: "Allow one web search for missing evidence",
  });
  await page
    .getByRole("textbox", { name: "Research request", exact: true })
    .fill("Inspect fictional historical Northstar evidence.");
  await choice.check();
  await page
    .getByRole("button", { name: "Review research answer", exact: true })
    .click();
  await expect(choice).toBeDisabled();
  await page.getByRole("button", { name: "Retry same submission" }).click();
  await expect(
    page.getByText("Existing submission restored.", { exact: true }),
  ).toBeVisible();
  expect(state.posts).toHaveLength(2);
  expect(state.posts[1]).toEqual(state.posts[0]);
  expect(state.posts[1].source_mode).toBe("research");
  expect(
    await page.evaluate(() => Object.values(sessionStorage)),
  ).not.toContain("research");
  await expect(choice).toBeEnabled();
});

test("Research records requested items and constraints through explicit saved-evidence review", async ({
  page,
}) => {
  const state = await fixture(page);
  await open(page);
  await expect(
    page.getByText(/reviews a bounded selection of saved evidence/),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Research request", exact: true })
    .fill(assessed().request);
  await page
    .getByRole("button", { name: "Review saved-evidence answer", exact: true })
    .click();
  await expect(selected(page).getByRole("status")).toHaveText("Queued");
  expect(state.posts).toHaveLength(1);
  expect(state.posts[0]).toEqual({
    submission_id: expect.stringMatching(/^[a-f0-9]{32}$/),
    request: assessed().request,
    query: "",
    workflow: "research_answer",
    chat_id: chatId,
  });
  const done = { ...assessed(), ...state.posts[0] };
  state.runs = [done];
  await page.clock.runFor(2600);
  await expect(selected(page).getByRole("status")).toHaveText(
    "Partial — no reviewed answer",
  );
  const activity = selected(page).getByRole("region", {
    name: "Recorded activity",
  });
  await expect(activity.getByRole("listitem")).toHaveCount(2);
  await expect(activity).not.toContainText("reviewed");
  const requirements = selected(page).getByRole("region", {
    name: "Requirements assessment",
    exact: true,
  });
  const items = requirements.getByRole("region", {
    name: "Requested items",
    exact: true,
  });
  await expect(items.getByRole("listitem")).toHaveCount(1);
  await expect(items).toContainText("Compare the requested revenue measure");
  await expect(items).toContainText("Northstar Class A");
  await expect(items).toContainText("FY2025");
  await expect(items).toContainText("millions");
  await expect(items).toContainText("USD");
  await expect(requirements).toContainText("NSTA");
  await expect(requirements).toContainText("Example exchange");
  const constraints = requirements.getByRole("region", {
    name: "Research constraints",
  });
  await expect(constraints).toContainText("Annual reports only");
  await expect(constraints).toContainText("Requested items: 1");
  await expect(constraints).toContainText("Do not search the web");
  await expect(constraints).toContainText("Applies to the whole request");
  await expect(requirements).toContainText(
    "No reviewed answer has been produced",
  );
  await expect(
    selected(page).getByRole("region", { name: "Saved-version receipt" }),
  ).toHaveCount(0);
  await expect(
    selected(page).getByText("Saved-evidence keywords", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: "Saved-evidence keywords (optional)" }),
  ).toHaveCount(0);
  await expect(
    selected(page).getByRole("table", { name: "Recorded shared allowance" }),
  ).toBeVisible();
  await expect(
    selected(page).getByText("Not permitted", { exact: true }),
  ).toHaveCount(2);
  expect(state.posts).toHaveLength(1);
  await page.screenshot({
    path: test.info().outputPath("research-requirements.png"),
    fullPage: true,
  });
});

test("queued and running submissions lock the form independently of history selection until completion", async ({
  page,
}) => {
  const older = {
    ...recorded(secondId),
    request: "Earlier completed research",
  };
  const state = await fixture(page, [older]);
  state.create = async (route, body) => {
    const run = { ...recorded(firstId, "queued"), ...body };
    state.runs = [run, older];
    await route.fulfill({ status: 202, json: { run, created: true } });
  };
  await open(page);
  const input = page.getByRole("textbox", {
    name: "Research request",
    exact: true,
  });
  const submit = page.getByRole("button", {
    name: "Review saved-evidence answer",
    exact: true,
  });
  const text = "Assess this request once while its local model is running";
  await input.fill(text);
  await submit.click();
  await expect(selected(page).getByRole("status")).toHaveText("Queued");
  await expect(input).toBeDisabled();
  await expect(submit).toBeDisabled();
  await expect(input).toHaveValue(text);
  await page.evaluate(() =>
    document
      .querySelector(".research-form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
  expect(state.posts).toHaveLength(1);
  const running = { ...recorded(firstId, "running"), ...state.posts[0] };
  state.runs = [running, older];
  await focus(page);
  await expect(selected(page).getByRole("status")).toHaveText("Running");
  await page
    .getByRole("region", { name: "Recent research runs" })
    .getByRole("button", { name: /Earlier completed research/ })
    .click();
  await expect(
    selected(page).getByText(older.request, { exact: true }),
  ).toBeVisible();
  await expect(input).toBeDisabled();
  await expect(submit).toBeDisabled();
  state.runs = [{ ...assessed(), ...state.posts[0] }, older];
  await focus(page);
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue("");
  await input.fill("A new draft after confirmed completion");
  await expect(submit).toBeEnabled();
  // An older running snapshot cannot resurrect a run already seen terminal.
  state.runs = [running, older];
  await focus(page);
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue("A new draft after confirmed completion");
  expect(state.posts).toHaveLength(1);
});

test("failed reads preserve a known active form lock until a terminal run is confirmed", async ({
  page,
}) => {
  const state = await fixture(page);
  await open(page);
  const input = page.getByRole("textbox", {
    name: "Research request",
    exact: true,
  });
  const submit = page.getByRole("button", {
    name: "Review saved-evidence answer",
    exact: true,
  });
  const text = "Keep this submitted text while readback is unavailable";
  await input.fill(text);
  await submit.click();
  await expect(selected(page).getByRole("status")).toHaveText("Queued");
  state.list = async (route) =>
    route.fulfill({
      status: 503,
      json: { detail: "Synthetic recent-run read failure" },
    });
  state.detail = async (route) =>
    route.fulfill({
      status: 503,
      json: { detail: "Synthetic detail read failure" },
    });
  await focus(page);
  await expect(page.getByRole("alert")).toContainText("Synthetic");
  await expect(input).toBeDisabled();
  await expect(submit).toBeDisabled();
  await expect(input).toHaveValue(text);
  state.list = undefined;
  state.detail = undefined;
  state.runs = [{ ...assessed(), ...state.posts[0] }];
  await focus(page);
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue("");
  expect(state.posts).toHaveLength(1);
});

test("external deletion unlocks only after complete history confirms absence and preserves the draft", async ({
  page,
}) => {
  const state = await fixture(page);
  await open(page);
  const input = page.getByRole("textbox", {
    name: "Research request",
    exact: true,
  });
  const submit = page.getByRole("button", {
    name: "Review saved-evidence answer",
    exact: true,
  });
  const text = "A removed run is not a confirmed completed submission";
  await input.fill(text);
  await submit.click();
  await expect(selected(page).getByRole("status")).toHaveText("Queued");
  await expect(input).toBeDisabled();
  // A filtered history plus 404 may reflect privacy withholding, not deletion.
  state.runs = [];
  state.list = async (route) =>
    route.fulfill({ json: { runs: [], skipped_count: 1 } });
  await focus(page);
  await expect(selected(page)).toHaveCount(0);
  await expect(input).toBeDisabled();
  await expect(input).toHaveValue(text);
  // The single active run must appear in a complete recent history if it exists.
  state.list = undefined;
  await focus(page);
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue(text);
  await expect(submit).toBeEnabled();
  // Absence disarms completion clearing: identical newly edited text is a draft.
  await input.fill("An intermediate new draft");
  await input.fill(text);
  state.runs = [{ ...assessed(), ...state.posts[0] }];
  await focus(page);
  await expect(selected(page).getByText(text, { exact: true })).toBeVisible();
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue(text);
  expect(state.posts).toHaveLength(1);
});

test("initial history and reloaded active runs lock the form while unrelated completion preserves drafts", async ({
  page,
}) => {
  const active = {
    ...recorded(firstId, "running"),
    request: "Already running research",
  };
  const state = await fixture(page, [active]);
  const initialRead = deferred();
  state.list = async (route) => {
    await initialRead.promise;
    await route.fulfill({ json: { runs: state.runs, skipped_count: 0 } });
  };
  try {
    await open(page, "?research_run=" + firstId);
    const input = page.getByRole("textbox", {
      name: "Research request",
      exact: true,
    });
    const submit = page.getByRole("button", {
      name: "Review saved-evidence answer",
      exact: true,
    });
    await expect(input).toBeDisabled();
    await expect(submit).toBeDisabled();
    state.list = undefined;
    initialRead.release();
    await expect(selected(page).getByRole("status")).toHaveText("Running");
    await expect(input).toBeDisabled();
    await page.reload();
    await expect(selected(page).getByRole("status")).toHaveText("Running");
    await expect(input).toBeDisabled();
    state.runs = [{ ...active, state: "partial" }];
    await focus(page);
    await expect(input).toBeEnabled();
    const draft = "An unsent draft must survive another run finishing";
    await input.fill(draft);
    const foreign = {
      ...recorded(secondId, "queued"),
      request: "Research started in another tab",
    };
    state.runs = [foreign, ...state.runs];
    await focus(page);
    await expect(input).toBeDisabled();
    state.runs = [{ ...foreign, state: "partial" }, state.runs[1]];
    await focus(page);
    await expect(input).toBeEnabled();
    await expect(input).toHaveValue(draft);
    await expect(submit).toBeEnabled();
    expect(state.posts).toHaveLength(0);
  } finally {
    initialRead.release();
  }
});

test("per-item evidence decisions preserve qualifiers, exact passages and bounded-lookup limits", async ({
  page,
}) => {
  const run = evidenceReviewed();
  const state = await fixture(page, [run]);
  await open(page, "?research_run=" + firstId);
  const review = selected(page).getByRole("region", {
    name: "Saved-evidence review",
    exact: true,
  });
  await expect(review).toContainText(
    "No answer has been written or finally reviewed",
  );
  await expect(review).toContainText(
    "Supporting evidence may exist outside the inspected candidates",
  );
  await expect(review).toContainText("3 records were skipped");
  await expect(review).toContainText(
    "2 candidates were not included in this assessment",
  );
  await expect(review).toContainText(
    "it does not establish that evidence is absent elsewhere",
  );
  const covered = review.getByRole("region", {
    name: "Evidence for requested item 1",
    exact: true,
  });
  await expect(covered).toContainText("Covered");
  await expect(covered).toContainText(
    "Northstar Class A · FY2025 · millions · USD",
  );
  await expect(covered.getByRole("blockquote")).toHaveText(
    "FY2025 revenue was USD 10.",
  );
  await expect(covered).toContainText("Outside reuse window");
  await expect(covered).toContainText(
    "does not establish suitability for the requested period",
  );
  await expect(covered).toContainText("Historical reporting period");
  await expect(covered).toContainText("Best-before dateNot established");
  await expect(
    covered.getByRole("link", { name: "Open live source" }),
  ).toHaveAttribute("href", "https://example.org/report");
  await covered
    .getByText("Passage and saved-version references", { exact: true })
    .click();
  await expect(
    covered.getByText(candidate.content_hash, { exact: true }),
  ).toBeVisible();
  await expect(
    covered.getByText(candidate.manifest_hash, { exact: true }),
  ).toBeVisible();
  const missing = review.getByRole("region", {
    name: "Evidence for requested item 2",
    exact: true,
  });
  await expect(missing).toContainText("Boreal · FY2024 · millions · SEK");
  await expect(missing).toContainText("Missing");
  const stale = review.getByRole("region", {
    name: "Evidence for requested item 3",
    exact: true,
  });
  await expect(stale).toContainText("Stale for this request");
  await expect(stale).toContainText("No current observation is available");
  await expect(stale).toContainText(
    "The old quote does not establish the current price.",
  );
  const conflicting = review.getByRole("region", {
    name: "Evidence for requested item 4",
    exact: true,
  });
  await expect(conflicting).toContainText("Conflicting");
  await expect(conflicting.getByRole("blockquote")).toHaveCount(2);
  await expect(conflicting).toContainText("Operating profit was 4.");
  await expect(conflicting).toContainText("Operating profit was 6.");
  await expect(
    review.getByRole("region", {
      name: "Evidence for requested item 5",
      exact: true,
    }),
  ).toContainText("Unavailable");
  await expect(selected(page).getByRole("status")).toHaveText(
    "Partial — no reviewed answer",
  );
  expect(state.posts).toHaveLength(0);
});

test("refreshed source withholding removes old passages and uses authoritative suitability reasons", async ({
  page,
}) => {
  const run = evidenceReviewed();
  const state = await fixture(page, [run]);
  await open(page, "?research_run=" + firstId);
  const review = selected(page).getByRole("region", {
    name: "Saved-evidence review",
    exact: true,
  });
  await expect(review).toContainText("FY2025 revenue was USD 10.");
  const withheld = structuredClone(run);
  withheld.evidence_review!.sources = [];
  withheld.evidence_review!.passages = [];
  for (const item of withheld.evidence_review!.items) {
    item.model_state = item.state;
    item.state = "unavailable";
    item.supports = [];
    item.reason = "Source verification failed; coverage must be reassessed.";
    item.suitability_reason =
      "Saved evidence is no longer available for this assessment.";
  }
  state.runs = [withheld];
  await focus(page);
  await expect(review).not.toContainText("FY2025 revenue was USD 10.");
  await expect(review).not.toContainText("Saved Northstar annual report");
  await expect(review).toContainText(
    "Source verification failed; coverage must be reassessed.",
  );
  await expect(review).not.toContainText(
    "The historical period and requested measure match.",
  );
  await expect(review.getByText("Unavailable", { exact: true })).toHaveCount(5);
  await expect(review.getByRole("link")).toHaveCount(0);
  await expect(review).toContainText(
    "Saved evidence is no longer available for this assessment",
  );
  expect(state.posts).toHaveLength(0);
});

test("a completed cited draft separates facts, interpretations and calculation gaps", async ({
  page,
}) => {
  const state = await fixture(page);
  await open(page);
  const input = page.getByRole("textbox", {
    name: "Research request",
    exact: true,
  });
  await input.fill(citedDraft().request);
  await page
    .getByRole("button", { name: "Review saved-evidence answer", exact: true })
    .click();
  await expect(input).toBeDisabled();
  state.runs = [{ ...citedDraft(), ...state.posts[0] }];
  await page.clock.runFor(2600);
  await expect(selected(page).getByRole("status")).toHaveText(
    "Draft — not finally reviewed",
  );
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue("");
  const draft = selected(page).getByRole("region", {
    name: "Research draft",
    exact: true,
  });
  await expect(
    draft.getByRole("heading", { name: "Unreviewed draft", exact: true }),
  ).toBeVisible();
  await expect(draft).toContainText("Not finally reviewed.");
  const fact = draft.getByRole("region", {
    name: "Draft for requested item 1",
    exact: true,
  });
  await expect(fact).toContainText("Source fact");
  await expect(fact).toContainText(
    "Northstar Class A · FY2025 · millions · USD",
  );
  await expect(fact).toContainText(
    "Northstar reported FY2025 revenue of USD 10.",
  );
  await expect(fact.getByRole("blockquote")).toHaveText(
    "FY2025 revenue was USD 10.",
  );
  await expect(fact).toContainText("Matches the requested historical period");
  await expect(
    fact.getByRole("link", { name: "Open live source" }),
  ).toHaveAttribute("href", "https://example.org/report");
  await fact
    .getByText("Passage and saved-version references", { exact: true })
    .click();
  await expect(
    fact.getByText(candidate.content_hash, { exact: true }),
  ).toBeVisible();
  await expect(
    fact.getByText(candidate.manifest_hash, { exact: true }),
  ).toBeVisible();
  await expect(
    draft.getByRole("region", {
      name: "Draft for requested item 2",
      exact: true,
    }),
  ).toContainText("Interpretation");
  const derived = draft.getByRole("region", {
    name: "Draft for requested item 3",
    exact: true,
  });
  await expect(derived).toContainText(
    "Derived calculation unavailable · Covered",
  );
  await expect(derived).not.toContainText("Evidence gap");
  await expect(derived).toContainText("has not been computed");
  await expect(
    draft.getByRole("region", {
      name: "Draft for requested item 4",
      exact: true,
    }),
  ).toContainText("Evidence gap · Missing");
  await expect(
    selected(page).getByRole("region", {
      name: "Saved-evidence review",
      exact: true,
    }),
  ).toContainText("Draft availability is shown above");
  expect(state.posts).toHaveLength(1);
  await page.screenshot({
    path: test.info().outputPath("research-draft.png"),
    fullPage: true,
  });
  const item = state.runs[0].draft!.items[1];
  Object.assign(item, {
    kind: "gap",
    gap_reason: "insufficient_evidence",
    supports: [],
    text: "The accepted evidence is insufficient to write this requirement as supported prose.",
  });
  await focus(page);
  await expect(
    draft.getByRole("region", {
      name: "Draft for requested item 2",
      exact: true,
    }),
  ).toContainText("Supported prose unavailable · Evidence assessment: Covered");
});

test("a completed semantic review labels an answer and unlocks the next request", async ({
  page,
}) => {
  const state = await fixture(page);
  await open(page);
  const input = page.getByRole("textbox", {
    name: "Research request",
    exact: true,
  });
  await input.fill(reviewedAnswer().request);
  await page
    .getByRole("button", { name: "Review saved-evidence answer", exact: true })
    .click();
  await expect(input).toBeDisabled();
  state.runs = [{ ...reviewedAnswer(), ...state.posts[0] }];
  await page.clock.runFor(2600);
  await expect(selected(page).getByRole("status")).toHaveText(
    "Reviewed answer",
  );
  const answer = selected(page).getByRole("region", {
    name: "Reviewed answer",
    exact: true,
  });
  await expect(
    answer.getByRole("heading", { name: "Reviewed answer", exact: true }),
  ).toBeVisible();
  await expect(answer).toContainText(
    "Northstar reported FY2025 revenue of USD 10.",
  );
  await expect(answer.getByRole("blockquote")).toHaveText(
    "FY2025 revenue was USD 10.",
  );
  await expect(answer).not.toContainText("Not finally reviewed");
  const review = selected(page).getByRole("region", {
    name: "Final answer review",
    exact: true,
  });
  await expect(review).toContainText("Accepted");
  await expect(review).toContainText(
    "preserves the supported FY2025 figure, period and currency",
  );
  await expect(review).toContainText(
    "do not establish the publisher's factual correctness",
  );
  await expect(
    selected(page).getByRole("region", { name: "Recorded activity" }),
  ).toContainText("Final review accepted the saved-evidence answer.");
  await expect(selected(page)).not.toContainText("Final review has not run");
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue("");
  await page.reload();
  await expect(answer).toContainText(
    "Northstar reported FY2025 revenue of USD 10.",
  );
  expect(state.posts).toHaveLength(1);
  expect(state.runs[0].draft!.state).toBe("unreviewed");
  await answer.screenshot({
    path: test.info().outputPath("reviewed-answer.png"),
  });
});

test("review defects, evidence gaps and calculation limitations remain unaccepted", async ({
  page,
}) => {
  const run = citedDraft();
  run.workflow = "research_answer";
  run.state = "partial";
  run.final_review = {
    version: 1,
    basis: "semantic",
    outcome: "writing_defect",
    reason_code: null,
    reason:
      "The draft changes a reported figure and cannot satisfy every mandatory item.",
    assessment_hash: "0".repeat(64),
    packet_hash: run.draft!.packet_hash,
    coverage_hash: run.draft!.coverage_hash,
    draft_hash: "a".repeat(64),
    items: [
      {
        item_id: "revenue",
        outcome: "writing_defect",
        reason: "The revenue figure does not match its quoted support.",
      },
      {
        item_id: "context",
        outcome: "unverifiable",
        reason: "The interpretation is not established by this passage.",
      },
      {
        item_id: "growth",
        outcome: "evidence_gap",
        reason: "The calculation remains unperformed.",
      },
      {
        item_id: "boreal-revenue",
        outcome: "evidence_gap",
        reason: "The required Boreal figure has no supplied support.",
      },
    ],
  };
  const state = await fixture(page, [run]);
  await open(page, "?research_run=" + firstId);
  const review = selected(page).getByRole("region", {
    name: "Final answer review",
    exact: true,
  });
  await expect(selected(page).getByRole("status")).toHaveText(
    "Writing correction needed — not accepted",
  );
  await expect(review).toContainText("Writing correction needed");
  await expect(review).toContainText("Evidence gap");
  await expect(review).toContainText("Unable to verify");
  await expect(review).toContainText("The calculation remains unperformed.");
  await expect(
    selected(page).getByRole("region", {
      name: "Reviewed answer",
      exact: true,
    }),
  ).toHaveCount(0);
  const draft = selected(page).getByRole("region", {
    name: "Research draft",
    exact: true,
  });
  await expect(draft).toContainText("Not accepted as a complete answer");
  await expect(draft).toContainText("Derived calculation unavailable");
  run.final_review!.outcome = "partial";
  await focus(page);
  await expect(selected(page).getByRole("status")).toHaveText(
    "Partial — not accepted",
  );
  await expect(
    page.getByRole("button", { name: /rewrite|continue research/i }),
  ).toHaveCount(0);
  run.final_review.basis = "not_run";
  run.final_review.outcome = "unverifiable";
  run.final_review.reason_code = "review_capacity";
  run.final_review.reason =
    "The remaining allowance cannot cover final review. The draft remains unreviewed.";
  run.final_review.items = run.assessment!.items.map((item) => ({
    item_id: item.id,
    outcome: "unverifiable",
    reason: run.final_review!.reason,
  }));
  await focus(page);
  await expect(review).toContainText("Review not completed");
  await expect(review).toContainText(
    "remaining allowance cannot cover final review",
  );
  await expect(draft).toContainText("Not finally reviewed.");
  await expect(
    selected(page).getByRole("region", {
      name: "Reviewed answer",
      exact: true,
    }),
  ).toHaveCount(0);
  expect(state.posts).toHaveLength(0);
  await review.screenshot({
    path: test.info().outputPath("review-not-run.png"),
  });
});

test("source revocation withdraws an accepted answer through refresh and reload", async ({
  page,
}) => {
  const run = reviewedAnswer();
  const state = await fixture(page, [run]);
  await open(page, "?research_run=" + firstId);
  await expect(
    selected(page).getByRole("region", {
      name: "Reviewed answer",
      exact: true,
    }),
  ).toBeVisible();
  const withheld = structuredClone(run);
  withheld.state = "partial";
  withheld.draft!.state = "unavailable";
  withheld.draft!.reason = "source_unavailable";
  Object.assign(withheld.draft!.items[0], {
    kind: "gap",
    coverage_state: "unavailable",
    gap_reason: "coverage_gap",
    supports: [],
    text: "Saved source evidence is unavailable; draft text is withheld.",
  });
  withheld.evidence_review!.sources = [];
  withheld.evidence_review!.passages = [];
  withheld.final_review = {
    ...withheld.final_review!,
    basis: "not_run",
    outcome: "unverifiable",
    reason_code: "source_unavailable",
    reason:
      "Saved evidence is no longer available. The previous review cannot authorize an answer.",
    items: [
      {
        item_id: "revenue",
        outcome: "unverifiable",
        reason: "The supporting saved source is unavailable.",
      },
    ],
  };
  state.runs = [withheld];
  await focus(page);
  const draft = selected(page).getByRole("region", {
    name: "Research draft",
    exact: true,
  });
  await expect(selected(page).getByRole("status")).toHaveText(
    "Partial — no reviewed answer",
  );
  await expect(
    selected(page).getByRole("region", {
      name: "Reviewed answer",
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(draft).toContainText(
    "Saved source evidence is unavailable; draft text is withheld.",
  );
  await expect(draft).not.toContainText(run.draft!.items[0].text);
  await expect(draft.getByRole("blockquote")).toHaveCount(0);
  await expect(draft.getByRole("link")).toHaveCount(0);
  await expect(
    selected(page).getByRole("region", {
      name: "Final answer review",
      exact: true,
    }),
  ).toContainText("The previous review cannot authorize an answer.");
  await page.reload();
  await expect(
    selected(page).getByRole("region", {
      name: "Reviewed answer",
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(draft).not.toContainText(run.draft!.items[0].text);
  expect(state.posts).toHaveLength(0);
  await draft.screenshot({
    path: test.info().outputPath("review-source-withdrawn.png"),
  });
});

test("unavailable drafts retain server-authored gaps and evidence coverage", async ({
  page,
}) => {
  const run = citedDraft();
  const gaps = [
    [
      "missing",
      "Missing",
      "No support was recorded for this requirement in the inspected evidence.",
    ],
    [
      "stale",
      "Stale for this request",
      "Saved evidence needs checking before this requirement can be drafted as a supported fact.",
    ],
    [
      "conflicting",
      "Conflicting",
      "Conflicting evidence prevents a supported factual draft for this requirement.",
    ],
    [
      "unavailable",
      "Unavailable",
      "Evidence suitable for this requirement is unavailable.",
    ],
  ] as const;
  run.state = "partial";
  run.draft!.state = "unavailable";
  run.draft!.reason = "no_supported_facts";
  run.draft!.items.forEach((item, index) => {
    Object.assign(item, {
      kind: "gap",
      gap_reason: "coverage_gap",
      supports: [],
      coverage_state: gaps[index][0],
      text: gaps[index][2],
    });
    run.evidence_review!.items[index].state = gaps[index][0];
  });
  await fixture(page, [run]);
  await open(page, "?research_run=" + firstId);
  const draft = selected(page).getByRole("region", {
    name: "Research draft",
    exact: true,
  });
  await expect(draft).toContainText(
    "No supported facts are available to write a draft.",
  );
  for (let index = 0; index < gaps.length; index++) {
    const item = draft.getByRole("region", {
      name: `Draft for requested item ${index + 1}`,
      exact: true,
    });
    await expect(item).toContainText(`Evidence gap · ${gaps[index][1]}`);
    await expect(item).toContainText(gaps[index][2]);
  }
  run.draft!.reason = "writer_capacity";
  Object.assign(run.draft!.items[3], {
    coverage_state: "covered",
    text: "A draft could not be written within the available allowance.",
  });
  run.evidence_review!.items[3].state = "covered";
  await focus(page);
  await expect(draft).toContainText(
    "The writer could not run within the remaining allowance.",
  );
  for (let index = 0; index < 3; index++) {
    await expect(draft).toContainText(gaps[index][2]);
  }
  const covered = draft.getByRole("region", {
    name: "Draft for requested item 4",
    exact: true,
  });
  await expect(covered).toContainText(
    "Supported prose unavailable · Evidence assessment: Covered",
  );
  await expect(covered).toContainText(
    "A draft could not be written within the available allowance.",
  );
  await expect(covered).not.toContainText("Evidence gap");
});

test("draft source withholding removes prose and citations through refresh and reload", async ({
  page,
}) => {
  const run = citedDraft();
  const state = await fixture(page, [run]);
  await open(page, "?research_run=" + firstId);
  const draft = selected(page).getByRole("region", {
    name: "Research draft",
    exact: true,
  });
  await expect(draft).toContainText(
    "Northstar reported FY2025 revenue of USD 10.",
  );
  const withheld = structuredClone(run);
  withheld.state = "partial";
  withheld.draft!.state = "unavailable";
  withheld.draft!.reason = "source_unavailable";
  Object.assign(withheld.draft!.items[3], {
    coverage_state: "unavailable",
    text: "Saved source evidence is unavailable; draft text is withheld.",
  });
  withheld.evidence_review!.sources = [];
  withheld.evidence_review!.passages = [];
  state.runs = [withheld];
  await focus(page);
  await expect(
    draft.getByRole("heading", { name: "Draft unavailable", exact: true }),
  ).toBeVisible();
  await expect(draft).toContainText("The previous draft text is withheld");
  await expect(draft).toContainText(
    "Saved source evidence is unavailable; draft text is withheld.",
  );
  await expect(draft).not.toContainText(
    "Northstar reported FY2025 revenue of USD 10.",
  );
  await expect(draft.getByRole("blockquote")).toHaveCount(0);
  await expect(draft.getByRole("link")).toHaveCount(0);
  await page.reload();
  await expect(draft).toContainText("The previous draft text is withheld");
  await expect(draft).not.toContainText(
    "Northstar reported FY2025 revenue of USD 10.",
  );
  expect(state.posts).toHaveLength(0);
  const storage = await page.evaluate(() =>
    JSON.stringify({ ...sessionStorage, ...localStorage }),
  );
  expect(storage).not.toContain(run.draft!.items[0].text);
});

test("historical requirements and lookup runs retain their separate readable views", async ({
  page,
}) => {
  const requirements = assessed();
  const lookup = {
    ...recorded(secondId),
    request: "Historical saved-evidence lookup",
  };
  await fixture(page, [requirements, lookup]);
  await open(page, "?research_run=" + firstId);
  await expect(
    selected(page).getByRole("region", {
      name: "Requirements assessment",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    selected(page).getByRole("region", {
      name: "Saved-evidence review",
      exact: true,
    }),
  ).toHaveCount(0);
  await page
    .getByRole("region", { name: "Recent research runs" })
    .getByRole("button", { name: /Historical saved-evidence lookup/ })
    .click();
  await expect(
    selected(page).getByRole("region", {
      name: "Saved-version receipt",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    selected(page).getByRole("region", {
      name: "Requirements assessment",
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    selected(page).getByRole("region", {
      name: "Saved-evidence review",
      exact: true,
    }),
  ).toHaveCount(0);
});

test("material ambiguity displays clarification and remains stopped after polling and reload", async ({
  page,
}) => {
  const state = await fixture(page);
  await open(page);
  await page
    .getByRole("textbox", { name: "Research request", exact: true })
    .fill(assessed("clarify").request);
  await page
    .getByRole("button", { name: "Review saved-evidence answer", exact: true })
    .click();
  await expect(selected(page).getByRole("status")).toHaveText("Queued");
  state.runs = [{ ...assessed("clarify"), ...state.posts[0] }];
  await page.clock.runFor(2600);
  await expect(selected(page).getByRole("status")).toHaveText(
    "Clarification needed — no reviewed answer",
  );
  const clarification = selected(page).getByRole("region", {
    name: "Clarification needed",
    exact: true,
  });
  await expect(clarification).toContainText(
    "Which reporting period should be used?",
  );
  await expect(clarification).toContainText("FY2025");
  await expect(clarification).toContainText("Requested items: 1");
  await expect(clarification).toContainText(
    "This run will not continue automatically",
  );
  await expect(
    selected(page).getByRole("button", { name: "Cancel run", exact: true }),
  ).toHaveCount(0);
  await page.clock.runFor(7500);
  await page.reload();
  await expect(selected(page).getByRole("status")).toHaveText(
    "Clarification needed — no reviewed answer",
  );
  await expect(clarification).toContainText(
    "Which reporting period should be used?",
  );
  expect(state.posts).toHaveLength(1);
  const storage = await page.evaluate(() =>
    JSON.stringify({ ...sessionStorage, ...localStorage }),
  );
  expect(storage).not.toContain(state.posts[0].request);
  expect(storage).not.toContain("Which reporting period should be used?");
});

test("failed assessment and rejected submission keep the no-answer boundary", async ({
  page,
}) => {
  const failed = { ...assessed(), state: "failed" as const, assessment: null };
  const state = await fixture(page, [failed]);
  await open(page, "?research_run=" + firstId);
  await expect(selected(page).getByRole("status")).toHaveText("Failed");
  await expect(
    selected(page).getByRole("region", {
      name: "Requirements assessment",
      exact: true,
    }),
  ).toContainText(
    "No validated assessment has been recorded. No answer was produced.",
  );
  await expect(
    selected(page).getByRole("region", { name: "Saved-version receipt" }),
  ).toHaveCount(0);
  state.create = async (route) =>
    route.fulfill({
      status: 409,
      json: {
        detail:
          "Choose an installed local model before assessing requirements.",
      },
    });
  await page
    .getByRole("textbox", { name: "Research request", exact: true })
    .fill("Assess a new request");
  await page
    .getByRole("button", { name: "Review saved-evidence answer", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Choose an installed local model before assessing requirements.",
  );
  await expect(
    page.getByRole("button", {
      name: "Review saved-evidence answer",
      exact: true,
    }),
  ).toBeEnabled();
  await expect(
    page.getByRole("textbox", { name: "Research request", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("textbox", { name: "Research request", exact: true }),
  ).toHaveValue("Assess a new request");
  await expect(
    page.getByRole("button", { name: "Retry same submission" }),
  ).toHaveCount(0);
  await page.clock.runFor(5100);
  expect(state.posts).toHaveLength(1);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("maestro.research.pending"),
    ),
  ).toBeNull();
});

test("selected research run survives reload without resubmitting or browser-storing request text", async ({
  page,
}) => {
  const older = {
    ...recorded(firstId),
    request: "Original selected research request",
  };
  const newer = {
    ...recorded(secondId),
    request: "Different recent request",
    updated_at: "2026-10-21T12:30:00Z",
  };
  const state = await fixture(page, [newer, older]);
  await open(page, "?research_run=" + firstId);
  await expect(
    selected(page).getByText(older.request, { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Research", exact: true }),
  ).toBeVisible();
  await expect(
    selected(page).getByText(older.request, { exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(new RegExp("research_run=" + firstId));
  expect(state.posts).toHaveLength(0);
  const storage = await page.evaluate(() =>
    JSON.stringify({ ...sessionStorage, ...localStorage }),
  );
  expect(storage).not.toContain(older.request);
  expect(storage).not.toContain(older.query);
});

test("an unknown POST response retries the same identity and a new submission gets a fresh identity", async ({
  page,
}) => {
  const state = await fixture(page);
  state.create = async (route, body) => {
    if (state.posts.length === 1) return route.abort("failed");
    const run = {
      ...recorded(state.posts.length === 2 ? firstId : secondId),
      ...body,
    };
    state.runs = [run, ...state.runs];
    return route.fulfill({
      status: 202,
      json: { run, created: state.posts.length !== 2 },
    });
  };
  await open(page);
  const request = "Private request retained only in memory";
  await page
    .getByRole("textbox", { name: "Research request", exact: true })
    .fill(request);
  await page
    .getByRole("button", { name: "Review saved-evidence answer", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Retry same submission" }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Research request", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("textbox", { name: "Research request", exact: true }),
  ).toHaveValue(request);
  const stored = await page.evaluate(() =>
    sessionStorage.getItem("maestro.research.pending"),
  );
  expect(stored).toMatch(/^[a-f0-9]{32}$/);
  expect(stored).not.toContain(request);
  await page.getByRole("button", { name: "Retry same submission" }).click();
  await expect(selected(page)).toBeVisible();
  expect(state.posts[1]).toEqual(state.posts[0]);
  await expect(
    page.getByText("Existing submission restored.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Research request", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("textbox", { name: "Research request", exact: true }),
  ).toHaveValue("");
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("maestro.research.pending"),
    ),
  ).toBeNull();
  await page
    .getByRole("textbox", { name: "Research request", exact: true })
    .fill("A new request");
  await page
    .getByRole("button", { name: "Review saved-evidence answer", exact: true })
    .click();
  await expect.poll(() => state.posts.length).toBe(3);
  expect(state.posts[2].submission_id).not.toBe(state.posts[0].submission_id);
});

test("abandoning an unconfirmed submission disarms late completion clearing even for identical new text", async ({
  page,
}) => {
  const state = await fixture(page);
  let unconfirmed!: ResearchRun;
  state.create = async (route, body) => {
    unconfirmed = { ...recorded(), ...body };
    await route.abort("failed");
  };
  await open(page);
  const input = page.getByRole("textbox", {
    name: "Research request",
    exact: true,
  });
  const text = "An identical new draft is not the abandoned submission";
  await input.fill(text);
  await page
    .getByRole("button", { name: "Review saved-evidence answer", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Retry same submission" }),
  ).toBeVisible();
  await expect(input).toBeDisabled();
  await expect(input).toHaveValue(text);
  await page
    .getByRole("button", { name: "Start a new submission", exact: true })
    .click();
  await expect(input).toBeEnabled();
  await input.fill("A different draft in between");
  await input.fill(text);
  state.runs = [unconfirmed];
  await focus(page);
  await expect(selected(page).getByText(text, { exact: true })).toBeVisible();
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue(text);
  expect(state.posts).toHaveLength(1);
  const storage = await page.evaluate(() =>
    JSON.stringify({ ...sessionStorage, ...localStorage }),
  );
  expect(storage).not.toContain(text);
});

test("a lost response can be reconciled from its opaque submission identity after reload", async ({
  page,
}) => {
  const state = await fixture(page);
  let committed: ResearchRun;
  state.create = async (route, body) => {
    committed = { ...recorded(), ...body };
    return route.abort("failed");
  };
  await open(page);
  await page
    .getByRole("textbox", { name: "Research request", exact: true })
    .fill("Reconcile this saved request");
  await page
    .getByRole("button", { name: "Review saved-evidence answer", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Retry same submission" }),
  ).toBeVisible();
  state.runs = [committed!];
  await page.reload();
  await expect(
    selected(page).getByText("Reconcile this saved request", { exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(new RegExp("research_run=" + firstId));
  expect(state.posts).toHaveLength(1);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("maestro.research.pending"),
    ),
  ).toBeNull();
});

test("cancel and delete fence snapshots started before each action", async ({
  page,
}) => {
  const state = await fixture(page, [recorded(firstId, "running")]);
  const holds: ReturnType<typeof deferred>[] = [];
  let held = 0;
  state.detail = async (route, run) => {
    const snapshot = structuredClone(run);
    const gate = holds.shift();
    if (gate) {
      held += 1;
      await gate.promise;
    }
    return route.fulfill({
      status: snapshot ? 200 : 404,
      json: snapshot || { detail: "Unavailable" },
    });
  };
  await open(page, "?research_run=" + firstId);
  await expect(selected(page).getByRole("status")).toHaveText("Running");
  const beforeCancel = deferred();
  holds.push(beforeCancel);
  await focus(page);
  await expect.poll(() => held).toBe(1);
  await selected(page)
    .getByRole("button", { name: "Cancel run", exact: true })
    .click();
  await expect(selected(page).getByRole("status")).toHaveText("Cancelled");
  beforeCancel.release();
  await expect(selected(page).getByRole("status")).toHaveText("Cancelled");
  const beforeDelete = deferred();
  holds.push(beforeDelete);
  await focus(page);
  await expect.poll(() => held).toBe(2);
  await selected(page)
    .getByRole("button", { name: "Delete run", exact: true })
    .click();
  await expect(selected(page)).toHaveCount(0);
  beforeDelete.release();
  await expect(page).not.toHaveURL(/research_run=/);
  await expect(
    page
      .getByRole("region", { name: "Recent research runs" })
      .getByRole("button"),
  ).toHaveCount(0);
  await expect(selected(page)).toHaveCount(0);
});

test("unavailable and limited receipts stay partial, and refreshed permissions withhold old references", async ({
  page,
}) => {
  const run = recorded();
  run.result = {
    lookup_state: "unavailable",
    search_limited: false,
    skipped_count: 0,
    candidates: [],
    summary: "Archive unavailable.",
  };
  const state = await fixture(page, [run]);
  await open(page, "?research_run=" + firstId);
  await expect(
    selected(page).getByText(
      "Saved evidence was unavailable. This is not an exhaustive no-match.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(selected(page).getByRole("status")).toHaveText(
    "Partial — no reviewed answer",
  );
  state.runs = [
    {
      ...recorded(),
      result: {
        ...recorded().result!,
        lookup_state: "limited",
        search_limited: true,
        skipped_count: 2,
      },
    },
  ];
  await focus(page);
  await expect(
    selected(page).getByText(
      "Results may be incomplete. 2 records were skipped.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    selected(page).getByText("Saved-evidence lookup was incomplete.", {
      exact: true,
    }),
  ).toBeVisible();
  // A limited result can reflect withheld evidence rather than a work cap.
  await expect(selected(page)).not.toContainText(/work limit/i);
  state.runs = [
    {
      ...recorded(),
      permissions: { ...recorded().permissions, memory_derived: true },
      result: {
        ...recorded().result!,
        candidates: [],
        references_unavailable: 1,
      },
    },
  ];
  await focus(page);
  await expect(
    selected(page).getByText(
      "Memory-derived conversation restrictions retained",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    selected(page).getByText(
      "1 previously recorded reference is no longer available.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    selected(page).getByText(candidate.capture_id, { exact: true }),
  ).toHaveCount(0);
  state.runs = [];
  await focus(page);
  await expect(selected(page)).toHaveCount(0);
  await expect(page.getByRole("alert")).toContainText(
    "This research run is unavailable.",
  );
  const historical = recorded();
  historical.created_at = "2020-01-01T12:00:00Z";
  historical.updated_at = "2020-01-01T12:00:01Z";
  historical.result!.candidates = [
    { ...candidate, retrieved_at: "2020-01-01T11:00:00Z", stale: false },
  ];
  state.runs = [historical];
  await focus(page);
  await expect(
    selected(page).getByText("1 available saved-version references.", {
      exact: true,
    }),
  ).toBeVisible();
  await selected(page)
    .getByText("Saved version", { exact: false })
    .filter({ has: page.locator("code") })
    .first()
    .click();
  await expect(
    selected(page).getByText("Within reuse window", { exact: true }),
  ).toBeVisible();
  // Reopening an old receipt must identify the stored flag's original scope.
  await expect(
    selected(page).getByText("Reuse-window flag at lookup", { exact: true }),
  ).toBeVisible();
  await expect(
    selected(page).getByText("Reuse-window flag", { exact: true }),
  ).toHaveCount(0);
});

test("recorded activity polls while visible and refreshes after returning", async ({
  page,
}) => {
  const state = await fixture(page, [recorded()]);
  await open(page, "?research_run=" + firstId);
  await expect(selected(page)).toBeVisible();
  const before = state.detailReads;
  await page.clock.runFor(5100);
  await expect.poll(() => state.detailReads).toBeGreaterThan(before);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hiddenReads = { list: state.listReads, detail: state.detailReads };
  await page.clock.runFor(7500);
  expect({ list: state.listReads, detail: state.detailReads }).toEqual(
    hiddenReads,
  );
  state.runs = [
    {
      ...recorded(firstId, "interrupted"),
      events: [
        {
          sequence: 3,
          at: "2026-10-21T12:01:00Z",
          kind: "interrupted",
          summary: "Interrupted work was recorded; no automatic retry.",
        },
      ],
    },
  ];
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(selected(page).getByRole("status")).toHaveText("Interrupted");
  await expect(
    selected(page).getByText(
      "Interrupted work was recorded; no automatic retry.",
      { exact: true },
    ),
  ).toBeVisible();
  expect(state.posts).toHaveLength(0);
});

test("a response slower than the polling interval completes before a queued refresh starts", async ({
  page,
}) => {
  const state = await fixture(page, [recorded(firstId, "running")]);
  const reads: {
    gate: ReturnType<typeof deferred>;
    snapshot: ResearchRun | undefined;
  }[] = [];
  state.detail = async (route, run) => {
    const read = { gate: deferred(), snapshot: structuredClone(run) };
    reads.push(read);
    await read.gate.promise;
    return route.fulfill({ json: read.snapshot });
  };
  try {
    await open(page, "?research_run=" + firstId);
    await expect.poll(() => reads.length).toBe(1);
    state.runs = [
      {
        ...recorded(firstId, "interrupted"),
        updated_at: "2026-10-21T12:01:00Z",
      },
    ];
    await page.clock.runFor(5100);
    await focus(page);
    expect(reads).toHaveLength(1);
    reads[0].gate.release();
    await expect(selected(page).getByRole("status")).toHaveText("Running");
    await expect.poll(() => reads.length).toBe(2);
    reads[1].gate.release();
    await expect(selected(page).getByRole("status")).toHaveText("Interrupted");
    expect(state.posts).toHaveLength(0);
  } finally {
    for (const read of reads) read.gate.release();
  }
});
