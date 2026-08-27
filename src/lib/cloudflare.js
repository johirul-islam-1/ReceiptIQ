const DEFAULT_MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";
const CLOUDFLARE_API_BASE =
  "https://api.cloudflare.com/client/v4/accounts";

const REQUEST_TIMEOUT_MS = 45_000;

const RETRYABLE_STATUS = new Set([
  429,
  500,
  502,
  503,
  504,
]);

function sleep(ms) {
  return new Promise((resolve) =>
    setTimeout(resolve, ms)
  );
}

function getConfig() {
  const accountId =
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim();

  const apiToken =
    process.env.CLOUDFLARE_API_TOKEN?.trim();

  const model =
    process.env.CLOUDFLARE_AI_MODEL?.trim() ||
    DEFAULT_MODEL;

  if (!accountId) {
    throw new Error(
      "CLOUDFLARE_ACCOUNT_ID is missing."
    );
  }

  if (!apiToken) {
    throw new Error(
      "CLOUDFLARE_API_TOKEN is missing."
    );
  }

  return {
    accountId,
    apiToken,
    model,
  };
}

function stripMarkdownFences(text) {
  return String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function extractJSONObject(text) {
  const cleaned =
    stripMarkdownFences(text);

  try {
    return JSON.parse(cleaned);
  } catch {
    const start =
      cleaned.indexOf("{");

    const end =
      cleaned.lastIndexOf("}");

    if (
      start === -1 ||
      end === -1 ||
      end <= start
    ) {
      throw new Error(
        "AI response did not contain a JSON object."
      );
    }

    try {
      return JSON.parse(
        cleaned.slice(
          start,
          end + 1
        )
      );
    } catch {
      throw new Error(
        "AI response contained invalid JSON."
      );
    }
  }
}

function looksLikeReceiptObject(value) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return false;
  }

  const receiptKeys = [
    "isReceipt",
    "receiptCount",
    "merchant",
    "date",
    "currency",
    "items",
    "subtotal",
    "tax",
    "tip",
    "discount",
    "total",
    "category",
    "warnings",
  ];

  return receiptKeys.some((key) =>
    Object.prototype.hasOwnProperty.call(
      value,
      key
    )
  );
}

function textFromContentBlocks(value) {
  if (!Array.isArray(value)) {
    return null;
  }

  const parts = value
    .map((item) => {
      if (
        typeof item === "string"
      ) {
        return item;
      }

      if (
        !item ||
        typeof item !== "object"
      ) {
        return null;
      }

      if (
        typeof item.text ===
        "string"
      ) {
        return item.text;
      }

      if (
        typeof item.content ===
        "string"
      ) {
        return item.content;
      }

      if (
        typeof item.value ===
        "string"
      ) {
        return item.value;
      }

      if (
        item.type === "text" &&
        typeof item.text?.value ===
          "string"
      ) {
        return item.text.value;
      }

      return null;
    })
    .filter(Boolean);

  if (parts.length === 0) {
    return null;
  }

  return parts.join("\n");
}

function serializeReceiptObject(value) {
  if (
    looksLikeReceiptObject(value)
  ) {
    return JSON.stringify(value);
  }

  return null;
}

function getModelText(payload) {
  /*
   * Cloudflare REST envelope:
   *
   * {
   *   result: {
   *     response: ...,
   *     tool_calls: [],
   *     usage: {}
   *   },
   *   success: true,
   *   errors: [],
   *   messages: []
   * }
   *
   * `result.response` may be either:
   * - string
   * - structured JSON object
   * - content blocks
   */

  // ==================================================
  // 1. THIS IS YOUR CURRENT LIVE CLOUDFLARE SHAPE
  // ==================================================

  const resultResponse =
    payload?.result?.response;

  // Normal text response
  if (
    typeof resultResponse === "string"
  ) {
    return resultResponse;
  }

  // Structured receipt JSON response
  if (
    looksLikeReceiptObject(
      resultResponse
    )
  ) {
    return JSON.stringify(
      resultResponse
    );
  }

  // Some APIs return:
  // response: { content: "..." }
  if (
    typeof resultResponse?.content ===
    "string"
  ) {
    return resultResponse.content;
  }

  // response: { text: "..." }
  if (
    typeof resultResponse?.text ===
    "string"
  ) {
    return resultResponse.text;
  }

  // response: { value: "..." }
  if (
    typeof resultResponse?.value ===
    "string"
  ) {
    return resultResponse.value;
  }

  // response: { output_text: "..." }
  if (
    typeof resultResponse
      ?.output_text === "string"
  ) {
    return resultResponse.output_text;
  }

  // response: { generated_text: "..." }
  if (
    typeof resultResponse
      ?.generated_text === "string"
  ) {
    return resultResponse.generated_text;
  }

  // response: {
  //   content: [
  //      { type: "text", text: "..." }
  //   ]
  // }
  const resultResponseBlocks =
    textFromContentBlocks(
      resultResponse?.content
    );

  if (resultResponseBlocks) {
    return resultResponseBlocks;
  }

  // response itself could be an array
  const responseArrayText =
    textFromContentBlocks(
      resultResponse
    );

  if (responseArrayText) {
    return responseArrayText;
  }

  // ==================================================
  // 2. DIRECT RESULT
  // ==================================================

  if (
    typeof payload?.result ===
    "string"
  ) {
    return payload.result;
  }

  const directResultReceipt =
    serializeReceiptObject(
      payload?.result
    );

  if (directResultReceipt) {
    return directResultReceipt;
  }

  // ==================================================
  // 3. ROOT RESPONSE
  // ==================================================

  if (
    typeof payload?.response ===
    "string"
  ) {
    return payload.response;
  }

  const directRootResponse =
    serializeReceiptObject(
      payload?.response
    );

  if (directRootResponse) {
    return directRootResponse;
  }

  // ==================================================
  // 4. ROOT RECEIPT OBJECT
  // ==================================================

  const directPayloadReceipt =
    serializeReceiptObject(
      payload
    );

  if (directPayloadReceipt) {
    return directPayloadReceipt;
  }

  // ==================================================
  // 5. OTHER CLOUDFLARE TEXT SHAPES
  // ==================================================

  if (
    typeof payload?.result
      ?.output_text === "string"
  ) {
    return payload.result.output_text;
  }

  if (
    typeof payload?.output_text ===
    "string"
  ) {
    return payload.output_text;
  }

  if (
    typeof payload?.result
      ?.generated_text === "string"
  ) {
    return payload.result.generated_text;
  }

  if (
    typeof payload
      ?.generated_text === "string"
  ) {
    return payload.generated_text;
  }

  if (
    typeof payload?.result?.text ===
    "string"
  ) {
    return payload.result.text;
  }

  if (
    typeof payload?.text ===
    "string"
  ) {
    return payload.text;
  }

  if (
    typeof payload?.result?.output ===
    "string"
  ) {
    return payload.result.output;
  }

  if (
    typeof payload?.output ===
    "string"
  ) {
    return payload.output;
  }

  // ==================================================
  // 6. CONTENT BLOCKS
  // ==================================================

  const resultContent =
    textFromContentBlocks(
      payload?.result?.content
    );

  if (resultContent) {
    return resultContent;
  }

  const rootContent =
    textFromContentBlocks(
      payload?.content
    );

  if (rootContent) {
    return rootContent;
  }

  // ==================================================
  // 7. OPENAI-COMPATIBLE FORMAT
  // ==================================================

  const choiceMessageContent =
    payload?.choices?.[0]
      ?.message?.content;

  if (
    typeof choiceMessageContent ===
    "string"
  ) {
    return choiceMessageContent;
  }

  const choiceBlocks =
    textFromContentBlocks(
      choiceMessageContent
    );

  if (choiceBlocks) {
    return choiceBlocks;
  }

  if (
    typeof payload?.choices?.[0]
      ?.text === "string"
  ) {
    return payload.choices[0].text;
  }

  // ==================================================
  // 8. SAFE DEBUG INFORMATION
  // ==================================================

  const rootKeys =
    payload &&
    typeof payload === "object"
      ? Object.keys(payload)
      : [];

  const resultKeys =
    payload?.result &&
    typeof payload.result ===
      "object" &&
    !Array.isArray(
      payload.result
    )
      ? Object.keys(
          payload.result
        )
      : [];

  const nestedResponse =
    payload?.result?.response;

  const nestedResponseType =
    Array.isArray(nestedResponse)
      ? "array"
      : typeof nestedResponse;

  const nestedResponseKeys =
    nestedResponse &&
    typeof nestedResponse ===
      "object" &&
    !Array.isArray(
      nestedResponse
    )
      ? Object.keys(
          nestedResponse
        )
      : [];

  throw new Error(
    [
      "Cloudflare returned an unexpected response shape.",
      `rootKeys=[${rootKeys.join(
        ", "
      )}]`,
      `resultKeys=[${resultKeys.join(
        ", "
      )}]`,
      `result.responseType=${nestedResponseType}`,
      `result.responseKeys=[${nestedResponseKeys.join(
        ", "
      )}]`,
    ].join(" ")
  );
}

function buildPrompt() {
  return `
You are a receipt extraction engine for an expense manager.

Analyze the provided image.

IMPORTANT:
- Do not invent unreadable values.
- Return ONLY one valid JSON object.
- Do NOT use Markdown.
- Do NOT add explanation.
- Do NOT add text before or after the JSON.

Use exactly this structure:

{
  "isReceipt": true,
  "receiptCount": 1,

  "merchant": "string or null",

  "date": "YYYY-MM-DD or null",

  "currency": "3-letter ISO currency code or null",

  "items": [
    {
      "name": "string",
      "quantity": "number or null",
      "unitPrice": "number or null",
      "total": "number or null"
    }
  ],

  "subtotal": "number or null",

  "tax": "number or null",

  "tip": "number or null",

  "discount": "number or null",

  "total": "number or null",

  "category":
    "Food & Dining | Groceries | Transport | Shopping | Utilities | Health | Entertainment | Travel | Office | Other",

  "warnings": [
    "string"
  ]
}

Rules:

1. If the image is not a receipt:
   set "isReceipt" to false.

2. If multiple receipts are visible:
   set "receiptCount" to the number you can identify.

3. Never invent missing values.

4. Use null when a field cannot be reliably read.

5. Date must be formatted as YYYY-MM-DD.

6. Currency should use an ISO 4217 code such as:
   USD, EUR, GBP, BDT.

7. Preserve negative monetary values for refunds.

8. Line-item total means the total amount for that line.

9. Choose exactly one allowed category.

10. Add warnings for:
    - blurry text
    - cropped receipt
    - unreadable fields
    - ambiguous total
    - missing merchant
    - missing date
    - multiple candidate totals
    - incomplete line items
    - anything needing human review

11. Do not calculate values unless the receipt explicitly provides enough information to do so reliably.

12. A normal single receipt should have:
    "receiptCount": 1
`.trim();
}

async function callCloudflare({
  imageDataUrl,
  accountId,
  apiToken,
  model,
}) {
  const endpoint =
    `${CLOUDFLARE_API_BASE}/` +
    `${accountId}/ai/run/${model}`;

  const receiptSchema = {
  type: "object",

  properties: {
    isReceipt: {
      type: "boolean",
    },

    receiptCount: {
      type: "integer",
      minimum: 0,
    },

    merchant: {
      type: ["string", "null"],
    },

    date: {
      type: ["string", "null"],
    },

    currency: {
      type: ["string", "null"],
    },

    items: {
      type: "array",

      items: {
        type: "object",

        properties: {
          name: {
            type: "string",
          },

          quantity: {
            type: ["number", "null"],
          },

          unitPrice: {
            type: ["number", "null"],
          },

          total: {
            type: ["number", "null"],
          },
        },

        required: [
          "name",
          "quantity",
          "unitPrice",
          "total",
        ],

        additionalProperties: false,
      },
    },

    subtotal: {
      type: ["number", "null"],
    },

    tax: {
      type: ["number", "null"],
    },

    tip: {
      type: ["number", "null"],
    },

    discount: {
      type: ["number", "null"],
    },

    total: {
      type: ["number", "null"],
    },

    category: {
      type: "string",

      enum: [
        "Food & Dining",
        "Groceries",
        "Transport",
        "Shopping",
        "Utilities",
        "Health",
        "Entertainment",
        "Travel",
        "Office",
        "Other",
      ],
    },

    warnings: {
      type: "array",

      items: {
        type: "string",
      },
    },
  },

  required: [
    "isReceipt",
    "receiptCount",
    "merchant",
    "date",
    "currency",
    "items",
    "subtotal",
    "tax",
    "tip",
    "discount",
    "total",
    "category",
    "warnings",
  ],

  additionalProperties: false,
};

const body = {
  messages: [
    {
      role: "system",

      content:
        "You are a receipt extraction engine. " +
        "Extract only information visibly present in the receipt. " +
        "Never invent unreadable values.",
    },

    {
      role: "user",

      content: buildPrompt(),
    },
  ],

  image: imageDataUrl,

  response_format: {
    type: "json_schema",
    json_schema: receiptSchema,
  },

  /*
   * Long supermarket receipts can contain
   * many line items.
   *
   * 1200 was too small and may truncate
   * the JSON before the closing braces.
   */
  max_tokens: 3200,

  temperature: 0,
};

  let lastError;

  for (
    let attempt = 0;
    attempt < 2;
    attempt += 1
  ) {
    const controller =
      new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT_MS
    );

    try {
      const response =
        await fetch(
          endpoint,
          {
            method: "POST",

            headers: {
              Authorization:
                `Bearer ${apiToken}`,

              "Content-Type":
                "application/json",
            },

            body:
              JSON.stringify(
                body
              ),

            signal:
              controller.signal,

            cache: "no-store",
          }
        );

      const rawText =
        await response.text();

      let payload = null;

      if (rawText) {
        try {
          payload =
            JSON.parse(rawText);
        } catch {
          /*
           * If Cloudflare ever returns
           * raw model text directly,
           * preserve it instead of
           * discarding it.
           */
          payload = {
            result: rawText,
          };
        }
      }

      if (
        !response.ok ||
        payload?.success === false
      ) {
        const cloudflareMessage =
          Array.isArray(
            payload?.errors
          )
            ? payload.errors
                .map(
                  (error) =>
                    error?.message
                )
                .filter(Boolean)
                .join("; ")
            : null;

        const message =
          cloudflareMessage ||
          payload?.message ||
          `Cloudflare AI returned HTTP ${response.status}.`;

        const error =
          new Error(message);

        error.status =
          response.status;

        /*
         * Do not log the image or token.
         * We only preserve the parsed
         * Cloudflare error envelope.
         */
        error.cloudflarePayload =
          payload;

        throw error;
      }

      return payload;
    } catch (error) {
      lastError = error;

      const canRetry =
        attempt === 0 &&
        (
          error?.name ===
            "AbortError" ||

          RETRYABLE_STATUS.has(
            Number(
              error?.status
            )
          )
        );

      if (!canRetry) {
        throw error;
      }

      await sleep(800);
    } finally {
      clearTimeout(timeout);
    }
  }

  throw (
    lastError ||
    new Error(
      "Cloudflare AI request failed."
    )
  );
}

export async function analyzeReceiptImage({
  buffer,
  mimeType,
}) {
  if (
    !Buffer.isBuffer(buffer) ||
    buffer.length === 0
  ) {
    throw new Error(
      "Receipt image buffer is empty."
    );
  }

  if (
    !mimeType ||
    typeof mimeType !== "string"
  ) {
    throw new Error(
      "Receipt MIME type is missing."
    );
  }

  const {
    accountId,
    apiToken,
    model,
  } = getConfig();

  const imageDataUrl =
    `data:${mimeType};base64,` +
    buffer.toString(
      "base64"
    );

  const payload =
    await callCloudflare({
      imageDataUrl,
      accountId,
      apiToken,
      model,
    });

  const responseText =
    getModelText(payload);

  const rawReceipt =
    extractJSONObject(
      responseText
    );

  return {
    rawReceipt,
    model,
  };
}