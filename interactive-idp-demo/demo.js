/* Intelligent Document Processing · simulated scenarios */
DemoEngine.mount('#demo', {
    columns: [
        { label: 'Intake', nodes: [
            { id: 'inbox', icon: '📥', label: 'Intake', sub: 'email · portal · scan',
              info: 'Receives documents from every channel, hashes them to catch re-sends and splits multi-document files.',
              tech: ['Graph API', 'Blob storage'] },
        ] },
        { label: 'Extraction', nodes: [
            { id: 'classify', icon: '🏷️', label: 'Classifier', sub: 'type · language',
              info: 'Identifies the document type and language so the right schema and validators apply.',
              tech: ['Small vision model'] },
            { id: 'vlm', icon: '👁️', label: 'Vision LLM', sub: 'fields + evidence',
              info: 'Reads page images and the text layer together and returns typed fields, each with a quote and its location.',
              tech: ['Vision LLM via AI gateway', 'Document Intelligence (layout)'] },
        ] },
        { label: 'Validation', nodes: [
            { id: 'schema', icon: '🧾', label: 'Schema check', sub: 'types · formats',
              info: 'Validates output against the versioned schema for this document type. Fields without evidence count as missing.',
              tech: ['JSON Schema', 'Pydantic'] },
            { id: 'rules', icon: '✓', label: 'Validators', sub: 'checksums · PO match',
              info: 'Checksums, arithmetic, three-way matching and duplicate detection. These decide straight-through processing.',
              tech: ['Python rules', 'Master-data lookups'] },
        ] },
        { label: 'Review', nodes: [
            { id: 'review', icon: '👤', label: 'Human review', sub: 'failing fields only',
              info: 'A reviewer sees only the fields that failed, with the evidence highlighted and a specific question.',
              tech: ['Review workspace', 'Work queue'] },
        ] },
        { label: 'Posting', nodes: [
            { id: 'erp', icon: '🔗', label: 'ERP', sub: 'SAP OData',
              info: 'Posts approved documents through official APIs with an idempotency key, so retries never duplicate.',
              tech: ['SAP OData', 'BAPI', 'Power Automate'] },
            { id: 'audit', icon: '📜', label: 'Audit trail', sub: 'value · evidence · approver',
              info: 'Stores every value with its evidence, the validator results, any reviewer decision and the posting reference.',
              tech: ['Immutable log', 'Eval set'] },
        ] },
    ],
    metrics: [
        { id: 'latency', label: 'Processing time', format: 'ms' },
        { id: 'fields', label: 'Fields extracted', format: 'int' },
        { id: 'checks', label: 'Validators', format: 'text' },
        { id: 'stp', label: 'Straight-through', format: 'text' },
    ],
    scenarios: [
        {
            title: 'Clean invoice',
            desc: 'Every field has evidence and every validator passes, so it posts without a person.',
            who: 'Email inbox',
            prompt: 'invoice_0412.pdf from Thermi Office Supplies (1 page, 6 lines)',
            steps: [
                { node: 'inbox', tag: 'data', text: 'Received from ap-inbox · SHA-256 new · 1 page', wait: 300, lat: 120 },
                { node: 'classify', tag: 'route', text: 'Supplier invoice · Greek · schema <code>invoice.v4</code>', lat: 340 },
                { node: 'vlm', tag: 'model', text: '19 fields extracted, each with quote, page and bounding box', lat: 2850, set: { fields: 19 } },
                { node: 'schema', tag: 'verify', text: 'Schema valid · 19 / 19 fields with evidence', lat: 12 },
                { node: 'rules', tag: 'verify', text: 'VAT ID ✓ · IBAN ✓ · lines = total ✓ · PO 4500021877 match ✓ · not a duplicate ✓', lat: 210, set: { checks: '5 / 5 passed', stp: 'Yes' } },
                { node: 'erp', tag: 'tool', text: 'Posted via SAP OData · idempotency key inv-0412-thermi <em>→ document 5100004797</em>', lat: 640 },
                { node: 'audit', tag: 'audit', text: 'Values, evidence and posting recorded', lat: 8 },
            ],
            result: {
                status: 'ok',
                title: 'Posted straight through',
                html: '<table class="dr-table"><thead><tr><th>Field</th><th>Value</th><th>Evidence</th></tr></thead><tbody>'
                    + '<tr><td>Supplier</td><td>Thermi Office Supplies S.A.</td><td class="ev">p.1 · header</td></tr>'
                    + '<tr><td>Invoice no.</td><td>ΤΔΑ-2026-0412</td><td class="ev">“ΤΔΑ 0412” p.1</td></tr>'
                    + '<tr><td>Date</td><td>14/11/2026</td><td class="ev">“14/11/2026” p.1</td></tr>'
                    + '<tr><td>Total</td><td class="num">€4,960.00</td><td class="ev">“ΣΥΝΟΛΟ 4.960,00 €” p.1</td></tr>'
                    + '</tbody></table><p class="dr-meta">SAP document 5100004797 · no human touch needed</p>',
            },
        },
        {
            title: 'Purchase-order mismatch',
            desc: 'One line disagrees with the PO. You decide the single field that failed.',
            who: 'Email inbox',
            prompt: 'invoice_0588.pdf from Volos Industrial Parts (2 pages, 14 lines)',
            steps: [
                { node: 'inbox', tag: 'data', text: 'Received from ap-inbox · SHA-256 new · 2 pages', wait: 300, lat: 130 },
                { node: 'classify', tag: 'route', text: 'Supplier invoice · Greek · schema <code>invoice.v4</code>', lat: 330 },
                { node: 'vlm', tag: 'model', text: '31 fields extracted, each with quote, page and bounding box', lat: 4120, set: { fields: 31 } },
                { node: 'schema', tag: 'verify', text: 'Schema valid · 31 / 31 fields with evidence', lat: 14 },
                { node: 'rules', tag: 'warn', text: 'VAT ID ✓ · IBAN ✓ · lines = total ✓ · duplicate ✓ · <b>line 7 quantity 120 ≠ PO 100</b>', lat: 230, set: { checks: '4 / 5 passed', stp: 'No' } },
                {
                    decide: {
                        node: 'review',
                        tag: 'human',
                        text: 'Review task created for <b>line 7</b> only',
                        title: 'Line 7: invoiced 120 units against a PO for 100. Accept the difference, or hold the invoice?',
                        detail: '<table><thead><tr><th>Field</th><th>Invoice</th><th>PO 4500022310</th></tr></thead><tbody>'
                            + '<tr><td>Item</td><td>Hydraulic coupling DN25</td><td>Hydraulic coupling DN25</td></tr>'
                            + '<tr><td>Quantity</td><td><b>120</b></td><td>100</td></tr>'
                            + '<tr><td>Unit price</td><td class="num">€18.40</td><td class="num">€18.40</td></tr>'
                            + '</tbody></table><p>Evidence: “120 τεμ. × 18,40 €”, page 1, line 7.</p>',
                        options: [
                            {
                                label: 'Accept the difference',
                                steps: [
                                    { node: 'review', tag: 'human', text: 'Accepted with note: "extra 20 units delivered and received"', lat: 0 },
                                    { node: 'erp', tag: 'tool', text: 'Posted via SAP OData · key inv-0588-vip <em>→ document 5100004821</em>', lat: 690 },
                                    { node: 'audit', tag: 'audit', text: 'Reviewer decision and posting recorded · case added to eval set', lat: 9 },
                                ],
                                result: {
                                    status: 'ok',
                                    title: 'Posted after one field review',
                                    html: '<p>30 of 31 fields went straight through. You decided the single field that failed, and the invoice was posted with your note attached.</p><p class="dr-meta">SAP document 5100004821 · reviewer decision in the audit trail</p>',
                                },
                            },
                            {
                                label: 'Hold the invoice',
                                style: 'ghost',
                                nodeState: 'blocked',
                                steps: [
                                    { node: 'review', state: 'blocked', tag: 'block', text: 'Invoice put on hold · supplier asked for a credit note for 20 units', lat: 0 },
                                    { node: 'audit', tag: 'audit', text: 'Hold reason and supplier message recorded', lat: 9 },
                                ],
                                result: {
                                    status: 'review',
                                    title: 'On hold, supplier contacted',
                                    html: '<p>Nothing was posted. The supplier received a templated request for a credit note covering the 20 extra units, and the invoice will resume when it arrives.</p>',
                                },
                            },
                        ],
                    },
                },
            ],
        },
        {
            title: 'Duplicate submission',
            desc: 'The same invoice re-sent as a new scan. The file hash differs, but the duplicate check catches it.',
            who: 'Supplier portal',
            prompt: 'scan_20261121.pdf from Thermi Office Supplies (1 page)',
            steps: [
                { node: 'inbox', tag: 'data', text: 'Uploaded via supplier portal · SHA-256 new (re-scanned copy)', wait: 300, lat: 110 },
                { node: 'classify', tag: 'route', text: 'Supplier invoice · Greek · schema <code>invoice.v4</code>', lat: 320 },
                { node: 'vlm', tag: 'model', text: '19 fields extracted with evidence', lat: 2780, set: { fields: 19 } },
                { node: 'schema', tag: 'verify', text: 'Schema valid · 19 / 19 fields with evidence', lat: 11 },
                { node: 'rules', state: 'blocked', tag: 'block', text: 'Duplicate: same supplier, number ΤΔΑ-2026-0412 and amount €4,960.00 already posted (SAP 5100004797)', lat: 190, set: { checks: 'Duplicate', stp: 'Stopped' } },
                { node: 'audit', tag: 'audit', text: 'Duplicate attempt recorded · supplier notified', lat: 8 },
            ],
            result: {
                status: 'blocked',
                title: 'Stopped as a duplicate',
                html: "<p>The file looked new because it was re-scanned, but supplier, invoice number and amount matched an invoice already posted. Nothing reached the ERP, so it can't be paid twice.</p>",
            },
        },
    ],
});
