const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface ScanRequest {
  imageBase64: string; // data URL or raw base64
  scanType: "skin" | "face" | "eye" | "mouth" | "wound" | "nail";
  symptoms?: string;
  language?: "en" | "rw";
}

const SCAN_DESCRIPTIONS: Record<string, string> = {
  skin: "skin conditions: acne, eczema, psoriasis, fungal infection, dermatitis, vitiligo, rash, wound infection, burns, swelling, suspicious lesions (ABCDE features)",
  face: "facial wellness signs: eye redness, facial swelling, visible asymmetry, dehydration cues, fatigue indicators",
  eye: "eye conditions: redness, conjunctival injection, yellowing (jaundice clues), irritation, discharge",
  mouth: "oral conditions: ulcers, gum inflammation, throat redness, tongue coating, candidiasis clues",
  wound: "wound assessment: healing stage, signs of infection (erythema, exudate, slough), edge quality",
  nail: "nail/hand findings: fungal nail signs, pallor, dryness, clubbing warning",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI gateway not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { imageBase64, scanType, symptoms, language = "en" } = (await req.json()) as ScanRequest;

    if (!imageBase64 || typeof imageBase64 !== "string") {
      return new Response(JSON.stringify({ error: "imageBase64 required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (imageBase64.length > 8_000_000) {
      return new Response(JSON.stringify({ error: "Image too large" }), {
        status: 413,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const dataUrl = imageBase64.startsWith("data:")
      ? imageBase64
      : `data:image/jpeg;base64,${imageBase64}`;

    const focus = SCAN_DESCRIPTIONS[scanType] ?? SCAN_DESCRIPTIONS.skin;
    const langInstruction =
      language === "rw"
        ? "Respond in Kinyarwanda (Ikinyarwanda). Keep medical terms understandable."
        : "Respond in English.";

    const systemPrompt = `You are a careful clinical screening assistant for visible health conditions. You support, never replace, a licensed clinician.

Focus area for this image: ${focus}

Rules:
- NEVER state a definitive diagnosis. Use words like "possible", "suggestive of", "screening pattern".
- NEVER tell the user they have cancer or any specific disease with certainty.
- Always recommend professional confirmation for medium/high risk.
- Risk levels: "low" = no obvious concerning signs; "medium" = warrants medical review; "high" = urgent care advised.
- Confidence is your own subjective assessment 0-100.
- ${langInstruction}
- If the image is unclear, blurry, or not the expected body region, set imageQuality.usable=false and explain.

You MUST respond by calling the screening_report tool.`;

    const userText = `Patient symptoms (optional): ${symptoms?.trim() || "none provided"}\n\nPlease analyze the attached image as a ${scanType} screening.`;

    const tool = {
      type: "function",
      function: {
        name: "screening_report",
        description: "Return a structured visual screening assessment.",
        parameters: {
          type: "object",
          properties: {
            imageQuality: {
              type: "object",
              properties: {
                usable: { type: "boolean" },
                notes: { type: "string", description: "Issues with lighting, blur, framing, distance — empty if good." },
              },
              required: ["usable", "notes"],
              additionalProperties: false,
            },
            findings: {
              type: "array",
              description: "What the AI visually noticed (bullet observations).",
              items: { type: "string" },
            },
            possibleConditions: {
              type: "array",
              description: "Ranked possible conditions (most likely first).",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  confidence: { type: "number", description: "0-100" },
                  rationale: { type: "string" },
                },
                required: ["name", "confidence", "rationale"],
                additionalProperties: false,
              },
            },
            risk: { type: "string", enum: ["low", "medium", "high"] },
            nextSteps: { type: "array", items: { type: "string" } },
            preventionTips: { type: "array", items: { type: "string" } },
            urgentSigns: {
              type: "array",
              description: "Symptoms that should prompt urgent medical attention.",
              items: { type: "string" },
            },
            doctorGuidance: {
              type: "object",
              description: "Clinician-facing differential and management guidance.",
              properties: {
                differential: { type: "array", items: { type: "string" } },
                investigations: { type: "array", items: { type: "string" } },
                medicationClasses: {
                  type: "array",
                  description: "Categories doctor MAY consider — never auto-prescribe.",
                  items: { type: "string" },
                },
                referral: { type: "string" },
              },
              required: ["differential", "investigations", "medicationClasses", "referral"],
              additionalProperties: false,
            },
          },
          required: [
            "imageQuality",
            "findings",
            "possibleConditions",
            "risk",
            "nextSteps",
            "preventionTips",
            "urgentSigns",
            "doctorGuidance",
          ],
          additionalProperties: false,
        },
      },
    };

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              { type: "text", text: userText },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
        tools: [tool],
        tool_choice: { type: "function", function: { name: "screening_report" } },
      }),
    });

    if (!aiResp.ok) {
      const errText = await aiResp.text();
      console.error("AI gateway error", aiResp.status, errText);
      if (aiResp.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit reached. Please wait a moment and try again." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResp.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add funds to your Lovable AI workspace." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "AI analysis failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const ai = await aiResp.json();
    const toolCall = ai.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      return new Response(JSON.stringify({ error: "AI returned no structured result" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(toolCall.function.arguments);
    } catch {
      return new Response(JSON.stringify({ error: "Invalid AI response" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ result: parsed }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("scan-analyze error", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
