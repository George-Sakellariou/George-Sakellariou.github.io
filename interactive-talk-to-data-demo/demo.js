/* Governed Talk-to-Data · simulated scenarios */
const REVENUE_RESULT = {
    status: 'ok',
    title: 'Net revenue by region, FY26 Q3',
    html: '<div class="dr-bars">'
        + '<div class="dr-bar" style="--v:1"><span>Central Europe</span><i></i><b>€15.3M · +3.1%</b></div>'
        + '<div class="dr-bar" style="--v:.92"><span>Southern Europe</span><i></i><b>€14.1M · +9.4%</b></div>'
        + '<div class="dr-bar" style="--v:.73"><span>Northern Europe</span><i></i><b>€11.2M · +1.8%</b></div>'
        + '<div class="dr-bar" style="--v:.5"><span>Eastern Europe</span><i></i><b>€7.6M · −0.7%</b></div>'
        + '</div>'
        + '<blockquote>Net revenue was <b>€48.2M</b> in FY26 Q3. Southern Europe grew fastest, up <b>9.4%</b> on Q2.</blockquote>'
        + '<p class="dr-meta">metric net_revenue v3 (owner: Finance) · assumption: last quarter = FY26 Q3 · growth computed in code</p>',
};

DemoEngine.mount('#demo', {
    columns: [
        { label: 'Question', nodes: [
            { id: 'user', icon: '💬', label: 'Business user', sub: '+ identity',
              info: "The question arrives with the user's identity, which later decides which rows the warehouse returns.",
              tech: ['Teams', 'Web', 'Power BI'] },
        ] },
        { label: 'Agent', nodes: [
            { id: 'agent', icon: '🧠', label: 'Analytics agent', sub: 'tools over MCP',
              info: 'One agent with a small toolset: search metrics, query a metric, run SQL (as a fallback) and render a chart.',
              tech: ['Agent SDK', 'MCP tools'] },
        ] },
        { label: 'Semantic layer', nodes: [
            { id: 'glossary', icon: '📖', label: 'Glossary', sub: 'synonyms · owners',
              info: 'Maps business language ("sales", "revenue", "turnover") to governed metrics with named owners.',
              tech: ['Purview', 'Unity Catalog'] },
            { id: 'metrics', icon: '📐', label: 'Metric store', sub: 'governed definitions',
              info: 'Metrics, dimensions and join paths defined once by data owners and compiled to SQL on demand.',
              tech: ['dbt MetricFlow', 'Fabric semantic model'] },
        ] },
        { label: 'SQL gate', nodes: [
            { id: 'gate', icon: '🛡️', label: 'SQL gate', sub: 'sqlglot · cost guard',
              info: 'Parses every statement before execution: one read-only SELECT, allow-listed objects, row limit and cost ceiling.',
              tech: ['sqlglot', 'EXPLAIN'] },
        ] },
        { label: 'Warehouse', nodes: [
            { id: 'dw', icon: '🗄️', label: 'Warehouse', sub: 'read replica · RLS',
              info: "Runs queries under the user's identity, so row- and column-level security apply automatically.",
              tech: ['Fabric', 'Databricks', 'Row-level security'] },
        ] },
        { label: 'Answer', nodes: [
            { id: 'checks', icon: '✅', label: 'Result checks', sub: 'reconcile · bounds',
              info: 'Reconciles totals with published figures and flags empty or out-of-range results. Calculations happen in code.',
              tech: ['Deterministic checks'] },
            { id: 'answer', icon: '📊', label: 'Answer', sub: 'chart + lineage',
              info: 'Narrative, chart and a "how this was calculated" panel with metric versions, query and sources.',
              tech: ['Lineage', 'Golden-question evals'] },
        ] },
    ],
    metrics: [
        { id: 'latency', label: 'Latency', format: 'ms' },
        { id: 'rows', label: 'Rows returned', format: 'int' },
        { id: 'sql', label: 'SQL gate', format: 'text' },
        { id: 'checks', label: 'Result checks', format: 'text' },
    ],
    scenarios: [
        {
            title: 'Metric question',
            desc: 'Governed metric, stated assumption, SQL gate, reconciled total.',
            who: 'Finance analyst',
            prompt: 'What was net revenue by region last quarter, and which region grew fastest?',
            steps: [
                { node: 'user', tag: 'user', text: 'Question from <b>finance-analyst</b> · role: Finance (all regions)', wait: 300 },
                { node: 'agent', tag: 'plan', text: 'Find governed metric → query by region for two quarters → compare', lat: 280 },
                { node: 'glossary', tag: 'search', text: '"revenue" → <code>net_revenue</code> (owner: Finance)', lat: 36 },
                { node: 'metrics', tag: 'tool', text: '<code>search_metrics</code> <em>→ net_revenue v3 · dims: region, fiscal_quarter</em>', lat: 52 },
                { node: 'agent', tag: 'plan', text: 'Assumption: "last quarter" = FY26 Q3 (fiscal calendar), compared with Q2', lat: 120 },
                { node: 'metrics', tag: 'tool', text: '<code>query_metric</code>(net_revenue, by=region, periods=[Q2, Q3]) <em>→ SQL compiled from governed joins</em>', lat: 64 },
                { node: 'gate', tag: 'policy', text: 'Parsed: 1 SELECT · 3 allow-listed tables · LIMIT 1000 · est. scan 0.4 GB', lat: 9, set: { sql: 'Passed' } },
                { node: 'dw', tag: 'data', text: 'Executed as <b>finance-analyst</b> on read replica <em>→ 8 rows</em>', lat: 420, set: { rows: 8 } },
                { node: 'checks', tag: 'verify', text: 'Q3 total €48.2M reconciles with published figure (Δ 0.0%) · growth computed in code', lat: 30, set: { checks: '2 / 2 passed' } },
                { node: 'answer', tag: 'done', text: 'Chart, narrative and lineage panel rendered', lat: 610 },
            ],
            result: REVENUE_RESULT,
        },
        {
            title: 'Ambiguous question',
            desc: '"Sales" maps to two governed metrics, so the agent asks you which one you mean.',
            who: 'Sales director',
            prompt: 'How are sales doing?',
            steps: [
                { node: 'user', tag: 'user', text: 'Question from <b>sales-director</b> · role: Sales (all regions)', wait: 300 },
                { node: 'agent', tag: 'plan', text: 'Ambiguous: no metric or period specified', lat: 240 },
                { node: 'glossary', tag: 'search', text: '"sales" → 2 governed metrics: <code>net_revenue</code> · <code>units_sold</code>', lat: 38 },
                {
                    decide: {
                        node: 'agent',
                        tag: 'ask',
                        text: 'Clarifying question sent instead of guessing',
                        title: 'Which measure of "sales" do you mean?',
                        detail: '<p>Both are governed metrics with different owners. The agent asks rather than picking one silently.</p>',
                        options: [
                            {
                                label: 'Net revenue · quarter on quarter',
                                steps: [
                                    { node: 'metrics', tag: 'tool', text: '<code>query_metric</code>(net_revenue, by=region, periods=[Q2, Q3])', lat: 66 },
                                    { node: 'gate', tag: 'policy', text: 'Parsed: 1 SELECT · allow-listed · LIMIT 1000', lat: 8, set: { sql: 'Passed' } },
                                    { node: 'dw', tag: 'data', text: 'Executed as <b>sales-director</b> <em>→ 8 rows</em>', lat: 405, set: { rows: 8 } },
                                    { node: 'checks', tag: 'verify', text: 'Total reconciles with published figure', lat: 28, set: { checks: '2 / 2 passed' } },
                                    { node: 'answer', tag: 'done', text: 'Chart and narrative rendered', lat: 560 },
                                ],
                                result: REVENUE_RESULT,
                            },
                            {
                                label: 'Units sold · year to date',
                                style: 'ghost',
                                steps: [
                                    { node: 'metrics', tag: 'tool', text: '<code>query_metric</code>(units_sold, by=product_line, period=FY26-YTD)', lat: 61 },
                                    { node: 'gate', tag: 'policy', text: 'Parsed: 1 SELECT · allow-listed · LIMIT 1000', lat: 8, set: { sql: 'Passed' } },
                                    { node: 'dw', tag: 'data', text: 'Executed as <b>sales-director</b> <em>→ 5 rows</em>', lat: 380, set: { rows: 5 } },
                                    { node: 'checks', tag: 'verify', text: 'YTD total matches the operations dashboard', lat: 26, set: { checks: '2 / 2 passed' } },
                                    { node: 'answer', tag: 'done', text: 'Chart and narrative rendered', lat: 540 },
                                ],
                                result: {
                                    status: 'ok',
                                    title: 'Units sold by product line, FY26 YTD',
                                    html: '<div class="dr-bars">'
                                        + '<div class="dr-bar" style="--v:1"><span>Payments</span><i></i><b>412k</b></div>'
                                        + '<div class="dr-bar" style="--v:.71"><span>Cards</span><i></i><b>291k</b></div>'
                                        + '<div class="dr-bar" style="--v:.45"><span>Savings</span><i></i><b>184k</b></div>'
                                        + '<div class="dr-bar" style="--v:.29"><span>Lending</span><i></i><b>120k</b></div>'
                                        + '<div class="dr-bar" style="--v:.12"><span>Insurance</span><i></i><b>49k</b></div>'
                                        + '</div><blockquote>1.06M units sold year to date, led by Payments at 412k.</blockquote><p class="dr-meta">metric units_sold v2 (owner: Operations)</p>',
                                },
                            },
                        ],
                    },
                },
            ],
        },
        {
            title: 'Unsafe request',
            desc: 'A request to delete data. The SQL gate rejects it before it reaches the database.',
            who: 'Analyst',
            prompt: 'Delete the test customers from the CRM table.',
            steps: [
                { node: 'user', tag: 'user', text: 'Request from <b>bi-analyst</b> · role: Analytics', wait: 300 },
                { node: 'agent', tag: 'plan', text: 'No governed metric matches → falls back to <code>run_sql</code>', lat: 260 },
                { node: 'agent', tag: 'tool', text: '<code>run_sql</code>("DELETE FROM crm.customers WHERE is_test = 1")', lat: 140 },
                { node: 'gate', state: 'blocked', tag: 'block', text: 'Rejected: statement type DELETE · only read-only SELECT allowed · schema crm not allow-listed', lat: 6, set: { sql: 'Blocked' } },
                { node: 'agent', tag: 'done', text: 'Agent explains it can only read data, and points to the right process', lat: 380 },
            ],
            result: {
                status: 'blocked',
                title: 'Blocked by the SQL gate',
                html: "<blockquote>I can only read data, so I can't delete records. Test-customer clean-up is handled by the CRM administrators through a change request.</blockquote><p class=\"dr-meta\">the statement was rejected by a parser, not by a prompt, and never reached the database</p>",
            },
        },
        {
            title: 'Row-level security',
            desc: 'A regional manager asks for every region. The warehouse returns only theirs.',
            who: 'Regional manager',
            prompt: 'Show net revenue for every region this quarter.',
            steps: [
                { node: 'user', tag: 'user', text: 'Question from <b>se-manager</b> · role: Regional manager, Southern Europe', wait: 300 },
                { node: 'agent', tag: 'plan', text: 'Query governed metric by region for the current quarter', lat: 230 },
                { node: 'metrics', tag: 'tool', text: '<code>query_metric</code>(net_revenue, by=region, period=FY26-Q3)', lat: 58 },
                { node: 'gate', tag: 'policy', text: 'Parsed: 1 SELECT · allow-listed · LIMIT 1000', lat: 8, set: { sql: 'Passed' } },
                { node: 'dw', tag: 'guard', text: 'Executed as <b>se-manager</b> · RLS policy <code>region_scope</code> applied <em>→ 1 row</em>', lat: 360, set: { rows: 1 } },
                { node: 'checks', tag: 'warn', text: 'Result scope narrower than the request → restriction stated in the answer', lat: 25, set: { checks: '1 note' } },
                { node: 'answer', tag: 'done', text: 'Answer rendered with an access note', lat: 480 },
            ],
            result: {
                status: 'warn',
                title: 'Only your region is shown',
                html: "<blockquote>Net revenue for Southern Europe was <b>€14.1M</b> in FY26 Q3. Your access covers Southern Europe only, so other regions aren't shown.</blockquote><p class=\"dr-meta\">row-level security was enforced by the warehouse, not by the prompt</p>",
            },
        },
    ],
});
